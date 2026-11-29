import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fnv1a32, normalizeHeadword } from '../scripts/build-dictionary-index.mjs';

const ROOT = process.cwd();
const REL_DIR = path.join(ROOT, 'flashcard-relations');
const AUDIT_PATH = path.join(ROOT, 'static-data/relations-audit.json');

test('all 32 flashcard-relations shards exist and cover all 60,155 vocabulary cards', () => {
  const audit = JSON.parse(fs.readFileSync(AUDIT_PATH, 'utf8'));
  assert.equal(audit.totalCards, 60155);
  assert.equal(audit.shards, 32);

  let totalKeys = 0;
  for (let i = 0; i < 32; i++) {
    const f = path.join(REL_DIR, `${i}.json`);
    assert.ok(fs.existsSync(f), `missing shard ${i}.json`);
    const obj = JSON.parse(fs.readFileSync(f, 'utf8'));
    const keys = Object.keys(obj);
    totalKeys += keys.length;
    for (const k of keys) {
      assert.ok(k.startsWith('card:'), `key ${k} must start with card:`);
      const rec = obj[k];
      assert.ok(Array.isArray(rec.s) && rec.s.length <= 4);
      assert.ok(Array.isArray(rec.a) && rec.a.length <= 4);
    }
  }
  assert.equal(totalKeys, 60155);
});

test('primary education, secondary education, and expansion cards have clean synonyms & antonyms in shards', () => {
  const lookup = (term, cardId) => {
    const key = normalizeHeadword(term);
    const shard = fnv1a32(key) % 32;
    const obj = JSON.parse(fs.readFileSync(path.join(REL_DIR, `${shard}.json`), 'utf8'));
    return obj['card:' + cardId];
  };

  const pri = lookup('primary education', '174695a93d95c0');
  assert.equal(pri.s.length, 4);
  assert.equal(pri.a.length, 4);
  assert.ok(pri.s.includes('elementary education'));

  const sec = lookup('secondary education', '190942b7a7a50b');
  assert.equal(sec.s.length, 4);
  assert.equal(sec.a.length, 4);
  assert.ok(sec.s.includes('high school education'));

  const exp = lookup('alleviating bottlenecks along arterial routes', 'vnew10-1365');
  assert.equal(exp.s.length, 4);
  assert.equal(exp.a.length, 4);
  assert.ok(!exp.s.some((x) => x.includes('_')));
});

test('relations.js and tu-dien.js both read flashcard-relations shards', () => {
  const relJs = fs.readFileSync(path.join(ROOT, 'relations.js'), 'utf8');
  const tdJs = fs.readFileSync(path.join(ROOT, 'tu-dien.js'), 'utf8');
  assert.ok(relJs.includes('/flashcard-relations/'));
  assert.ok(tdJs.includes('/flashcard-relations/'));
});
