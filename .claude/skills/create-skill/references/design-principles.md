# Claude Skills guidance

This kit uses Claude Code's native `.claude/skills/<skill-name>/SKILL.md` structure.

Design principles adopted from Anthropic's public guidance:
- Keep always-on `CLAUDE.md` concise and reserve procedural workflows for Skills.
- Use a short YAML frontmatter `name` and `description` so Claude can identify when a Skill applies.
- Use progressive disclosure: load detailed procedures only when the Skill is invoked.
- Keep skills focused, composable, and easy to maintain.
- Put stable project-wide conventions in `CLAUDE.md` or `.claude/rules/`; put repeatable procedures in Skills.
- Use read-only subagents for architecture and review tasks where possible.

References:
- https://code.claude.com/docs/en/skills
- https://code.claude.com/docs/en/memory
- https://www.anthropic.com/research/claude-code-best-practices
- https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices

This document is guidance, not a substitute for checking the current Claude Code documentation.
