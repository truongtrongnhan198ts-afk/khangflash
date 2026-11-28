#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  computeContentHash,
  validateBilingualCollocations
} from './lib/collocations-core.mjs';
import { runAudit } from './audit-collocations.mjs';

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
const DEFAULT_BATCH_SIZE = 25;
const DEFAULT_CONCURRENCY = 16;
const MAX_RETRIES = 6;
const USER_AGENT = 'Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)';

function parseArgs(argv) {
  const args = {
    mode: 'pilot',
    pilotSize: 200,
    batchSize: DEFAULT_BATCH_SIZE,
    concurrency: DEFAULT_CONCURRENCY,
    model: DEFAULT_MODEL,
    maxCostUsd: Infinity,
    maxSeconds: Infinity,
    maxRounds: 5,
    repoRoot: process.cwd(),
    inputPricePerM: 0.1,
    outputPricePerM: 0.4
  };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--pilot') {
      args.mode = 'pilot';
      if (argv[i + 1] && !argv[i + 1].startsWith('--')) args.pilotSize = Number(argv[++i]);
    } else if (t === '--all') {
      args.mode = 'all';
    } else if (t === '--review') {
      args.mode = 'review';
    } else if (t === '--run-full') {
      args.mode = 'run-full';
    } else if (t === '--batch-size') {
      args.batchSize = Math.max(1, Number(argv[++i]));
    } else if (t === '--concurrency') {
      args.concurrency = Math.max(1, Number(argv[++i]));
    } else if (t === '--model') {
      args.model = argv[++i];
    } else if (t === '--max-cost-usd') {
      args.maxCostUsd = Number(argv[++i]);
    } else if (t === '--max-seconds') {
      args.maxSeconds = Number(argv[++i]);
    } else if (t === '--max-rounds') {
      args.maxRounds = Math.max(1, Number(argv[++i]));
    } else if (t === '--repo') {
      args.repoRoot = path.resolve(argv[++i]);
    } else if (t === '--input-price') {
      args.inputPricePerM = Number(argv[++i]);
    } else if (t === '--output-price') {
      args.outputPricePerM = Number(argv[++i]);
    }
  }
  return args;
}

export function selectStratifiedPilot(queue, targetCount = 200) {
  const buckets = new Map();
  for (const item of queue) {
    const key = item.category || 'other';
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(item);
  }
  const categories = [...buckets.keys()].sort();
  if (!categories.length) return [];

  const picked = [];
  const pickedIds = new Set();
  const perBucket = Math.max(1, Math.floor(targetCount / categories.length));

  for (const cat of categories) {
    const list = buckets.get(cat);
    const step = Math.max(1, Math.floor(list.length / perBucket));
    let countForCat = 0;
    for (let i = 0; i < list.length && picked.length < targetCount && countForCat < perBucket; i += step) {
      const item = list[i];
      if (!pickedIds.has(item.id)) {
        picked.push(item);
        pickedIds.add(item.id);
        countForCat++;
      }
    }
  }

  for (const item of queue) {
    if (picked.length >= targetCount) break;
    if (!pickedIds.has(item.id)) {
      picked.push(item);
      pickedIds.add(item.id);
    }
  }
  return picked.slice(0, targetCount);
}

