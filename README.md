![gd/place Logo](https://github.com/itzhunggisagoner/GDPlace/raw/refs/heads/main/public/logo.png)

# GD Place

A collaborative **Geometry Dash level editor**: everyone places and deletes GD objects
on one huge shared level, with a cooldown between actions. You log in with your **Geometry Dash account** (**the password will never be stored**).

Based on [PlaceGD/gd-place-2022](https://github.com/PlaceGD/gd-place-2022) (MIT, © Spu7Nix, FlowVix, DexterHill0, GDColon).

## Credits

- **[PlaceGD/gd-place-2022](https://github.com/PlaceGD/gd-place-2022)** (MIT, © Spu7Nix, FlowVix, DexterHill0, GDColon): the original GD Place this project is based on.
- **[Web Dashers](https://github.com/web-dashers/web-dashers.github.io)** ([web-dashers.github.io](https://web-dashers.github.io/)): the extra editor objects and their hitbox sizes in this fork (136 blocks, 51 hazards and 1310 decoration objects) come from the Web Dashers editor (`assets/scripts/game/allObjects.js` and the `GJ_GameSheet*` sprite sheets). Thanks to the Web Dashers team and contributors.
- **Playtest**: our own platformer in `src/editor/playtestRun.ts`; it only uses the hitbox sizes taken from Web Dashers.
- *Geometry Dash* and all of its art belong to **RobTop Games**. This is a fan project and is not affiliated with RobTop.

Objects imported from Web Dashers are marked `"source": "web-dashers"` in `src/objects.json` and load on demand
(the preloader skips them). Their hitbox offsets are all `0`, so some spikes may need fine tuning.
`scripts/import-webdashers-objects.py` re-creates the import.
Start Pos options (gamemode and speed, keys `M` and `Shift+M`, admin only) follow the Web Dashers Start Position popup.
The **Copy / Duplicate** tool in the Edit tab (key `C`) is inspired by the Web Dashers editor's duplicate action, and the **HSV colour picker + hex field** in the Colors tab is ported from the Web Dashers colour picker.

## Playtest

The play button in the left column of corner buttons starts a platformer **right inside the editor** (`src/editor/playtestRun.ts`, our own
code: simple cube physics using `src/hitboxes.json`, nothing is borrowed from Web Dashers at runtime). It starts at the left edge
of your screen. Press the same button again to pause / resume; the button next to it ends the playtest (Esc also does).
Controls: **A / D** or the **arrow keys** move, **W / Up / Space** or a click / tap anywhere jumps. Touch screens also show two move buttons.
Gamemode portals switch between cube, ship, ball, UFO, robot and spider (hold to fly the ship; tap to flip the ball, hop the UFO, or teleport the spider; hold to charge the robot jump). Gravity portals, size portals (mini), pads (yellow, pink, red, blue = flips gravity) and rings (yellow, pink, red, blue, green, black, dash) work too. Physics is ported from Web Dashers' `player.js` (gravity and jump speed per speed portal, ship thrust and limits, UFO hop, ball, robot hold-jump, pad and ring strengths per gamemode; jump height about 2 blocks). The code is rewritten in TypeScript, nothing from Web Dashers runs at runtime. Teleport portals (747 enter, 749 exit; admin only) move you to the nearest exit ahead. Wave (660) and swing (1933) portals work too: hold to go up at 45 degrees (wave), tap to flip gravity (swing), with their sprites and physics from Web Dashers. Hazards send you back to the start; yellow / pink / red pads and rings are supported. Colour triggers (899, admin only): the trigger's main colour fades the background or ground (M / Shift+M pick the target and fade time) when the player passes them. Group id (any object, keys G / Shift+G) with Move (901) and Toggle (1049) triggers (admin only; T / Shift+T pick the target group, M / Shift+M the direction, distance and time) move or hide a whole group during the playtest. Alpha trigger (1007, admin only) fades a group's opacity. Text object (914): pick it, click the map, then type the text in the Triggers tab (up to 40 characters; the colour tab tints it). Timeline popup (Triggers tab): lists the Start Pos, End trigger and every trigger of the loaded part of the level from left to right with what each does and when the player reaches it at normal speed; click a row to jump the camera there. Level settings popup (admins, Triggers tab): level name (used for exports), the gamemode and speed the playtest starts with when there is no Start Pos, and the build area size. Editor layers 0-5 (Layers tab): new objects go on the layer you choose, and View fades every other layer so you can work on one at a time (editor only, the playtest ignores it). Pulse trigger (1006, admin only; M / Shift+M pick colour and fade-out time) flashes a group in a colour. Spawn trigger (1268, admin only; M picks the delay) runs the triggers that belong to its target group: a trigger whose own group is targeted by a spawn trigger no longer fires by position.

Notes: the playtest uses the objects the editor has loaded (staged objects are not included). Triggers and groups do not exist yet.

## Playtest controls, hitboxes and level import / export

- **Playtest** is a platformer: `A` / `D` or the arrow keys move, `Space` / `Up` / `W` / a click jumps. On a phone use the on-screen buttons (the arrow button is `PBtn_Move_001`, the jump button `PBtn_Jump_001`). The music button (`GJ_playMusicBtn_001`) turns the level music on and off.
- **Show hitboxes** (Settings, Game view) draws the hitbox of hazards (red), solid blocks (blue), pads and rings (yellow). The sizes come from the Web Dashers object table; `scripts/gen-hitboxes.mjs` rebuilds `src/hitboxes.json`. Slopes use their bounding box.
- **Admin import / export** (Admin panel): `Import .gdlvl / .gmd` reads a Geometry Dash level file, `Export .gdlvl` and `Export .gmd` write the whole level. On import unknown objects, objects outside the build area and invalid values are skipped, and "Replace the current level" deletes everything first. `.gdlvl` is the `.gmd` XML gzip-compressed and base64url-encoded.

## Run it

```bash
npm install
npm run db:create     # once, copy the printed database_id into wrangler.jsonc
npm run db:local      # create the tables in the local D1
npm run build
npm run dev:api       # worker + local D1 -> http://localhost:8787
npm run dev           # (second terminal) vite -> http://localhost:8080
```

Deploy:

```bash
npm run db:remote     # create the tables on the real D1 (safe to re-run)
npm run deploy
```

## Forking? Change these first

| What | Where |
|---|---|
| **Owners / admins** (GD usernames, comma separated, not case sensitive; or `id:12345` with the GD account id, which is safer because a name can change hands). Currently set to `id:35716412` | `wrangler.jsonc` → `vars.ADMIN_USERS` |
| Your D1 database (name and id) | `wrangler.jsonc` → `d1_databases`, and the `db:*` scripts in `package.json` |
| Worker name (decides your `*.workers.dev` address) | `wrangler.jsonc` → `name` |
| Default cooldowns and object limit | `wrangler.jsonc` → `vars.PLACE_TIMER`, `DELETE_TIMER`, `CHUNK_OBJECT_LIMIT` (admins can also change them live in the Admin panel) |
| GD server or proxy (use a proxy if GD blocks Cloudflare IPs) | `wrangler.jsonc` → `vars.GD_SERVER`, secret `GD_PROXY_TOKEN` (`npx wrangler secret put GD_PROXY_TOKEN`) |
| **Virtual admin account**: log in as `admin` with a password that is not a Geometry Dash account (works even when GD blocks the server). 12 to 40 characters; shorter or missing turns it off | secret `ADMIN_PW` (`npx wrangler secret put ADMIN_PW`) |
| Login rate limit | `wrangler.jsonc` → `ratelimits` (`LOGIN_LIMITER`, 10 tries per minute per IP) |
| Site title and link preview | `index.html` (`<title>` and `og:*` tags) |
| Logo and favicon | `logo.svg`, `public/favicon.png` |
| Gold text gradient colours | `src/global.css` → `--gd-gold-top`, `--gd-gold-bottom` |
| UI size on phones | `src/global.css` → `--ui-zoom` |
| Popup / notification look | `src/ui/NotificationHost.svelte` |
| Button sprites (green, purple, red) | `public/ui/*Button.png`, `src/ui/GDButton.svelte` |
| Security headers / CSP | `worker/index.js` → `CSP` constant |
| Credits | `LICENSE` and the section above: keep the original authors |

## Admin

There are two kinds of admin:

- **Owners** are the names in `ADMIN_USERS`. They are always admins and can't be banned or demoted from the panel
  (to remove an owner, delete the name from `wrangler.jsonc` and redeploy). Only owners can add or remove other admins.
- **Admins** are added by an owner in the Admin panel. They can ban normal users, change settings and send messages,
  but can't ban admins or owners.

Nobody can ban themselves or remove their own admin rights. Banned admins lose their powers.

After logging in, admins see an **Admin** button in the top-left corner. It can:

- change the cooldowns, object limit, stream link and turn editing on or off (applied immediately)
- ban / unban, set a name colour, set personal timers for a user
- send a **global message**: shown to everyone as a normal notification, once per message

The stream link (a Twitch/YouTube link) is shown at the top of the editor. It must start with `https://`.

## Security notes

- Passwords are only forwarded to the Geometry Dash servers over HTTPS and never stored. Sessions are random tokens, stored hashed, `HttpOnly`, max 10 per account.
- Login is rate limited (Cloudflare `LOGIN_LIMITER`, plus a built-in limiter if the binding is missing).
- Every API request is checked for same-origin (`Origin` and `Sec-Fetch-Site`), bodies above 64 KB are refused, and every object is validated field by field on the server.
- Cooldowns are enforced on the server; a timer of 5 s or less no longer gets a free 5 s grace.
- The virtual `admin` account (secret `ADMIN_PW`) is always an owner and has the reserved account id -1. While `ADMIN_PW` is set, the name `admin` never goes to Geometry Dash. Keep the password long and private, and remove the secret (`npx wrangler secret delete ADMIN_PW`) if you do not need it.
- Prefer `id:<account id>` in `ADMIN_USERS`: a GD name can be renamed and re-used by somebody else.

## Tests

```bash
node --no-warnings tests/worker.test.mjs
```

Needs Node 22.5+ and no extra packages. It runs the worker against an in-memory SQLite database
and a fake GD server (nothing real is contacted) and checks permissions, input validation, sessions and rate limiting.

## Project structure

```
worker/index.js     API + GD login + game rules + admin + security headers
schema.sql          D1 tables
tests/              worker tests
src/backend/        API client (state, auth, database)
src/admin/          Admin panel
src/editor/playtest.ts + src/ui/Playtest.svelte   playtest button, level export and player
scripts/            playtest build script and the import script
src/ui/             shared UI: GDText, GDButton, FramePanel, NotificationHost, animations...
src/                editor, settings, login popup
public/             images, fonts, sounds
```

## License

MIT, see `LICENSE`.
