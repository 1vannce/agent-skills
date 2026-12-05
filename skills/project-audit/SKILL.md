---
name: project-audit
description: Audit a whole project or a chosen area to find bugs, suggest improvements, list quick fixable issues, and recommend feature ideas. Use when the user asks to audit, health-check, or look over a project, find bugs across it, ask what to fix or improve, or wants feature ideas, even if they only say "check my project" or "what can I add". Not for reviewing one diff or pull request. Quick mode by default; pass `full` (for example `/project-audit full`) for a deep audit of a finished project.
---

Audit the project and report findings. Do not edit source files unless the user also asks for fixes.

## Modes

- **Quick (default).** Everything below. Cheap and fast.
- **Full.** Used when the user passes `full` (`/project-audit full` in Claude Code, `$project-audit full` in Codex) or asks for a full or deep audit of a finished project. Read [references/full-mode.md](references/full-mode.md) and follow it instead of steps 2 to 7. Do not load that file in quick mode.

Full mode has optional tool dependencies: sub-agents (it falls back to running the lenses in order), the `codebase-design` skill for the structure lens, `knip` or `depcheck` if already present, and browser tooling to inspect a running UI. It ships with no required plugin.

## 1. Set the scope

- Default to the current repository. If the user names a folder, feature, or file set, stay inside it.
- Default to all four categories: bugs, improvements, quick fixes, and feature ideas. If the user asks for only some, do only those.
- Ask one short question only when the project or its purpose cannot be found from the files. Otherwise proceed and state assumptions in the report.

## 2. Understand the project first

1. Read project instructions (`AGENTS.md`, `CLAUDE.md`, `README`, contributing notes) and follow them.
2. Read manifests and config (`package.json`, lockfiles, framework config, `.env.example`, database schema or migrations, CI workflows) to learn the stack, scripts, and entry points.
3. Map the main user flows: routes or screens, API endpoints, data models, and auth. Note what the app is for and who uses it, since feature ideas and priorities depend on that.
4. Check open work when available: TODO/FIXME comments, open issues (for example `gh issue list`), and recent commits, so findings do not repeat known items without saying so.

For a large repository, sample the core flows and the riskiest code (auth, payments or money, data writes, input handling) instead of reading everything. Say what was not covered.

## 3. Run existing checks

Run the project's own checks when practical and safe: lint, type check, tests, and build. Use the scripts the project defines. Do not install new tools, change config, run migrations, or hit production services. Record which checks ran, which passed, and which could not run and why.

## 4. Look for findings

**Bugs**: code that produces wrong behavior now. Check input boundaries, null or missing values, error handling and unhandled promise rejections, missing `await`, race conditions, wrong conditions or off-by-one logic, broken links between frontend and backend (field names, routes, status codes), state that is not reset or refreshed, and timezone or date handling.

**Security issues** (report under Bugs with a security tag): secrets committed to the repo, missing auth or authorization checks on server routes, SQL or command injection, unsafe HTML rendering, overly open CORS or database rules (for example Supabase RLS disabled), and sensitive data in logs or client bundles.

**Improvements**: changes that make the project better without fixing a defect. Performance (N+1 queries, repeated fetches, large bundles, missing indexes), accessibility (labels, contrast, keyboard use), UX (missing loading, empty, and error states, unclear validation messages), maintainability (duplicated logic, dead code, unclear naming), and missing tests on important logic.

**Quick fixes**: small, low-risk issues that can be fixed in a few minutes each, such as failing lint rules, typos in UI text, unused imports or dependencies, missing `alt` text, console logs left in, and outdated README steps. Keep these separate so the user can clear them fast.

**Feature ideas**: features that fit the project's purpose and users. Base each idea on something observed (a gap in a flow, a manual step, data that is stored but never shown). Prefer ideas that are realistic for the current stack and team size. Mark each with rough effort: small, medium, or large.

## 5. Verify before reporting

- Confirm each bug by reading the code path end to end, and by running it or a check when practical.
- Label each finding as **Confirmed** (observed in a check, test, or run) or **Likely** (established by reading code). Drop guesses that cannot be tied to specific code.
- Do not report style preferences as bugs or invent requirements the project does not have.

## 6. Report

Lead with a two- or three-line summary: overall health, the most important issue, and what checks ran.

Then use these sections, skipping any the user did not ask for:

1. **Bugs**, ordered by severity (critical, high, medium, low). For each: file and line, what goes wrong, a concrete triggering scenario, impact, Confirmed or Likely, and a suggested fix.
2. **Quick fixes**, as a short checklist with file and line.
3. **Improvements**, ordered by value for effort. For each: where, why it matters, and the suggested change.
4. **Feature ideas**, each with the problem it solves, a one-line description, and effort.
5. **Not covered**, listing areas skipped, checks that could not run, and assumptions made.

Keep each finding short. If no issues are found in a category, say so with the scope checked.

## 7. After the report

Offer to fix the confirmed bugs and quick fixes, and let the user pick which ones. Do not start fixing without their go-ahead. When the user wants to practice, suggest one or two findings they could fix themselves and give a hint instead of the full fix.

If the user asks to save the report, write it to `.scratch/audit/<YYYY-MM-DD>.md` (add `-2`, `-3` if the file exists), never into a tracked path. Tell the user once: add `.scratch/` to the project's `.gitignore` unless they want these files committed.
