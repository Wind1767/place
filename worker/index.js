// GD Place – Cloudflare Worker + D1
// Replaces all of Firebase (Auth, Realtime DB, Cloud Functions) from the original.
import OBJECTS from "../src/objects.json";
import DEFAULT_COLORS from "../src/defaultColors.json";

const GD_SECRET = "Wmfv3899gc9"; // public secret of the GD client
const GJP2_SALT = "mI29fmAnxgTs";
const SESSION_TTL = 30 * 24 * 3600 * 1000;

// ---- level constants (same as src/editor/nodes.ts) ----
const CHUNK = 20 * 30;
// default size of the build area, in grid cells (admins can change it in the Admin panel)
const DEFAULT_LEVEL_W = Math.round(250 * 10.3761348898);
const DEFAULT_LEVEL_H = 80;

const OBJ_BY_ID = new Map(OBJECTS.map((o) => [o.id, o]));


// ---------- security ----------
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-eval' https://static.cloudflareinsights.com", // PixiJS 6 uses new Function()
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "media-src 'self' blob: data:",
  "connect-src 'self' https://cloudflareinsights.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

function withSecurityHeaders(res, req) {
  const r = new Response(res.body, res); // assets responses are immutable, so copy
  r.headers.set("Content-Security-Policy", CSP);
  r.headers.set("X-Content-Type-Options", "nosniff");
  r.headers.set("X-Frame-Options", "SAMEORIGIN"); // the playtest runs in a same-origin iframe
  r.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  r.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  r.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  if (new URL(req.url).protocol === "https:")
    r.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  return r;
}

// Blocks cross-site POSTs (CSRF) on top of SameSite=Lax: the Origin header must match this site.
function sameOrigin(req) {
  if (req.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true; // same-origin fetches from some browsers omit it
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

// Optional Cloudflare Rate Limiting binding (see wrangler.jsonc "ratelimits").
// Without the binding, a small in-memory limiter (per worker instance) still slows down password guessing.
const fallbackHits = new Map();
function fallbackLimited(key, limit = 10, windowMs = 60000) {
  const now = Date.now();
  const hits = (fallbackHits.get(key) || []).filter((t) => now - t < windowMs);
  hits.push(now);
  fallbackHits.set(key, hits);
  if (fallbackHits.size > 5000) for (const [k, v] of fallbackHits) if (!v.some((t) => now - t < windowMs)) fallbackHits.delete(k);
  return hits.length > limit;
}
async function rateLimited(env, binding, key) {
  if (!env[binding]) return fallbackLimited(binding + ":" + key);
  try {
    const { success } = await env[binding].limit({ key });
    return !success;
  } catch {
    return false;
  }
}
const clientIp = (req) => req.headers.get("cf-connecting-ip") || "unknown";

// ---------- utilities ----------
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
// `error` is the short generic message shown to the player; `detail` is the technical reason, only printed in the browser console
// 401 for a request without a valid session; the detail (console only) says whether a cookie arrived at all
const unauth = (req) =>
  err(401, "User is not authenticated", getCookies(req, "gdp_session").length ? "a session cookie arrived but no open session matches it (expired or removed)" : "no session cookie in the request (the browser did not send it)");
const err = (status, error, detail) => json(detail ? { error, detail: String(detail).slice(0, 300) } : { error }, status);

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const digest = async (algo, s) => hex(await crypto.subtle.digest(algo, new TextEncoder().encode(s)));
const randHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));

// ---------- configuration ----------
// GD_SERVER can hold several addresses separated by commas: they are tried in order until one is not blocked.
// If RobTop's server blocks Cloudflare IPs, point GD_SERVER at a proxy (e.g. dankmeme01/GDProxy,
// https://github.com/dankmeme01/gdproxy) and set the GD_PROXY_TOKEN secret if the proxy needs an Authorization header.
const gdServers = (env) =>
  String(env.GD_SERVER || "https://www.boomlings.com/database")
    .split(",")
    .map((x) => x.trim().replace(/\/$/, ""))
    // never send the GD password over plain http
    .filter((x) => x.startsWith("https://"));
