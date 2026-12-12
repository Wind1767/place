---
name: plan-feature
description: Explore and plan a feature or significant change without editing source files.
---

# Feature planning

Do not edit files during planning.

1. Restate the requested behavior and acceptance criteria.
2. Inspect the current implementation and all relevant callers.
3. Map frontend → API/Worker → database flow where applicable.
4. Identify files likely to change and files that must not change.
5. Check compatibility, permissions, edge cases and existing tests.
6. Break work into small ordered phases.
7. Define verification steps and rollback considerations.

Return:
- Understanding and assumptions.
- Current behavior (verified).
- Proposed design.
- File-by-file change plan.
- Risks and edge cases.
- Tests and acceptance criteria.
- Any question that blocks safe implementation.

Wait for user approval before implementing.
