---
name: bootstrap-project-instructions
description: Create AGENTS.md and a CLAUDE.md import for a project from its actual files and commands. Use when the user asks to set up, initialize, or bootstrap AI instructions for a repository that has none.
---

# Bootstrap project instructions

Create short, verified project instructions. Do not overwrite existing `AGENTS.md` or `CLAUDE.md`; if either exists, propose targeted additions instead.

## Gather facts

- Inspect the project root, manifests (such as `package.json`, `pyproject.toml`, `Makefile`), CI configuration, and README. Record only what these files show.
- Identify the exact install, develop, single-test, and verify (test, lint, type-check, build) commands. Run a cheap one when practical to confirm it works; otherwise say it was not run.
- Note conventions that are not obvious from the code: module boundaries, generated files and how to regenerate them, required runtime versions and env var names (never values).
- Note paths agents must not edit, such as secrets, vendored code, or applied migrations.

## Write the files

- `AGENTS.md` sections: Project (purpose, stack, environment), Commands, Architecture and conventions, Boundaries, Verification (commands to run before handing off, plus CI-only checks), References. Omit any section with nothing verified to say. Do not use placeholders.
- Keep it short. Do not restate what the code or README already makes obvious, and do not copy personal global preferences into the project.
- `CLAUDE.md` contains only `@AGENTS.md` so both Codex and Claude Code share one source.

## Finish

Summarize what was written, which commands were verified versus only read from config, and anything the user must confirm.
