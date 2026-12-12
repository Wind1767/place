---
name: project-status
description: Inspect the repository and produce a verified project status report from source, Git and task files.
---

# Project status

1. Read `CLAUDE.md` and all task tracking files.
2. Inspect `git status --short` and the current branch.
3. Verify task claims against source or tests when practical.
4. Inspect package scripts and identify available checks.
5. Do not make code changes.

Report:
- Current branch and uncommitted changes.
- Work in progress.
- Completed work that is actually verifiable.
- Open bugs and blockers.
- Areas with stale or missing documentation.
- Recommended next task, with reason.

Do not invent a percentage-complete estimate.
