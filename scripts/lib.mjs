// Shared helpers for install.mjs and uninstall.mjs.
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
export const SKILLS_DIR = join(REPO_ROOT, 'skills');

// File written into every skill folder that install.mjs creates. Install and
// uninstall never touch a folder without it.
export const MARKER = '.agent-skills';

// Where each tool reads skills from. Several tools share .agents/skills.
// Copilot also reads .claude/skills, so it may list a skill twice when both exist.
export const TOOLS = {
  claude: { user: ['.claude', 'skills'], project: ['.claude', 'skills'] },
  codex: { user: ['.agents', 'skills'], project: ['.agents', 'skills'] },
  copilot: { user: ['.agents', 'skills'], project: ['.agents', 'skills'] },
  antigravity: { user: ['.gemini', 'config', 'skills'], project: ['.agents', 'skills'] },
};

// Returns the unique folders to write for the chosen tools.
// scope: { project: boolean, dir: string, home: string }
export function targetDirs(tools, { project = false, dir, home } = {}) {
  if (dir !== undefined && !project) throw new UsageError('--dir only works with --project.');
  if (!tools.length) throw new UsageError('--tool needs at least one tool name.');
  const base = project ? resolve(dir ?? process.cwd()) : (home ?? homedir());
  const dirs = new Set();
  for (const tool of tools) {
    const entry = TOOLS[tool];
    if (!entry) throw new UsageError(`Unknown tool "${tool}". Use: ${Object.keys(TOOLS).join(', ')}.`);
    dirs.add(join(base, ...(project ? entry.project : entry.user)));
  }
  return [...dirs];
}

export class UsageError extends Error {}

export function listSkills(skillsDir = SKILLS_DIR) {
  return readdirSync(skillsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(skillsDir, e.name, 'SKILL.md')))
    .map((e) => e.name)
    .sort();
}

export function readDependencies(repoRoot = REPO_ROOT) {
  const file = join(repoRoot, 'upstream.json');
  if (!existsSync(file)) return {};
  return JSON.parse(readFileSync(file, 'utf8')).dependencies ?? {};
}

// Adds every skill the chosen ones call, recursively. Keeps the result sorted.
export function withDependencies(names, deps) {
  const out = new Set();
  const visit = (name) => {
    if (out.has(name)) return;
    out.add(name);
    for (const dep of deps[name] ?? []) visit(dep);
  };
  names.forEach(visit);
  return [...out].sort();
}

export function splitList(value) {
  return (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function isManaged(folder) {
  return existsSync(join(folder, MARKER));
}

// True when this module is the script node was started with. Resolves symlinks,
// since import.meta.url is resolved but process.argv[1] is not.
export function isMain(metaUrl) {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(fileURLToPath(metaUrl)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
}

// Runs main() and turns a UsageError into a short message and exit code 2.
export async function run(main) {
  try {
    await main(process.argv.slice(2));
  } catch (err) {
    if (err instanceof UsageError || err?.code?.startsWith?.('ERR_PARSE_ARGS')) {
      console.error(err.message);
      process.exit(2);
    }
    throw err;
  }
}
