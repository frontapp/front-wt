'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const { parseStatus, age, tilde, cell, paint, columns, visibleLen, rowsAbove, prSegs } = require('../src/wt.js');

test('parseStatus: modified and untracked counts from porcelain output', () => {
  assert.deepEqual(parseStatus(''), { changed: 0, untracked: 0 });
  assert.deepEqual(parseStatus(' M a.js\n?? b.js\n?? c/\nA  d.js\n'), { changed: 2, untracked: 2 });
});

test('age: the coarsest unit that fits', () => {
  const now = Date.now() / 1000;
  assert.equal(age(0), '');
  assert.equal(age(now - 10), 'now');
  assert.equal(age(now - 125), '2m');
  assert.equal(age(now - 3 * 3600), '3h');
  assert.equal(age(now - 2 * 86400), '2d');
  assert.equal(age(now - 15 * 86400), '2w');
  assert.equal(age(now - 70 * 86400), '2mo');
  assert.equal(age(now - 800 * 86400), '2y');
});

test('tilde: home becomes ~', () => {
  const home = os.homedir();
  assert.equal(tilde(home), '~');
  assert.equal(tilde(`${home}/x`), '~/x');
  assert.equal(tilde('/opt/x'), '/opt/x');
  assert.equal(tilde(`${home}2/x`), `${home}2/x`);
});

test('cell and paint: fixed width, truncated with an ellipsis, highlights kept', () => {
  assert.equal(paint(cell('abcdef', 4), 80), 'abc…');
  assert.equal(paint(cell('ab', 4), 80), 'ab  ');
  const styled = paint(cell('abc', 3, '', new Set([1])), 80);
  assert.equal(styled, 'a\x1b[1;4;93mb\x1b[0mc');
  // Never wider than the line
  assert.equal(paint([['abcdef', '']], 3), 'abc');
});

test('columns: the worktree column shrinks before the branch', () => {
  const items = [{ label: 'a'.repeat(40), name: 'b'.repeat(40) }];
  const wide = columns(items, 200, false);
  assert.equal(wide.branch, 40);
  assert.equal(wide.name, 40);
  const narrow = columns(items, 80, false);
  assert.ok(narrow.name < narrow.branch);
  assert.ok(narrow.name >= 12);
});

test('visibleLen: the width of a painted line, without its escape codes', () => {
  assert.equal(visibleLen(paint([['ab', '1'], ['cd', ''], ['ef', '2;36']], 80)), 6);
  assert.equal(visibleLen(paint([['abc', '1']], 10, '7')), 10);
});

test('rowsAbove: the lines above the cursor, rewrapped to the new width', () => {
  assert.equal(rowsAbove([79], 5, 80), 1); // unchanged
  assert.equal(rowsAbove([79], 5, 120), 1); // wider: nothing rewraps
  assert.equal(rowsAbove([79], 5, 40), 2); // the header now takes two rows
  assert.equal(rowsAbove([0], 5, 40), 1); // an empty line still takes one
  assert.equal(rowsAbove([79], 45, 40), 3); // the cursor's own line wrapped before it
});

test('prSegs: names the author of someone else\'s PR, in yellow once it\'s merged or closed', () => {
  const text = (segs) => segs.map(([t]) => t).join('');
  assert.deepEqual(prSegs(undefined), []);
  assert.equal(text(prSegs(null)), '·');
  assert.equal(text(prSegs({ number: 12, state: 'open', by: null })), '#12 open');
  assert.equal(text(prSegs({ number: 12, state: 'open', by: 'alice' })), '#12 open · alice');
  assert.equal(prSegs({ number: 12, state: 'open', by: 'alice' }).at(-1)[1], '2');
  assert.equal(prSegs({ number: 12, state: 'merged', by: 'alice' }).at(-1)[1], '33');
  assert.equal(text(prSegs({ number: 12, state: 'closed', by: 'a-very-long-github-login' })), '#12 closed · a-very-long-gi…');
});
