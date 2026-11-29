import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {
  normalizeHeadword,
  fnv1a32,
  detailShardOf,
} from '../scripts/build-dictionary-index.mjs';

const ROOT = process.cwd();
const indexPath = path.join(ROOT, 'static-data/dictionary-index.json');
const coveragePath = path.join(ROOT, 'static-data/dictionary-coverage.json');

const indexData = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
const coverageData = JSON.parse(fs.readFileSync(coveragePath, 'utf8'));
const posTable = indexData.posTable || [''];

function normalizeVi(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function loadDetail(term) {
  const key = normalizeHeadword(term);
  const shardIdx = detailShardOf(key);
  const shard = JSON.parse(
    fs.readFileSync(
      path.join(ROOT, 'static-data/dictionary-details', `${shardIdx}.json`),
      'utf8'
    )
  );
  return shard[key];
}

function loadCollocationsForCard(term, cardId) {
  const key = normalizeHeadword(term);
  const shard = fnv1a32(key) % 32;
  const rows = JSON.parse(
    fs.readFileSync(
      path.join(ROOT, 'flashcard-collocations', `${shard}.json`),
      'utf8'
    )
  );
  return rows['card:' + cardId] || rows[key] || [];
}

test('coverage audit accounts for 100% of library vocab cards and logs excluded grammar cards', () => {
  assert.equal(
    coverageData.totalVocabCardsInLibrary + coverageData.excludedCount,
    coverageData.totalUniqueCardsInLibrary
  );
  assert.equal(coverageData.searchableVocabCards, coverageData.totalVocabCardsInLibrary);
  assert.equal(coverageData.mergedHeadwordEntries, indexData.entries.length);
  assert.ok(coverageData.searchableVocabCards >= 60000);
  assert.equal(coverageData.excludedCards.length, coverageData.excludedCount);
  for (const ex of coverageData.excludedCards) {
    assert.ok(ex.id && ex.reason, 'every excluded card has id and reason');
  }
});

test('primary education and secondary education exist with real card IDs, examples, and clean bilingual collocations', () => {
  const pri = loadDetail('primary education');
  assert.ok(pri && pri.senses.length >= 1);
  assert.equal(pri.senses[0].cardId, '174695a93d95c0');
  assert.equal(pri.senses[0].definition, 'giáo dục tiểu học');
  assert.ok(pri.senses[0].example.length > 20);
  assert.equal(pri.senses[0].cefr, '', 'never fabricates CEFR when source lacks it');

  const sec = loadDetail('secondary education');
  assert.ok(sec && sec.senses.length >= 1);
  assert.equal(sec.senses[0].cardId, '190942b7a7a50b');
  assert.ok(
    sec.senses[0].example.includes('Although secondary education'),
    'original example sentence remains intact'
  );

  const secCollocs = loadCollocationsForCard('secondary education', sec.senses[0].cardId);
  assert.equal(secCollocs.length, 4);
  const enList = secCollocs.map((x) => x[0].toLowerCase());
  assert.ok(enList.includes('complete secondary education'));
  assert.ok(enList.includes('access to secondary education'));
  assert.ok(
    !enList.some((x) => x.startsWith('although ')),
    'clause fragment Although secondary education must never appear in collocations'
  );
});

test('long expansion-pack phrase and multi-sense card are indexed and retrievable', () => {
  const longPhrase = loadDetail('serve as a decisive driver of outcomes');
  assert.ok(longPhrase && longPhrase.senses.length === 1);
  assert.equal(longPhrase.senses[0].cardId, 'gdn400-0402');

  const multi = loadDetail('job security');
  assert.ok(multi && multi.senses.length >= 1);
  const extraCount = (multi.senses[0].extraSenses || []).length;
  assert.ok(extraCount >= 1, 'job security preserves distinct meanings from variants');
});

test('unaccented Vietnamese lookup finds primary education', () => {
  const q = normalizeVi('giao duc tieu hoc');
  const hit = indexData.entries.find(
    (row) => normalizeVi(row[1]).includes(q) && normalizeHeadword(row[0]) === 'primary education'
  );
  assert.ok(hit, 'giao duc tieu hoc matches primary education');
  assert.equal(hit[0], 'primary education');
  assert.ok(hit[1].includes('giáo dục tiểu học'), 'original accented Vietnamese spelling preserved');
});

test('tu-dien.js runtime helpers filter clause fragments and execute cleanly in sandboxed VM', () => {
  const scriptSrc = fs.readFileSync(path.join(ROOT, 'tu-dien.js'), 'utf8');
  const noopEl = () => ({
    hidden: false,
    value: '',
    innerHTML: '',
    textContent: '',
    dataset: {},
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener() {},
    setAttribute() {},
    removeAttribute() {},
    replaceChildren() {},
    appendChild() {},
    querySelectorAll: () => [],
  });
  const ctx = {
    window: {},
    document: {
      title: '',
      getElementById: () => noopEl(),
      querySelectorAll: () => [],
      addEventListener() {},
      createElement: () => noopEl(),
      createTextNode: (t) => ({ textContent: t }),
    },
    location: { pathname: '/tu-dien', search: '' },
    history: { pushState() {} },
    addEventListener() {},
    scrollTo() {},
    URLSearchParams,
    fetch: async (url) => {
      const clean = String(url).split('?')[0].replace(/^\//, '');
      const full = path.join(ROOT, clean);
      if (!fs.existsSync(full)) return { ok: false, status: 404 };
      const txt = fs.readFileSync(full, 'utf8');
      return { ok: true, status: 200, json: async () => JSON.parse(txt) };
    },
    setTimeout,
    clearTimeout,
    console,
  };
  ctx.window = ctx;
  vm.runInNewContext(scriptSrc, ctx, { filename: 'tu-dien.js' });

  const H = ctx.window.KDictionaryHelpers;
  assert.ok(H, 'KDictionaryHelpers exported');
  assert.equal(H.isBlockedCollocationFragment('Although secondary education'), true);
  assert.equal(H.isBlockedCollocationFragment('Because primary education'), true);
  assert.equal(H.isBlockedCollocationFragment('secondary education should'), true);
  assert.equal(H.isBlockedCollocationFragment('complete secondary education'), false);
  assert.equal(H.isBlockedCollocationFragment('access to secondary education'), false);

  const filtered = H.filterCollocations([
    ['Although secondary education', 'Mặc dù giáo dục trung học'],
    ['complete secondary education', 'hoàn thành bậc trung học'],
    ['access to secondary education', 'khả năng tiếp cận giáo dục trung học'],
  ]);
  assert.equal(filtered.length, 2);
  assert.equal(filtered[0].en, 'complete secondary education');
  assert.equal(filtered[1].en, 'access to secondary education');
});

test('example-explanations shards exist for primary education and secondary education with full sections', () => {
  const idx = new Set(
    JSON.parse(fs.readFileSync(path.join(ROOT, 'example-explanations/index.json'), 'utf8'))
  );
  for (const term of ['primary education', 'secondary education']) {
    const detail = loadDetail(term);
    const ex = detail.senses[0].example;
    const hash = crypto.createHash('sha256').update(ex).digest('hex').slice(0, 24);
    assert.ok(idx.has(hash), `${term} example exists in example-explanations index`);
    const shard = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'example-explanations', `${hash.slice(0, 2)}.json`), 'utf8')
    );
    const row = shard[hash];
    assert.equal(row.en, ex);
    assert.ok(row.translation && row.chunks?.length > 0 && row.note);
  }
});

test('tu-dien routing, sidebar integration, and responsive CSS rules exist', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  assert.ok(
    vercel.rewrites.some((r) => r.source === '/tu-dien' && r.destination === '/tu-dien.html'),
    'vercel.json rewrites /tu-dien to /tu-dien.html'
  );
  const shell = fs.readFileSync(path.join(ROOT, 'shell.js'), 'utf8');
  assert.ok(shell.includes("'tu-dien','tu-dien.html'"), 'shell.js adds Từ điển sidebar link');
  const css = fs.readFileSync(path.join(ROOT, 'tu-dien.css'), 'utf8');
  assert.ok(css.includes('minmax(0, 2fr) minmax(0, 1fr)'), 'desktop 2:1 layout defined');
  assert.ok(css.includes('@media (max-width: 960px)'), 'mobile 1-column breakpoint defined');
  assert.ok(posTable.length >= 1);
});
