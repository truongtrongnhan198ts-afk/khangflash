#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  SHARD_COUNT,
  computeContentHash,
  fnv1aShard,
  loadCuratedMap,
  loadJsonlMap,
  loadRepoCards,
  validateBilingualCollocations
} from './lib/collocations-core.mjs';

function parseArgs(argv) {
  const args = {
    repoRoot: process.cwd(),
    workDir: null,
    bumpCacheVersion: '3',
    requireReview: true,
    allowPartial: false
  };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--repo') args.repoRoot = path.resolve(argv[++i]);
    else if (t === '--work-dir') args.workDir = path.resolve(argv[++i]);
    else if (t === '--bump-cache-version') args.bumpCacheVersion = argv[++i];
    else if (t === '--skip-review-gate') args.requireReview = false;
    else if (t === '--allow-partial') args.allowPartial = true;
  }
  if (!args.workDir) args.workDir = path.join(args.repoRoot, '.collocations-work');
  return args;
}

export function mergeAndBuild({
  repoRoot = process.cwd(),
  workDir = path.join(repoRoot, '.collocations-work'),
  bumpCacheVersion = '3',
  requireReview = true,
  allowPartial = false
} = {}) {
  const { eligibleById, excluded, exceptions } = loadRepoCards(repoRoot);
  const curatedById = loadCuratedMap(repoRoot);
  const generatedMap = loadJsonlMap(path.join(workDir, 'generated.jsonl'));
  const reviewedMap = loadJsonlMap(path.join(workDir, 'reviewed.jsonl'));

  const approvedById = new Map();
  const missingIds = [];
  const unreviewedIds = [];

  for (const [id, card] of eligibleById.entries()) {
    const curated = curatedById.get(id) || [];
    const requiredCuratedEn = curated.map(x => x.en);

    let candidate = null;
    const gen = generatedMap.get(id);
    if (gen) {
      const genCheck = validateBilingualCollocations(card.term, gen.collocations);
      if (genCheck.ok) candidate = genCheck.cleaned;
    }
    if (!candidate) {
      const curatedCheck = validateBilingualCollocations(card.term, curated, requiredCuratedEn);
      if (curatedCheck.ok) candidate = curatedCheck.cleaned;
    }

    if (!candidate) {
      missingIds.push(id);
      continue;
    }

    if (requireReview) {
      const contentHash = computeContentHash(candidate);
      const rev = reviewedMap.get(id);
      if (!rev || rev.contentHash !== contentHash || rev.ok !== true) {
        unreviewedIds.push(id);
        continue;
      }
    }

    approvedById.set(id, candidate);
  }

  if (!allowPartial && (missingIds.length > 0 || unreviewedIds.length > 0)) {
    const err = new Error(
      `Build refused: missing=${missingIds.length}, unreviewed_or_rejected=${unreviewedIds.length} out of ${eligibleById.size} eligible cards.`
    );
    err.report = {
      eligibleVocabCards: eligibleById.size,
      approvedCards: approvedById.size,
      missingCount: missingIds.length,
      unreviewedCount: unreviewedIds.length
    };
    throw err;
  }

  const curatedLines = [...approvedById.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([id, items]) => `${id}|${items.map(x => `${x.en}::${x.vi}`).join('|')}`);
  fs.writeFileSync(
    path.join(repoRoot, 'flashcard-collocations-curated.txt'),
    curatedLines.join('\n') + (curatedLines.length ? '\n' : '')
  );

  const shards = Array.from({ length: SHARD_COUNT }, () => Object.create(null));
  for (const [id, items] of approvedById.entries()) {
    const card = eligibleById.get(id);
    if (!card) continue;
    shards[fnv1aShard(card.normTerm)]['card:' + id] = items.map(x => [x.en, x.vi]);
  }

  const outDir = path.join(repoRoot, 'flashcard-collocations');
  fs.mkdirSync(outDir, { recursive: true });
  for (let i = 0; i < SHARD_COUNT; i++) {
    fs.writeFileSync(path.join(outDir, `${i}.json`), JSON.stringify(shards[i]) + '\n');
  }

  let cacheBumped = false;
  if (bumpCacheVersion) {
    const backJsPath = path.join(repoRoot, 'flashcard-back.js');
    if (fs.existsSync(backJsPath)) {
      const src = fs.readFileSync(backJsPath, 'utf8');
      const updated = src.replace(/(\.json\?v=)[^'"]+/g, `$1${bumpCacheVersion}`);
      if (updated !== src) {
        fs.writeFileSync(backJsPath, updated);
        cacheBumped = true;
      }
    }
  }

  let verifiedOnDisk = 0;
  const loadedShards = Array.from({ length: SHARD_COUNT }, (_, i) =>
    JSON.parse(fs.readFileSync(path.join(outDir, `${i}.json`), 'utf8'))
  );
  for (const [id, card] of eligibleById.entries()) {
    const row = loadedShards[fnv1aShard(card.normTerm)];
    const raw = row?.['card:' + id];
    if (validateBilingualCollocations(card.term, raw).ok) verifiedOnDisk++;
  }

  return {
    eligibleVocabCards: eligibleById.size,
    excludedCards: excluded.length,
    exceptionCards: exceptions.length,
    approvedCards: approvedById.size,
    verifiedWith4BilingualCollocations: verifiedOnDisk,
    missingCount: missingIds.length,
    unreviewedCount: unreviewedIds.length,
    shardsWritten: SHARD_COUNT,
    cacheBumped
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2));
  try {
    const report = mergeAndBuild(args);
    console.log(JSON.stringify(report, null, 2));
  } catch (err) {
    if (err.report) console.error(JSON.stringify(err.report, null, 2));
    console.error(err.message);
    process.exit(1);
  }
}