function buildGenerationPrompt(batch) {
  const compactItems = batch.map(item => ({
    id: item.id,
    task: item.taskType,
    term: item.term,
    meaning_vi: item.meaning,
    pos: item.pos || undefined,
    example: item.example || undefined,
    keep_exact: item.keptItems && item.keptItems.length
      ? item.keptItems.map(x => ({ en: x.en, vi: x.vi, sentence: x.sentence }))
      : undefined,
    curated_en_to_keep: (!item.keptItems || !item.keptItems.length) && item.requiredCuratedEn && item.requiredCuratedEn.length
      ? item.requiredCuratedEn
      : undefined,
    reviewer_feedback: item.previousFeedback || undefined
  }));

  return [
    'You are an expert English-Vietnamese lexicographer creating natural bilingual collocations for IELTS/English flashcards.',
    'For EACH item in the JSON array below, return `{ "id": "...", "collocations": [ { "en": "...", "vi": "...", "sentence": "..." }, ... ] }` with 5 candidate collocations (or 4 if `curated_en_to_keep` has 4) so the validator can pick the best 4.',
    'AIO English gold benchmarks (match this exact crispness, naturalness, and Vietnamese translation quality):',
    '- Phrasal verbs: mix up -> mix up the names (nhầm lẫn tên), mix up the order (làm xáo trộn thứ tự), mix up the ingredients (trộn lẫn các nguyên liệu), get mixed up in something (bị liên lụy vào việc gì); give out -> give out information (cung cấp thông tin), give out leaflets (phát tờ rơi), give out prizes (trao giải thưởng), give out a sound (phát ra âm thanh).',
    '- Adjectives & syntactic frames: customary -> it is customary to do something (theo thông lệ thì làm điều gì đó), customary practice (thông lệ, tập quán đã thành nếp), as is customary (như thường lệ), in the customary manner (theo lối thông thường, theo lệ); dedicated -> dedicated to (cống hiến hết mình cho), dedicated team (đội ngũ tận tụy), dedicated server (máy chủ chuyên dụng); complementary -> complementary skills (những kỹ năng bổ trợ cho nhau), complementary to something (bổ trợ cho cái gì đó).',
    '- Nouns & collocations: train -> catch a train (bắt tàu đúng giờ), miss a train (trễ tàu, lỡ tàu), by train (bằng tàu hỏa), train station (ga tàu); broad agreement -> reach broad agreement (đạt được sự nhất trí rộng rãi), broad agreement among experts (sự đồng thuận rộng rãi giữa các chuyên gia), in broad agreement with (về cơ bản nhất trí với), broad political agreement (sự đồng thuận chính trị rộng rãi); significant number -> a significant number of people (một số lượng đáng kể người), a significant number of cases (một số lượng đáng kể ca/trường hợp).',
    '',
    'Gold standard example (term: "secondary education", meaning_vi: "giáo dục trung học"):',
    'PASS:',
    '- "complete secondary education" -> "hoàn thành bậc trung học"',
    '- "secondary education system" -> "hệ thống giáo dục trung học"',
    '- "access to secondary education" -> "khả năng tiếp cận giáo dục trung học"',
    '- "secondary education curriculum" -> "chương trình giáo dục trung học"',
    'FAIL (NEVER produce these):',
    '- "Although secondary education" (clause opener, incomplete phrase)',
    '- "secondary education should" (fragment cut after modal/auxiliary)',
    '- "secondary education" (repeating the bare `term` itself!)',
    '- "complete secondary education" + "completes secondary education" (same collocation, inflection-only difference)',
    '',
    'Hard rules:',
    '1. If `keep_exact` is provided, KEEP every object in `keep_exact` verbatim and replace ONLY the missing slots to reach 4.',
    '2. If `curated_en_to_keep` is provided, KEEP every English phrase verbatim and add natural `vi` + `sentence` for each.',
    '3. Every `en` MUST match the exact `meaning_vi` and context (`example`), adding natural surrounding collocates (verb/adj/noun/prep/adverb). NEVER output the bare `term` alone — even if `term` is already a 4–6 word phrase (wrap or extend it, e.g. "strive to live life to its fullest", "encourage others to live life to its fullest").',
    '4. For every collocation, write a short, grammatical English `sentence` (6–16 words) using that exact collocation naturally in the target meaning.',
    '5. Translate the WHOLE collocation into natural Vietnamese (`vi`), preserving verbs, nouns, and modifiers (e.g. "complete secondary education" -> "hoàn thành bậc trung học").',
    '6. Style benchmark (like AIO English dictionary): crisp, high-frequency, learner-reusable collocations (e.g. for "architecture": "modern architecture" / "kiến trúc hiện đại", "study architecture" / "học kiến trúc", "school of architecture" / "trường kiến trúc", "architecture firm" / "công ty kiến trúc"). For long 4+ word phrases, DO NOT slap 4 generic adverbs/verbs (always/strictly/politely/urgently/help) onto the front of the exact same string — vary real lexical/grammatical patterns (different verbs, nouns, passive/gerund/prepositional frames, or natural core collocation partners). Keep concise (<= 80 chars), never starting with conjunctions or ending with dangling modals.',
    '7. Output ONLY valid JSON matching the schema.',
    '',
    'ITEMS:',
    JSON.stringify(compactItems)
  ].join('\n');
}

