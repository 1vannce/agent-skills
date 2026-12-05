import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MARKER, listSkills, readDependencies, targetDirs, withDependencies } from './lib.mjs';
import { chooseSkills } from './install.mjs';

const script = (name) => fileURLToPath(new URL(`./${name}`, import.meta.url));
const node = (name, args) => execFileSync(process.execPath, [script(name), ...args], { encoding: 'utf8' });
const tempHome = () => mkdtempSync(join(tmpdir(), 'agent-skills-'));

test('every dependency in upstream.json is a skill in this repo', () => {
  const skills = listSkills();
  for (const [name, deps] of Object.entries(readDependencies())) {
    assert.ok(skills.includes(name), `${name} is not a skill`);
    for (const dep of deps) assert.ok(skills.includes(dep), `${name} needs missing ${dep}`);
  }
});

test('adds dependencies recursively', () => {
  const deps = { a: ['b'], b: ['c'], c: ['a'] };
  assert.deepEqual(withDependencies(['a'], deps), ['a', 'b', 'c']);
  assert.deepEqual(withDependencies(['x'], deps), ['x']);
});

test('chooseSkills rejects unknown names', () => {
  assert.throws(() => chooseSkills(['nope'], ['a'], {}), /Unknown skill/);
  assert.deepEqual(chooseSkills([], ['a', 'b'], {}), ['a', 'b']);
});

test('tools share folders without duplicates', () => {
  const home = join('h');
  assert.deepEqual(targetDirs(['codex', 'copilot'], { home }), [join(home, '.agents', 'skills')]);
  assert.deepEqual(targetDirs(['claude', 'codex', 'copilot', 'antigravity'], { home }).length, 3);
  assert.deepEqual(targetDirs(['claude', 'antigravity'], { project: true, dir: 'p' }).length, 2);
  assert.throws(() => targetDirs(['cursor'], { home }), /Unknown tool/);
});

test('installs a skill with its dependencies and a marker', () => {
  const home = tempHome();
  try {
    node('install.mjs', ['--home', home, '--tool', 'claude', '--skill', 'grill-me']);
    const dir = join(home, '.claude', 'skills');
    assert.ok(existsSync(join(dir, 'grill-me', 'SKILL.md')));
    assert.ok(existsSync(join(dir, 'grilling', 'SKILL.md')), 'dependency installed');
    assert.ok(existsSync(join(dir, 'grill-me', MARKER)));
    assert.ok(!existsSync(join(dir, 'tdd')), 'other skills left out');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('never overwrites a folder it did not install', () => {
  const home = tempHome();
  try {
    const mine = join(home, '.claude', 'skills', 'tdd');
    mkdirSync(mine, { recursive: true });
    writeFileSync(join(mine, 'SKILL.md'), 'my own tdd');
    const out = node('install.mjs', ['--home', home, '--tool', 'claude', '--skill', 'tdd']);
    assert.match(out, /skip/);
    assert.equal(readFileSync(join(mine, 'SKILL.md'), 'utf8'), 'my own tdd');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('reinstall replaces a managed folder and drops stale files', () => {
  const home = tempHome();
  try {
    node('install.mjs', ['--home', home, '--tool', 'codex', '--skill', 'why']);
    const stale = join(home, '.agents', 'skills', 'why', 'stale.md');
    writeFileSync(stale, 'old');
    node('install.mjs', ['--home', home, '--tool', 'codex', '--skill', 'why']);
    assert.ok(!existsSync(stale));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('dry run writes nothing', () => {
  const home = tempHome();
  try {
    const out = node('install.mjs', ['--home', home, '--dry-run']);
    assert.match(out, /Would install/);
    assert.ok(!existsSync(join(home, '.claude')));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('project install writes .claude and .agents in the project', () => {
  const dir = tempHome();
  try {
    node('install.mjs', ['--project', '--dir', dir, '--skill', 'why']);
    assert.ok(existsSync(join(dir, '.claude', 'skills', 'why', 'SKILL.md')));
    assert.ok(existsSync(join(dir, '.agents', 'skills', 'why', 'SKILL.md')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('print outputs paste-ready text with dependencies', () => {
  const out = node('install.mjs', ['--print', 'grill-me']);
  assert.match(out, /<!-- skill: grill-me -->/);
  assert.match(out, /<!-- skill: grilling -->/);
});

test('bad options exit with code 2 and a message', () => {
  const r = spawnSync(process.execPath, [script('install.mjs'), '--skill', 'nope'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Unknown skill/);
});

test('uninstall removes only marked folders', () => {
  const home = tempHome();
  try {
    node('install.mjs', ['--home', home, '--tool', 'claude', '--skill', 'why,how']);
    const dir = join(home, '.claude', 'skills');
    mkdirSync(join(dir, 'mine'));
    node('uninstall.mjs', ['--home', home, '--tool', 'claude', 'why']);
    assert.ok(!existsSync(join(dir, 'why')));
    assert.ok(existsSync(join(dir, 'how')));

    const dry = node('uninstall.mjs', ['--home', home, '--tool', 'claude', '--all', '--dry-run']);
    assert.match(dry, /Would remove 1/);
    assert.ok(existsSync(join(dir, 'how')));

    node('uninstall.mjs', ['--home', home, '--tool', 'claude', '--all']);
    assert.ok(!existsSync(join(dir, 'how')));
    assert.ok(existsSync(join(dir, 'mine')), 'own folder kept');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('uninstall --prune removes skills the repo no longer has', () => {
  const home = tempHome();
  try {
    node('install.mjs', ['--home', home, '--tool', 'claude', '--skill', 'why']);
    const dir = join(home, '.claude', 'skills');
    mkdirSync(join(dir, 'old-skill'));
    writeFileSync(join(dir, 'old-skill', MARKER), 'x');
    node('uninstall.mjs', ['--home', home, '--tool', 'claude', '--prune']);
    assert.ok(!existsSync(join(dir, 'old-skill')));
    assert.ok(existsSync(join(dir, 'why')));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('runs when started through a symlinked folder', () => {
  const tmp = tempHome();
  try {
    const link = join(tmp, 'link');
    symlinkSync(fileURLToPath(new URL('..', import.meta.url)), link, 'junction');
    const out = execFileSync(process.execPath, [join(link, 'scripts', 'install.mjs'), '--list'], { encoding: 'utf8' });
    assert.match(out, /grill-me/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('empty or mixed lists are usage errors', () => {
  for (const args of [['--skill', ''], ['--skill', ','], ['--print', 'all,tdd'], ['--dir', '.'], ['--tool', ',']]) {
    const r = spawnSync(process.execPath, [script('install.mjs'), ...args], { encoding: 'utf8' });
    assert.equal(r.status, 2, `install ${args.join(' ')}`);
  }
});

test('uninstall exits 1 when a named skill was not installed', () => {
  const home = tempHome();
  try {
    const r = spawnSync(process.execPath, [script('uninstall.mjs'), '--home', home, 'typo-name'], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /typo-name/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('uninstall with nothing chosen exits with code 2', () => {
  const r = spawnSync(process.execPath, [script('uninstall.mjs')], { encoding: 'utf8' });
  assert.equal(r.status, 2);
});
