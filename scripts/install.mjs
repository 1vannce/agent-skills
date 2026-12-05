#!/usr/bin/env node
// Copies skills from this repo into the folders Claude Code, Codex, GitHub Copilot,
// and Antigravity CLI read. Run it again after `git pull` to update.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  MARKER,
  SKILLS_DIR,
  TOOLS,
  UsageError,
  isMain,
  isManaged,
  listSkills,
  readDependencies,
  run,
  splitList,
  targetDirs,
  withDependencies,
} from './lib.mjs';

const HELP = `Usage: node scripts/install.mjs [options]

Copies skills into each tool's skills folder. Skills that the chosen ones call are added too.

Options:
  --skill a,b       Install only these skills (default: all)
  --tool a,b        Only these tools: ${Object.keys(TOOLS).join(', ')} (default: all)
  --project         Install into the current project instead of your home folder
  --dir <path>      Project folder for --project (default: current folder)
  --print <skill>   Print a skill's text to paste instead of installing ("all" for every skill)
  --dry-run         Show what would change without writing anything
  --list            List the skills in this repo
  --home <path>     Use this folder instead of your home folder
  -h, --help        Show this help

Personal folders: ~/.claude/skills (Claude Code), ~/.agents/skills (Codex, Copilot),
~/.gemini/config/skills (Antigravity CLI). Project folders: .claude/skills and .agents/skills.
Codex and Copilot share a folder, so installing for one installs for both.

A folder that this script did not create is never overwritten. A folder it did create
is replaced on every run, so edits you make inside it are lost. Copy a skill to a new
name before changing it.`;

export function parse(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      skill: { type: 'string' },
      tool: { type: 'string' },
      project: { type: 'boolean', default: false },
      dir: { type: 'string' },
      print: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      list: { type: 'boolean', default: false },
      home: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  return values;
}

// Picks the skills to act on: the named ones (checked against the repo) plus dependencies.
export function chooseSkills(names, available, deps) {
  if (!names.length) return available;
  const unknown = names.filter((n) => !available.includes(n));
  if (unknown.length) throw new UsageError(`Unknown skill(s): ${unknown.join(', ')}. Run with --list to see them.`);
  return withDependencies(names, deps).filter((n) => available.includes(n));
}

// Returns the paste-ready text for the given skills.
export function printable(skills, skillsDir = SKILLS_DIR) {
  return skills
    .map((name) => {
      const text = readFileSync(join(skillsDir, name, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n').trimEnd();
      return `<!-- skill: ${name} -->\n${text}\n`;
    })
    .join('\n');
}

// Copies each skill into each folder. Returns { installed, skipped } lists of paths.
export function install(skills, dirs, { dryRun = false, skillsDir = SKILLS_DIR, log = console.log } = {}) {
  const installed = [];
  const skipped = [];
  for (const dir of dirs) {
    for (const name of skills) {
      const dest = join(dir, name);
      if (existsSync(dest) && !isManaged(dest)) {
        skipped.push(dest);
        log(`skip     ${dest} (not installed by agent-skills, left as is)`);
        continue;
      }
      log(`${dryRun ? 'would copy' : 'copy    '} ${dest}`);
      installed.push(dest);
      if (dryRun) continue;
      rmSync(dest, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      cpSync(join(skillsDir, name), dest, { recursive: true });
      writeFileSync(join(dest, MARKER), `Installed by agent-skills. Safe to delete with scripts/uninstall.mjs.\nskill: ${name}\n`);
    }
  }
  return { installed, skipped };
}

async function main(argv) {
  const opts = parse(argv);
  if (opts.help) return console.log(HELP);
  const available = listSkills();
  if (opts.list) return console.log(available.join('\n'));

  const deps = readDependencies();
  if (opts.print !== undefined) {
    const names = splitList(opts.print);
    if (!names.length) throw new UsageError('--print needs a skill name or "all".');
    if (names.includes('all') && names.length > 1) throw new UsageError('Use --print all on its own, or list skill names.');
    const skills = names[0] === 'all' ? available : chooseSkills(names, available, deps);
    return process.stdout.write(printable(skills));
  }

  const names = splitList(opts.skill);
  if (opts.skill !== undefined && !names.length) throw new UsageError('--skill needs at least one skill name.');
  const skills = chooseSkills(names, available, deps);
  const tools = opts.tool ? splitList(opts.tool) : Object.keys(TOOLS);
  const dirs = targetDirs(tools, { project: opts.project, dir: opts.dir, home: opts.home });
  const { installed, skipped } = install(skills, dirs, { dryRun: opts['dry-run'] });
  console.log(`\n${opts['dry-run'] ? 'Would install' : 'Installed'} ${installed.length}, skipped ${skipped.length}.`);
  if (skipped.length) console.log('Skipped folders already exist and were not made by this script. Rename or remove them to install.');
}

if (isMain(import.meta.url)) run(main);
