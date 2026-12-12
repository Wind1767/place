# GD Place — Claude Code Project Guide

## Project identity
GD Place is a collaborative Geometry Dash-style level editor. The repository has previously been described as using Svelte, Vite, PixiJS, Cloudflare Workers and D1. **Verify the current repository before relying on these assumptions.**

## First actions in every session
1. Read this file.
2. Read `.claude/docs/PROJECT_OVERVIEW.md` and the relevant architecture documents.
3. Inspect the actual files involved before proposing or making changes.
4. Check `git status` and preserve existing user changes.
5. For non-trivial work, use the `/plan-feature` skill before editing.

## Non-negotiable rules
- Treat the checked-out source code as the source of truth; docs may be stale.
- Do not invent files, functions, routes, bindings, database columns, or project behavior.
- Do not rewrite or reorganize unrelated code.
- Do not delete, rename, or move files unless the task explicitly requires it.
- Do not change public API contracts, database schema, authentication, permissions, cooldowns, placement/deletion rules, or synchronization behavior without explaining the impact first.
- Preserve existing coding style and conventions.
- Keep changes small, focused, and reversible.
- Never claim a task is complete unless the relevant checks were actually run. State checks that could not be run.
- Never expose secrets, tokens, private keys, session cookies, or production data. Do not copy secrets into docs.
- Do not deploy, run destructive database commands, or modify production resources without explicit approval.

## Mandatory code style
- Do not add comments, explanatory comments, TODO comments, or docstrings unless the user explicitly asks for them or a comment is essential to preserve a required legal/license notice. Do not remove existing comments unless asked or they are demonstrably obsolete and their removal is approved.
- Use TAB characters for indentation in HTML, CSS, JavaScript, TypeScript, JSON-like project files and other text formats where indentation is applicable. Do not use spaces for indentation. Do not reformat unrelated files wholesale.
- Use descriptive names that clearly communicate purpose; avoid vague names such as `data`, `value`, `temp`, `foo`, or single-letter names except conventional loop indexes.
- Use PascalCase for function and variable names: `LoadUserProfile`, `CurrentLevel`, `PlaceObject`. Keep framework-required names, browser APIs, external API fields, database columns, event names, CSS conventions, file names and existing public contracts unchanged when PascalCase would break compatibility.
- Constants may use the existing project convention; do not introduce a competing naming style. If no convention exists, use PascalCase for identifiers as requested, and use uppercase only for established constants where the codebase already does so.
- Keep files and modules separated by responsibility. Put code in the existing appropriate module; do not create duplicate managers, utilities, services or parallel folder structures.
- Keep the project structure clear and shallow. Before creating a file or directory, search for an existing suitable location and reuse it.
- Assets originating from a fork must be integrated into the project's existing shared asset directory/structure. Do not create a separate fork-specific asset directory or preserve fork-specific folder nesting. Before merging, inspect paths and filename collisions; preserve required relative references and update all affected references. Never overwrite a conflicting asset silently.
- Follow the actual formatter/linter configuration and existing framework conventions where they conflict with these preferences. If a requested naming or formatting rule would break a public interface or tool requirement, explain the conflict and preserve compatibility.

## Skills for specialised work
- `security-audit`: auth, permissions, input, secrets and abuse.
- `optimize-project`: load time, rendering, memory, requests and cleanup.
- `optimize-sql`: D1 queries, indexes and migrations.
- `api-design`: Worker routes and client callers.

UI work follows `.claude/rules/ui.md`.

## GD Place areas requiring extra care
Before changing these areas, trace the full flow across client, API and persistence:
- Geometry Dash authentication and session lifecycle.
- Object placement, batch placement, deletion and validation.
- Object IDs and object metadata/assets.
- Level coordinates, chunks, rendering, camera and zoom.
- Change logs, sequence IDs, polling and synchronization.
- Cooldowns, rate limits, admin permissions and bans.
- D1 schema, migrations, indexes and data compatibility.

Never assume a client-side check is sufficient for security. Validate sensitive operations on the server.

## Required workflow
### Small changes
1. Inspect relevant code and callers.
2. State a short implementation plan.
3. Make the smallest safe change.
4. Run focused checks.
5. Summarize files changed, behavior changed, checks and remaining risks.

### Medium/large changes
1. Explore the repository and map dependencies.
2. Write a plan with files likely to change and risks.
3. Wait for approval before broad or irreversible changes.
4. Implement in small stages.
5. Test each stage.
6. Update relevant docs and task files.
7. Provide a handoff summary.

## Documentation and task tracking
- Keep `.claude/docs/` factual and based on inspected code.
- Mark unknown information as `TODO: verify`; never guess.
- Use `.claude/tasks/TODO.md`, `.claude/tasks/IN_PROGRESS.md`, `.claude/tasks/COMPLETED.md` and `.claude/tasks/BUGS.md`.
- Only move a task to completed after verification.
- Keep `.claude/tasks/SESSION_HANDOFF.md` concise and current when ending substantial work.

## Git safety
- Do not run `git reset --hard`, `git clean`, force-push, or rewrite history unless explicitly requested.
- Do not commit unless asked.
- Before editing, inspect `git status --short`.
- Do not overwrite user changes.

## Response format
For completed work, report:
- Summary
- Files changed
- Important implementation details
- Checks run and results
- Risks / follow-up tasks

Be direct. Do not claim to have inspected code that you have not opened.
