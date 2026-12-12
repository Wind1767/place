---
name: bug-fix
description: Investigate and fix a reported bug with a minimal, testable change.
---

# Bug-fix workflow

1. Reproduce or establish the failure from provided evidence.
2. Inspect relevant code, callers and recent diff.
3. Identify root cause; do not patch symptoms blindly.
4. Explain the root cause and minimal fix before broad changes.
5. Add or update a regression test when practical.
6. Make the smallest focused change.
7. Run relevant tests and report exact results.
8. Update `.claude/tasks/BUGS.md` and task status if appropriate.

Do not silently change expected product behavior to make a test pass.
