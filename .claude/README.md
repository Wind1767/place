# Claude Code kit for GD Place

## Install
Copy the `.claude` folder into the root of your `place` repository. Merge if one already exists and review conflicts. `CLAUDE.md` is read from `.claude/CLAUDE.md`; if the repository root also has a `CLAUDE.md`, both load, so merge them.

## Code conventions added
- No unsolicited comments or docstrings.
- TAB indentation rather than spaces.
- Descriptive PascalCase function and variable names, except where compatibility or existing framework conventions require exact names.
- Clear separation of modules and responsibilities.
- Fork-derived assets are merged into the existing shared asset structure; no fork-specific asset folder is created.
- Asset collisions and path references must be checked before moving anything.

These conventions are also in `.claude/rules/code-style.md` and the `/code-style` skill.

## Included
- `CLAUDE.md`: persistent project instructions.
- `.claude/agents/`: read-only specialist agents.
- `.claude/skills/`: repeatable workflows.
- `.claude/settings.json`: conservative permission defaults, deny and ask rules.
- `.claude/rules/`: code style and UI rules.
- `.claude/docs/`: project documentation templates.
- `.claude/tasks/`: lightweight task tracking.

## Suggested commands in Claude Code
- `/project-status` — inspect project state.
- `/plan-feature` — plan a feature without editing.
- `/bug-fix` — investigate and fix a bug.
- `/code-review` — review current changes.
- `/release-check` — run a pre-release checklist; does not deploy.
- `/update-docs` — align docs and task files with verified changes.
- `/security-audit` — find and report security problems.
- `/optimize-project` — measure and improve performance.
- `/optimize-sql` — improve D1 queries and indexes.
- `/api-design` — add or review API routes.
- `/create-skill` — create or update a skill.

## First run
Ask Claude:

"Read CLAUDE.md. Inspect the repository in read-only mode. Verify the project structure, package scripts, frontend entry points, Worker routes, database schema, tests and deployment config. Fill in the docs templates using only verified facts. Do not modify application source code. Report uncertainties and proposed next steps."

## Important
This kit is a starting scaffold, not a completed audit of the repository. The docs deliberately contain TODO markers where the actual source must be inspected.
