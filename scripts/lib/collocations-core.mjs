import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const SHARD_COUNT = 32;
export const MAX_EN_LENGTH = 84;
export const MAX_VI_LENGTH = 120;

export function normalize(value) {
  if (typeof value !== 'string') return '';
  return value.toLowerCase().replace(/[’‘]/g, "'").trim().replace(/\s+/g, ' ');
}

export function stemToken(word) {
  let w = word.replace(/^'+|'+$/g, '');
  if (w.length <= 3) return w;
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  if (w.endsWith('ied') && w.length > 4) return w.slice(0, -3) + 'y';
  if (w.endsWith('ing') && w.length > 5) return w.slice(0, -3).replace(/(.)\1$/, '$1');
  if (w.endsWith('ed') && w.length > 4) return w.slice(0, -2).replace(/(.)\1$/, '$1');
  if (w.endsWith('es') && w.length > 4 && /(s|x|z|ch|sh)es$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) return w.slice(0, -1);
  return w;
}

export function inflectionSignature(phrase) {
  const tokens = normalize(phrase)
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  return tokens.map(stemToken).join(' ');
}

export function fnv1aShard(normalizedTerm) {
  let hash = 2166136261;
  for (let i = 0; i < normalizedTerm.length; i++) {
    hash = Math.imul(hash ^ normalizedTerm.charCodeAt(i), 16777619);
  }
  return (hash >>> 0) % SHARD_COUNT;
}

export function extractMeaning(card) {
  for (const c of [card.definition, card.meaning, card.vi, card.vietnamese, card.definitionVi, card.translation, card.backMeaning]) {
    if (typeof c === 'string' && c.trim()) return c.trim();
  }
  if (Array.isArray(card.variants)) {
    for (const v of card.variants) {
      if (v && typeof v.definition === 'string' && v.definition.trim()) return v.definition.trim();
    }
  }
  return '';
}

export function extractPos(card) {
  for (const c of [card.pos, card.partOfSpeech, card.wordType, card.label, card.type]) {
    if (typeof c === 'string' && c.trim()) return c.trim();
  }
  return '';
}

export function extractExample(card) {
  for (const c of [card.example, card.exampleEn, card.sentence]) {
    if (typeof c === 'string' && c.trim()) return c.trim();
  }
  if (Array.isArray(card.variants)) {
    for (const v of card.variants) {
      if (v && typeof v.example === 'string' && v.example.trim()) return v.example.trim();
    }
    for (const v of card.variants) {
      if (v && typeof v.originalExample === 'string' && v.originalExample.trim()) return v.originalExample.trim();
    }
  }
  return '';
}

const EXCLUDED_STUDY_KINDS = new Set([
  'grammar', 'prompt', 'essay', 'essay_prompt', 'speaking_prompt',
  'writing_prompt', 'passage', 'model_answer', 'sample_answer', 'reading_passage'
]);

const PROMPT_PREFIX_RE = /^(describe a|talk about|some people believe|do you agree|to what extent|discuss both|in many countries|nowadays,|write an essay|part [123]\b|task [12]\b)/i;

const BAD_LEADING_FRAGMENT_RE = /^(although|though|even though|because|whereas|unless|whether|however|therefore|moreover|furthermore|nevertheless|nonetheless|but|and|or|so|yet)\s+/i;

const BAD_TRAILING_FRAGMENT_RE = /\s+(should|would|could|might|may|must|shall|will|can|is|are|was|were|does|do|did|that|which|who|whom|whose|and|or|but|because|although|while|when|if|unless|whereas)$/i;

export function classifyCard(card) {
  if (!card || typeof card !== 'object') return { status: 'exception', reason: 'invalid_card_object' };
  const id = typeof card.id === 'string' ? card.id.trim() : '';
  if (!id) return { status: 'exception', reason: 'missing_id' };

  const studyKind = typeof card.studyKind === 'string' ? card.studyKind.trim().toLowerCase() : '';
  if (EXCLUDED_STUDY_KINDS.has(studyKind)) return { status: 'excluded', reason: `studyKind:${studyKind}` };

  const term = typeof card.term === 'string' ? card.term.trim() : '';
  if (!term) return { status: 'exception', reason: 'missing_term' };

  const normTerm = normalize(term);
  const wordCount = normTerm.split(' ').filter(Boolean).length;
  if (PROMPT_PREFIX_RE.test(term) || term.includes('?') || wordCount > 10 || term.length > 90) {
    return { status: 'excluded', reason: 'prompt_or_passage' };
  }
  if (/\bS\s*\+\s*V\b|\+\s*V(-ing|-inf|ed|3)\b|\bSubject\s*\+|\[aux\+S\+V\]/i.test(term)) {
    return { status: 'excluded', reason: 'grammar_pattern' };
  }

  const meaning = extractMeaning(card);
  if (!meaning) return { status: 'exception', reason: 'missing_meaning' };

  return {
    status: 'eligible',
    card: {
      id,
      term,
      normTerm,
      meaning,
      pos: extractPos(card),
      example: extractExample(card),
      studyKind: studyKind || 'vocabulary'
    }
  };
}

