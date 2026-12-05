import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findPrivate } from './check-private.mjs';

test('flags real user paths on every OS', () => {
  assert.equal(findPrivate('see C:\\Users\\alice\\repo').length, 1);
  assert.equal(findPrivate('see c:/users/alice/repo').length, 1);
  assert.equal(findPrivate('cd /Users/alice/code').length, 1);
  assert.equal(findPrivate('cd /home/alice/code').length, 1);
});

test('allows placeholder paths used in docs', () => {
  assert.deepEqual(findPrivate('cd /home/user/project'), []);
  assert.deepEqual(findPrivate('C:\\Users\\you\\.claude'), []);
  assert.deepEqual(findPrivate('/Users/<name>/skills'), []);
  assert.deepEqual(findPrivate('~/.claude/skills and $HOME/.agents/skills'), []);
});

test('does not treat a placeholder prefix as a placeholder', () => {
  assert.equal(findPrivate('/home/username2/code').length, 1);
  assert.equal(findPrivate('C:\\Users\\mel\\code').length, 1);
});

test('flags personal words without case', () => {
  const hits = findPrivate('line one\nwritten by Alice Example', ['alice example']);
  assert.deepEqual(hits, [{ line: 2, label: 'personal word' }]);
});
