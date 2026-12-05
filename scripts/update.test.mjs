import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { safeJoin, skillFiles, update } from './update.mjs';

// A fake upstream with one source at commit "new".
function fakeRepo(skillPath = 'skills/x') {
  const root = mkdtempSync(join(tmpdir(), 'agent-skills-update-'));
  mkdirSync(join(root, 'skills', 'x'), { recursive: true });
  writeFileSync(join(root, 'skills', 'x', 'SKILL.md'), 'old');
  writeFileSync(join(root, 'skills', 'x', 'removed.md'), 'gone upstream');
  const config = {
    sources: { up: { repo: 'o/r', branch: 'main', commit: 'old' } },
    skills: { x: { source: 'up', path: skillPath } },
    dependencies: {},
  };
  writeFileSync(join(root, 'upstream.json'), JSON.stringify(config));
  return root;
}

const files = { 'skills/x/SKILL.md': 'new', 'skills/x/ref/a.md': 'A', 'skills/y/SKILL.md': 'other' };
const client = {
  latestCommit: async () => 'new',
  tree: async () => Object.keys(files).map((path) => ({ type: 'blob', path })),
  file: async (_repo, _commit, path) => Buffer.from(files[path]),
};

test('skillFiles keeps only files under the skill path', () => {
  const tree = [
    { type: 'blob', path: 'skills/x/SKILL.md' },
    { type: 'tree', path: 'skills/x/ref' },
    { type: 'blob', path: 'skills/xy/SKILL.md' },
  ];
  assert.deepEqual(skillFiles(tree, 'skills/x'), [{ from: 'skills/x/SKILL.md', to: 'SKILL.md' }]);
});

test('safeJoin refuses paths that leave the skill folder', () => {
  assert.throws(() => safeJoin(join('a', 'b'), '../c'), /Unsafe/);
  assert.equal(safeJoin(join('a', 'b'), 'ref/c.md'), join('a', 'b', 'ref', 'c.md'));
});

test('update mirrors upstream exactly and bumps the commit', async () => {
  const root = fakeRepo();
  try {
    const changed = await update({ root, client, log: () => {} });
    assert.equal(changed, 1);
    const dir = join(root, 'skills', 'x');
    assert.equal(readFileSync(join(dir, 'SKILL.md'), 'utf8'), 'new');
    assert.equal(readFileSync(join(dir, 'ref', 'a.md'), 'utf8'), 'A');
    assert.ok(!existsSync(join(dir, 'removed.md')), 'files removed upstream are removed here');
    assert.equal(JSON.parse(readFileSync(join(root, 'upstream.json'), 'utf8')).sources.up.commit, 'new');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('check mode writes nothing', async () => {
  const root = fakeRepo();
  try {
    assert.equal(await update({ root, client, check: true, log: () => {} }), 1);
    assert.equal(readFileSync(join(root, 'skills', 'x', 'SKILL.md'), 'utf8'), 'old');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a skill missing upstream stops the update before any write', async () => {
  const root = fakeRepo('skills/missing');
  try {
    await assert.rejects(update({ root, client, log: () => {} }), /no longer exists upstream/);
    assert.equal(readFileSync(join(root, 'skills', 'x', 'SKILL.md'), 'utf8'), 'old');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a skill added to upstream.json is fetched even when the source is current', async () => {
  const root = fakeRepo();
  try {
    const config = JSON.parse(readFileSync(join(root, 'upstream.json'), 'utf8'));
    config.sources.up.commit = 'new';
    config.skills.y = { source: 'up', path: 'skills/y' };
    writeFileSync(join(root, 'upstream.json'), JSON.stringify(config));
    assert.equal(await update({ root, client, log: () => {} }), 1);
    assert.equal(readFileSync(join(root, 'skills', 'y', 'SKILL.md'), 'utf8'), 'other');
    assert.equal(readFileSync(join(root, 'skills', 'x', 'SKILL.md'), 'utf8'), 'old', 'current skills untouched');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a later source failing keeps the earlier source and its pin in step', async () => {
  const root = fakeRepo();
  try {
    const config = JSON.parse(readFileSync(join(root, 'upstream.json'), 'utf8'));
    config.sources.down = { repo: 'o/broken', branch: 'main', commit: 'old' };
    writeFileSync(join(root, 'upstream.json'), JSON.stringify(config));
    const flaky = { ...client, latestCommit: async (repo) => (repo === 'o/broken' ? Promise.reject(new Error('offline')) : 'new') };
    await assert.rejects(update({ root, client: flaky, log: () => {} }), /offline/);
    assert.equal(readFileSync(join(root, 'skills', 'x', 'SKILL.md'), 'utf8'), 'new');
    assert.equal(JSON.parse(readFileSync(join(root, 'upstream.json'), 'utf8')).sources.up.commit, 'new');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('up to date sources are left alone', async () => {
  const root = fakeRepo();
  try {
    const same = { ...client, latestCommit: async () => 'old' };
    assert.equal(await update({ root, client: same, log: () => {} }), 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
