#!/usr/bin/env node
// Maintainer script: refreshes the copied skills from upstream on GitHub.
// Overwrites each copied skill folder with upstream's files at the newest commit,
// records that commit in upstream.json, and leaves the diff for you to review.
// It never commits. Set GITHUB_TOKEN or GH_TOKEN to avoid API rate limits.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { REPO_ROOT, UsageError, isMain, run } from './lib.mjs';

const HELP = `Usage: node scripts/update.mjs [--check] [--source name]

  --check          Only report whether upstream has a newer commit. Writes nothing.
  --source name    Only update one source from upstream.json (for example mattpocock)
  -h, --help       Show this help`;

function githubClient(fetchImpl = fetch) {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'agent-skills-update' };
  if (token) headers.authorization = `Bearer ${token}`;
  const get = async (url) => {
    const res = await fetchImpl(url, { headers });
    if (!res.ok) throw new Error(`GET ${url} failed: ${res.status} ${res.statusText}`);
    return res;
  };
  return {
    async latestCommit(repo, branch) {
      return (await (await get(`https://api.github.com/repos/${repo}/commits/${encodeURIComponent(branch)}`)).json()).sha;
    },
    async tree(repo, commit) {
      const body = await (await get(`https://api.github.com/repos/${repo}/git/trees/${commit}?recursive=1`)).json();
      if (body.truncated) throw new Error(`Tree for ${repo} is too large to list in one call.`);
      return body.tree;
    },
    async file(repo, commit, path) {
      const url = `https://raw.githubusercontent.com/${repo}/${commit}/${path.split('/').map(encodeURIComponent).join('/')}`;
      return Buffer.from(await (await get(url)).arrayBuffer());
    },
  };
}

// Files under one skill's upstream path, as { from, to } with `to` relative to the skill folder.
export function skillFiles(tree, path) {
  const prefix = path.replace(/\/+$/, '') + '/';
  return tree
    .filter((e) => e.type === 'blob' && e.path.startsWith(prefix))
    .map((e) => ({ from: e.path, to: e.path.slice(prefix.length) }));
}

// Joins a relative upstream path under dir, refusing anything that escapes it.
export function safeJoin(dir, rel) {
  const out = normalize(join(dir, ...rel.split('/')));
  if (!out.startsWith(normalize(dir) + sep)) throw new Error(`Unsafe upstream path: ${rel}`);
  return out;
}

export async function update({ root = REPO_ROOT, check = false, only, client = githubClient(), log = console.log } = {}) {
  const configPath = join(root, 'upstream.json');
  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  if (only && !config.sources[only]) throw new UsageError(`Unknown source "${only}".`);
  let changed = 0;

  for (const [id, source] of Object.entries(config.sources)) {
    if (only && id !== only) continue;
    const latest = await client.latestCommit(source.repo, source.branch);
    const all = Object.entries(config.skills).filter(([, s]) => s.source === id);
    // A skill newly added to upstream.json has no folder yet: fetch it even when the source is current.
    const missing = all.filter(([name]) => !existsSync(join(root, 'skills', name)));
    if (latest === source.commit && !missing.length) {
      log(`${id}: up to date at ${latest.slice(0, 7)}`);
      continue;
    }
    if (latest === source.commit) log(`${id}: up to date, adding ${missing.map(([n]) => n).join(', ')}`);
    else log(`${id}: ${source.commit.slice(0, 7)} -> ${latest.slice(0, 7)}`);
    changed++;
    if (check) continue;

    const tree = await client.tree(source.repo, latest);
    const skills = latest === source.commit ? missing : all;
    // Fetch everything first so a failed download leaves this source unchanged.
    const staged = [];
    for (const [name, skill] of skills) {
      const files = skillFiles(tree, skill.path);
      if (!files.length) throw new Error(`${name}: ${skill.path} no longer exists upstream. Remove or move it in upstream.json.`);
      const dest = join(root, 'skills', name);
      const contents = [];
      for (const f of files) contents.push({ to: safeJoin(dest, f.to), data: await client.file(source.repo, latest, f.from) });
      staged.push({ name, dest, contents });
    }
    for (const { name, dest, contents } of staged) {
      rmSync(dest, { recursive: true, force: true });
      for (const { to, data } of contents) {
        mkdirSync(dirname(to), { recursive: true });
        writeFileSync(to, data);
      }
      log(`  refreshed ${name} (${contents.length} files)`);
    }
    // Save the pin right away, so a later source failing cannot leave these files and their pin out of step.
    source.commit = latest;
    writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n');
  }

  if (!changed) log('Nothing to update.');
  else if (check) log(`${changed} source(s) have newer commits. Run without --check to update.`);
  else log('Done. Review with `git diff`, check that upstream did not add calls to skills missing here, then commit.');
  return changed;
}

async function main(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      check: { type: 'boolean', default: false },
      source: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) return console.log(HELP);
  await update({ check: values.check, only: values.source });
}

if (isMain(import.meta.url)) run(main);
