# Full mode

A deep audit of a finished project. It replaces steps 2 to 7 of `SKILL.md`. Report first, change nothing until the user picks items.

## Setup

- **Scope.** Default to the whole repository. For a large repository (several packages, or roughly 500 or more source files), ask the user for the scope first and offer two or three options. Skip generated, vendor, and lockfile content (`node_modules`, `dist`, `build`, `.next`, `vendor`, minified files, generated clients, lockfiles). Read a lockfile only to check that a dependency is present.
- **Instructions.** Read `AGENTS.md`, `CLAUDE.md`, the README, and contributing notes, and follow them.
- **Safety.** Do not install tools, change config, run migrations, or hit production services. Ask before installing anything. Redact secrets in everything you show or write.
- **Report path.** Write the report to `.scratch/audit/<YYYY-MM-DD>.md` (add `-2`, `-3` if the file exists). Never write it into a tracked path. Tell the user once: add `.scratch/` to the project's `.gitignore` unless they want these files committed.

## Phases

Run (a) first, alone. Then run (b) to (f) as separate lenses, in parallel sub-agents when the tool has them (give each the inventory summary and its phase text, and start each with a fresh context window). Without sub-agents, run them one after another. Finish with (g) and the report.

### (a) Inventory

1. Detect the stack from manifests, config, and the file tree. List entry points, scripts, and the main user flows.
2. Run the project's own checks first, using the scripts it defines: build, lint, type check, tests. Record what passed, failed, or could not run, and why. Existing failures are findings.
3. Note the size of each area so the lenses can sample the riskiest code (auth, money, data writes, input handling) when the repository is large.

Done when the stack, scripts, and check results are written down.

### (b) Dead weight

Look for unused files, exports, and dependencies; thin pass-through wrappers; duplicated logic; abstractions with one use; and commented-out code.

- Use `knip`, `depcheck`, or an equivalent only if it is already installed or defined in the project. Otherwise search by hand. Ask before installing anything.
- **Confirm every "unused" claim** with a search for all references (including dynamic imports, config files, scripts, and tests) and with a build. Report an item as Confirmed only when both agree. Otherwise label it Likely.
- Apply the deletion test: if removing it would only move the complexity elsewhere, it is a real module, not dead weight.

### (c) Structure

Review folder layout, naming, mixed responsibilities, and config and env handling (where values are read, defaults, validation, `.env.example` against actual use). Use the `codebase-design` vocabulary (module, interface, depth, seam, adapter, leverage, locality): load that skill by name (`/codebase-design` in Claude Code, `$codebase-design` in Codex). If it is not installed, use plain terms and say so.

For each issue, say what is mixed or shallow and what a deeper shape would be. Do not propose a rewrite.

### (d) Bugs and security

Use the bug and security checks from section 4 of `SKILL.md`. Label each finding **Confirmed** (seen in a check, test, or run) or **Likely** (established by reading code). Drop guesses that cannot be tied to specific code.

### (e) UI and UX

Only if the project has a UI.

- If the app can be launched with the project's own scripts, run it and look at it. Use browser tooling if the tool provides it (a headless browser or a browser extension). Do not enter real credentials or take destructive actions.
- If it cannot be launched or inspected, review the code only and say so in the report.
- Check responsiveness at phone and desktop widths, empty, loading, and error states, accessibility basics (labels, contrast, keyboard focus, `alt` text, heading order), and consistency (spacing, components, copy).

### (f) Docs and tests

- README accuracy: do the setup steps and commands match the scripts and files that exist? Try the safe ones as written, without installing.
- Setup steps, `.env.example`, and CI config against what the code actually needs.
- Untested critical paths, skipped or flaky tests, and tests that only restate the implementation.

### (g) Feature ideas

Ideas grounded in something observed (a gap in a flow, a manual step, data stored but never shown). Rank by value against effort. Keep them separate from fixes.

## Report

Lead with two or three lines: overall health, the most important issue, which checks ran, and what was not covered.

Then list findings grouped by phase. Give every item:

- a severity (critical, high, medium, low) and an effort (small, medium, large);
- Confirmed or Likely;
- file and line, what is wrong, and a suggested change;
- one line, "Why this matters".

Add a **Not covered** section (skipped areas, checks that could not run, assumptions). Keep feature ideas in their own section, ranked.

Ask the user which items to fix. Make no edits before they pick.

## Applying fixes

Only after the user picks items:

1. If the working tree has uncommitted changes, stop and ask. Never stash or discard them.
2. Create a new branch (for example `audit/<YYYY-MM-DD>-fixes`). Do not work on the default branch.
3. Group the picked items into small batches by theme and risk.
4. After each batch, run the project's checks (the ones from phase (a)). If a check that passed before now fails, fix or revert that batch before moving on.
5. Commit each batch as its own Conventional Commit (`type(scope): short description`), so each is easy to revert. Picking items is the go-ahead to commit them on that branch. Never push.
6. Finish by listing the commits, the checks run after each, and anything skipped.
