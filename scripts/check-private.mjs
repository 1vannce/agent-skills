#!/usr/bin/env node
// Fails if a tracked file contains a private string.
// Public patterns are generic. Personal words come from a git-ignored
// .private-strings file (one per line), used only on the maintainer's machine.
//
//   node scripts/check-private.mjs            scan tracked files
//   node scripts/check-private.mjs --pushed   also scan lines added by the commits
//                                             being pushed (pre-push hook feeds stdin)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Placeholder names that are fine in examples, like /home/user/ or C:\Users\you\.
const NAMES = 'user|username|you|me|name|runner|public|default|all users';
const END = String.raw`(?=[\\/\s"'\x60),;:]|$)`;
const PLACEHOLDER = String.raw`(?!(?:${NAMES}|<[^>]*>|\$\w*|%\w+%)${END})`;
const USER = String.raw`[A-Za-z0-9._-]+${END}`;
export const PUBLIC_PATTERNS = [
  { label: 'Windows user path', re: new RegExp(String.raw`[A-Za-z]:[\\/]+Users[\\/]+` + PLACEHOLDER + USER, 'i') },
  { label: 'macOS user path', re: new RegExp('/Users/' + PLACEHOLDER + USER, 'i') },
  { label: 'Linux user path', re: new RegExp('/home/' + PLACEHOLDER + USER, 'i') },
];

// This test file holds fake user paths on purpose. Personal words are still checked there.
const PATTERN_EXEMPT = new Set(['scripts/check-private.test.mjs']);

export function findPrivate(text, words = [], { paths = true } = {}) {
  const hits = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (paths) {
      // One path hit per line: a Windows path written with slashes also looks like a macOS path.
      const found = PUBLIC_PATTERNS.find(({ re }) => re.test(line));
      if (found) hits.push({ line: i + 1, label: found.label });
    }
    const lower = line.toLowerCase();
    for (const word of words) {
      if (lower.includes(word.toLowerCase())) hits.push({ line: i + 1, label: 'personal word' });
    }
  });
  return hits;
}

// Parses pre-push stdin ("<local ref> <local sha> <remote ref> <remote sha>" per line)
// into git log range arguments.
export function pushRanges(stdin) {
  const zero = /^0+$/;
  const ranges = [];
  for (const line of stdin.split(/\r?\n/)) {
    const [, localSha, , remoteSha] = line.trim().split(/\s+/);
    if (!localSha || zero.test(localSha)) continue; // branch deletion
    ranges.push(remoteSha && !zero.test(remoteSha) ? [`${remoteSha}..${localSha}`] : [localSha, '--not', '--remotes']);
  }
  return ranges;
}

function readWords(root) {
  const file = join(root, '.private-strings');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((w) => w.trim())
    .filter((w) => w && !w.startsWith('#'));
}

function git(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}

function scanTree(root, words, report) {
  const files = git(root, ['ls-files', '-z']).split('\0').filter(Boolean);
  for (const file of files) {
    let text;
    try {
      text = readFileSync(join(root, file), 'utf8');
    } catch {
      continue; // listed but deleted in the working tree
    }
    if (text.includes('\0')) continue; // binary
    for (const hit of findPrivate(text, words, { paths: !PATTERN_EXEMPT.has(file) })) {
      report(`${file}:${hit.line}: ${hit.label}`);
    }
  }
  return files.length;
}

function scanPushed(root, words, report) {
  const stdin = readFileSync(0, 'utf8');
  for (const range of pushRanges(stdin)) {
    const log = git(root, ['log', '-p', '--no-color', '--no-ext-diff', '--format=commit %h', ...range]);
    let commit = '';
    let file = '';
    for (const line of log.split(/\r?\n/)) {
      if (line.startsWith('commit ')) commit = line.slice(7);
      else if (line.startsWith('+++ ')) file = line.replace(/^\+\+\+ (b\/)?/, '');
      else if (line.startsWith('+')) {
        const opts = { paths: !PATTERN_EXEMPT.has(file) };
        for (const hit of findPrivate(line.slice(1), words, opts)) {
          report(`commit ${commit} ${file}: ${hit.label}`);
        }
      }
    }
  }
}

function main() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const words = readWords(root);
  let count = 0;
  // Never print the matched text: it may be the private word itself.
  const report = (msg) => {
    console.error(msg);
    count++;
  };
  const files = scanTree(root, words, report);
  if (process.argv.includes('--pushed')) scanPushed(root, words, report);
  if (count) {
    console.error(`\n${count} private string(s) found.`);
    process.exit(1);
  }
  const extra = words.length ? ` (with ${words.length} personal words)` : '';
  console.log(`No private strings in ${files} files${extra}.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
