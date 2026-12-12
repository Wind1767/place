---
name: release-check
description: Perform a pre-release checklist using repository scripts and configuration; do not deploy.
---

# Release check

Do not deploy or modify production.

1. Inspect package scripts and deployment configuration.
2. Check Git working tree and branch.
3. Run available lint, type-check, test and build commands that are safe.
4. Inspect migrations and compatibility implications if schema changed.
5. Check for accidental secrets, debug code and unintended files in the diff.
6. Report blockers and unresolved risks.

Never run production migrations or deployment commands unless explicitly asked and approved.
