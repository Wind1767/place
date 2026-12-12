---
description: Mandatory formatting, naming, comments, and project organization rules
---

# Code style rules

- Do not add comments, docstrings, or TODO comments unless explicitly requested. Preserve existing comments by default.
- Indent with literal TAB characters, not spaces. Apply to HTML/CSS/JS/TS and other applicable source formats. Do not reformat unrelated files.
- Name functions and variables descriptively so their purpose is obvious.
- Use PascalCase for function and variable identifiers (`LoadLevel`, `CurrentPlayer`, `SelectedObject`) unless an existing framework, external contract, database schema, event/API name, or established repository convention requires another exact form.
- Avoid unclear abbreviations and generic names. Prefer `SelectedObjectId` over `id`, `PlayerSession` over `data`, where practical.
- Keep modules separated by responsibility and reuse existing project directories.
- Do not create duplicate folders or parallel asset roots.
- Merge assets from fork-derived folders into the existing shared asset directory. Do not create a fork-named/fork-specific directory. Check collisions and references before moving; never silently overwrite.
- Follow repository formatter/linter configuration when it is required for valid output, but do not let an automatic formatter rewrite unrelated files.
