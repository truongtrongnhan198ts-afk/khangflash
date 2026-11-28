#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  computeContentHash,
  computeInputHash,
  loadCuratedMap,
  loadJsonlMap,
  loadRepoCards,
  validateBilingualCollocations
} from './lib/collocations-core.mjs';

export function runAudit(repoRoot = process.cwd(), workDir = path.join(repoRoot, '.collocations-work')) {
  const { files, rawCount, eligibleById, excluded, exceptions, homographTerms } = loadRepoCards(repoRoot);
  const curatedById = loadCuratedMap(repoRoot);
  const generatedMap = loadJsonlMap(path.join(workDir, 'generated.jsonl'));
  const reviewedMap = loadJsonlMap(path.join(workDir, 'reviewed.jsonl'));

  fs.mkdirSync(workDir, { recursive: true });

  const categoryCounts = {};
  const queue = [];
  const reviewQueue = [];
  let completeAndReviewed = 0;
  let curatedNeedingTranslation = 0;
  let structurallyCompleteAwaitingReview = 0;

  for (const card of eligibleById.values()) {
    categoryCounts[card.category] = (categoryCounts[card.category] || 0) + 1;

    const curated = curatedById.get(card.id) || [];
    const requiredCuratedEn = curated.map(x => x.en);
    const inputHash = computeInputHash(card, curated);

    let candidate = null;
    const curatedCheck = validateBilingualCollocations(card.term, curated, requiredCuratedEn);
    if (curatedCheck.ok) {
      candidate = curatedCheck.cleaned;
    } else {
      const gen = generatedMap.get(card.id);
      if (gen && gen.inputHash === inputHash) {
        const genCheck = validateBilingualCollocations(card.term, gen.collocations, requiredCuratedEn, { requireSentence: true });
        if (genCheck.ok) candidate = genCheck.cleaned;
      }
    }

    if (candidate) {
      const contentHash = computeContentHash(candidate);
      const rev = reviewedMap.get(card.id);
      const isApproved = rev && rev.contentHash === contentHash && rev.ok === true;
      const isRejected = rev && rev.contentHash === contentHash && rev.ok === false;

      if (isApproved) {
        completeAndReviewed++;
        continue;
      }

      if (isRejected) {
        // Surgical replacement: preserve passing collocations and regenerate ONLY rejected indices
        const badIndices = new Set(
          Array.isArray(rev.rejected) ? rev.rejected.map(r => Number(r.index)).filter(n => Number.isInteger(n) && n >= 0 && n < 4) : []
        );
        const keptItems = badIndices.size > 0 && badIndices.size < 4
          ? candidate.filter((_, idx) => !badIndices.has(idx))
          : [];
        const feedback = Array.isArray(rev.rejected) && rev.rejected.length
          ? rev.rejected.map(r => `[#${r.index}: ${r.reason}]`).join('; ')
          : (rev.issue || 'rejected_in_review');

        queue.push({
          id: card.id,
          taskType: keptItems.length > 0 ? 'replace_rejected' : (curated.length === 4 ? 'translate_curated' : 'generate'),
          term: card.term,
          normTerm: card.normTerm,
          meaning: card.meaning,
          pos: card.pos,
          example: card.example,
          category: card.category,
          isHomograph: card.isHomograph,
          curated,
          keptItems,
          requiredCuratedEn: [...new Set([...requiredCuratedEn, ...keptItems.map(x => x.en)])],
          previousFeedback: feedback,
          inputHash
        });
        continue;
      }

      structurallyCompleteAwaitingReview++;
      reviewQueue.push({
        id: card.id,
        term: card.term,
        meaning: card.meaning,
        pos: card.pos,
        example: card.example,
        collocations: candidate,
        contentHash
      });
      continue;
    }

    const needsOnlyVi = curated.length === 4 && curated.every(x => x.en && !x.vi);
    if (needsOnlyVi) curatedNeedingTranslation++;

    queue.push({
      id: card.id,
      taskType: needsOnlyVi ? 'translate_curated' : 'generate',
      term: card.term,
      normTerm: card.normTerm,
      meaning: card.meaning,
      pos: card.pos,
      example: card.example,
      category: card.category,
      isHomograph: card.isHomograph,
      curated,
      keptItems: [],
      requiredCuratedEn,
      inputHash
    });
  }

  fs.writeFileSync(
    path.join(workDir, 'queue.jsonl'),
    queue.map(item => JSON.stringify(item)).join('\n') + (queue.length ? '\n' : '')
  );
  fs.writeFileSync(
    path.join(workDir, 'review-queue.jsonl'),
    reviewQueue.map(item => JSON.stringify(item)).join('\n') + (reviewQueue.length ? '\n' : '')
  );
  fs.writeFileSync(
    path.join(workDir, 'exceptions.jsonl'),
    exceptions.map(item => JSON.stringify(item)).join('\n') + (exceptions.length ? '\n' : '')
  );
  fs.writeFileSync(
    path.join(workDir, 'excluded.jsonl'),
    excluded.map(item => JSON.stringify(item)).join('\n') + (excluded.length ? '\n' : '')
  );

  const summary = {
    sourceFiles: files.length,
    rawCards: rawCount,
    eligibleVocabCards: eligibleById.size,
    excludedCards: excluded.length,
    exceptionCards: exceptions.length,
    homographTermCount: homographTerms.size,
    curatedCardsFound: curatedById.size,
    curatedNeedingTranslation,
    completeAndReviewed,
    structurallyCompleteAwaitingReview,
    generationQueueRemaining: queue.length,
    reviewQueueRemaining: reviewQueue.length,
    categoryCounts
  };

  fs.writeFileSync(path.join(workDir, 'audit-summary.json'), JSON.stringify(summary, null, 2) + '\n');
  return { summary, queue, reviewQueue, exceptions, excluded };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const repoRoot = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
  const { summary } = runAudit(repoRoot);
  console.log(JSON.stringify(summary, null, 2));
}
