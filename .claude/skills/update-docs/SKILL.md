---
name: update-docs
description: Update project documentation and task tracking based only on verified source changes.
---

# Documentation update

1. Inspect the actual implementation and current diff.
2. Update only documents affected by the change.
3. Keep architecture/API/database docs aligned with code.
4. Update changelog using concise user-visible behavior.
5. Update task files; only mark completed when checks pass.
6. Mark unknown details as `TODO: verify`.

Do not duplicate source code in documentation or document assumptions as facts.
