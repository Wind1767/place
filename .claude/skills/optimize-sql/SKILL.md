---
name: optimize-sql
description: Optimize Cloudflare D1 (SQLite) queries, indexes and schema. Use when queries are slow, rows_read or D1 cost is high, when writing or reviewing SQL, adding indexes or migrations, or when asked about "SQL", "database", "truy vấn chậm", "tối ưu database".
---

# SQL optimization (D1)

D1 is SQLite and bills by rows read and written, not rows returned. Do not apply MySQL or PostgreSQL syntax without checking.

## Workflow
1. Read the schema, migrations and every caller of the query.
2. Find the costly queries: `meta.rows_read` on results, or `npx wrangler d1 insights <database> --sort-by=reads --time-period=7d` (reads account analytics, ask first).
3. Run `EXPLAIN QUERY PLAN` on a local database.
4. Fix the query first, then add an index if the plan still shows `SCAN`.
5. Add indexes through a new migration, run `PRAGMA optimize`, and compare the plan and `rows_read` again.

Read `references/d1-patterns.md` when choosing an index or rewriting a query.

## Rules
- Test locally. Never add `--remote` or change production data without explicit approval.
- Never edit a migration that has already been applied; add a new one.
- Results must stay identical after a rewrite, including order and `NULL` handling.
- Every index costs storage and extra writes. Add only those a real query uses.

## Report
Query, plan before and after, rows read before and after, migration added, rollback step.