function buildReviewPrompt(batch) {
  const compactItems = batch.map(item => ({
    id: item.id,
    t: item.term,
    m: item.meaning,
    c: item.collocations.map(c => [c.en, c.vi])
  }));

  return [
    'You are a strict bilingual English-Vietnamese lexicography QA reviewer.',
    'Audit each card (`id`, term `t`, meaning `m`, and 4 `[en, vi]` collocations at indices 0, 1, 2, 3).',
    'Return ONLY cards that have at least one defective collocation in `flagged_cards` (omit cards where all 4 collocations are natural, distinct, accurate, and properly translated).',
    'Flag an index (0..3) in `rejected` ONLY if that phrase has: wrong_meaning, fragment_or_unnatural, redundant_usage, or bad_translation.',
    'Output ONLY valid JSON: { "flagged_cards": [ { "id": "...", "rejected": [ { "index": 0, "reason": "..." } ] } ] }.',
    '',
    'ITEMS:',
    JSON.stringify(compactItems)
  ].join('\n');
}

const GEN_SCHEMA = {
  type: 'OBJECT',
  properties: {
    results: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          collocations: {
            type: 'ARRAY',
            minItems: 5,
            items: {
              type: 'OBJECT',
              properties: {
                en: { type: 'STRING' },
                vi: { type: 'STRING' },
                sentence: { type: 'STRING' }
              },
              required: ['en', 'vi', 'sentence']
            }
          }
        },
        required: ['id', 'collocations']
      }
    }
  },
  required: ['results']
};

const REVIEW_SCHEMA = {
  type: 'OBJECT',
  properties: {
    flagged_cards: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          rejected: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                index: { type: 'INTEGER' },
                reason: { type: 'STRING' }
              },
              required: ['index', 'reason']
            }
          }
        },
        required: ['id', 'rejected']
      }
    }
  },
  required: ['flagged_cards']
};

const MODEL_POOL = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-3.7-flash',
  'gemini-3.8-flash',
  'gemini-3-flash-preview'
];
const exhaustedModels = new Set();

function pickActiveModel(preferred) {
  if (!exhaustedModels.has(preferred)) return preferred;
  for (const m of MODEL_POOL) {
    if (!exhaustedModels.has(m)) return m;
  }
  return preferred;
}

