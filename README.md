# agent-skills

A picked set of agent skills for Claude Code, Codex, GitHub Copilot, and Antigravity.

Most skills are copied unchanged from [Matt Pocock's skills](https://github.com/mattpocock/skills) and [pstack](https://github.com/cursor/plugins/tree/main/pstack) by poteto. Two are original. See [ATTRIBUTION.md](ATTRIBUTION.md) for credits and licenses.

## Skills

| From | Skills |
|---|---|
| Matt Pocock | `code-review`, `codebase-design`, `diagnosing-bugs`, `domain-modeling`, `git-guardrails-claude-code`, `grill-me`, `grill-with-docs`, `grilling`, `handoff`, `implement`, `implement-spec`, `pr`, `prototype`, `research`, `setup-matt-pocock-skills`, `setup-pre-commit`, `tdd`, `to-spec`, `to-tickets`, `triage`, `wizard` |
| pstack | `arena`, `blast-radius`, `correct`, `how`, `unslop`, `why` |
| Original | `bootstrap-project-instructions`, `project-audit` |

Each skill's `SKILL.md` says what it does and when to use it. For the full catalogs, go to the upstream repos.

## Install

You need [Node.js](https://nodejs.org) 22 or newer and Git. The same commands work on macOS, Linux, and Windows.

```bash
git clone https://github.com/1vannce/agent-skills.git
cd agent-skills
node scripts/install.mjs
```

That copies every skill into the folders each tool reads:

| Tool | Personal folder | Project folder (`--project`) |
|---|---|---|
| Claude Code | `~/.claude/skills` | `.claude/skills` |
| Codex | `~/.agents/skills` | `.agents/skills` |
| GitHub Copilot | `~/.agents/skills` | `.agents/skills` |
| Antigravity | `~/.gemini/config/skills` | `.agents/skills` |

Common options:

```bash
node scripts/install.mjs --skill grill-me,tdd      # only these, plus the skills they call
node scripts/install.mjs --tool claude,codex       # only these tools
node scripts/install.mjs --project --dir ../my-app # into a project instead of your home folder
node scripts/install.mjs --dry-run                 # show what would change
node scripts/install.mjs --list                    # list the skills
node scripts/install.mjs --help                    # every option
```

Install never overwrites a skill folder it did not create, so your own skills with the same name are safe. It marks the folders it creates with a `.agent-skills` file. It replaces those folders on every run, so copy a skill to a new name before you edit it.

Copilot reads both `.claude/skills` and `.agents/skills`, so it may list a skill twice when you install for Claude Code too. Use `--tool` to pick one folder if that bothers you.

### Update

```bash
git pull
node scripts/install.mjs
```

### Uninstall

```bash
node scripts/uninstall.mjs grill-me tdd   # remove these
node scripts/uninstall.mjs --prune        # remove skills this repo no longer has
node scripts/uninstall.mjs --all          # remove everything this repo installed
```

Add `--dry-run` to see the list first. Uninstall only removes folders that carry the `.agent-skills` marker.

### Paste instead of installing

For a tool that cannot load skill folders, print a skill's text and paste it into your instructions file (`AGENTS.md`, `GEMINI.md`, `.github/copilot-instructions.md`) or the tool's custom instructions:

```bash
node scripts/install.mjs --print grill-me   # one skill plus the skills it calls
node scripts/install.mjs --print all        # every skill
```

Only `SKILL.md` is printed. A few skills keep extra reference files next to it; open the folder if a skill mentions one.

### Other tools

Any tool that reads the [Agent Skills](https://agentskills.io) folder format can use these. Point it at the `skills/` folder, or copy the folders yourself.

## Known limits

- `arena` (used by `blast-radius`) was written for Cursor. It reads a Cursor rules file and pstack skills that are not copied here, so it works best inside Cursor with pstack installed.
- `setup-matt-pocock-skills` mentions `improve-codebase-architecture` and `wayfinder`, which are not copied here.
- Some skills call tools only some agents have, such as sub-agents or the GitHub CLI. They say so in their text.

## Maintaining

- `node scripts/update.mjs` refreshes the copied skills from upstream and bumps the pinned commits in `upstream.json`. It never commits. To add a skill, add it to `upstream.json` and run the script. A weekly GitHub Action runs it and opens a PR when upstream changed. The Action needs Settings > Actions > General > "Allow GitHub Actions to create and approve pull requests" turned on. It skips its branch once someone else pushes to it.
- `node --test` runs the tests. CI runs them on Ubuntu, macOS, and Windows.
- Rules for agents working in this repo are in [AGENTS.md](AGENTS.md).

## License

MIT for the original skills and scripts, see [LICENSE](LICENSE). Copied skills keep their upstream MIT licenses, see [ATTRIBUTION.md](ATTRIBUTION.md).
