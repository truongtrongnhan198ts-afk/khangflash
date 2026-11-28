import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import {
  computeContentHash,
  fnv1aShard,
  validateBilingualCollocations
} from '../scripts/lib/collocations-core.mjs';
import { runAudit } from '../scripts/audit-collocations.mjs';
import { mergeAndBuild } from '../scripts/merge-and-build-collocations.mjs';
import { packageFinalPush } from '../scripts/package-final-push.mjs';

function makeTempRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-e60fe22-test-'));
  fs.mkdirSync(path.join(dir, 'static-data', 'topics'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'flashcard-collocations'), { recursive: true });
  return dir;
}

test('rejects clause fragments and enforces bilingual {en, vi}', () => {
  const bad = validateBilingualCollocations('secondary education', [
    { en: 'Although secondary education', vi: 'mặc dù giáo dục trung học' },
    { en: 'complete secondary education', vi: 'hoàn thành giáo dục trung học' },
    { en: 'access to secondary education', vi: 'tiếp cận giáo dục trung học' },
    { en: 'free secondary education', vi: 'giáo dục trung học miễn phí' }
  ]);
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some(e => e.startsWith('clause_fragment_at_0')));
});

test('handles real e60fe22 definition/variants schema, homographs, contentHash gate, and final-push ZIP', () => {
  const repo = makeTempRepo();
  try {
    fs.writeFileSync(
      path.join(repo, 'data.json'),
      JSON.stringify({
        cards: [
          {
            id: 'c_curated',
            term: 'academic achievement',
            definition: 'thành tích học tập',
            label: 'Collocation · IELTS',
            variants: [{ example: 'Schools measure academic achievement.' }],
            studyKind: 'vocabulary'
          },
          {
            id: 'c_bank_fin',
            term: 'bank',
            definition: 'ngân hàng',
            label: 'Danh từ',
            variants: [{ example: 'She opened a bank account.' }],
            studyKind: 'vocabulary'
          },
          {
            id: 'c_bank_riv',
            term: 'bank',
            definition: 'bờ sông',
            label: 'Danh từ',
            variants: [{ example: 'They walked along the river bank.' }],
            studyKind: 'vocabulary'
          },
          {
            id: 'c_grammar',
            term: 'Not only [aux+S+V], but [S+also+V]',
            definition: 'Không những... mà còn',
            studyKind: 'grammar'
          }
        ]
      })
    );

    fs.writeFileSync(
      path.join(repo, 'flashcard-collocations-curated.txt'),
      'c_curated|improve academic achievement|predict academic achievement|gaps in academic achievement|a decline in academic achievement\n'
    );
    fs.copyFileSync(
      path.resolve(path.dirname(new URL(import.meta.url).pathname), '../flashcard-back.js'),
      path.join(repo, 'flashcard-back.js')
    );
    fs.copyFileSync(
      path.resolve(path.dirname(new URL(import.meta.url).pathname), '../flashcard-back.css'),
      path.join(repo, 'flashcard-back.css')
    );

    const workDir = path.join(repo, '.collocations-work');
    const audit1 = runAudit(repo, workDir);
    assert.equal(audit1.summary.eligibleVocabCards, 3);
    assert.equal(audit1.summary.excludedCards, 1);
    assert.equal(audit1.summary.curatedNeedingTranslation, 1);
    assert.equal(audit1.queue.find(q => q.id === 'c_bank_fin').example, 'She opened a bank account.');

    const genItems = [
      {
        id: 'c_curated',
        inputHash: audit1.queue.find(q => q.id === 'c_curated').inputHash,
        collocations: [
          { en: 'improve academic achievement', vi: 'cải thiện thành tích học tập' },
          { en: 'predict academic achievement', vi: 'dự đoán thành tích học tập' },
          { en: 'gaps in academic achievement', vi: 'khoảng cách về thành tích học tập' },
          { en: 'a decline in academic achievement', vi: 'sự suy giảm thành tích học tập' }
        ]
      },
      {
        id: 'c_bank_fin',
        inputHash: audit1.queue.find(q => q.id === 'c_bank_fin').inputHash,
        collocations: [
          { en: 'open a bank account', vi: 'mở tài khoản ngân hàng' },
          { en: 'central bank policy', vi: 'chính sách ngân hàng trung ương' },
          { en: 'commercial bank loan', vi: 'khoản vay ngân hàng thương mại' },
          { en: 'local bank branch', vi: 'chi nhánh ngân hàng địa phương' }
        ]
      },
      {
        id: 'c_bank_riv',
        inputHash: audit1.queue.find(q => q.id === 'c_bank_riv').inputHash,
        collocations: [
          { en: 'along the river bank', vi: 'dọc theo bờ sông' },
          { en: 'muddy river bank', vi: 'bờ sông lầy lội' },
          { en: 'steep grassy bank', vi: 'bờ cỏ dốc' },
          { en: 'eroded stream bank', vi: 'bờ suối bị xói mòn' }
        ]
      }
    ];
    fs.writeFileSync(
      path.join(workDir, 'generated.jsonl'),
      genItems.map(g => JSON.stringify({ ...g, contentHash: computeContentHash(g.collocations) })).join('\n') + '\n'
    );

    assert.throws(() => packageFinalPush({ repoRoot: repo, workDir }), /Build refused/);

    fs.writeFileSync(
      path.join(workDir, 'reviewed.jsonl'),
      genItems.map(g => JSON.stringify({ id: g.id, contentHash: computeContentHash(g.collocations), ok: true, issue: '' })).join('\n') + '\n'
    );

    const pkg = packageFinalPush({ repoRoot: repo, workDir });
    assert.equal(pkg.report.verifiedWith4BilingualCollocations, 3);
    assert.equal(fs.existsSync(pkg.zipPath), true);

    const bankShardIdx = fnv1aShard('bank');
    const bankShard = JSON.parse(fs.readFileSync(path.join(repo, 'flashcard-collocations', `${bankShardIdx}.json`), 'utf8'));
    assert.deepEqual(bankShard['card:c_bank_fin'][0], ['open a bank account', 'mở tài khoản ngân hàng']);
    assert.deepEqual(bankShard['card:c_bank_riv'][0], ['along the river bank', 'dọc theo bờ sông']);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
  }
});

test('flashcard-back.js e60fe22 parses bilingual tuples, objects, and legacy strings with ?v=3', () => {
  const src = fs.readFileSync(
    path.resolve(path.dirname(new URL(import.meta.url).pathname), '../flashcard-back.js'),
    'utf8'
  );
  const sandbox = { window: {} };
  vm.runInNewContext(src, sandbox);
  const { parseCollocationItem } = sandbox.window.KFlashcardBack;

  assert.deepEqual({ ...parseCollocationItem(['open a bank account', 'mở tài khoản ngân hàng']) }, {
    en: 'open a bank account',
    vi: 'mở tài khoản ngân hàng'
  });
  assert.deepEqual({ ...parseCollocationItem('legacy phrase') }, { en: 'legacy phrase', vi: '' });
  assert.equal(src.includes('.json?v=3'), true);
});
