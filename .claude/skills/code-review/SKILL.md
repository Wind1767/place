---
name: code-review
description: Review current changes for bugs, regressions, security and maintainability without editing.
---

# Code review

1. Inspect `git status` and `git diff`.
2. Read surrounding code and callers for each changed area.
3. Check error handling, edge cases, validation and compatibility.
4. For API/database changes, inspect both client and server use.
5. For editor changes, consider large levels, coordinate boundaries, rendering and synchronization.
6. Report findings by severity with file and line references.

Do not modify code. If there are no findings, say so and mention review scope and checks not performed.