const PHRASAL_PARTICLES = new Set([
  'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under', 'away', 'back',
  'through', 'around', 'about', 'after', 'along', 'apart', 'aside', 'by',
  'for', 'forward', 'from', 'into', 'of', 'to', 'with', 'without', 'against'
]);

export function classifyCategory(card, homographTerms = new Set()) {
  if (homographTerms.has(card.normTerm)) return 'homograph';
  if (/\b(idiom|thành ngữ|expression)\b/i.test(card.pos)) return 'idiom';
  const words = card.normTerm.split(' ').filter(Boolean);
  if (words.length === 1) return 'single_word';
  if (
    (words.length === 2 || words.length === 3) &&
    PHRASAL_PARTICLES.has(words[words.length - 1]) &&
    !/\b(noun|danh từ|adj|tính từ)\b/i.test(card.pos)
  ) {
    return 'phrasal_verb';
  }
  if (words.length >= 4) return 'idiom_or_long_phrase';
  return 'long_phrase';
}

export function normalizeBilingualItem(item) {
  if (typeof item === 'string') {
    const idx = item.indexOf('::');
    if (idx !== -1) {
      return { en: item.slice(0, idx).trim().replace(/\s+/g, ' '), vi: item.slice(idx + 2).trim().replace(/\s+/g, ' '), sentence: '' };
    }
    return { en: item.trim().replace(/\s+/g, ' '), vi: '', sentence: '' };
  }
  if (Array.isArray(item)) {
    return {
      en: typeof item[0] === 'string' ? item[0].trim().replace(/\s+/g, ' ') : '',
      vi: typeof item[1] === 'string' ? item[1].trim().replace(/\s+/g, ' ') : '',
      sentence: typeof item[2] === 'string' ? item[2].trim().replace(/\s+/g, ' ') : ''
    };
  }
  if (item && typeof item === 'object') {
    return {
      en: typeof item.en === 'string' ? item.en.trim().replace(/\s+/g, ' ') : '',
      vi: typeof item.vi === 'string' ? item.vi.trim().replace(/\s+/g, ' ') : '',
      sentence: typeof item.sentence === 'string' ? item.sentence.trim().replace(/\s+/g, ' ') : ''
    };
  }
  return { en: '', vi: '', sentence: '' };
}

export function computeInputHash(card, curatedItems = []) {
  const payload = JSON.stringify({
    v: 3,
    term: card.normTerm,
    meaning: card.meaning,
    pos: card.pos,
    example: card.example,
    curatedEn: curatedItems.map(x => normalize(x.en))
  });
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 16);
}

export function computeContentHash(items) {
  const normalized = (items || []).map(item => {
    const n = normalizeBilingualItem(item);
    return [normalize(n.en), normalize(n.vi)];
  });
  return crypto.createHash('sha256').update(JSON.stringify(normalized)).digest('hex').slice(0, 16);
}

export function validateBilingualCollocations(term, rawItems, requiredCuratedEn = [], { requireSentence = false } = {}) {
  const errors = [];
  const normTerm = normalize(term);
  const termSig = inflectionSignature(term);

  if (!Array.isArray(rawItems)) {
    return { ok: false, errors: ['not_an_array'], cleaned: [] };
  }

  const cleaned = rawItems.map(normalizeBilingualItem);
  if (cleaned.length !== 4) {
    errors.push(`expected_4_got_${cleaned.length}`);
  }

  const seenEn = new Set();
  const seenSig = new Set();
  const seenVi = new Set();
  const termStartsWithConj = BAD_LEADING_FRAGMENT_RE.test(normTerm);
  const termEndsWithModal = BAD_TRAILING_FRAGMENT_RE.test(normTerm);

  for (let i = 0; i < cleaned.length; i++) {
    const { en, vi, sentence } = cleaned[i];
    const normEn = normalize(en);
    const sigEn = inflectionSignature(en);
    const normVi = normalize(vi);

    if (!normEn) errors.push(`empty_en_at_${i}`);
    if (!normVi) errors.push(`empty_vi_at_${i}`);
    if (requireSentence && (!sentence || sentence.split(/\s+/).length < 4)) {
      errors.push(`missing_check_sentence_at_${i}`);
    }
    if (en.length > MAX_EN_LENGTH) errors.push(`en_too_long_at_${i}:${en.length}`);
    if (vi.length > MAX_VI_LENGTH) errors.push(`vi_too_long_at_${i}:${vi.length}`);
    if (en.includes('|') || en.includes('::') || /[\r\n]/.test(en)) errors.push(`illegal_en_char_at_${i}`);
    if (vi.includes('|') || vi.includes('::') || /[\r\n]/.test(vi)) errors.push(`illegal_vi_char_at_${i}`);
    if (normEn && (normEn === normTerm || sigEn === termSig)) errors.push(`identical_to_term_at_${i}`);
    if (normEn && !termStartsWithConj && BAD_LEADING_FRAGMENT_RE.test(normEn)) {
      errors.push(`clause_fragment_at_${i}:${en}`);
    }
    if (normEn && !termEndsWithModal && BAD_TRAILING_FRAGMENT_RE.test(normEn)) {
      errors.push(`trailing_fragment_at_${i}:${en}`);
    }
    if (normEn && seenEn.has(normEn)) errors.push(`duplicate_en_at_${i}`);
    else if (sigEn && seenSig.has(sigEn)) errors.push(`inflection_duplicate_at_${i}:${en}`);
    if (normVi && seenVi.has(normVi)) errors.push(`duplicate_vi_at_${i}`);
    if (normEn) seenEn.add(normEn);
    if (sigEn) seenSig.add(sigEn);
    if (normVi) seenVi.add(normVi);
  }

  for (const reqEn of requiredCuratedEn) {
    const nr = normalize(reqEn);
    if (nr && !seenEn.has(nr)) {
      errors.push(`missing_curated_en:${reqEn}`);
    }
  }

  return { ok: errors.length === 0, errors, cleaned };
}