// a Vercel proxy (gd-proxy/api/gd.js) takes the GD path in ?p=; any other server gets the normal /database/<path>
const gdUrl = (server, path) => (/vercel\.app|\/api\/gd$/.test(server) ? `${server.replace(/\/api\/gd$/, "")}/api/gd?p=${path}` : `${server}/${path}`);
const gdHeaders = (env) => {
  const h = { "content-type": "application/x-www-form-urlencoded", "user-agent": "" };
  if (env.GD_PROXY_TOKEN) h.authorization = String(env.GD_PROXY_TOKEN);
  return h;
};
const looksBlocked = (res, text) => res.status === 403 || res.status === 429 || res.status >= 500 || /error code|1020|1015|1008|cloudflare|banned|<html/i.test(text);
// Virtual admin account: logs in with the name "admin" and the password in the secret ADMIN_PW, without Geometry Dash.
// Its account id is negative, so it can never clash with a real GD account. Switched off when ADMIN_PW is missing or
// shorter than 12 characters (a login password is at most 40 characters). Set it with: npx wrangler secret put ADMIN_PW
const VIRTUAL_ADMIN_ID = -1;
const VIRTUAL_ADMIN_NAME = "admin";
const virtualAdminEnabled = (env) => typeof env.ADMIN_PW === "string" && env.ADMIN_PW.length >= 12 && env.ADMIN_PW.length <= 40;
// compares two strings in constant time (through their SHA-256 digests)
async function safeEqual(a, b) {
  const [x, y] = await Promise.all([digest("SHA-256", a), digest("SHA-256", b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}
const adminNames = (env) =>
  String(env.ADMIN_USERS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
// ADMIN_USERS entries are GD usernames ("Name") or, safer, GD account ids ("id:12345").
// A username can change hands (GD renames), an account id never does.
const isOwner = (env, accountId, username) => {
  if (accountId === VIRTUAL_ADMIN_ID) return true; // the virtual "admin" account (secret ADMIN_PW) is always an owner
  const list = adminNames(env);
  return list.includes(String(username).toLowerCase()) || list.includes(`id:${accountId}`);
};

// settings change rarely: keep them a few seconds in memory instead of reading the table on every /api/state (each client polls it)
const SETTINGS_TTL = 10000;
let settingsCache = { at: 0, v: null };
async function getSettings(env) {
  const now = Date.now();
  if (settingsCache.v && now - settingsCache.at < SETTINGS_TTL) return settingsCache.v;
  const v = await loadSettings(env);
  settingsCache = { at: now, v };
  return v;
}
async function loadSettings(env) {
  const { results } = await env.DB.prepare("SELECT k, v FROM settings").all();
  const m = Object.fromEntries(results.map((r) => [r.k, r.v]));
  const num = (k, d) => (m[k] !== undefined && m[k] !== "" && !Number.isNaN(+m[k]) ? +m[k] : d);
  return {
    placeTimer: num("placeTimer", +env.PLACE_TIMER || 300),
    deleteTimer: num("deleteTimer", +env.DELETE_TIMER || 300),
    canEdit: m.canEdit !== "0",
    chunkObjectLimit: num("chunkObjectLimit", +env.CHUNK_OBJECT_LIMIT || 1500),
    chunkObjectLimitCustom: m.chunkObjectLimit !== undefined && m.chunkObjectLimit !== "" ? +m.chunkObjectLimit : null,
    streamLink: m.streamLink || null,
    reloadId: m.reloadId || null,
    levelWidth: num("levelWidth", DEFAULT_LEVEL_W),
    levelHeight: num("levelHeight", DEFAULT_LEVEL_H),
    levelStartMode: num("levelStartMode", 0), // gamemode of the playtest when the level has no Start Pos (0 cube .. 5 spider)
    levelStartSpeed: num("levelStartSpeed", 0), // speed of the playtest without a Start Pos (0 = 1x, 1 = 0.5x, 2 = 2x, 3 = 3x, 4 = 4x)
    levelName: m.levelName || "gdplace",
    globalMessage: m.globalMessage ? { id: m.globalMessageId || "0", text: m.globalMessage } : null,
    BG_CHANGES: m.BG_CHANGES ? JSON.parse(m.BG_CHANGES) : DEFAULT_COLORS.BG_CHANGES,
    GROUND_CHANGES: m.GROUND_CHANGES ? JSON.parse(m.GROUND_CHANGES) : DEFAULT_COLORS.GROUND_CHANGES,
  };
}

// ---------- GD API ----------
async function gdLogin(env, username, password) {
  const gjp2 = await digest("SHA-1", password + GJP2_SALT);
  const body = () =>
    new URLSearchParams({
      udid: "S" + Math.floor(Math.random() * 1e9),
      userName: username,
      password, // old server
      gjp2, // server 2.2
      secret: GD_SECRET,
    });
  let lastRaw = "";
  let blocked = false;
  for (const server of gdServers(env)) {
    try {
      const res = await fetch(gdUrl(server, "accounts/loginGJAccount.php"), {
        method: "POST",
        headers: gdHeaders(env),
        body: body(),
      });
      const text = (await res.text()).trim();
      if (/^\d+,\d+$/.test(text)) {
        const [accountID, userID] = text.split(",").map(Number);
        return { ok: true, accountID, userID, server };
      }
      lastRaw = text;
      if (looksBlocked(res, text)) {
        blocked = true;
        // for diagnosis (visible in the Cloudflare logs / wrangler tail): which server answered what. No credentials here.
        console.warn(`GD login blocked: ${server} -> HTTP ${res.status} ${text.replace(/\s+/g, " ").slice(0, 120)}`);
        continue; // try the next server
      }
      return { ok: false, raw: text, blocked: false }; // GD replied clearly (wrong name/password...)
    } catch (e) {
      blocked = true;
      lastRaw = String(e);
      console.warn(`GD login failed: ${server} -> ${lastRaw.slice(0, 120)}`);
    }
  }
  return { ok: false, raw: lastRaw, blocked };
}

// Canonical (correctly capitalised) account name – on failure, use the username that was typed.
async function gdUserName(env, accountID, fallback, server) {
  try {
    const res = await fetch(gdUrl(server || gdServers(env)[0], "getGJUserInfo20.php"), {
      method: "POST",
      headers: gdHeaders(env),
      body: new URLSearchParams({ targetAccountID: String(accountID), secret: GD_SECRET }),
    });
    const parts = (await res.text()).split(":");
    for (let i = 0; i + 1 < parts.length; i += 2) if (parts[i] === "1" && parts[i + 1]) return parts[i + 1];
  } catch {}
  return fallback;
}

// ---------- session ----------
// every cookie called `name` in the request, in order. A browser can hold two of them (an older one set with another Domain / Path
// still travels along), and the first one is not always the valid one.
function getCookies(req, name) {
  const out = [];
  for (const part of (req.headers.get("cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) out.push(part.slice(i + 1).trim());
  }
  return out;
}
function getCookie(req, name) {
  const m = (req.headers.get("cookie") || "").match(new RegExp("(?:^|; )" + name + "=([^;]+)"));
  return m ? m[1] : null;
}
const cookie = (token, maxAge, secure) =>
  `gdp_session=${token}; Path=/; HttpOnly;${secure ? " Secure;" : ""} SameSite=Lax; Max-Age=${maxAge}`;
const isHttps = (req) => new URL(req.url).protocol === "https:";

async function auth(req, env) {
  for (const token of getCookies(req, "gdp_session").slice(0, 4)) {
    const row = await authToken(env, token);
    if (row) return row;
  }
  return null;
}
async function authToken(env, token) {
  if (!token) return null;
  const row = await env.DB.prepare(
    `SELECT u.account_id, u.username,
            COALESCE(p.last_placed,0) last_placed, COALESCE(p.last_deleted,0) last_deleted,
            COALESCE(p.banned,0) banned, COALESCE(p.is_admin,0) is_admin,
            p.place_timer, p.delete_timer, p.display_color
       FROM sessions s
       JOIN users u ON u.account_id = s.account_id
       LEFT JOIN profiles p ON p.account_id = u.account_id
      WHERE s.token_hash = ? AND s.expires_at > ?`
  )
    .bind(await digest("SHA-256", token), Date.now())
    .first();
  if (!row) return null;
  // "owner" = listed in ADMIN_USERS (wrangler.jsonc). Owners are always admins and can't be demoted/banned from the panel.
  row.owner = isOwner(env, row.account_id, row.username);
  row.admin = !!row.is_admin || row.owner;
  return row;
}

// shape sent to the client (matches UserProperties in src/backend/auth.ts)
const publicUser = (u) => ({
  uid: String(u.account_id),
  username: u.username,
  lastPlaced: u.last_placed,
  lastDeleted: u.last_deleted,
  placeTimer: u.place_timer ?? null, // 0 is a real value: no cooldown (enables the secret swipe tool)
  deleteTimer: u.delete_timer || null,
  admin: !!u.admin,
  banned: !!u.banned,
  displayColor: u.display_color || null,
});

// ---------- handlers ----------
async function login(req, env) {
  if (await rateLimited(env, "LOGIN_LIMITER", clientIp(req)))
    return err(429, "Too many login attempts, try again in a minute");
  const { username, password } = await req.json().catch(() => ({}));
  if (typeof username !== "string" || typeof password !== "string" || !username || !password || username.length > 20 || password.length > 40)
    return err(400, "Missing or malformed username / password");
  let r;
  const virtual = virtualAdminEnabled(env) && username.trim().toLowerCase() === VIRTUAL_ADMIN_NAME;
  if (virtual) {
    // the name "admin" is reserved for the virtual account while ADMIN_PW is set: it never goes to GD
    if (!(await safeEqual(password, env.ADMIN_PW))) return err(401, "Wrong username or password");
    r = { ok: true, accountID: VIRTUAL_ADMIN_ID, userID: VIRTUAL_ADMIN_ID, server: null };
  } else {
    try {
      r = await gdLogin(env, username.trim(), password);
    } catch (e) {
      return err(502, "Login failed, please try again later", e);
    }
  }
  if (!r.ok) {
    return r.blocked
      ? err(502, "Login server is blocked right now. The site owner needs to set up the GD proxy (see gd-proxy/README.md)", `Geometry Dash servers are unreachable or blocking this server (set GD_SERVER to a proxy): ${r.raw}`)
      : err(401, "Wrong username or password", `GD replied: ${r.raw}`);
  }
  const name = virtual ? VIRTUAL_ADMIN_NAME : await gdUserName(env, r.accountID, username.trim(), r.server);
  const now = Date.now();
  const token = randHex(32);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO users(account_id,user_id,username,last_action,created_at) VALUES(?,?,?,0,?)
       ON CONFLICT(account_id) DO UPDATE SET username=excluded.username, user_id=excluded.user_id`
    ).bind(r.accountID, r.userID, name, now),
    env.DB.prepare("INSERT OR IGNORE INTO profiles(account_id) VALUES(?)").bind(r.accountID),
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now),
    // at most 10 open sessions per account: the oldest ones are closed
    env.DB.prepare(
      "DELETE FROM sessions WHERE account_id = ? AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE account_id = ? ORDER BY expires_at DESC LIMIT 9)"
    ).bind(r.accountID, r.accountID),
    env.DB.prepare("INSERT INTO sessions(token_hash,account_id,expires_at) VALUES(?,?,?)").bind(
      await digest("SHA-256", token),
      r.accountID,
      now + SESSION_TTL
    ),
  ]);
  const u = await auth(new Request(req.url, { headers: { cookie: `gdp_session=${token}` } }), env);
  return json({ serverTime: Date.now(), me: publicUser(u) }, 200, {
    "set-cookie": cookie(token, SESSION_TTL / 1000, isHttps(req)),
  });
}

async function logout(req, env) {
  const t = getCookie(req, "gdp_session");
  if (t) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await digest("SHA-256", t)).run();
  return json({ ok: true }, 200, { "set-cookie": cookie("", 0, isHttps(req)) });
}

// Every open page asks for /api/state every 5 s, and counting the whole history table each time gets slow as the
// level grows. The three totals are shared for a few seconds per worker instance.
// The totals ("placed" / "deleted") used to be COUNT(*) over the whole obj_history table, which reads every row each time.
// Now they are kept as a running total in settings ("hist_counts" = {wm, p, d}): only the rows added after the watermark `wm`
// are read, and the update is a compare-and-swap so two instances never count the same rows twice.
const COUNTS_TTL = 60000;
const countsCaches = new WeakMap(); // one cache per database binding
async function historyTotals(env) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await env.DB.prepare("SELECT v FROM settings WHERE k='hist_counts'").first();
    let cur = null;
    try {
      cur = row ? JSON.parse(row.v) : null;
    } catch {}
    const wm = cur ? cur.wm : 0;
    const d = await env.DB.prepare(
      "SELECT COALESCE(MAX(id),0) m, COALESCE(SUM(kind='place'),0) p, COALESCE(SUM(kind='delete'),0) d FROM obj_history WHERE id > ?"
    )
      .bind(wm)
      .first();
    const next = { wm: Math.max(wm, d.m), p: (cur ? cur.p : 0) + d.p, d: (cur ? cur.d : 0) + d.d };
    if (cur && d.m === 0) return cur; // nothing new: no write at all
    const res = cur
      ? await env.DB.prepare("UPDATE settings SET v=? WHERE k='hist_counts' AND v=?").bind(JSON.stringify(next), row.v).run()
      : await env.DB.prepare("INSERT OR IGNORE INTO settings(k,v) VALUES('hist_counts',?)").bind(JSON.stringify(next)).run();
    if (res.meta.changes > 0) return next; // we won the update
    // another instance updated it first: read again
  }
  return null;
}
async function getCounts(env) {
  const now = Date.now();
  let countsCache = countsCaches.get(env.DB);
  if (!countsCache) countsCaches.set(env.DB, (countsCache = { at: 0, v: null }));
  if (countsCache.v && now - countsCache.at < COUNTS_TTL) return countsCache.v;
  const [uc, h] = await Promise.all([env.DB.prepare("SELECT COUNT(*) n FROM profiles").first(), historyTotals(env)]);
  const fallback = countsCache.v ? { tp: countsCache.v.tp, td: countsCache.v.td } : { tp: { n: 0 }, td: { n: 0 } };
  countsCache.at = now;
  countsCache.v = { uc, tp: h ? { n: h.p } : fallback.tp, td: h ? { n: h.d } : fallback.td };
  return countsCache.v;
}

async function state(req, env) {
  const [st, user, { uc, tp, td }, sq] = await Promise.all([
    getSettings(env),
    auth(req, env),
    getCounts(env),
    env.DB.prepare("SELECT seq FROM sqlite_sequence WHERE name='changes'").first(),
  ]);
  const now = Date.now();
  return json({
    serverTime: now,
    seq: sq ? sq.seq : 0,
    editorState: {
      placeTimer: st.placeTimer,
      deleteTimer: st.deleteTimer,
      canEdit: st.canEdit,
    },
    userCount: uc.n,
    totalPlaced: tp.n,
    totalDeleted: td.n,
    streamLink: st.streamLink,
    message: st.globalMessage,
    // only admins get the raw values they can edit, so the panel can show them after a refresh
    adminSettings: user && user.admin ? { chunkObjectLimit: st.chunkObjectLimitCustom } : null,
    level: { width: st.levelWidth, height: st.levelHeight, startMode: st.levelStartMode, startSpeed: st.levelStartSpeed, name: st.levelName },
    reloadId: st.reloadId,
    colors: { BG_CHANGES: st.BG_CHANGES, GROUND_CHANGES: st.GROUND_CHANGES },
    me: user ? publicUser(user) : null,
  });
}

const CHUNK_RE = /^\d{1,4},\d{1,3}$/; // 4 digits: admins can make the level up to 20000 cells wide

async function chunk(url, env) {
  const c = url.searchParams.get("c") || "";
  if (!CHUNK_RE.test(c)) return err(400, "Invalid chunk");
  const [{ results }, sq] = await Promise.all([
    env.DB.prepare("SELECT id, data FROM objects WHERE chunk = ?").bind(c).all(),
    env.DB.prepare("SELECT seq FROM sqlite_sequence WHERE name='changes'").first(),
  ]);
  const objects = {};
  for (const r of results) objects[r.id] = r.data;
  return json({ seq: sq ? sq.seq : 0, objects });
}

async function changes(url, env) {
  const since = Math.max(0, parseInt(url.searchParams.get("since")) || 0);
  const LIMIT = 500;
  const [{ results }, sq] = await Promise.all([
    env.DB.prepare("SELECT seq, chunk, key, kind, data, by FROM changes WHERE seq > ? ORDER BY seq LIMIT ?")
      .bind(since, LIMIT)
      .all(),
    env.DB.prepare("SELECT seq FROM sqlite_sequence WHERE name='changes'").first(),
  ]);
  const head = sq ? sq.seq : 0;
  // client is too far behind (log was pruned) -> tell it to reset and reload the chunks it is viewing
  const reset = since < head && (results.length === 0 || results[0].seq > since + 1);
  const last = results.length ? results[results.length - 1].seq : since;
  return json({ seq: reset ? head : last, head, more: results.length === LIMIT, reset, changes: reset ? [] : results });
}

async function placedBy(url, env) {
  const key = parseInt(url.searchParams.get("key"));
  if (!Number.isInteger(key)) return json({ username: null });
  const r = await env.DB.prepare("SELECT username FROM objects WHERE id = ?").bind(key).first();
  return json({ username: r ? r.username : null });
}

// The badges table is created on first use, so an existing database works without re-running schema.sql.
let badgesReady = null;
function ensureBadges(env) {
  badgesReady ||= env.DB.prepare("CREATE TABLE IF NOT EXISTS badges (account_id INTEGER PRIMARY KEY, badge INTEGER NOT NULL)")
    .run()
    .catch((e) => {
      badgesReady = null; // try again next time
      throw e;
    });
  return badgesReady;
}

async function userColor(url, env) {
  await ensureBadges(env);
  const name = (url.searchParams.get("u") || "").slice(0, 32);
  if (!name) return json({ color: null });
  const r = await env.DB.prepare(
    `SELECT p.display_color c, b.badge badge
       FROM users u LEFT JOIN profiles p ON p.account_id = u.account_id
                    LEFT JOIN badges b ON b.account_id = u.account_id
      WHERE lower(u.username) = lower(?)`
  )
    .bind(name)
    .first();
  return json({ color: r ? r.c : null, badge: r && r.badge ? r.badge : 0 });
}

// ---------- object validation (ported from cloudfunctions/functions/src/index.ts) ----------
function validateObject(props, st, isAdmin = false) {
  if (props.length < 13 || props.length > 19) return "Invalid object"; // 13 fields (+ optional z layer, Start Pos mode and speed): no extra data smuggled into the level
  if (props.length >= 14 && !/^-?[0-3]$/.test(props[13])) return "Invalid object zLayer";
  if (props.length > 14) {
    // optional fields 14/15 exist for Start Pos (31: gamemode 0-5, speed 0-4), the colour trigger (899: target 0-1, fade 0-9),
    // the toggle trigger (1049: target group 0-999, on 0-1) and the move trigger (901: target group 0-999, move 0-99), the alpha trigger (1007: target group, opacity 0-10 + 11 * fade 0-4), the pulse trigger (1006: target group, colour 0-9 + 10 * fade-out time 0-9) and the spawn trigger (1268: target group, delay 0-9);
    // field 16 is the object's group id (0-999) for every object
    const lim = { 31: [5, 4], 899: [1, 9], 1049: [999, 1], 901: [999, 99], 1007: [999, 54], 1006: [999, 99], 1268: [999, 9] }[props[0]] || (OBJ_BY_ID.get(parseInt(props[0]))?.category === "triggers" ? [999, 99] : undefined); // every other trigger: free target group + value
    if (
      props.length < 16 ||
      !/^\d{1,3}$/.test(props[14]) ||
      !/^\d{1,2}$/.test(props[15]) ||
      (lim ? +props[14] > lim[0] || +props[15] > lim[1] : props[14] !== "0" || props[15] !== "0") ||
      (props.length >= 17 && !/^\d{1,3}$/.test(props[16]))
    )
      return "Invalid object options";
    // field 17 is the editor layer (0-5), field 18 the text of a text object (914): URI-encoded, 1-40 characters
    if (props.length >= 18 && !/^[0-5]$/.test(props[17])) return "Invalid object editor layer";
    if (props.length === 19) {
      let text = "";
      try {
        text = decodeURIComponent(props[18]);
      } catch {}
      if (props[0] !== "914" || !/^[A-Za-z0-9%._~!*'()-]{1,200}$/.test(props[18]) || text.length < 1 || text.length > 40 || /[\u0000-\u001f]/.test(text))
        return "Invalid object text";
    }
  }
  const [id, x, y, rotation, flip, scale, zOrder, mainColor, mainBlending, mainOpacity, detailColor, detailBlending, detailOpacity] =
    props;
  // every number must really be a number: parseFloat("5abc") is 5, which used to let junk text into the level
  const NUM = /^-?\d+(\.\d+)?(e[+-]?\d+)?$/i;
  if (!/^\d{1,5}$/.test(id)) return "Invalid object id";
  if (![x, y, rotation, scale, mainOpacity, detailOpacity].every((v) => NUM.test(v))) return "Invalid object number";
  if (!/^-?\d{1,3}$/.test(zOrder)) return "Invalid object zOrder";
  const found = OBJ_BY_ID.get(parseInt(id));
  if (!found) return "Invalid object id";
  if (found.adminOnly && !isAdmin) return "Only admins can place this object";
  const fx = parseFloat(x),
    fy = parseFloat(y);
  if (!(fx >= 0 && fx <= st.levelWidth * 30 && fy >= 0 && fy <= st.levelHeight * 30)) return "Invalid object position";
  const rot = parseFloat(rotation);
  if (!Number.isFinite(rot) || rot !== Math.round(rot)) return "Invalid object rotation";
  if (found.solid && rot % 90 !== 0) return "Invalid object rotation";
  if (flip !== "0" && flip !== "1") return "Invalid object flip";
  const sc = parseFloat(scale);
  if (!(sc >= 0.5 && sc <= 2)) return "Invalid object scale";
  const z = parseInt(zOrder);
  if (!(z >= -1 && z <= 121)) return "Invalid object zOrder";
  for (const [color, blending, opacity] of [
    [mainColor, mainBlending, mainOpacity],
    [detailColor, detailBlending, detailOpacity],
  ]) {
    if (!found.tintable && (color !== "ffffff" || blending !== "0" || opacity !== "1")) return "Invalid object mainColor";
    if (!/^[0-9a-f]{6}$/i.test(color)) return "Invalid object mainColor";
    if (blending !== "0" && blending !== "1") return "Invalid object mainBlending";
    if (blending === "1" && color === "000000") return "Invalid object mainColor (invisible)";
    const op = parseFloat(opacity);
    if (!(op >= 0.2 && op <= 1)) return "Invalid object mainOpacity";
  }
  return null;
}

// shared checks before placing / deleting; returns an error Response or null
function gate(u, st, now) {
  if (!st.canEdit) return err(403, "Editing is disabled");
  if (u.banned) return err(403, "User banned"); // admins too: a banned admin can't keep building
  return null;
}

// no-cooldown players (personal place timer 0 / swipe tool): cap how many objects they can add / delete / recolor in 10 s
const NO_COOLDOWN_FLOOD = 300;

// A request may arrive a little early (clock / network jitter): up to 5 s, but never more than half of the timer.
// (A fixed 5 s made every cooldown of 5 s or less meaningless: the player could act without any wait.)
const cooldownGrace = (timer) => Math.min(5, Math.floor(timer / 2));

// Objects per chunk, for the "too many objects" limit. Counting a nearly full chunk reads up to ~1500 index rows on every
// placement, so the count is remembered for a short time and raised optimistically by what is placed meanwhile. It is
// re-counted for real when it is old, or when the chunk is more than 80% full, so the limit stays accurate where it matters.
const CHUNK_COUNT_TTL = 20000;
const chunkCountCache = new Map();
async function chunkCount(env, chunk, limit, adding) {
  const now = Date.now();
  const c = chunkCountCache.get(chunk);
  let n;
  if (c && now - c.at < CHUNK_COUNT_TTL && c.n + adding < limit * 0.8) n = c.n;
  else {
    n = (await env.DB.prepare("SELECT COUNT(*) n FROM objects WHERE chunk = ?").bind(chunk).first()).n;
    if (chunkCountCache.size > 5000) chunkCountCache.clear();
  }
  chunkCountCache.set(chunk, { n: n + adding, at: c && n === c.n ? c.at : now });
  return n;
}

async function place(req, env, ctx) {
  const u = await auth(req, env);
  if (!u) return unauth(req);
  const { text } = await req.json().catch(() => ({}));
  if (typeof text !== "string" || text.length > 200) return err(400, "Invalid object");
  const props = text.split(";");
  const st = await getSettings(env);
  const bad = validateObject(props, st, !!u.admin);
  if (bad) return err(400, bad);

  const now = Date.now();
  const g = gate(u, st, now);
  if (g) return g;

  const cx = Math.floor(parseFloat(props[1]) / CHUNK);
  const cy = Math.floor(parseFloat(props[2]) / CHUNK);
  const chunkName = `${cx},${cy}`;

  const cnt = { n: await chunkCount(env, chunkName, st.chunkObjectLimit, 1) };
  if (cnt.n >= st.chunkObjectLimit && !u.admin)
    return err(429, "There are too many objects in this area! Maybe delete one instead?");

  // claim the turn (atomic). Everyone (admins too) uses their personal timer, or the global default when none is set.
  // A personal timer of 0 means "no cooldown".
  const timer = u.place_timer ?? st.placeTimer;
  const hasCooldown = timer > 0;
  if (hasCooldown) {
    const claim = await env.DB.prepare("UPDATE profiles SET last_placed = ? WHERE account_id = ? AND last_placed <= ?")
      .bind(now, u.account_id, now - (timer - cooldownGrace(timer)) * 1000)
      .run();
    if (!claim.meta.changes) return err(429, "Object placed before cooldown");
  } else {
    // no cooldown (personal timer 0 / swipe): still cap the speed so nobody can flood the database
    const recent = await env.DB.prepare("SELECT COUNT(*) n FROM changes WHERE kind = 'add' AND by = ? AND at > ?")
      .bind(u.username, now - 10000)
      .first();
    if (recent.n >= NO_COOLDOWN_FLOOD) return err(429, "Slow down! Too many objects too fast");
  }

  let key;
  try {
    const ins = await env.DB.prepare(
      "INSERT INTO objects(chunk,data,account_id,username,placed_at) VALUES(?,?,?,?,?) RETURNING id"
    )
      .bind(chunkName, text, u.account_id, u.username, now)
      .first();
    key = String(ins.id);
    await env.DB.batch([
      env.DB.prepare("INSERT INTO changes(chunk,key,kind,data,by,at) VALUES(?,?,'add',?,?,?)").bind(chunkName, key, text, u.username, now),
      env.DB.prepare("INSERT INTO obj_history(kind,key,chunk,data,account_id,username,at) VALUES('place',?,?,?,?,?,?)").bind(
        key, chunkName, text, u.account_id, u.username, now
      ),
    ]);
  } catch (e) {
    if (hasCooldown) await env.DB.prepare("UPDATE profiles SET last_placed = ? WHERE account_id = ?").bind(u.last_placed, u.account_id).run();
    return err(500, "Database error");
  }
  if (Math.random() < 0.02) ctx.waitUntil(pruneChanges(env));
  return json({ ok: true, key, serverTime: now, lastPlaced: hasCooldown ? now : u.last_placed });
}


// Batch placement used by the editor's local staging queue. One cooldown claim covers
// the whole batch, but every object is validated and attributed independently.
async function placeBatch(req, env, ctx) {
  const u = await auth(req, env);
  if (!u) return unauth(req);
  const body = await req.json().catch(() => ({}));
  const texts = body?.texts;
  if (!Array.isArray(texts) || texts.length < 1 || texts.length > 100)
    return err(400, "A placement batch must contain between 1 and 100 objects");

  const st = await getSettings(env);
  const now = Date.now();
  const g = gate(u, st, now);
  if (g) return g;

  const prepared = [];
  const countsByChunk = new Map();
  for (const text of texts) {
    if (typeof text !== "string" || text.length > 200)
      return err(400, "Invalid object");
    const props = text.split(";");
    const bad = validateObject(props, st, !!u.admin);
    if (bad) return err(400, bad);
    const cx = Math.floor(parseFloat(props[1]) / CHUNK);
    const cy = Math.floor(parseFloat(props[2]) / CHUNK);
    const chunk = `${cx},${cy}`;
    prepared.push({ text, chunk });
    countsByChunk.set(chunk, (countsByChunk.get(chunk) || 0) + 1);
  }

  if (!u.admin) {
    for (const [chunk, addCount] of countsByChunk) {
      const cnt = { n: await chunkCount(env, chunk, st.chunkObjectLimit, addCount) };
      if (cnt.n + addCount > st.chunkObjectLimit)
        return err(429, "There are too many objects in this area! Maybe delete one instead?");
    }
  }

  const timer = u.place_timer ?? st.placeTimer;
  const hasCooldown = timer > 0;
  if (hasCooldown) {
    const claim = await env.DB.prepare(
      "UPDATE profiles SET last_placed = ? WHERE account_id = ? AND last_placed <= ?"
    ).bind(now, u.account_id, now - (timer - cooldownGrace(timer)) * 1000).run();
    if (!claim.meta.changes) return err(429, "Object placed before cooldown");
  } else {
    const recent = await env.DB.prepare(
      "SELECT COUNT(*) n FROM changes WHERE kind = 'add' AND by = ? AND at > ?"
    ).bind(u.username, now - 10000).first();
    if (recent.n + prepared.length > NO_COOLDOWN_FLOOD)
      return err(429, "Slow down! Too many objects too fast");
  }

  let inserted = [];
  try {
    // D1 allows at most 100 bound parameters per statement. One row = 5 parameters, so a single multi-row INSERT
    // of more than 20 objects always failed with "Database error". Split into statements of 19 rows
    // (95 parameters) and run them in ONE db.batch (a single atomic transaction).
    const ROWS_PER_INSERT = 19;
    const insertStatements = [];
    for (let i = 0; i < prepared.length; i += ROWS_PER_INSERT) {
      const group = prepared.slice(i, i + ROWS_PER_INSERT);
      const values = group.map(() => "(?,?,?,?,?)").join(",");
      const binds = [];
      for (const item of group) binds.push(item.chunk, item.text, u.account_id, u.username, now);
      insertStatements.push(
        env.DB.prepare(`INSERT INTO objects(chunk,data,account_id,username,placed_at) VALUES ${values} RETURNING id, chunk, data`).bind(...binds)
      );
    }
    const results = await env.DB.batch(insertStatements);
    inserted = results.flatMap((r) => r.results || []);
    if (inserted.length !== prepared.length) throw new Error("Batch insert incomplete");

    const statements = [];
    for (const row of inserted) {
      const key = String(row.id);
      statements.push(
        env.DB.prepare("INSERT INTO changes(chunk,key,kind,data,by,at) VALUES(?,?,'add',?,?,?)")
          .bind(row.chunk, key, row.data, u.username, now),
        env.DB.prepare("INSERT INTO obj_history(kind,key,chunk,data,account_id,username,at) VALUES('place',?,?,?,?,?,?)")
          .bind(key, row.chunk, row.data, u.account_id, u.username, now)
      );
    }
    await env.DB.batch(statements);
  } catch (e) {
    if (inserted.length) {
      const marks = inserted.map(() => "?").join(",");
      await env.DB.prepare(`DELETE FROM objects WHERE id IN (${marks})`)
        .bind(...inserted.map((r) => r.id)).run().catch(() => {});
    }
    if (hasCooldown) {
      await env.DB.prepare("UPDATE profiles SET last_placed = ? WHERE account_id = ?")
        .bind(u.last_placed, u.account_id).run().catch(() => {});
    }
    console.error("Batch placement failed", e);
    return err(500, "Database error");
  }

  if (Math.random() < 0.02) ctx.waitUntil(pruneChanges(env));
  return json({
    ok: true,
    serverTime: now,
    lastPlaced: hasCooldown ? now : u.last_placed,
    objects: inserted.map((row) => ({ key: String(row.id), chunk: row.chunk, text: row.data }))
  });
}

async function remove(req, env, ctx) {
  const u = await auth(req, env);
  if (!u) return unauth(req);
  const { objId, chunkId } = await req.json().catch(() => ({}));
  const id = parseInt(objId);
  if (!Number.isInteger(id) || id < 1) return err(400, "Object id not provided");
  if (typeof chunkId !== "string" || !CHUNK_RE.test(chunkId)) return err(400, "Invalid chunk");

  const st = await getSettings(env);
  const now = Date.now();
  const g = gate(u, st, now);
  if (g) return g;

  const obj = await env.DB.prepare("SELECT data FROM objects WHERE id = ? AND chunk = ?").bind(id, chunkId).first();
  if (!obj) return err(404, "Object not found (maybe someone already deleted it)");

  if (!u.admin) {
    const timer = u.delete_timer || st.deleteTimer;
    const claim = await env.DB.prepare("UPDATE profiles SET last_deleted = ? WHERE account_id = ? AND last_deleted <= ?")
      .bind(now, u.account_id, now - (timer - cooldownGrace(timer)) * 1000)
      .run();
    if (!claim.meta.changes) return err(429, "Object deleted before cooldown");
  }

  const del = await env.DB.prepare("DELETE FROM objects WHERE id = ? AND chunk = ?").bind(id, chunkId).run();
  if (!del.meta.changes) return err(404, "Object not found (maybe someone already deleted it)");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO changes(chunk,key,kind,data,by,at) VALUES(?,?,'del',?,?,?)").bind(chunkId, String(id), obj.data, u.username, now),
    env.DB.prepare("INSERT INTO obj_history(kind,key,chunk,data,account_id,username,at) VALUES('delete',?,?,?,?,?,?)").bind(
      String(id), chunkId, obj.data, u.account_id, u.username, now
    ),
  ]);
  if (Math.random() < 0.02) ctx.waitUntil(pruneChanges(env));
  return json({ ok: true, serverTime: now, lastDeleted: u.admin ? u.last_deleted : now });
}

// Batch delete: one request, one delete-cooldown claim for the whole batch.
// Deleting more than one object at once is only for no-cooldown players (personal place timer = 0).
async function removeBatch(req, env, ctx) {
  const u = await auth(req, env);
  if (!u) return unauth(req);
  const body = await req.json().catch(() => ({}));
  const items = body?.items;
  if (!Array.isArray(items) || items.length < 1 || items.length > 100)
    return err(400, "A delete batch must contain between 1 and 100 objects");

  const st = await getSettings(env);
  const now = Date.now();
  const g = gate(u, st, now);
  if (g) return g;

  const multiAllowed = u.place_timer === 0;
  const wanted = new Map(); // id -> chunk
  for (const it of items) {
    const id = parseInt(it?.objId);
    if (!Number.isInteger(id) || id < 1) return err(400, "Object id not provided");
    if (typeof it?.chunkId !== "string" || !CHUNK_RE.test(it.chunkId)) return err(400, "Invalid chunk");
    wanted.set(id, it.chunkId);
  }
  if (wanted.size > 1 && !multiAllowed) return err(403, "Deleting several objects at once is not allowed");

  const ids = [...wanted.keys()];
  const marks = ids.map(() => "?").join(",");
  const found = (await env.DB.prepare(`SELECT id, chunk FROM objects WHERE id IN (${marks})`).bind(...ids).all()).results || [];
  const valid = found.filter((r) => wanted.get(r.id) === r.chunk);
  if (!valid.length) return err(404, "Object not found (maybe someone already deleted it)");

  let claimed = false;
  if (!u.admin) {
    if (multiAllowed) {
      const recent = await env.DB.prepare("SELECT COUNT(*) n FROM changes WHERE kind = 'del' AND by = ? AND at > ?")
        .bind(u.username, now - 10000)
        .first();
      if (recent.n + valid.length > NO_COOLDOWN_FLOOD) return err(429, "Slow down! Too many objects too fast");
    }
    const timer = u.delete_timer || st.deleteTimer;
    const claim = await env.DB.prepare("UPDATE profiles SET last_deleted = ? WHERE account_id = ? AND last_deleted <= ?")
      .bind(now, u.account_id, now - (timer - cooldownGrace(timer)) * 1000)
      .run();
    if (!claim.meta.changes) return err(429, "Object deleted before cooldown");
    claimed = true;
  }

  let deleted = [];
  try {
    const vids = valid.map((r) => r.id);
    const vmarks = vids.map(() => "?").join(",");
    const del = await env.DB.prepare(`DELETE FROM objects WHERE id IN (${vmarks}) RETURNING id, chunk, data`).bind(...vids).all();
    deleted = del.results || [];
    const statements = [];
    for (const row of deleted) {
      const key = String(row.id);
      statements.push(
        env.DB.prepare("INSERT INTO changes(chunk,key,kind,data,by,at) VALUES(?,?,'del',?,?,?)").bind(row.chunk, key, row.data, u.username, now),
        env.DB.prepare("INSERT INTO obj_history(kind,key,chunk,data,account_id,username,at) VALUES('delete',?,?,?,?,?,?)").bind(
          key, row.chunk, row.data, u.account_id, u.username, now
        )
      );
    }
    if (statements.length) await env.DB.batch(statements);
  } catch (e) {
    console.error("Batch delete failed", e);
    if (claimed && !deleted.length)
      await env.DB.prepare("UPDATE profiles SET last_deleted = ? WHERE account_id = ?").bind(u.last_deleted, u.account_id).run().catch(() => {});
    return err(500, "Database error");
  }
  if (!deleted.length) {
    if (claimed)
      await env.DB.prepare("UPDATE profiles SET last_deleted = ? WHERE account_id = ?").bind(u.last_deleted, u.account_id).run().catch(() => {});
    return err(404, "Object not found (maybe someone already deleted it)");
  }
  if (Math.random() < 0.02) ctx.waitUntil(pruneChanges(env));
  return json({
    ok: true,
    serverTime: now,
    lastDeleted: u.admin ? u.last_deleted : now,
    deleted: deleted.map((r) => ({ key: String(r.id), chunk: r.chunk })),
  });
}

// Batch recolor (multi-select): only for no-cooldown players. Only the colour / blending / opacity
// fields may change: id, position, rotation, flip, scale and layer must stay exactly as stored.
async function updateBatch(req, env, ctx) {
  const u = await auth(req, env);
  if (!u) return unauth(req);
  if (u.place_timer !== 0) return err(403, "Not allowed");
  const body = await req.json().catch(() => ({}));
  const items = body?.items;
  if (!Array.isArray(items) || items.length < 1 || items.length > 100)
    return err(400, "An update batch must contain between 1 and 100 objects");

  const st = await getSettings(env);
  const now = Date.now();
  const g = gate(u, st, now);
  if (g) return g;

  const wanted = new Map(); // id -> { chunk, text }
  for (const it of items) {
    const id = parseInt(it?.objId);
    if (!Number.isInteger(id) || id < 1) return err(400, "Object id not provided");
    if (typeof it?.chunkId !== "string" || !CHUNK_RE.test(it.chunkId)) return err(400, "Invalid chunk");
    if (typeof it?.text !== "string" || it.text.length > 200) return err(400, "Invalid object");
    const bad = validateObject(it.text.split(";"), st, !!u.admin);
    if (bad) return err(400, bad);
    wanted.set(id, { chunk: it.chunkId, text: it.text });
  }

  const recent = await env.DB.prepare("SELECT COUNT(*) n FROM changes WHERE kind IN ('add','upd') AND by = ? AND at > ?")
    .bind(u.username, now - 10000)
    .first();
  if (recent.n + wanted.size > NO_COOLDOWN_FLOOD) return err(429, "Slow down! Too many objects too fast");

  const ids = [...wanted.keys()];
  const marks = ids.map(() => "?").join(",");
  const found = (await env.DB.prepare(`SELECT id, chunk, data FROM objects WHERE id IN (${marks})`).bind(...ids).all()).results || [];
  const statements = [];
  const updated = [];
  for (const row of found) {
    const w = wanted.get(row.id);
    if (!w || w.chunk !== row.chunk) continue;
    const oldP = row.data.split(";");
    const newP = w.text.split(";");
    // fields 0..6 = id;x;y;rotation;flip;scale;zOrder
    if (
      oldP.length < 13 || oldP.length > 17 ||
      oldP.slice(0, 7).join(";") !== newP.slice(0, 7).join(";") ||
      [13, 14, 15, 16].some((i) => (oldP[i] ?? "0") !== (newP[i] ?? "0"))
    )
      return err(400, "Only the colours can be changed");
    if (row.data === w.text) continue;
    const key = String(row.id);
    statements.push(
      env.DB.prepare("UPDATE objects SET data = ? WHERE id = ? AND chunk = ?").bind(w.text, row.id, row.chunk),
      env.DB.prepare("INSERT INTO changes(chunk,key,kind,data,by,at) VALUES(?,?,'upd',?,?,?)").bind(row.chunk, key, w.text, u.username, now),
      env.DB.prepare("INSERT INTO obj_history(kind,key,chunk,data,account_id,username,at) VALUES('recolor',?,?,?,?,?,?)").bind(
        key, row.chunk, w.text, u.account_id, u.username, now
      )
    );
    updated.push({ key, chunk: row.chunk, text: w.text });
  }
  if (!found.length) return err(404, "Object not found (maybe someone already deleted it)");
  if (statements.length) {
    try {
      await env.DB.batch(statements);
    } catch (e) {
      console.error("Batch update failed", e);
      return err(500, "Database error");
    }
  }
  if (Math.random() < 0.02) ctx.waitUntil(pruneChanges(env));
  return json({ ok: true, serverTime: now, updated });
}

const pruneChanges = (env) => env.DB.prepare("DELETE FROM changes WHERE at < ?").bind(Date.now() - 6 * 3600 * 1000).run();

// ---------- admin ----------
const SETTING_KEYS = new Set(["placeTimer", "deleteTimer", "canEdit", "chunkObjectLimit", "streamLink", "levelWidth", "levelHeight", "levelStartMode", "levelStartSpeed", "levelName"]);

// Validates the value of a global setting. Returns an error string, or null when it is fine ("" = reset to default).
function validateSetting(key, value) {
  const v = value === null || value === undefined ? "" : String(value).trim();
  if (v === "") return null;
  const int = (min, max) => (/^\d{1,9}$/.test(v) && +v >= min && +v <= max ? null : `Must be a whole number from ${min} to ${max}`);
  switch (key) {
    case "placeTimer":
    case "deleteTimer":
      return int(0, 604800); // up to 7 days
    case "chunkObjectLimit":
      return int(1, 100000);
    case "levelWidth": // build area size in grid cells
      return int(10, 20000);
    case "levelHeight":
      return int(10, 2000);
    case "levelStartMode":
      return int(0, 5);
    case "levelStartSpeed":
      return int(0, 4);
    case "levelName":
      return /^[A-Za-z0-9 _-]{1,30}$/.test(v) ? null : "Use 1-30 letters, digits, spaces, - or _";
    case "canEdit":
      return v === "0" || v === "1" ? null : "Must be 0 or 1";
    case "streamLink": {
      if (v.length > 300) return "Link is too long";
      try {
        const p = new URL(v);
        if (p.protocol !== "https:" && p.protocol !== "http:") return "Link must start with https:// or http://";
        if (!p.hostname || p.username || p.password) return "Not a valid public link";
        return null;
      } catch {
        return "Not a valid link. Include https:// or http://";
      }
    }
  }
  return "Unknown setting";
}

// Name colour: "rrggbb", "rrggbb rrggbb ..." (old format) or the advanced gradient JSON of src/utils/nameStyle.ts.
// Returns an error string, or null when it is fine ("" = reset).
function validateNameStyle(c) {
  if (!c) return null;
  if (c[0] !== "{") {
    return /^[0-9a-f]{6}( [0-9a-f]{6}){0,7}$/.test(c) ? null : "Colour must be hex like ff00ff or 'ff00ff 00ffff'";
  }
  if (c.length > 600) return "Gradient is too long";
  let j;
  try {
    j = JSON.parse(c);
  } catch {
    return "Gradient is not valid JSON";
  }
  const inRange = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
  if (!j || typeof j !== "object" || Array.isArray(j)) return "Invalid gradient";
  if (!["linear", "radial", "conic"].includes(j.t)) return "Gradient type must be linear, radial or conic";
  if (!inRange(j.a, -3600, 3600)) return "Rotation must be between -3600 and 3600";
  if (!inRange(j.x, 0, 100) || !inRange(j.y, 0, 100)) return "Centre must be between 0% and 100%";
  if (!inRange(j.s, -720, 720)) return "Spin must be between -720 and 720 degrees per second";
  if (!(j.r === 0 || j.r === 1 || typeof j.r === "boolean")) return "Invalid repeat flag";
  if (!inRange(j.l, 1, 400)) return "Repeat length must be between 1% and 400%";
  if (!Array.isArray(j.st) || j.st.length < 1 || j.st.length > 8) return "A gradient needs 1 to 8 colours";
  for (const p of j.st) {
    if (!Array.isArray(p) || p.length !== 2 || !/^[0-9a-f]{6}$/.test(String(p[0])) || !inRange(p[1], 0, 100)) return "Invalid colour stop";
  }
  return null;
}

// Target of an admin action with the flags needed for the permission rules.
async function findTarget(env, username) {
  const r = await env.DB.prepare(
    `SELECT u.account_id, u.username, COALESCE(p.is_admin,0) is_admin, COALESCE(p.banned,0) banned
       FROM users u LEFT JOIN profiles p ON p.account_id = u.account_id
      WHERE lower(u.username) = lower(?)`
  )
    .bind(String(username || "").trim())
    .first();
  if (!r) return null;
  r.owner = isOwner(env, r.account_id, r.username);
  r.admin = !!r.is_admin || r.owner;
  return r;
}

async function findAccount(env, username) {
  const r = await env.DB.prepare("SELECT account_id FROM users WHERE lower(username) = lower(?)")
    .bind(String(username || "").trim())
    .first();
  return r ? r.account_id : null;
}

async function admin(req, env) {
  const u = await auth(req, env);
  if (!u) return unauth(req);
  if (!u.admin) return err(403, "Admins only");
  if (u.banned) return err(403, "You are banned");
  const b = await req.json().catch(() => ({}));

  switch (b.action) {
    case "set": {
      if (!SETTING_KEYS.has(b.key)) return err(400, "Unknown setting");
      const bad = validateSetting(b.key, b.value);
      if (bad) return err(400, bad);
      const v = typeof b.value === "string" ? b.value.trim() : b.value;
      if (v === null || v === undefined || v === "") await env.DB.prepare("DELETE FROM settings WHERE k = ?").bind(b.key).run();
      else await env.DB.prepare("INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(b.key, String(v)).run();
      return json({ ok: true });
    }
    case "exportLevel": {
      // every object of the level (for the .gmd export)
      const { results } = await env.DB.prepare("SELECT data FROM objects ORDER BY id").all();
      return json({ objects: results.map((r) => r.data) });
    }
    case "importLevel": {
      // admin level import (.gdlvl / .gmd parsed in the browser). Up to 95 objects per request; the objects that
      // do not pass the normal object checks (unknown id, outside the build area ...) are skipped and counted.
      const texts = b.texts;
      if (!Array.isArray(texts) || texts.length < 1 || texts.length > 95) return err(400, "Send 1 to 95 objects at a time");
      const st = await getSettings(env);
      const now = Date.now();
      const good = [];
      let skipped = 0;
      for (const text of texts) {
        if (typeof text !== "string" || text.length > 200) { skipped++; continue; }
        const props = text.split(";");
        if (validateObject(props, st, true)) { skipped++; continue; }
        good.push({ text, chunk: `${Math.floor(parseFloat(props[1]) / CHUNK)},${Math.floor(parseFloat(props[2]) / CHUNK)}` });
      }
      if (b.clear === true) {
        await env.DB.prepare("DELETE FROM objects").run();
        await env.DB.prepare("DELETE FROM changes").run();
      }
      let imported = 0;
      try {
        for (let i = 0; i < good.length; i += 19) { // 19 rows x 5 binds stays under D1's 100 parameters per statement
          const group = good.slice(i, i + 19);
          const binds = [];
          for (const item of group) binds.push(item.chunk, item.text, u.account_id, u.username, now);
          const res = await env.DB.prepare(
            `INSERT INTO objects(chunk,data,account_id,username,placed_at) VALUES ${group.map(() => "(?,?,?,?,?)").join(",")} RETURNING id, chunk, data`
          ).bind(...binds).run();
          const rows = res.results || [];
          imported += rows.length;
          await env.DB.batch(
            rows.flatMap((row) => [
              env.DB.prepare("INSERT INTO changes(chunk,key,kind,data,by,at) VALUES(?,?,'add',?,?,?)").bind(row.chunk, String(row.id), row.data, u.username, now),
              env.DB.prepare("INSERT INTO obj_history(kind,key,chunk,data,account_id,username,at) VALUES('place',?,?,?,?,?,?)").bind(String(row.id), row.chunk, row.data, u.account_id, u.username, now),
            ])
          );
        }
      } catch (e) {
        console.error("Level import failed", e);
        return err(500, "Database error");
      }
      return json({ ok: true, imported, skipped });
    }
    case "reloadAll": {
      // every open page notices the new id on its next state refresh and reloads (keeping its progress)
      await env.DB.prepare("INSERT INTO settings(k,v) VALUES('reloadId',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(String(Date.now())).run();
      return json({ ok: true });
    }
    case "broadcast": {
      const text = String(b.text ?? "").trim().slice(0, 300);
      if (!text) return err(400, "Message is empty");
      const stmt = "INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v";
      await env.DB.batch([
        env.DB.prepare(stmt).bind("globalMessage", text),
        env.DB.prepare(stmt).bind("globalMessageId", String(Date.now())),
      ]);
      return json({ ok: true });
    }
    case "clearBroadcast": {
      await env.DB.prepare("DELETE FROM settings WHERE k IN ('globalMessage','globalMessageId')").run();
      return json({ ok: true });
    }
    case "ban":
    case "unban": {
      const t = await findTarget(env, b.username);
      if (!t) return err(404, "User not found (they must have logged in once)");
      if (b.action === "ban") {
        if (t.account_id === u.account_id) return err(400, "You can't ban yourself");
        if (t.owner) return err(403, `${t.username} is an owner and can't be banned`);
      }
      if (t.admin && !u.owner) return err(403, "Only owners can ban or unban admins");
      await env.DB.prepare("UPDATE profiles SET banned = ? WHERE account_id = ?").bind(b.action === "ban" ? 1 : 0, t.account_id).run();
      return json({ ok: true });
    }
    case "color": {
      const id = await findAccount(env, b.username);
      if (!id) return err(404, "User not found");
      const c = String(b.color || "").trim().toLowerCase();
      const badColor = validateNameStyle(c);
      if (badColor) return err(400, badColor);
      await env.DB.prepare("UPDATE profiles SET display_color = ? WHERE account_id = ?").bind(c || null, id).run();
      return json({ ok: true });
    }
    case "badge": {
      await ensureBadges(env);
      // 0 = none, 1 moderator, 2 elder moderator, 3 leaderboard moderator, 4 rate advisor
      const id = await findAccount(env, b.username);
      if (!id) return err(404, "User not found");
      const n = Math.floor(+b.badge);
      if (!Number.isInteger(n) || n < 0 || n > 4) return err(400, "Invalid badge");
      if (n === 0) await env.DB.prepare("DELETE FROM badges WHERE account_id = ?").bind(id).run();
      else await env.DB.prepare("INSERT INTO badges (account_id, badge) VALUES (?, ?) ON CONFLICT(account_id) DO UPDATE SET badge = excluded.badge").bind(id, n).run();
      return json({ ok: true });
    }
    case "userTimer": {
      const id = await findAccount(env, b.username);
      if (!id) return err(404, "User not found");
      // empty = default (NULL). The personal place timer may be 0 (no cooldown); the delete timer keeps "0 = default".
      const n = (x, zeroOk) => {
        if (x === "" || x == null) return null;
        const v = Math.floor(+x);
        if (!Number.isFinite(v) || v < 0) return null;
        return v === 0 && !zeroOk ? null : Math.min(v, 604800);
      };
      await env.DB.prepare("UPDATE profiles SET place_timer = ?, delete_timer = ? WHERE account_id = ?")
        .bind(n(b.placeTimer, true), n(b.deleteTimer, false), id)
        .run();
      return json({ ok: true });
    }
    case "makeAdmin":
    case "removeAdmin": {
      if (!u.owner) return err(403, "Only owners can add or remove admins");
      const t = await findTarget(env, b.username);
      if (!t) return err(404, "User not found");
      if (t.owner) return err(400, `${t.username} is an owner (ADMIN_USERS in wrangler.jsonc) and always stays admin`);
      if (b.action === "removeAdmin" && t.account_id === u.account_id) return err(400, "You can't remove your own admin rights");
      await env.DB.prepare("UPDATE profiles SET is_admin = ? WHERE account_id = ?").bind(b.action === "makeAdmin" ? 1 : 0, t.account_id).run();
      return json({ ok: true });
    }
    default:
      return err(400, "Unknown action");
  }
}

// ---------- router ----------
export default {
  async fetch(req, env, ctx) {
    return withSecurityHeaders(await handle(req, env, ctx), req);
  },
};

const MAX_BODY = 64 * 1024;

async function handle(req, env, ctx) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    try {
      const p = url.pathname;
      const post = req.method === "POST";
      if (post && !sameOrigin(req)) return err(403, "Cross-site request blocked");
      if (post) {
        // the biggest legitimate request (100 objects) is about 25 KB: refuse anything much larger before parsing it
        const declared = +(req.headers.get("content-length") || 0);
        if (declared > MAX_BODY) return err(413, "Request too large");
        const text = await req.text();
        if (text.length > MAX_BODY) return err(413, "Request too large");
        req = new Request(req.url, { method: "POST", headers: req.headers, body: text });
      }
      if (p === "/api/state") return await state(req, env);
      if (p === "/api/chunk") return await chunk(url, env);
      if (p === "/api/changes") return await changes(url, env);
      if (p === "/api/placed") return await placedBy(url, env);
      if (p === "/api/color") return await userColor(url, env);
      if (p === "/api/login" && post) return await login(req, env);
      if (p === "/api/logout" && post) return await logout(req, env);
      if (p === "/api/place" && post) return await place(req, env, ctx);
      if (p === "/api/place-batch" && post) return await placeBatch(req, env, ctx);
      if (p === "/api/delete" && post) return await remove(req, env, ctx);
      if (p === "/api/delete-batch" && post) return await removeBatch(req, env, ctx);
      if (p === "/api/update-batch" && post) return await updateBatch(req, env, ctx);
      if (p === "/api/admin" && post) {
        const res = await admin(req, env);
        settingsCache.at = 0; // an admin may have changed a setting: re-read it on the next request of this instance
        return res;
      }
      return err(404, "Not found");
    } catch (e) {
      console.error(e);
      return err(500, "Something went wrong, please try again", e && e.message ? e.message : e);
    }
}
