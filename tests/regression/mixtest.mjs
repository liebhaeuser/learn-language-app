// Unit tests for the mix rules in src/lib/mix.ts (node:test, same shape as Vitest).
// Run: node --test tests/regression/mixtest.mjs   (Node >= 22.18 strips the types)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mixMode, mixNext, needsIntro } from '../../src/lib/mix.ts';

const word = (id, extra = {}) => ({ id, kind: 'word', level: 0, ...extra });
const deepFreeze = o => { Object.values(o).forEach(v => v && typeof v === 'object' && deepFreeze(v)); return Object.freeze(o); };

test('self-rated cards are never picked in the mix', () => {
  for (let lv = 0; lv <= 5; lv++) for (const voice of [true, false]) for (let k = 0; k < 50; k++) {
    const m = mixMode(word('a', { level: lv, due: '2026-01-01' }), { voice, rnd: () => k / 50 });
    assert.notEqual(m, 'flash'); assert.ok(['mc', 'type', 'listen'].includes(m), m);
  }
});
test('typing only from level 2, listening only with a voice, sentences always build', () => {
  const seen = lv => new Set([...Array(30).keys()].map(k => mixMode(word('a', { level: lv, due: 'x' }), { voice: true, rnd: () => k / 30 })));
  assert.ok(!seen(1).has('type')); assert.ok(seen(2).has('type')); assert.ok(seen(1).has('listen'));
  assert.ok(![...Array(30).keys()].some(k => mixMode(word('a', { level: 3, due: 'x' }), { voice: false, rnd: () => k / 30 }) === 'listen'));
  assert.equal(mixMode({ id: 's', kind: 'sentence', level: 0 }, { voice: true }), 'build');
  assert.equal(mixMode({ id: 's', kind: 'sentence', level: 4 }, { voice: true, rnd: () => 0.99 }), 'build');
});
test('a level-0 word gets "new word" exactly once, then a checked question (multiple choice)', () => {
  const a = word('a'), items = { a };
  let round = { introduced: [] };
  const s1 = mixNext(round, () => a, id => items[id], { voice: true, rnd: () => 0.99 });
  assert.equal(s1.intro, true); assert.equal(s1.it, a);
  const s2 = mixNext(s1.round, () => assert.fail('pending word must come first'), id => items[id], { voice: true, rnd: () => 0.99 });
  assert.equal(s2.intro, false); assert.equal(s2.it, a); assert.equal(s2.mode, 'mc');
  // picked again later in the same round (still never practised, e.g. state not saved yet): no second intro
  const s3 = mixNext(s2.round, () => a, id => items[id], { voice: true, rnd: () => 0.5 });
  assert.equal(s3.intro, false); assert.notEqual(s3.mode, 'flash');
  assert.deepEqual(s3.round.introduced, ['a']);
});
test('practised words and sentences get no intro', () => {
  assert.equal(needsIntro(word('a', { level: 1, due: 'x' }), []), false);
  assert.equal(needsIntro(word('a', { miss: 1 }), []), false);
  assert.equal(needsIntro({ id: 's', kind: 'sentence', level: 0 }, []), false);
  const s = mixNext({ introduced: [] }, () => ({ id: 's', kind: 'sentence', level: 0 }), () => undefined, { voice: true });
  assert.equal(s.intro, false); assert.equal(s.mode, 'build');
});
test('"new word" changes no points, level, streak or due date', () => {
  const a = deepFreeze(word('a')), round = deepFreeze({ introduced: [] });
  const before = JSON.stringify(a);
  const s = mixNext(round, () => a, () => a, { voice: true });   // frozen objects: any write would throw
  assert.equal(s.intro, true);
  assert.equal(JSON.stringify(a), before);
  assert.deepEqual(Object.keys(s).sort(), ['intro', 'it', 'mode', 'round']);   // nothing about points or streak
});
test('a pending word that is gone (deleted) falls back to a normal pick', () => {
  const b = word('b', { level: 2, due: 'x' });
  const s = mixNext({ introduced: ['a'], pending: 'a' }, () => b, () => undefined, { voice: false, rnd: () => 0 });
  assert.equal(s.it, b); assert.equal(s.intro, false); assert.equal(s.round.pending, undefined);
});