export function loadRepoCards(repoRoot) {
  const files = [];
  const mainData = path.join(repoRoot, 'data.json');
  if (fs.existsSync(mainData)) files.push(mainData);

  const topicsDir = path.join(repoRoot, 'static-data', 'topics');
  if (fs.existsSync(topicsDir)) {
    for (const f of fs.readdirSync(topicsDir).sort()) {
      if (f.endsWith('.json')) files.push(path.join(topicsDir, f));
    }
  }

  if (!files.length) {
    throw new Error(`No card source files found under ${repoRoot}`);
  }

  const eligibleById = new Map();
  const excluded = [];
  const exceptions = [];
  let rawCount = 0;

  for (const filePath of files) {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const cards = Array.isArray(parsed) ? parsed : Array.isArray(parsed.cards) ? parsed.cards : [];
    const relPath = path.relative(repoRoot, filePath);

    for (const rawCard of cards) {
      rawCount++;
      const res = classifyCard(rawCard);
      if (res.status === 'excluded') {
        excluded.push({ id: rawCard?.id ?? null, term: rawCard?.term ?? null, reason: res.reason, source: relPath });
        continue;
      }
      if (res.status === 'exception') {
        exceptions.push({ id: rawCard?.id ?? null, term: rawCard?.term ?? null, reason: res.reason, source: relPath });
        continue;
      }

      const card = { ...res.card, source: relPath };
      if (eligibleById.has(card.id)) {
        const prev = eligibleById.get(card.id);
        if (prev.normTerm !== card.normTerm || normalize(prev.meaning) !== normalize(card.meaning)) {
          exceptions.push({
            id: card.id,
            term: card.term,
            reason: `conflicting_duplicate_id:${prev.source}_vs_${relPath}`,
            source: relPath
          });
        }
        continue;
      }
      eligibleById.set(card.id, card);
    }
  }

  const termToIds = new Map();
  for (const card of eligibleById.values()) {
    if (!termToIds.has(card.normTerm)) termToIds.set(card.normTerm, []);
    termToIds.get(card.normTerm).push(card.id);
  }
  const homographTerms = new Set();
  for (const [term, ids] of termToIds.entries()) {
    if (ids.length > 1) homographTerms.add(term);
  }

  for (const card of eligibleById.values()) {
    card.category = classifyCategory(card, homographTerms);
    card.isHomograph = homographTerms.has(card.normTerm);
  }

  return { files: files.map(f => path.relative(repoRoot, f)), rawCount, eligibleById, excluded, exceptions, homographTerms };
}

export function loadCuratedMap(repoRoot) {
  const curatedPath = path.join(repoRoot, 'flashcard-collocations-curated.txt');
  const curatedById = new Map();
  if (!fs.existsSync(curatedPath)) return curatedById;

  const raw = fs.readFileSync(curatedPath, 'utf8').trim();
  if (!raw) return curatedById;

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [id, ...rawParts] = trimmed.split('|');
    const cleanId = (id || '').trim();
    if (!cleanId) continue;
    const items = rawParts.map(normalizeBilingualItem).filter(x => x.en);
    if (items.length) curatedById.set(cleanId, items);
  }
  return curatedById;
}

export function loadJsonlMap(jsonlPath) {
  const map = new Map();
  if (!fs.existsSync(jsonlPath)) return map;
  const lines = fs.readFileSync(jsonlPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed);
      if (obj && typeof obj.id === 'string') map.set(obj.id, obj);
    } catch {
      // Ignore partial trailing line
    }
  }
  return map;
}
