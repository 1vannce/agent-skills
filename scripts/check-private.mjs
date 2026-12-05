#!/usr/bin/env node
// Fails if a tracked file contains a private string.
// Public patterns are generic. Personal words come from a git-ignored
// .private-strings file (one per line), used only on the maintainer's machine.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Placeholder names that are fine in examples, like /home/user/ or C:\Users\you\.
const PLACEHOLDER = String.raw`(?!(?:user|username|you|me|name|runner|<[^>]*>|\$)(?:[\\/]|$))`;
export const PUBLIC_PATTERNS = [
  { label: 'Windows user path', re: new RegExp(String.raw`[A-Za-z]:[\\/]+Users[\\/]+` + PLACEHOLDER + '[A-Za-z0-9._-]+', 'i') },
  { label: 'macOS user path', re: new RegExp('/Users/' + PLACEHOLDER + '[A-Za-z0-9._-]+/') },
  { label: 'Linux user path', re: new RegExp('/home/' + PLACEHOLDER + '[A-Za-z0-9._-]+/') },
];

export function findPrivate(text, words = []) {
  const hits = [];
  text.split(/\r?\n/).forEach((line, i) => {
    for (const { label, re } of PUBLIC_PATTERNS) {
      if (re.test(line)) hits.push({ line: i + 1, label });
    }
    const lower = line.toLowerCase();
    for (const word of words) {
      if (lower.includes(word.toLowerCase())) hits.push({ line: i + 1, label: 'personal word' });
    }
  });
  return hits;
}

function readWords(root) {
  const file = join(root, '.private-strings');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((w) => w.trim())
    .filter((w) => w && !w.startsWith('#'));
}

function main() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);
  const words = readWords(root);
  let count = 0;
  for (const file of files) {
    if (file === 'scripts/check-private.test.mjs') continue; // fake paths on purpose
    let text;
    try {
      text = readFileSync(join(root, file), 'utf8');
    } catch {
      continue; // listed but deleted in the working tree
    }
    if (text.includes('\0')) continue; // binary
    for (const hit of findPrivate(text, words)) {
      // Never print the matched text: it may be the private word itself.
      console.error(`${file}:${hit.line}: ${hit.label}`);
      count++;
    }
  }
  if (count) {
    console.error(`\n${count} private string(s) found.`);
    process.exit(1);
  }
  const extra = words.length ? ` (with ${words.length} personal words)` : '';
  console.log(`No private strings in ${files.length} files${extra}.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
