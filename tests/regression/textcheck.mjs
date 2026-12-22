// Answer checking: sentences are not split at commas, same-gender articles are only "almost".
import assert from 'node:assert/strict';
const { check, checkLenient } = await import('../../src/lib/text.ts');
assert.equal(check('salut', 'Salut, ça va ?'), 'no');
assert.equal(check('yes', 'Yes, I do.'), 'no');
assert.equal(check('yes please', 'Yes, please.'), 'ok');
assert.equal(check('yes i do', 'Yes, I do.'), 'ok');
assert.equal(check('hallo', 'hallo, tschüss'), 'ok');
assert.equal(check('to help', 'to help sb., to assist sb.'), 'ok');
assert.equal(check('I come from Linz', 'I am from Linz. / I come from Linz.'), 'ok');
assert.equal(check('une copine', 'la copine'), 'almost');
assert.equal(check('ein Freund', 'der Freund'), 'almost');
assert.equal(check('ein Haus', 'das Haus'), 'almost');
assert.equal(checkLenient('ein Haus', 'das Haus', 'de'), 'spelling');
assert.equal(check('un copine', 'la copine'), 'no');
assert.equal(check('die Hund', 'der Hund'), 'no');
console.log('ok');
