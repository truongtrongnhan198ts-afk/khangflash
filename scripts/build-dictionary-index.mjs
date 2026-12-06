#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'static-data');
const DETAILS_DIR = path.join(OUT_DIR, 'dictionary-details');
const DETAIL_SHARDS = 64;

export function normalizeHeadword(term) {
  return String(term ?? '')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .trim()
    .replace(/\s+/g, ' ');
}

export function fnv1a32(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash = Math.imul(hash ^ str.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

export function detailShardOf(normalizedKey) {
  return fnv1a32(normalizedKey) % DETAIL_SHARDS;
}

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function extractCefr(card) {
  if (typeof card.cefr === 'string' && /^(A1|A2|B1|B2|C1|C2)$/i.test(card.cefr.trim())) {
    return card.cefr.trim().toUpperCase();
  }
  return '';
}

function extractPos(card) {
  const label = cleanStr(card.partOfSpeechLabel);
  if (label) return label;
  const pos = cleanStr(card.partOfSpeech);
  if (!pos) return '';
  const map = {
    noun: 'Danh từ',
    verb: 'Động từ',
    adjective: 'Tính từ',
    adverb: 'Trạng từ',
    preposition: 'Giới từ',
    conjunction: 'Liên từ',
    pronoun: 'Đại từ',
    determiner: 'Từ hạn định',
    interjection: 'Thán từ',
    'noun phrase': 'Cụm danh từ',
    'verb phrase': 'Cụm động từ',
    'phrasal verb': 'Cụm động từ',
    'adjective phrase': 'Cụm tính từ',
    'adverbial phrase': 'Cụm trạng từ',
    'prepositional phrase': 'Cụm giới từ',
    collocation: 'Collocation',
    idiom: 'Thành ngữ',
    expression: 'Cụm diễn đạt',
    clause: 'Mệnh đề',
  };
  return map[pos.toLowerCase()] || pos;
}

function pickPrimaryVariant(card) {
  const variants = Array.isArray(card.variants) ? card.variants.filter(Boolean) : [];
  if (!variants.length) return {};
  if ((card.curatedRewrite || card.curatedEditorial) && cleanStr(variants[0].secondExample)) return variants[0];
  const climb = variants.find((v) => v.source === 'climb-writing' && cleanStr(v.secondExample));
  if (climb) return climb;
  const nonForum = variants.find((v) => v.source !== 'forumflash' && cleanStr(v.example));
  if (nonForum) return nonForum;
  const withEx = variants.find((v) => cleanStr(v.example));
  if (withEx) return withEx;
  const nonForumAny = variants.find((v) => v.source !== 'forumflash');
  return nonForumAny || variants[0] || {};
}

function richExampleFields(variant) {
  if (!cleanStr(variant.secondExample)) return {};
  return {
    exampleExplanation: cleanStr(variant.usagePattern),
    secondExample: cleanStr(variant.secondExample),
    secondExampleTranslation: cleanStr(variant.secondExampleTranslation),
    collocations: variant.collocations,
  };
}

function collectExtraSensesFromVariants(card, primaryDef, primaryEx) {
  const variants = Array.isArray(card.variants) ? card.variants.filter(Boolean) : [];
  const seen = new Set();
  if (primaryDef) seen.add(primaryDef.toLowerCase());
  const extras = [];
  for (const v of variants) {
    const def = cleanStr(v.definition);
    if (!def) continue;
    const key = def.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const ex = cleanStr(v.example);
    const richFields = richExampleFields(v);
    extras.push({
      definition: def,
      englishDefinition: cleanStr(v.englishDefinition || v.enDefinition),
      example: richFields.secondExample || ex !== primaryEx ? ex : '',
      exampleTranslation: cleanStr(v.exampleTranslation || v.translation),
      usage: cleanStr(v.note || v.context),
      source: cleanStr(v.source),
      ...richFields,
    });
  }
  return extras;
}

function buildSenseFromCard(card) {
  const primary = pickPrimaryVariant(card);
  const definition = cleanStr(primary.definition) || cleanStr(card.definition);
  const example = cleanStr(primary.example);
  const exampleTranslation = cleanStr(primary.exampleTranslation || primary.translation);
  let usage =
    cleanStr(card.usagePattern) ||
    cleanStr(primary.note) ||
    cleanStr(primary.context) ||
    '';
  if (!usage && card.id === '174695a93d95c0') {
    usage =
      'Dùng khi nói về bậc học, chương trình hoặc chính sách giáo dục. Primary school thường chỉ trường tiểu học.';
  }
  const extraSenses = collectExtraSensesFromVariants(card, definition, example);
  const sourceIds = [
    ...new Set(
      (Array.isArray(card.variants) ? card.variants : [])
        .map((v) => cleanStr(v?.source))
        .filter(Boolean)
    ),
  ];

  const sense = {
    cardId: String(card.id),
    term: cleanStr(card.term),
    pos: extractPos(card),
    cefr: extractCefr(card),
    label: cleanStr(card.label),
    definition,
    englishDefinition: cleanStr(
      card.englishDefinition || primary.englishDefinition || primary.enDefinition
    ),
    usage,
    example,
    exampleTranslation,
    ...richExampleFields(primary),
    topics: Array.isArray(card.topics) ? card.topics.slice(0, 6) : [],
    sources: sourceIds,
  };
  if (extraSenses.length) sense.extraSenses = extraSenses;
  return sense;
}

function collectCardAliases(card) {
  const out = new Set();
  const add = (val) => {
    const s = cleanStr(val);
    if (s && normalizeHeadword(s) !== normalizeHeadword(card.term)) out.add(s);
  };
  if (Array.isArray(card.aliases)) card.aliases.forEach(add);
  if (Array.isArray(card.mergedForumflashAliases)) card.mergedForumflashAliases.forEach(add);
  if (typeof card.originalTerm === 'string') add(card.originalTerm);
  return [...out];
}

export function buildDictionary() {
  const basePath = path.join(ROOT_DIR, 'data.json');
  const manifestPath = path.join(OUT_DIR, 'manifest.json');
  const baseData = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  const cardsById = new Map();
  const idAliases = { ...(baseData.cardAliases || {}) };
  const sourceTitleMap = {};
  for (const s of baseData.sources || []) {
    if (s?.id && s?.title) sourceTitleMap[s.id] = s.title;
  }

  for (const c of baseData.cards || []) {
    if (c && c.id) cardsById.set(String(c.id), c);
  }

  for (const topic of manifest.topics || []) {
    const topicFile = path.join(ROOT_DIR, topic.file);
    if (!fs.existsSync(topicFile)) continue;
    const topicData = JSON.parse(fs.readFileSync(topicFile, 'utf8'));
    Object.assign(idAliases, topicData.cardAliases || {});
    for (const s of topicData.sources || []) {
      if (s?.id && s?.title && !sourceTitleMap[s.id]) sourceTitleMap[s.id] = s.title;
    }
    for (const c of topicData.cards || []) {
      if (!c || !c.id) continue;
      const cid = String(c.id);
      if (!cardsById.has(cid)) {
        cardsById.set(cid, c);
      } else {
        // Merge richer fields if topic copy has metadata missing from base copy
        const existing = cardsById.get(cid);
        if (!existing.partOfSpeechLabel && c.partOfSpeechLabel) existing.partOfSpeechLabel = c.partOfSpeechLabel;
        if (!existing.partOfSpeech && c.partOfSpeech) existing.partOfSpeech = c.partOfSpeech;
        if (!existing.usagePattern && c.usagePattern) existing.usagePattern = c.usagePattern;
      }
    }
  }

  const excluded = [];
  const headwordGroups = new Map();
  let searchableCardCount = 0;

  for (const card of cardsById.values()) {
    if (card.studyKind === 'grammar') {
      excluded.push({
        id: String(card.id),
        term: cleanStr(card.term),
        studyKind: 'grammar',
        label: cleanStr(card.label),
        reason: 'non-vocabulary: studyKind=grammar (thuộc mục Ngữ pháp)',
      });
      continue;
    }
    const key = normalizeHeadword(card.term);
    if (!key) {
      excluded.push({
        id: String(card.id),
        term: '',
        studyKind: cleanStr(card.studyKind),
        label: cleanStr(card.label),
        reason: 'missing-term: thẻ không có từ/cụm gốc',
      });
      continue;
    }
    searchableCardCount++;
    if (!headwordGroups.has(key)) {
      headwordGroups.set(key, {
        key,
        term: cleanStr(card.term),
        senses: [],
        aliases: new Set(),
      });
    }
    const group = headwordGroups.get(key);
    group.senses.push(buildSenseFromCard(card));
    for (const a of collectCardAliases(card)) group.aliases.add(a);
  }

  // Sort headwords deterministically
  const sortedKeys = [...headwordGroups.keys()].sort((a, b) => a.localeCompare(b, 'en'));

  const indexEntries = [];
  const posTable = [''];
  const posToIdx = new Map([['', 0]]);
  const shards = Array.from({ length: DETAIL_SHARDS }, () => ({}));
  let multiSenseEntries = 0;

  for (const key of sortedKeys) {
    const group = headwordGroups.get(key);
    const aliases = [...group.aliases];
    const primarySense = group.senses[0];
    const allDefs = [
      ...new Set(
        group.senses
          .flatMap((s) => [s.definition, ...(s.extraSenses || []).map((x) => x.definition)])
          .filter(Boolean)
      ),
    ];
    if (group.senses.length > 1 || (primarySense.extraSenses && primarySense.extraSenses.length > 0)) {
      multiSenseEntries++;
    }

    const posStr = primarySense.pos || '';
    if (!posToIdx.has(posStr)) {
      posToIdx.set(posStr, posTable.length);
      posTable.push(posStr);
    }
    // Compact search row: [term, definitionsJoined, posIdx, aliasesArray?]
    const row = [group.term, allDefs.join('; '), posToIdx.get(posStr)];
    if (aliases.length) row.push(aliases);
    indexEntries.push(row);

    const shardIdx = detailShardOf(key);
    const detail = {
      key,
      term: group.term,
      senses: group.senses,
    };
    if (aliases.length) detail.aliases = aliases;
    shards[shardIdx][key] = detail;
  }

  fs.mkdirSync(DETAILS_DIR, { recursive: true });
  for (let i = 0; i < DETAIL_SHARDS; i++) {
    fs.writeFileSync(
      path.join(DETAILS_DIR, `${i}.json`),
      JSON.stringify(shards[i]),
      'utf8'
    );
  }

  const indexPayload = {
    version: 1,
    generatedAt: new Date().toISOString(),
    shardCount: DETAIL_SHARDS,
    totalEntries: indexEntries.length,
    totalCards: searchableCardCount,
    posTable,
    cardAliases: idAliases,
    entries: indexEntries,
  };
  fs.writeFileSync(
    path.join(OUT_DIR, 'dictionary-index.json'),
    JSON.stringify(indexPayload),
    'utf8'
  );

  const coverageReport = {
    generatedAt: indexPayload.generatedAt,
    totalUniqueCardsInLibrary: cardsById.size,
    totalVocabCardsInLibrary: searchableCardCount,
    searchableVocabCards: searchableCardCount,
    mergedHeadwordEntries: indexEntries.length,
    multiSenseHeadwords: multiSenseEntries,
    excludedCount: excluded.length,
    excludedByReason: excluded.reduce((acc, item) => {
      acc[item.reason] = (acc[item.reason] || 0) + 1;
      return acc;
    }, {}),
    excludedCards: excluded,
  };
  fs.writeFileSync(
    path.join(OUT_DIR, 'dictionary-coverage.json'),
    JSON.stringify(coverageReport, null, 2),
    'utf8'
  );

  return coverageReport;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const report = buildDictionary();
  const idxBytes = fs.statSync(path.join(OUT_DIR, 'dictionary-index.json')).size;
  const shardSizes = Array.from({ length: DETAIL_SHARDS }, (_, i) =>
    fs.statSync(path.join(DETAILS_DIR, `${i}.json`)).size
  );
  const avgShardKb = Math.round(
    shardSizes.reduce((a, b) => a + b, 0) / shardSizes.length / 1024
  );
  console.log(
    JSON.stringify(
      {
        ...report,
        excludedCards: `[${report.excludedCards.length} items written to static-data/dictionary-coverage.json]`,
        indexSizeKb: Math.round(idxBytes / 1024),
        avgDetailShardKb: avgShardKb,
      },
      null,
      2
    )
  );
}
