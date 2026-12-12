---
name: api-design
description: Design, add, change or review HTTP API routes in the Cloudflare Worker and their client callers. Use for any endpoint, request or response shape, status code, validation, pagination, rate limit or polling work ("API", "endpoint", "route", "thêm API").
---

# API design

## Workflow
1. Read the router, a similar existing route and its client caller. Follow their conventions.
2. Define method, path, auth, request, response, errors and limits before coding.
3. Implement the handler and the client call together.
4. Test success, invalid input, unauthenticated, forbidden, rate limited and repeated requests.
5. Update `.claude/docs/API_REFERENCE.md`.

## Handler order
1. Method and path.
2. Body size and content type.
3. Authentication.
4. Authorization and ban status.
5. Rate limit or cooldown.
6. Input validation.
7. Database work.
8. Response.

## Conventions
Existing project conventions win. Use these only where none exist.
- `GET` never changes data.
- Status codes: 200, 201, 204, 400, 401, 403, 404, 409, 413, 429, 500.
- One error shape: `{ "error": { "code": "cooldown", "message": "..." } }`.
- Lists have a maximum `limit` and a cursor.
- Writes that clients may retry are idempotent.
- Return only fields the client needs.

## Rate limiting
The Workers rate limiting binding counts per Cloudflare location and is approximate, with a period of 10 or 60 seconds. Use it against floods. Enforce game cooldowns and quotas atomically in D1 (see `security-audit`).

## Compatibility
Do not rename or remove fields, or change status codes or meaning, without listing affected callers and getting approval.
