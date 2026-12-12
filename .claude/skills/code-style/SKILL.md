---
name: code-style
description: Apply GD Place's naming, indentation, comment, modularity and shared-asset conventions when creating, editing, reviewing or reorganizing code.
---

# GD Place code style

Before editing, inspect nearby files and project configuration to identify required framework conventions.

## Comments
- Do not add comments, docstrings, explanatory notes, or TODO comments unless the user explicitly requests them.
- Preserve existing comments. Do not remove or rewrite them as part of unrelated work.
- Required license notices and tool directives are exceptions.

## Indentation
- Use literal TAB characters for indentation, not spaces.
- Apply this to HTML, CSS, JavaScript, TypeScript and other applicable text files.
- Do not reformat unrelated code or entire files just to change indentation.
- If a formatter is configured with incompatible rules, report the conflict and avoid creating noisy diffs.

## Naming
- Use PascalCase for function and variable names, e.g. `LoadPlayerData`, `CurrentLevel`, `SelectedObjectId`.
- Names must clearly express purpose and meaning.
- Avoid vague names (`data`, `value`, `temp`, `result`) when a more precise name is practical.
- Preserve names required by frameworks, browser APIs, external APIs, database columns, serialized data, CSS selectors, event contracts and existing public interfaces.
- Follow existing naming conventions for constants and types where required for consistency.

## Project organization
- Keep each module focused on one responsibility.
- Reuse existing modules and directories when appropriate.
- Do not create duplicate services, managers, helpers, asset roots or nested folders without a demonstrated need.
- Keep the structure clear and easy to navigate.

## Fork-derived assets
- Put fork-derived assets into the existing shared asset directory/structure.
- Do not create a separate folder named after the fork, source repository, or fork-specific category.
- Flatten/merge source folders into the shared structure only when filenames and relative paths remain unambiguous.
- Before moving assets, search all references and inspect filename collisions.
- If two assets conflict, stop and report both paths; do not overwrite or rename silently.
- Update every affected import/reference when paths change, then run relevant build/tests.

## Review checklist
- No unrequested comments were added.
- Indentation uses tabs in changed applicable files.
- Function and variable names are descriptive and PascalCase unless compatibility requires otherwise.
- No unnecessary directories or duplicate modules were introduced.
- Fork assets were merged into the shared asset structure safely.
- Diff contains no unrelated formatting churn.
