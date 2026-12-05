#!/usr/bin/env node
// Removes skills that install.mjs put in place. Folders without the marker file
// (skills you made or installed another way) are never touched.
import { readdirSync, rmSync, existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';
import { TOOLS, UsageError, isMain, isManaged, listSkills, run, splitList, targetDirs } from './lib.mjs';

const HELP = `Usage: node scripts/uninstall.mjs [skill...] [options]

Removes skills installed by scripts/install.mjs. Give skill names, --all, or --prune.

Options:
  --all             Remove every skill this repo installed
  --prune           Remove installed skills that this repo no longer has
  --tool a,b        Only these tools: ${Object.keys(TOOLS).join(', ')} (default: all)
  --project         Look in the current project instead of your home folder
  --dir <path>      Project folder for --project (default: current folder)
  --dry-run         Show what would be removed without removing anything
  --home <path>     Use this folder instead of your home folder
  -h, --help        Show this help

Codex and Copilot share ~/.agents/skills, so removing for one removes for both.`;

export function parse(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      all: { type: 'boolean', default: false },
      prune: { type: 'boolean', default: false },
      tool: { type: 'string' },
      project: { type: 'boolean', default: false },
      dir: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      home: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  return { ...values, names: positionals.flatMap(splitList) };
}

// Lists managed skill folders in dir, chosen by names, all, or prune (not in repoSkills).
export function findRemovable(dir, { names = [], all = false, prune = false, repoSkills = [] }) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && isManaged(join(dir, e.name)))
    .map((e) => e.name)
    .filter((name) => all || names.includes(name) || (prune && !repoSkills.includes(name)))
    .sort()
    .map((name) => join(dir, name));
}

async function main(argv) {
  const opts = parse(argv);
  if (opts.help) return console.log(HELP);
  if (!opts.all && !opts.prune && !opts.names.length) {
    throw new UsageError('Nothing to remove. Give skill names, --all, or --prune. See --help.');
  }
  const tools = opts.tool ? splitList(opts.tool) : Object.keys(TOOLS);
  const dirs = targetDirs(tools, { project: opts.project, dir: opts.dir, home: opts.home });
  const repoSkills = listSkills();
  let count = 0;
  const matched = new Set();
  for (const dir of dirs) {
    for (const folder of findRemovable(dir, { ...opts, repoSkills })) {
      console.log(`${opts['dry-run'] ? 'would remove' : 'remove'} ${folder}`);
      if (!opts['dry-run']) rmSync(folder, { recursive: true, force: true });
      matched.add(basename(folder));
      count++;
    }
  }
  console.log(`\n${opts['dry-run'] ? 'Would remove' : 'Removed'} ${count}.`);
  const missing = opts.names.filter((n) => !matched.has(n));
  if (missing.length) {
    console.error(`Not found as an installed skill (or not made by install.mjs): ${missing.join(', ')}`);
    process.exitCode = 1;
  }
}

if (isMain(import.meta.url)) run(main);
