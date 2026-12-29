// Tests for the pure logic in logic.js and plates.js. No dependencies: run with `node --test tests/`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function load(...files) {
  const sandbox = { Forge: { i18n: { t: (k) => k, locale: () => 'es' } }, crypto: globalThis.crypto };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  for (const f of files) vm.runInContext(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), sandbox, { filename: f });
  return sandbox.Forge;
}

const { logic, plates } = load('logic.js', 'plates.js');
const plain = (v) => JSON.parse(JSON.stringify(v));

test('toNumber parses comma decimals and rejects invalid or negative input', () => {
  assert.equal(logic.toNumber('2,5'), 2.5);
  assert.equal(logic.toNumber(' 10 '), 10);
  assert.equal(logic.toNumber(''), null);
  assert.equal(logic.toNumber('-1'), null);
  assert.equal(logic.toNumber(null), null);
  assert.equal(logic.toInt('7.6'), 8);
});

test('moveItem swaps neighbours and ignores out-of-range moves', () => {
  const list = ['a', 'b', 'c'];
  logic.moveItem(list, 0, 1);
  assert.deepEqual(list, ['b', 'a', 'c']);
  logic.moveItem(list, 0, -1);
  assert.deepEqual(list, ['b', 'a', 'c']);
});

test('countSets counts total and completed sets', () => {
  const session = { exercises: [{ sets: [{ done: true }, { done: false }] }, { sets: [{ done: true }] }] };
  assert.deepEqual(plain(logic.countSets(session)), { total: 3, done: 2 });
});

test('exerciseProgress tracks best weight, PRs and Epley 1RM', () => {
  // entries come newest first
  const entries = [
    { session: { id: 's3', finishedAt: 3 }, sets: [{ weight: 90, reps: 5 }] },
    { session: { id: 's2', finishedAt: 2 }, sets: [{ weight: 100, reps: 1 }] },
    { session: { id: 's1', finishedAt: 1 }, sets: [{ weight: 80, reps: 10 }] },
  ];
  const r = logic.exerciseProgress(entries);
  assert.equal(r.best, 100);
  assert.deepEqual(plain(Object.keys(r.prs).sort()), ['s1', 's2']);
  assert.equal(r.e1rm, 106.7); // 80 * (1 + 10/30)
  assert.deepEqual(plain(r.points).map((p) => p.ts), [1, 2, 3]);
});

test('plates.solve finds an exact, symmetric load', () => {
  const r = plates.solve(100, 20, [{ w: 20, count: 2 }, { w: 10, count: 2 }, { w: 5, count: 2 }]);
  assert.equal(r.status, 'exact');
  assert.equal(r.total, 100);
  assert.equal(r.side, 40);
  assert.deepEqual(plain(r.perSide), [{ w: 20, n: 2 }]);
});

test('plates.solve prefers fewer plates for the same weight', () => {
  const r = plates.solve(60, 20, [{ w: 20, count: 1 }, { w: 10, count: 4 }]);
  assert.deepEqual(plain(r.perSide), [{ w: 20, n: 1 }]);
});

test('plates.solve never exceeds the target', () => {
  const r = plates.solve(63, 20, [{ w: 5, count: 10 }]);
  assert.equal(r.status, 'closest');
  assert.equal(r.total, 60);
  assert.equal(r.diff, 3);
});

test('plates.solve respects disabled plates and max counts', () => {
  const r = plates.solve(100, 20, [{ w: 20, count: 2, on: false }, { w: 10, count: 1 }]);
  assert.equal(r.total, 40);
});

test('plates.solve handles invalid input and targets below the bar', () => {
  assert.equal(plates.solve('abc', 20, []).status, 'invalid');
  assert.equal(plates.solve(10, 20, []).status, 'below-bar');
  assert.equal(plates.solve(plates.MAX_TARGET + 1, 20, []).reason, 'max');
});
