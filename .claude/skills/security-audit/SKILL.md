---
name: security-audit
description: Audit and harden security of the Cloudflare Worker, D1 and Svelte code. Use when asked about security, vulnerabilities, auth, sessions, permissions, XSS, SQL injection, CORS, secrets or abuse ("bảo mật", "lỗ hổng", "bị hack", "spam"), and before shipping changes to auth, admin or placement routes.
---

# Security audit

Audit only this repository. Never probe or load-test the live site without explicit approval. Report first; edit only when asked to fix.

## Workflow
1. Set the scope: whole project, one route, or the current diff.
2. List every Worker route with its method, required auth and database writes.
3. Trace each privileged or writing route from client input to D1.
4. Check the list below against actual code.
5. Report findings, then wait for approval before fixing.

For a read-only second pass, use the `security-reviewer` agent.

## Checklist
- **Sessions:** tokens come from `crypto.getRandomValues` or `crypto.randomUUID`, expire, can be revoked, and are stored hashed. Cookies use `HttpOnly`, `Secure`, `SameSite`.
- **GD credentials:** passwords and GJP values are never logged, returned or stored beyond what verification needs.
- **Authorization:** every route checks identity, role and ban status on the server. User IDs come from the session, never from the request body.
- **Object access:** editing or deleting by ID also checks ownership or permission.
- **Input:** type, range, length, batch size and body size are validated. `NaN`, `Infinity`, negative and huge coordinates are rejected.
- **SQL:** values go through `.bind()`. Dynamic table, column or sort names come from an allow-list.
- **Cooldowns:** enforced atomically in the database, so parallel requests cannot both pass.
- **XSS:** no `{@html}`, `innerHTML` or `eval` with user-controlled text.
- **CSRF and CORS:** state-changing routes reject foreign origins. Credentialed requests never use a wildcard origin.
- **Headers:** CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`.
- **Secrets:** stored with `wrangler secret`, absent from source, config, client bundle, logs and Git history. `.dev.vars` and `.env` are ignored by Git.
- **Errors:** responses expose no stack traces, SQL or internal IDs that are not needed.
- **Dependencies:** run `npm audit` and judge whether each finding is reachable.

## Atomic cooldown pattern
Column and table names are illustrative. Use the real schema.

```js
const Claim = await Env.DB
	.prepare("UPDATE users SET last_placed_at = ?1 WHERE id = ?2 AND last_placed_at <= ?3")
	.bind(Now, SessionUserId, Now - CooldownMs)
	.run()

if (Claim.meta.changes !== 1) {
	return Response.json({ error: "cooldown" }, { status: 429 })
}
```

## Report
For each finding: severity (critical, high, medium, low), file and line, attack scenario, impact, fix, and how to verify the fix. Separate confirmed vulnerabilities from hardening suggestions. List what was not checked.