async function callGeminiJson({ apiKey, model, prompt, responseSchema }) {
  let activeModel = pickActiveModel(model);
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema
    }
  };

  let lastError = null;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      activeModel = pickActiveModel(activeModel);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': USER_AGENT,
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify(body)
      });

      if (res.status === 429 || res.status >= 500) {
        if (res.status === 429 && attempt >= 2) {
          exhaustedModels.add(activeModel);
          activeModel = pickActiveModel(activeModel);
        }
        const retryAfter = Number(res.headers.get('retry-after') || 0);
        const delayMs = retryAfter > 0
          ? Math.min(15000, retryAfter * 1000)
          : Math.min(20000, 1000 * Math.pow(2, attempt) + Math.floor(Math.random() * 500));
        await new Promise(r => setTimeout(r, delayMs));
        lastError = new Error(`HTTP ${res.status} on ${activeModel}`);
        continue;
      }

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 300)}`);
      }

      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Empty model response');
      return {
        parsed: JSON.parse(text),
        usage: json.usageMetadata || { promptTokenCount: 0, candidatesTokenCount: 0 }
      };
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES) {
        const delayMs = Math.min(60000, 1500 * Math.pow(2, attempt) + Math.floor(Math.random() * 800));
        await new Promise(r => setTimeout(r, delayMs));
      }
    }
  }
  throw lastError || new Error('Gemini request failed after retries');
}

function chunkArray(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

async function runGenerationPass(args, targets, budgetState) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set in environment.');

  const workDir = path.join(args.repoRoot, '.collocations-work');
  const generatedPath = path.join(workDir, 'generated.jsonl');
  const failedPath = path.join(workDir, 'failed.jsonl');

  if (!targets.length) return { accepted: 0, rejected: 0, stoppedForBudget: false };

  const batches = chunkArray(targets, args.batchSize);
  let accepted = 0;
  let rejected = 0;
  let completedBatches = 0;
  let nextIdx = 0;
  let stoppedForBudget = false;

  async function worker() {
    while (true) {
      if (stoppedForBudget || (Date.now() - budgetState.startMs) / 1000 >= args.maxSeconds) { stoppedForBudget = true; return; }
      const idx = nextIdx++;
      if (idx >= batches.length) return;
      const batch = batches[idx];
      const batchById = new Map(batch.map(item => [item.id, item]));

      try {
        const { parsed, usage } = await callGeminiJson({
          apiKey,
          model: args.model,
          prompt: buildGenerationPrompt(batch),
          responseSchema: GEN_SCHEMA
        });

        budgetState.promptTokens += usage.promptTokenCount || 0;
        budgetState.outputTokens += usage.candidatesTokenCount || 0;
        const spentUsd =
          (budgetState.promptTokens / 1e6) * args.inputPricePerM +
          (budgetState.outputTokens / 1e6) * args.outputPricePerM;

        const resultsById = new Map((parsed.results || []).map(r => [r.id, r.collocations]));
        const okLines = [];
        const failLines = [];

        const { normalize, inflectionSignature, normalizeBilingualItem } = await import('./lib/collocations-core.mjs');
        for (const [id, item] of batchById.entries()) {
          let raw = resultsById.get(id);
          if (Array.isArray(raw) && raw.length > 4) {
            const normT = normalize(item.term);
            const sigT = inflectionSignature(item.term);
            const seenE = new Set();
            const seenS = new Set();
            const seenV = new Set();
            const filtered = [];
            for (const cand of raw) {
              const c = normalizeBilingualItem(cand);
              const ne = normalize(c.en);
              const se = inflectionSignature(c.en);
              const nv = normalize(c.vi);
              if (!ne || !nv || ne === normT || se === sigT) continue;
              if (seenE.has(ne) || seenS.has(se) || seenV.has(nv)) continue;
              seenE.add(ne); seenS.add(se); seenV.add(nv);
              filtered.push(c);
              if (filtered.length === 4) break;
            }
            if (filtered.length === 4) raw = filtered;
          }
          const check = validateBilingualCollocations(item.term, raw, item.requiredCuratedEn || [], { requireSentence: true });
          if (check.ok) {
            accepted++;
            okLines.push(JSON.stringify({
              id,
              inputHash: item.inputHash,
              contentHash: computeContentHash(check.cleaned),
              collocations: check.cleaned,
              model: args.model,
              updatedAt: new Date().toISOString()
            }));
          } else {
            rejected++;
            failLines.push(JSON.stringify({
              id,
              term: item.term,
              errors: check.errors,
              raw: raw ?? null,
              updatedAt: new Date().toISOString()
            }));
          }
        }

        if (okLines.length) fs.appendFileSync(generatedPath, okLines.join('\n') + '\n');
        if (failLines.length) fs.appendFileSync(failedPath, failLines.join('\n') + '\n');

        completedBatches++;
        if (spentUsd >= args.maxCostUsd) {
          stoppedForBudget = true;
          console.warn(`Budget cap reached ($${spentUsd.toFixed(4)} >= $${args.maxCostUsd}). Checkpoint saved.`);
          return;
        }

        if (completedBatches % 10 === 0 || completedBatches === batches.length) {
          console.log(JSON.stringify({
            phase: 'generate',
            batches: `${completedBatches}/${batches.length}`,
            accepted,
            rejected,
            estCostUsd: Number(spentUsd.toFixed(4))
          }));
        }
      } catch (err) {
        completedBatches++;
        rejected += batch.length;
        console.error(JSON.stringify({ phase: 'generate_batch_error', idx, error: err.message.slice(0, 200) }));
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(args.concurrency, batches.length) }, () => worker()));
  return { accepted, rejected, stoppedForBudget };
}

async function runReviewPass(args, reviewTargets, budgetState) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set in environment.');

  const workDir = path.join(args.repoRoot, '.collocations-work');
  const reviewedPath = path.join(workDir, 'reviewed.jsonl');

  if (!reviewTargets.length) return { passed: 0, flagged: 0, stoppedForBudget: false };

  const batches = chunkArray(reviewTargets, args.batchSize);
  let passed = 0;
  let flagged = 0;
  let completedBatches = 0;
  let nextIdx = 0;
  let stoppedForBudget = false;

  async function worker() {
    while (true) {
      if (stoppedForBudget || (Date.now() - budgetState.startMs) / 1000 >= args.maxSeconds) { stoppedForBudget = true; return; }
      const idx = nextIdx++;
      if (idx >= batches.length) return;
      const batch = batches[idx];
      const byId = new Map(batch.map(item => [item.id, item]));

      try {
        const { parsed, usage } = await callGeminiJson({
          apiKey,
          model: args.model,
          prompt: buildReviewPrompt(batch),
          responseSchema: REVIEW_SCHEMA
        });

        budgetState.promptTokens += usage.promptTokenCount || 0;
        budgetState.outputTokens += usage.candidatesTokenCount || 0;
        const spentUsd =
          (budgetState.promptTokens / 1e6) * args.inputPricePerM +
          (budgetState.outputTokens / 1e6) * args.outputPricePerM;

        const revLines = [];
        const flaggedById = new Map((parsed.flagged_cards || []).map(f => [f.id, f.rejected || []]));
        for (const [id, target] of byId.entries()) {
          const rej = flaggedById.get(id);
          const isOk = !Array.isArray(rej) || rej.length === 0;
          if (isOk) passed++;
          else flagged++;
          revLines.push(JSON.stringify({
            id,
            contentHash: target.contentHash,
            ok: isOk,
            rejected: isOk ? [] : rej,
            model: args.model,
            reviewedAt: new Date().toISOString()
          }));
        }
        if (revLines.length) fs.appendFileSync(reviewedPath, revLines.join('\n') + '\n');

        completedBatches++;
        if (spentUsd >= args.maxCostUsd) {
          stoppedForBudget = true;
          console.warn(`Budget cap reached during review ($${spentUsd.toFixed(4)} >= $${args.maxCostUsd}). Checkpoint saved.`);
          return;
        }

        if (completedBatches % 10 === 0 || completedBatches === batches.length) {
          console.log(JSON.stringify({
            phase: 'review',
            batches: `${completedBatches}/${batches.length}`,
            passed,
            flagged,
            estCostUsd: Number(spentUsd.toFixed(4))
          }));
        }
      } catch (err) {
        completedBatches++;
        console.error(JSON.stringify({ phase: 'review_batch_error', idx, error: err.message.slice(0, 200) }));
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(args.concurrency, batches.length) }, () => worker()));
  return { passed, flagged, stoppedForBudget };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const workDir = path.join(args.repoRoot, '.collocations-work');
  const budgetState = { promptTokens: 0, outputTokens: 0, startMs: Date.now() };
  const startMs = Date.now();

  if (args.mode === 'pilot') {
    const { summary, queue } = runAudit(args.repoRoot, workDir);
    const pilot = selectStratifiedPilot(queue, args.pilotSize);
    const res = await runGenerationPass(args, pilot, budgetState);
    const spentUsd =
      (budgetState.promptTokens / 1e6) * args.inputPricePerM +
      (budgetState.outputTokens / 1e6) * args.outputPricePerM;
    const scale = pilot.length ? summary.generationQueueRemaining / pilot.length : 1;
    console.log(JSON.stringify({
      mode: 'pilot',
      pilotSelected: pilot.length,
      ...res,
      elapsedSec: Math.round((Date.now() - startMs) / 1000),
      estCostUsd: Number(spentUsd.toFixed(4)),
      projectedFullGenCostUsd: Number((spentUsd * scale).toFixed(4)),
      projectedFullGenMinutes: Number((((Date.now() - startMs) / 60000) * scale).toFixed(1))
    }, null, 2));
    return;
  }

  if (args.mode === 'all') {
    const { queue } = runAudit(args.repoRoot, workDir);
    const res = await runGenerationPass(args, queue, budgetState);
    const after = runAudit(args.repoRoot, workDir).summary;
    console.log(JSON.stringify({ mode: 'all', ...res, remainingAfter: after.generationQueueRemaining }, null, 2));
    return;
  }

  if (args.mode === 'review') {
    const { reviewQueue } = runAudit(args.repoRoot, workDir);
    const res = await runReviewPass(args, reviewQueue, budgetState);
    const after = runAudit(args.repoRoot, workDir).summary;
    console.log(JSON.stringify({ mode: 'review', ...res, summaryAfter: after }, null, 2));
    return;
  }

  if (args.mode === 'run-full') {
    for (let round = 1; round <= args.maxRounds; round++) {
      const audit1 = runAudit(args.repoRoot, workDir);
      if (audit1.queue.length === 0 && audit1.reviewQueue.length === 0) {
        console.log(JSON.stringify({ runFullComplete: true, round, summary: audit1.summary }, null, 2));
        return;
      }
      if (audit1.queue.length > 0) {
        const genRes = await runGenerationPass(args, audit1.queue, budgetState);
        if (genRes.stoppedForBudget) break;
      }
      const audit2 = runAudit(args.repoRoot, workDir);
      if (audit2.reviewQueue.length > 0) {
        const revRes = await runReviewPass(args, audit2.reviewQueue, budgetState);
        if (revRes.stoppedForBudget) break;
      }
    }
    const finalSummary = runAudit(args.repoRoot, workDir).summary;
    console.log(JSON.stringify({ runFullFinished: true, summary: finalSummary }, null, 2));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(err => {
    console.error(err.message);
    process.exit(1);
  });
}
