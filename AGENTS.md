# agent-skills

Public repo of agent skills for Claude Code, Codex, GitHub Copilot, and Antigravity. Anything committed here is public.

## Layout

- `skills/<name>/SKILL.md`: one folder per skill, flat. YAML frontmatter with `name` (same as the folder) and `description`.
- `upstream.json`: source repo, path, and pinned commit for every skill copied from upstream.
- `ATTRIBUTION.md`: credits and upstream license text. Says which skills are original to this repo.
- `scripts/`: zero-dependency Node 22+ scripts (`.mjs`). Tests sit next to them as `*.test.mjs`.

## Rules

- Copied skills stay identical to upstream. Never edit them by hand. Run `node scripts/update.mjs` to refresh them, and review the diff.
- A new copied skill also needs every upstream skill it calls, an `upstream.json` entry, and a row in `ATTRIBUTION.md`.
- Original skills must not mention personal setups: no absolute user paths, private repos, names, or emails.
- Scripts must run on macOS, Linux, and Windows. Use `node:path` and `node:os`, never hard-coded separators or shell commands.
- Install and uninstall only touch folders that hold the `.agent-skills` marker file. Folder targets per tool live in `TOOLS` in `scripts/lib.mjs`.

## Commands

- Tests: `node --test`
- Private-strings check: `node scripts/check-private.mjs`
- Turn on the local pre-push hook once per clone: `git config core.hooksPath .githooks`. It also checks the words listed in a git-ignored `.private-strings` file (one per line), if you create one.

## Git

- Conventional Commits: `type(scope): short description`.
- Name branches `<type>/<short-slug>` with a Conventional Commits type, for example `docs/fix-links`. Never start one with `claude/` or another tool name, also in a cloud session that suggests one.
- Work on a branch and open a PR. CI must pass on Ubuntu, macOS, and Windows.
