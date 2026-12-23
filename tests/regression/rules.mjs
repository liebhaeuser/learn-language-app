// Learning rules: level and due day, forgiving, points limits, multiple-choice distractors.
import assert from 'node:assert/strict';
const r = await import('../../src/lib/rules.ts');
const T = '2026-03-10', word = (o = {}) => ({ id: 'a', kind: 'word', term: 'glass', tr: 'Glas', level: 0, ...o });
const after = (it, ...a) => { r.onCorrect(it, ...a); return [it.level, it.due]; };
assert.deepEqual(after(word(), 'ok', 'mc', T), [1, '2026-03-11']);
assert.deepEqual(after(word({ level: 1, up: T, due: '2026-03-11' }), 'ok', 'type', T), [1, '2026-03-11']);   // one level a day
assert.deepEqual(after(word({ level: 3, due: T }), 'ok', 'mc', T), [3, '2026-03-11']);                       // mode can't prove more
assert.deepEqual(after(word({ level: 4, due: '2026-03-24' }), 'ok', 'type', T), [4, '2026-03-24']);          // too early
assert.deepEqual(after(word({ level: 4, due: T, fg: '2026-03-08' }), 'ok', 'type', T), [4, '2026-03-17']);   // slipped lately
assert.deepEqual(after(word({ level: 2, due: T }), 'almost', 'type', T), [2, '2026-03-11']);
assert.deepEqual(after(word(), 'ok', 'type', T, true), [2, '2026-03-13']);                                   // quick test
const w = word({ level: 3 }); r.onWrong(w, false, T); assert.deepEqual([w.level, w.miss, w.due], [3, 1, '2026-03-11']);
r.onWrong(w, false, T); assert.deepEqual([w.level, w.miss], [2, 2]);
const n = word(); r.onWrong(n, true, T); assert.deepEqual([n.level, n.miss], [0, undefined]);
const c = { res: 'ok', mode: 'type', hits: 1, levelBefore: 0, worthless: false, streak: 0, day: { n: 0, flash: 0, bonus: 0 }, round: { flash: 0, bonus: 0 } };
const p = o => r.pointsFor({ ...c, ...o }).p;
assert.equal(p({}), 20); assert.equal(p({ res: 'almost' }), 10); assert.equal(p({ hits: 3 }), 10);
assert.equal(p({ day: { n: 300, flash: 0, bonus: 0 } }), 10); assert.equal(p({ day: { n: 450, flash: 0, bonus: 0 } }), 0);
assert.equal(p({ worthless: true, streak: 5 }), 0); assert.equal(p({ streak: 5 }), 30);
assert.equal(p({ mode: 'flash', round: { flash: 15, bonus: 0 } }), 0); assert.equal(p({ mode: 'build', letters: true }), 12);
const all = [word(), word({ id: 'b', tr: 'Brille' }), word({ id: 'c', term: 'cup', tr: 'Tasse' }), word({ id: 'd', term: 'mug', tr: 'Tasse' })];
assert.deepEqual(r.distractors(all, all[0], 'tr'), ['Tasse']);
assert.deepEqual(r.distractors(all, all[2], 'term'), ['glass']);
console.log('ok');
