'use strict';
(() => {
  const INDEX_URL = '/static-data/dictionary-index.json?v=reviewed-hidden-20261210';
  const DETAIL_SHARD_BASE = '/static-data/dictionary-details/';
  const COLLOC_SHARD_BASE = '/flashcard-collocations/';
  const RELATIONS_URL = '/relations-data.json?v=3';
  const REL_SHARD_BASE = '/flashcard-relations/';
  const MAX_SUGGESTIONS = 10;
  const MAX_COLLOCATIONS = 4;

  const CLAUSE_START_RE =
    /^(?:although|though|even though|because|while|whereas|since|unless|if|when|whenever|after|before|until|whether)\b/i;
  const DANGLING_END_RE =
    /\b(?:should|must|would|could|might|may|can|will|shall|is|are|was|were|be|being|been|the|a|an|to|of|for|with|and|or|but|that|which|who)$/i;

  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[c]);

  function normalizeTerm(term) {
    return String(term ?? '')
      .toLowerCase()
      .replace(/[’‘`]/g, "'")
      .trim()
      .replace(/\s+/g, ' ');
  }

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

  function fnv1a32(str) {
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
      hash = Math.imul(hash ^ str.charCodeAt(i), 16777619);
    }
    return hash >>> 0;
  }

  function isBlockedCollocationFragment(en) {
    const clean = String(en ?? '').trim();
    if (!clean) return true;
    if (CLAUSE_START_RE.test(clean)) return true;
    if (DANGLING_END_RE.test(clean)) return true;
    return false;
  }

  function parseCollocationItem(entry) {
    if (typeof entry === 'string') {
      const en = entry.trim();
      return en ? { en, vi: '' } : null;
    }
    if (Array.isArray(entry)) {
      const en = typeof entry[0] === 'string' ? entry[0].trim() : '';
      const vi = typeof entry[1] === 'string' ? entry[1].trim() : '';
      return en ? { en, vi } : null;
    }
    if (entry && typeof entry === 'object') {
      const en = typeof entry.en === 'string' ? entry.en.trim() : '';
      const vi = typeof entry.vi === 'string' ? entry.vi.trim() : '';
      return en ? { en, vi } : null;
    }
    return null;
  }

  function filterCollocations(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (const item of rawList) {
      const parsed = parseCollocationItem(item);
      if (!parsed) continue;
      if (isBlockedCollocationFragment(parsed.en)) continue;
      const key = normalizeTerm(parsed.en);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(parsed);
      if (out.length >= MAX_COLLOCATIONS) break;
    }
    return out;
  }

  // Export pure helpers for unit tests when running in browser or test harness
  window.KDictionaryHelpers = {
    normalizeTerm,
    normalizeVi,
    fnv1a32,
    isBlockedCollocationFragment,
    filterCollocations,
  };

  // App state
  let indexData = null;
  let indexPromise = null;
  let preparedEntries = [];
  let entryByKey = new Map();
  let aliasToKey = new Map();
  let detailShards = new Map();
  let collocShards = new Map();
  let relShards = new Map();
  let relationsData = null;
  let relationsPromise = null;

  let currentEntry = null;
  let currentSenseIndex = 0;
  let currentSuggestions = [];
  let activeSuggestionIdx = -1;
  let lookupSeq = 0;
  let savedReady = false;

  const $form = document.getElementById('dict-search-form');
  const $input = document.getElementById('dict-search-input');
  const $suggestions = document.getElementById('dict-suggestions');
  const $status = document.getElementById('dict-status');
  const $stage = document.getElementById('dict-stage');

  function dictUrl(term) {
    const base = /\/tu-dien\.html$/i.test(location.pathname)
      ? '/tu-dien.html'
      : '/tu-dien';
    return term ? base + '?q=' + encodeURIComponent(term) : base;
  }

  function showStatus(message, isError = false, retryFn = null) {
    if (!$status) return;
    if (!message) {
      $status.hidden = true;
      $status.replaceChildren();
      return;
    }
    $status.hidden = false;
    $status.className = 'dict-status' + (isError ? ' is-error' : '');
    $status.replaceChildren(document.createTextNode(message));
    if (retryFn) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dict-chip-btn';
      btn.textContent = 'Thử lại';
      btn.onclick = retryFn;
      $status.appendChild(btn);
    }
  }

  async function ensureIndex() {
    if (indexData) return indexData;
    if (!indexPromise) {
      indexPromise = fetch(INDEX_URL, { cache: 'force-cache' })
        .then((r) => {
          if (!r.ok) throw new Error('Không tải được chỉ mục từ điển (' + r.status + ').');
          return r.json();
        })
        .then((data) => {
          const posTable = Array.isArray(data.posTable) ? data.posTable : [''];
          const rows = Array.isArray(data.entries) ? data.entries : [];
          preparedEntries = new Array(rows.length);
          entryByKey = new Map();
          aliasToKey = new Map();
          for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const term = row[0] || '';
            const def = row[1] || '';
            const pos = typeof row[2] === 'number' ? posTable[row[2]] || '' : row[2] || '';
            const aliases = Array.isArray(row[3]) ? row[3] : null;
            const key = normalizeTerm(term);
            const viNorm = normalizeVi(def);
            const aliasNorms = aliases ? aliases.map(normalizeTerm) : null;
            const rec = { term, def, pos, key, viNorm, aliases, aliasNorms };
            preparedEntries[i] = rec;
            entryByKey.set(key, rec);
            if (aliasNorms) {
              for (const ak of aliasNorms) {
                if (ak && !aliasToKey.has(ak)) aliasToKey.set(ak, key);
              }
            }
          }
          indexData = data;
          return data;
        })
        .catch((err) => {
          indexPromise = null;
          throw err;
        });
    }
    return indexPromise;
  }

  async function ensureSavedState() {
    if (savedReady || !window.KPractice?.load) return;
    try {
      await window.KPractice.load();
      savedReady = true;
    } catch {
      // Guest or offline fallback: UI still works cleanly
    }
  }

  async function loadDetailShard(shardIdx) {
    if (!detailShards.has(shardIdx)) {
      detailShards.set(
        shardIdx,
        fetch(DETAIL_SHARD_BASE + shardIdx + '.json?v=reviewed-hidden-20261210', { cache: 'force-cache' })
          .then((r) => {
            if (!r.ok) throw new Error('Không tải được dữ liệu mục từ.');
            return r.json();
          })
          .catch((err) => {
            detailShards.delete(shardIdx);
            throw err;
          })
      );
    }
    return detailShards.get(shardIdx);
  }

  async function loadCollocShard(normalizedKey) {
    const shard = fnv1a32(normalizedKey) % 32;
    if (!collocShards.has(shard)) {
      collocShards.set(
        shard,
        fetch(COLLOC_SHARD_BASE + shard + '.json?v=3')
          .then((r) => (r.status === 404 ? fetch('/' + shard + '.json?v=3') : r))
          .then((r) => {
            if (!r.ok) throw new Error('Collocations unavailable');
            return r.json();
          })
          .catch(() => {
            collocShards.delete(shard);
            return null;
          })
      );
    }
    return collocShards.get(shard);
  }

  async function loadRelationShard(normalizedKey) {
    const shard = fnv1a32(normalizedKey) % 32;
    if (!relShards.has(shard)) {
      relShards.set(
        shard,
        fetch(REL_SHARD_BASE + shard + '.json?v=1', { cache: 'force-cache' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => {
            relShards.delete(shard);
            return null;
          })
      );
    }
    return relShards.get(shard);
  }

  async function loadRelations() {
    if (relationsData) return relationsData;
    if (!relationsPromise) {
      relationsPromise = fetch(RELATIONS_URL, { cache: 'force-cache' })
        .then((r) => {
          if (!r.ok) throw new Error('Relations unavailable');
          return r.json();
        })
        .then((data) => {
          relationsData = data?.entries || {};
          return relationsData;
        })
        .catch(() => {
          relationsPromise = null;
          return {};
        });
    }
    return relationsPromise;
  }

  function searchEntries(rawQuery, limit = MAX_SUGGESTIONS) {
    const qEn = normalizeTerm(rawQuery);
    const qVi = normalizeVi(rawQuery);
    if (!qEn && !qVi) return [];

    // Buckets:
    // 0: Exact English (or alias exact)
    // 1: English prefix
    // 2: Partial English (or alias partial)
    // 3: Vietnamese exact/prefix/word-start
    // 4: Vietnamese partial
    const buckets = [[], [], [], [], []];
    const maxPerBucket = Math.max(limit * 3, 40);

    for (let i = 0; i < preparedEntries.length; i++) {
      const e = preparedEntries[i];
      if (e.key === qEn) {
        buckets[0].push(e);
        continue;
      }
      if (e.aliasNorms && e.aliasNorms.includes(qEn)) {
        buckets[0].push(e);
        continue;
      }
      if (qEn && e.key.startsWith(qEn)) {
        if (buckets[1].length < maxPerBucket) buckets[1].push(e);
        continue;
      }
      if (
        qEn &&
        (e.key.includes(qEn) ||
          (e.aliasNorms && e.aliasNorms.some((a) => a.includes(qEn))))
      ) {
        if (buckets[2].length < maxPerBucket) buckets[2].push(e);
        continue;
      }
      if (qVi && e.viNorm.includes(qVi)) {
        if (e.viNorm === qVi || e.viNorm.startsWith(qVi)) {
          if (buckets[3].length < maxPerBucket) buckets[3].push(e);
        } else if (buckets[4].length < maxPerBucket) {
          buckets[4].push(e);
        }
      }
    }

    // Sort shorter/closer matches first inside prefix & partial buckets
    buckets[1].sort((a, b) => a.key.length - b.key.length || a.key.localeCompare(b.key));
    buckets[2].sort((a, b) => a.key.length - b.key.length || a.key.localeCompare(b.key));
    buckets[3].sort((a, b) => a.viNorm.length - b.viNorm.length || a.key.localeCompare(b.key));

    const results = [];
    for (const b of buckets) {
      for (const item of b) {
        results.push(item);
        if (results.length >= limit) return results;
      }
    }
    return results;
  }

  function hideSuggestions() {
    currentSuggestions = [];
    activeSuggestionIdx = -1;
    if ($suggestions) {
      $suggestions.hidden = true;
      $suggestions.replaceChildren();
    }
    if ($input) {
      $input.setAttribute('aria-expanded', 'false');
      $input.removeAttribute('aria-activedescendant');
    }
  }

  function renderSuggestions(items) {
    currentSuggestions = items;
    activeSuggestionIdx = -1;
    if (!$suggestions || !items.length) {
      hideSuggestions();
      return;
    }
    $suggestions.innerHTML = items
      .map(
        (item, idx) =>
          `<button type="button" role="option" id="dict-opt-${idx}" class="dict-suggestion-item" data-suggest-key="${esc(
            item.key
          )}" aria-selected="false"><span class="dict-suggestion-main"><span class="dict-suggestion-term">${esc(
            item.term
          )}</span><span class="dict-suggestion-def">${esc(
            item.def
          )}</span></span>${
            item.pos ? `<span class="dict-suggestion-pos">${esc(item.pos)}</span>` : ''
          }</button>`
      )
      .join('');
    $suggestions.hidden = false;
    $input?.setAttribute('aria-expanded', 'true');
  }

  function setActiveSuggestion(idx) {
    if (!currentSuggestions.length || !$suggestions) return;
    const total = currentSuggestions.length;
    activeSuggestionIdx = ((idx % total) + total) % total;
    const buttons = $suggestions.querySelectorAll('.dict-suggestion-item');
    buttons.forEach((btn, i) => {
      const active = i === activeSuggestionIdx;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
      if (active) {
        $input?.setAttribute('aria-activedescendant', btn.id);
        btn.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function renderWelcome() {
    const total = indexData?.totalEntries
      ? indexData.totalEntries.toLocaleString('vi-VN')
      : '60.000+';
    $stage.innerHTML = `
      <div class="dict-empty-card">
        <h2>Tra cứu toàn bộ thư viện KhangFlash</h2>
        <p>Tìm nhanh theo tiếng Anh hoặc nghĩa tiếng Việt (có dấu hoặc không dấu) trên toàn bộ ${esc(
          total
        )} mục từ vựng và cụm từ mở rộng. Xem phát âm UK/US, phân tích câu ví dụ chi tiết, cụm từ kết hợp và lưu trực tiếp vào sổ từ.</p>
        <div class="dict-quick-chips">
          <button type="button" class="dict-chip-btn" data-quick-term="primary education">primary education</button>
          <button type="button" class="dict-chip-btn" data-quick-term="secondary education">secondary education</button>
          <button type="button" class="dict-chip-btn" data-quick-term="job security">job security</button>
          <button type="button" class="dict-chip-btn" data-quick-term="a slap in the face">a slap in the face</button>
          <button type="button" class="dict-chip-btn" data-quick-term="giáo dục tiểu học">giáo dục tiểu học</button>
        </div>
      </div>`;
  }

  function renderNotFound(query) {
    const fallbackMatches = searchEntries(query.split(/\s+/)[0] || '', 6);
    $stage.innerHTML = `
      <div class="dict-empty-card">
        <h2>Không tìm thấy “${esc(query)}”</h2>
        <p>Thư viện flashcard hiện chưa có mục từ khớp với từ khóa này. Thử nhập từ gốc ngắn hơn hoặc tra theo nghĩa tiếng Việt.</p>
        ${
          fallbackMatches.length
            ? `<div class="dict-quick-chips">${fallbackMatches
                .map(
                  (m) =>
                    `<button type="button" class="dict-chip-btn" data-quick-term="${esc(
                      m.term
                    )}">${esc(m.term)}</button>`
                )
                .join('')}</div>`
            : ''
        }
      </div>`;
  }

  function speakerIconSvg() {
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
  }

  function bookmarkIconSvg(saved) {
    return `<svg viewBox="0 0 24 24" width="16" height="16" fill="${
      saved ? 'currentColor' : 'none'
    }" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
  }

  function chevronRightSvg() {
    return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
  }

  function formatIpaDisplay(result) {
    if (!result || result.state !== 'ready' || !result.text) {
      return { text: 'Chưa có phiên âm', muted: true };
    }
    const raw = String(result.text).replace(/^IPA từng từ:\s*/i, '').trim();
    // For single word, extract just the /.../ part cleanly
    const parts = raw.split(/\s*·\s*/).filter(Boolean);
    if (parts.length === 1) {
      const m = parts[0].match(/\/[^/]+\//);
      if (m) return { text: m[0], muted: false };
    }
    if (raw.includes('— chưa có IPA') && !/\/[^/]+\//.test(raw)) {
      return { text: 'Chưa có phiên âm', muted: true };
    }
    return { text: raw, muted: false };
  }

  function isCardSaved(cardId) {
    if (!cardId || !window.KPractice?.get) return false;
    return !!window.KPractice.get('saved:' + cardId)?.saved;
  }

  function buildSenseGroups(entry) {
    const senses = entry.senses || [];
    const groups = [];
    const map = new Map();
    senses.forEach((sense, sIdx) => {
      const posKey = sense.pos || '';
      if (!map.has(posKey)) {
        const g = { pos: posKey, items: [] };
        map.set(posKey, g);
        groups.push(g);
      }
      const g = map.get(posKey);
      g.items.push({
        ...sense,
        senseIndex: sIdx,
        cardId: sense.cardId,
        definition: sense.definition,
        englishDefinition: sense.englishDefinition || '',
        example: sense.example || '',
        exampleTranslation: sense.exampleTranslation || '',
        usage: sense.usage || '',
        isPrimaryCardSense: true,
      });
      if (Array.isArray(sense.extraSenses)) {
        for (const extra of sense.extraSenses) {
          g.items.push({
            ...extra,
            senseIndex: sIdx,
            cardId: sense.cardId,
            definition: extra.definition,
            englishDefinition: extra.englishDefinition || '',
            example: extra.example || '',
            exampleTranslation: extra.exampleTranslation || '',
            usage: extra.usage || '',
            isPrimaryCardSense: false,
          });
        }
      }
    });
    return groups;
  }

  function renderExample(sentence, translation, notes = '', title = 'Nghe câu ví dụ') {
    return `<div class="dict-example-block">
      <div class="dict-example-row">
        <p class="dict-example-en" lang="en">${esc(sentence)}</p>
        <button type="button" class="dict-speak-btn" data-speak-example="${esc(sentence)}"
          title="${title}" aria-label="${title}">${speakerIconSvg()}</button>
      </div>
      ${translation ? `<p class="dict-example-vi">${esc(translation)}</p>` : ''}
      ${notes}
    </div>`;
  }

  function renderEntryShell(entry, senseIdx) {
    const senses = entry.senses || [];
    const activeSense = senses[senseIdx] || senses[0];
    const saved = isCardSaved(activeSense.cardId);
    const groups = buildSenseGroups(entry);
    const hasMultipleCards = senses.length > 1;
    const flashcardHref =
      'flashcard.html?card=' + encodeURIComponent(activeSense.cardId) + '&status=all#study';

    const badgesHtml = [
      activeSense.cefr
        ? `<span class="dict-badge dict-badge-cefr">${esc(activeSense.cefr)}</span>`
        : '',
      activeSense.pos
        ? `<span class="dict-badge dict-badge-pos">${esc(activeSense.pos)}</span>`
        : '',
    ]
      .filter(Boolean)
      .join('');

    const senseTabsHtml = hasMultipleCards
      ? `<div class="dict-sense-tabs" role="tablist" aria-label="Chọn nghĩa của mục từ">${senses
          .map(
            (s, i) =>
              `<button type="button" role="tab" aria-selected="${
                i === senseIdx
              }" class="dict-sense-tab ${
                i === senseIdx ? 'is-active' : ''
              }" data-select-sense="${i}">${esc(
                s.pos || 'Nghĩa ' + (i + 1)
              )}: ${esc(s.definition.slice(0, 42))}${
                s.definition.length > 42 ? '…' : ''
              }</button>`
          )
          .join('')}</div>`
      : '';

    const posGroupsHtml = groups
      .map((g) => {
        const itemsHtml = g.items
          .map((item, idx) => {
            const isSelected = hasMultipleCards && item.senseIndex === senseIdx;
            const analysis = item.exampleExplanation
              ? `<section class="dict-analysis"><strong>Hiểu câu</strong><p>${esc(item.exampleExplanation)}</p></section>`
              : `<div class="dict-analysis" data-dict-explain="${esc(item.example)}"
                  data-has-inline-vi="${item.exampleTranslation ? '1' : '0'}">
                  <span class="dict-analysis-muted">Đang tải phân tích câu…</span>
                </div>`;
            const additionalCollocations = !item.isPrimaryCardSense && Array.isArray(item.collocations)
              ? item.collocations.map(parseCollocationItem).filter(Boolean)
              : [];
            return `
            <article class="dict-sense-item ${
              hasMultipleCards ? 'is-selectable' : ''
            } ${isSelected ? 'is-selected' : ''}" data-sense-index="${
              item.senseIndex
            }" data-card-id="${esc(item.cardId)}">
              <span class="dict-sense-num">${idx + 1}</span>
              <div class="dict-sense-body">
                <p class="dict-meaning-vi">${esc(item.definition)}</p>
                ${
                  item.englishDefinition
                    ? `<p class="dict-meaning-en">${esc(item.englishDefinition)}</p>`
                    : ''
                }
                ${
                  item.example
                    ? renderExample(item.example, item.exampleTranslation, analysis)
                    : ''
                }
                ${item.secondExample
                  ? renderExample(item.secondExample, item.secondExampleTranslation, '', 'Nghe ví dụ 2')
                  : ''}
                ${additionalCollocations.length
                  ? `<div class="dict-analysis"><strong>Cụm từ kết hợp</strong><ul>
                      ${additionalCollocations.map(({en, vi}) =>
                        `<li><span lang="en">${esc(en)}</span> — ${esc(vi)}</li>`
                      ).join('')}
                    </ul></div>`
                  : ''}
              </div>
            </article>`;
          })
          .join('');
        return `
        <section class="dict-pos-group">
          <div class="dict-pos-group-head">
            ${
              g.pos
                ? `<span class="dict-badge dict-badge-pos">${esc(g.pos)}</span>`
                : ''
            }
            <span class="dict-pos-count">${g.items.length} nghĩa</span>
          </div>
          <div class="dict-sense-list">${itemsHtml}</div>
        </section>`;
      })
      .join('');

    $stage.innerHTML = `
      <div class="dict-grid">
        <article class="dict-card td-main-entry" data-active-card-id="${esc(
          activeSense.cardId
        )}">
          <header class="dict-entry-header">
            <div class="dict-headword-block">
              <h2 class="dict-headword">${esc(entry.term)}</h2>
              ${badgesHtml ? `<div class="dict-badges">${badgesHtml}</div>` : ''}
            </div>
            <div class="dict-entry-actions">
              <button type="button" class="dict-action-btn ${
                saved ? 'is-saved' : ''
              }" data-dict-save="${esc(activeSense.cardId)}" aria-pressed="${
      saved ? 'true' : 'false'
    }">
                ${bookmarkIconSvg(saved)}
                <span>${saved ? 'Đã lưu' : 'Lưu từ'}</span>
              </button>
              <a class="dict-flashcard-link" href="${flashcardHref}" data-dict-open-flashcard>
                <span>Mở flashcard</span>
              </a>
            </div>
          </header>

          <div class="dict-pron-row" aria-label="Phát âm UK và US">
            <div class="dict-pron-box">
              <div class="dict-pron-left">
                <span class="dict-accent-tag">UK</span>
                <span class="dict-ipa-text is-muted" id="dict-ipa-uk">Đang tra phiên âm…</span>
              </div>
              <button type="button" class="dict-speak-btn" data-speak-term="en-GB" title="Nghe phát âm Anh (UK)" aria-label="Nghe phát âm Anh (UK)">${speakerIconSvg()}</button>
            </div>
            <div class="dict-pron-box">
              <div class="dict-pron-left">
                <span class="dict-accent-tag">US</span>
                <span class="dict-ipa-text is-muted" id="dict-ipa-us">Đang tra phiên âm…</span>
              </div>
              <button type="button" class="dict-speak-btn" data-speak-term="en-US" title="Nghe phát âm Mỹ (US)" aria-label="Nghe phát âm Mỹ (US)">${speakerIconSvg()}</button>
            </div>
          </div>

          ${
            activeSense.usage && !activeSense.exampleExplanation
              ? `<p class="dict-usage-box">${esc(activeSense.usage)}</p>`
              : ''
          }
          ${senseTabsHtml}
          <div class="dict-pos-groups">${posGroupsHtml}</div>
        </article>

        <aside class="dict-card td-colloc-panel" aria-labelledby="dict-colloc-heading">
          <div class="dict-section-head">
            <h3 id="dict-colloc-heading">Cụm từ kết hợp</h3>
          </div>
          <div id="dict-colloc-body">
            <p class="dict-colloc-empty">Đang tải cụm từ kết hợp…</p>
          </div>
        </aside>

        <section class="dict-card td-relations-panel" aria-labelledby="dict-rel-heading">
          <div class="dict-section-head">
            <h3 id="dict-rel-heading">Đồng nghĩa &amp; Trái nghĩa</h3>
          </div>
          <div id="dict-rel-body">
            <p class="dict-rel-empty">Đang tải quan hệ từ…</p>
          </div>
        </section>
      </div>`;
  }

  async function hydrateIpa(term, seq) {
    const ukEl = document.getElementById('dict-ipa-uk');
    const usEl = document.getElementById('dict-ipa-us');
    if (!ukEl || !usEl) return;
    if (!window.KIPA?.load) {
      ukEl.textContent = 'Chưa có phiên âm';
      usEl.textContent = 'Chưa có phiên âm';
      return;
    }
    const [ukRes, usRes] = await Promise.all([
      window.KIPA.load(term, 'en-GB').catch(() => null),
      window.KIPA.load(term, 'en-US').catch(() => null),
    ]);
    if (seq !== lookupSeq) return;
    const ukFmt = formatIpaDisplay(ukRes);
    const usFmt = formatIpaDisplay(usRes);
    const ukNode = document.getElementById('dict-ipa-uk');
    const usNode = document.getElementById('dict-ipa-us');
    if (ukNode) {
      ukNode.textContent = ukFmt.text;
      ukNode.classList.toggle('is-muted', ukFmt.muted);
    }
    if (usNode) {
      usNode.textContent = usFmt.text;
      usNode.classList.toggle('is-muted', usFmt.muted);
    }
  }

  async function hydrateExplanations(seq) {
    const nodes = [...document.querySelectorAll('[data-dict-explain]')];
    if (!nodes.length) return;
    if (!window.KExampleExplain?.lookup) {
      nodes.forEach((n) => (n.hidden = true));
      return;
    }
    await Promise.all(
      nodes.map(async (node) => {
        const sentence = node.dataset.dictExplain;
        const omitVi = node.dataset.hasInlineVi === '1';
        try {
          const row = await window.KExampleExplain.lookup(sentence);
          if (seq !== lookupSeq || !node.isConnected) return;
          if (!row) {
            node.hidden = true;
            return;
          }
          node.innerHTML = window.KExampleExplain.html(row, omitVi);
        } catch {
          if (seq !== lookupSeq || !node.isConnected) return;
          node.innerHTML =
            '<span class="dict-analysis-muted">Chưa tải được phân tích câu ví dụ.</span>';
        }
      })
    );
  }

  async function hydrateCollocations(entry, activeSense, seq) {
    const body = document.getElementById('dict-colloc-body');
    if (!body) return;
    let items;
    if (Array.isArray(activeSense.collocations) && activeSense.collocations.length) {
      items = activeSense.collocations.map(parseCollocationItem).filter(Boolean);
    } else {
      const rows = await loadCollocShard(entry.key);
      const byCard = rows?.['card:' + activeSense.cardId];
      const byTerm = (entry.senses || []).length === 1 ? rows?.[entry.key] : null;
      items = filterCollocations(byCard || byTerm || []);
    }
    if (seq !== lookupSeq || !body.isConnected) return;
    if (!items.length) {
      body.innerHTML =
        '<p class="dict-colloc-empty">Chưa có cụm từ kết hợp đã duyệt cho mục từ này.</p>';
      return;
    }
    body.innerHTML = `<ul class="dict-colloc-list">${items
      .map((item) => {
        const targetKey = normalizeTerm(item.en);
        const linked = entryByKey.has(targetKey);
        const inner = `<span class="dict-colloc-text"><span class="dict-colloc-en">${esc(
          item.en
        )}</span>${
          item.vi ? `<span class="dict-colloc-vi">${esc(item.vi)}</span>` : ''
        }</span>${
          linked ? `<span class="dict-colloc-arrow">${chevronRightSvg()}</span>` : ''
        }`;
        if (linked) {
          return `<li><a class="dict-colloc-row" href="${esc(
            dictUrl(entryByKey.get(targetKey).term)
          )}" data-dict-jump="${esc(targetKey)}">${inner}</a></li>`;
        }
        return `<li><div class="dict-colloc-row">${inner}</div></li>`;
      })
      .join('')}</ul>`;
  }

  async function hydrateRelations(entry, activeSense, seq) {
    const body = document.getElementById('dict-rel-body');
    if (!body) return;
    const [bank, shardRows] = await Promise.all([
      loadRelations(),
      loadRelationShard(entry.key),
    ]);
    if (seq !== lookupSeq || !body.isConnected) return;
    const record = bank[entry.key];
    const shardRec = shardRows?.['card:' + activeSense.cardId] || null;
    const rawSyn = [
      ...(record?.method === 'verified' && Array.isArray(record.synonyms) ? record.synonyms : []),
      ...(Array.isArray(shardRec?.s) ? shardRec.s : []),
    ];
    const rawAnt = [
      ...(record?.method === 'verified' && Array.isArray(record.antonyms) ? record.antonyms : []),
      ...(Array.isArray(shardRec?.a) ? shardRec.a : []),
    ];
    const dedupe = (arr) => {
      const seen = new Set([entry.key]);
      const out = [];
      for (const w of arr) {
        const k = normalizeTerm(w);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        out.push(w);
        if (out.length >= 4) break;
      }
      return out;
    };
    const synonyms = dedupe(rawSyn);
    const antonyms = dedupe(rawAnt);

    if (!synonyms.length && !antonyms.length) {
      body.innerHTML =
        '<p class="dict-rel-empty">Chưa có danh sách đồng nghĩa / trái nghĩa đã kiểm chứng cho mục từ này.</p>';
      return;
    }

    const renderList = (list, emptyLabel) => {
      if (!list.length) return `<p class="dict-rel-empty">${emptyLabel}</p>`;
      return `<div class="dict-rel-chips">${list
        .map((w) => {
          const k = normalizeTerm(w);
          const match = entryByKey.get(k);
          const vi = match?.def ? match.def.split(';')[0].trim() : '';
          const content = `<span class="dict-rel-en">${esc(w)}</span>${
            vi ? `<span class="dict-rel-vi">${esc(vi)}</span>` : ''
          }`;
          if (match) {
            return `<a class="dict-rel-chip" href="${esc(
              dictUrl(match.term)
            )}" data-dict-jump="${esc(k)}">${content}</a>`;
          }
          return `<span class="dict-rel-chip">${content}</span>`;
        })
        .join('')}</div>`;
    };

    body.innerHTML = `
      <div class="dict-relations-grid">
        <div class="dict-rel-col">
          <h4>Đồng nghĩa</h4>
          ${renderList(synonyms, 'Không có mục đồng nghĩa đã kiểm chứng.')}
        </div>
        <div class="dict-rel-col">
          <h4>Trái nghĩa</h4>
          ${renderList(antonyms, 'Không có mục trái nghĩa đã kiểm chứng.')}
        </div>
      </div>`;
  }

  async function openEntryByKey(key, { pushHistory = true, displayQuery = null } = {}) {
    const seq = ++lookupSeq;
    hideSuggestions();
    showStatus('');
    $stage.innerHTML =
      '<div class="dict-loading-card"><span class="dict-spinner" aria-hidden="true"></span><span>Đang tải mục từ…</span></div>';

    try {
      await Promise.all([ensureIndex(), ensureSavedState()]);
      if (seq !== lookupSeq) return;

      const resolvedKey = entryByKey.has(key)
        ? key
        : aliasToKey.get(key) || key;
      const meta = entryByKey.get(resolvedKey);
      if (!meta) {
        renderNotFound(displayQuery || key);
        return;
      }

      const shardCount = indexData.shardCount || 64;
      const shardIdx = fnv1a32(resolvedKey) % shardCount;
      const shard = await loadDetailShard(shardIdx);
      if (seq !== lookupSeq) return;

      const detail = shard[resolvedKey];
      if (!detail || !Array.isArray(detail.senses) || !detail.senses.length) {
        renderNotFound(displayQuery || meta.term);
        return;
      }

      currentEntry = detail;
      currentSenseIndex = 0;

      if ($input) $input.value = detail.term;
      document.title = detail.term + ' · Từ điển · KhangFlash';

      if (pushHistory) {
        const nextUrl = dictUrl(detail.term);
        if (location.pathname + location.search !== nextUrl) {
          try { history.pushState({ q: detail.term, key: detail.key }, '', nextUrl); } catch {}
        }
      }

      renderEntryShell(detail, currentSenseIndex);
      const activeSense = detail.senses[currentSenseIndex];

      // Prepare TTS audio if supported
      if (window.KVoice?.prepare) {
        window.KVoice.prepare([detail.term, activeSense.example].filter(Boolean));
      }

      // Hydrate async sub-sections in parallel (all race-protected via seq)
      void hydrateIpa(detail.term, seq);
      void hydrateExplanations(seq);
      void hydrateCollocations(detail, activeSense, seq);
      void hydrateRelations(detail, activeSense, seq);
    } catch (err) {
      if (seq !== lookupSeq) return;
      showStatus(err?.message || 'Không tải được dữ liệu từ điển.', true, () =>
        openEntryByKey(key, { pushHistory: false, displayQuery })
      );
      $stage.innerHTML =
        '<div class="dict-empty-card"><h2>Không tải được mục từ</h2><p>Kiểm tra kết nối mạng rồi bấm Thử lại.</p></div>';
    }
  }

  async function lookupQuery(rawQuery, { pushHistory = true } = {}) {
    const trimmed = String(rawQuery ?? '').trim();
    if (!trimmed) {
      currentEntry = null;
      if (pushHistory && location.search) {
        try { history.pushState({ q: '' }, '', dictUrl('')); } catch {}
      }
      document.title = 'Từ điển · KhangFlash';
      renderWelcome();
      return;
    }

    const seq = ++lookupSeq;
    hideSuggestions();
    showStatus('');
    $stage.innerHTML =
      '<div class="dict-loading-card"><span class="dict-spinner" aria-hidden="true"></span><span>Đang tra từ…</span></div>';

    try {
      await ensureIndex();
      if (seq !== lookupSeq) return;

      const norm = normalizeTerm(trimmed);
      if (entryByKey.has(norm)) {
        await openEntryByKey(norm, { pushHistory, displayQuery: trimmed });
        return;
      }
      if (aliasToKey.has(norm)) {
        await openEntryByKey(aliasToKey.get(norm), {
          pushHistory,
          displayQuery: trimmed,
        });
        return;
      }

      const matches = searchEntries(trimmed, 1);
      if (matches.length) {
        await openEntryByKey(matches[0].key, {
          pushHistory,
          displayQuery: trimmed,
        });
        return;
      }

      currentEntry = null;
      if (pushHistory) {
        const nextUrl = dictUrl(trimmed);
        if (location.pathname + location.search !== nextUrl) {
          try { history.pushState({ q: trimmed }, '', nextUrl); } catch {}
        }
      }
      document.title = trimmed + ' · Từ điển · KhangFlash';
      renderNotFound(trimmed);
    } catch (err) {
      if (seq !== lookupSeq) return;
      showStatus(err?.message || 'Không tải được chỉ mục từ điển.', true, () =>
        lookupQuery(rawQuery, { pushHistory: false })
      );
    }
  }

  // Event listeners
  $form?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (activeSuggestionIdx >= 0 && currentSuggestions[activeSuggestionIdx]) {
      const chosen = currentSuggestions[activeSuggestionIdx];
      openEntryByKey(chosen.key, { pushHistory: true, displayQuery: chosen.term });
      return;
    }
    lookupQuery($input?.value || '', { pushHistory: true });
  });

  let inputTimer = 0;
  $input?.addEventListener('input', () => {
    clearTimeout(inputTimer);
    const val = $input.value.trim();
    if (!val) {
      hideSuggestions();
      return;
    }
    inputTimer = setTimeout(async () => {
      try {
        await ensureIndex();
        if ($input.value.trim() !== val) return;
        renderSuggestions(searchEntries(val, MAX_SUGGESTIONS));
      } catch {
        // Handled on submit
      }
    }, 60);
  });

  $input?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      if (currentSuggestions.length) {
        e.preventDefault();
        setActiveSuggestion(activeSuggestionIdx + 1);
      }
    } else if (e.key === 'ArrowUp') {
      if (currentSuggestions.length) {
        e.preventDefault();
        setActiveSuggestion(activeSuggestionIdx - 1);
      }
    } else if (e.key === 'Escape') {
      if (!$suggestions?.hidden) {
        e.preventDefault();
        hideSuggestions();
      }
    }
  });

  $suggestions?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-suggest-key]');
    if (!btn) return;
    openEntryByKey(btn.dataset.suggestKey, { pushHistory: true });
  });

  document.addEventListener('click', async (e) => {
    if (!e.target.closest('.dict-search-field-wrap')) {
      hideSuggestions();
    }

    const quick = e.target.closest('[data-quick-term]');
    if (quick) {
      const term = quick.dataset.quickTerm;
      if ($input) $input.value = term;
      lookupQuery(term, { pushHistory: true });
      return;
    }

    const jump = e.target.closest('[data-dict-jump]');
    if (jump && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      e.preventDefault();
      openEntryByKey(jump.dataset.dictJump, { pushHistory: true });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const speakTermBtn = e.target.closest('[data-speak-term]');
    if (speakTermBtn && currentEntry && window.KVoice?.speak) {
      const accent = speakTermBtn.dataset.speakTerm;
      window.KVoice.speak(currentEntry.term, accent);
      return;
    }

    const speakExBtn = e.target.closest('[data-speak-example]');
    if (speakExBtn && window.KVoice?.speak) {
      const sentence = speakExBtn.dataset.speakExample;
      const accent = window.KVoice.accent ? window.KVoice.accent() : 'en-GB';
      window.KVoice.speak(sentence, accent);
      return;
    }

    const saveBtn = e.target.closest('[data-dict-save]');
    if (saveBtn) {
      const cardId = saveBtn.dataset.dictSave;
      if (!cardId || !window.KPractice?.value) return;
      const nextSaved = saveBtn.getAttribute('aria-pressed') !== 'true';
      saveBtn.disabled = true;
      try {
        await window.KPractice.value('saved:' + cardId, { saved: nextSaved });
        saveBtn.classList.toggle('is-saved', nextSaved);
        saveBtn.setAttribute('aria-pressed', String(nextSaved));
        saveBtn.innerHTML = `${bookmarkIconSvg(nextSaved)}<span>${
          nextSaved ? 'Đã lưu' : 'Lưu từ'
        }</span>`;
      } catch (err) {
        showStatus(err?.message || 'Chưa lưu được từ vào sổ từ.', true);
      } finally {
        saveBtn.disabled = false;
      }
      return;
    }

    const senseTab = e.target.closest('[data-select-sense]');
    if (senseTab && currentEntry) {
      const nextIdx = Number(senseTab.dataset.selectSense);
      if (Number.isInteger(nextIdx) && currentEntry.senses[nextIdx]) {
        currentSenseIndex = nextIdx;
        const seq = ++lookupSeq;
        renderEntryShell(currentEntry, currentSenseIndex);
        const activeSense = currentEntry.senses[currentSenseIndex];
        void hydrateIpa(currentEntry.term, seq);
        void hydrateExplanations(seq);
        void hydrateCollocations(currentEntry, activeSense, seq);
        void hydrateRelations(currentEntry, activeSense, seq);
      }
      return;
    }

    const selectableSense = e.target.closest('.dict-sense-item.is-selectable');
    if (
      selectableSense &&
      !e.target.closest('button,a') &&
      currentEntry &&
      currentEntry.senses.length > 1
    ) {
      const nextIdx = Number(selectableSense.dataset.senseIndex);
      if (
        Number.isInteger(nextIdx) &&
        nextIdx !== currentSenseIndex &&
        currentEntry.senses[nextIdx]
      ) {
        currentSenseIndex = nextIdx;
        const seq = ++lookupSeq;
        renderEntryShell(currentEntry, currentSenseIndex);
        const activeSense = currentEntry.senses[currentSenseIndex];
        void hydrateIpa(currentEntry.term, seq);
        void hydrateExplanations(seq);
        void hydrateCollocations(currentEntry, activeSense, seq);
        void hydrateRelations(currentEntry, activeSense, seq);
      }
    }
  });

  window.addEventListener('popstate', () => {
    const q = new URLSearchParams(location.search).get('q') || '';
    if ($input) $input.value = q;
    lookupQuery(q, { pushHistory: false });
  });

  // Boot
  (async function init() {
    const initialQ = new URLSearchParams(location.search).get('q') || '';
    if ($input && initialQ) $input.value = initialQ;
    try {
      await Promise.all([ensureIndex(), ensureSavedState()]);
      if (initialQ) {
        await lookupQuery(initialQ, { pushHistory: false });
      } else {
        renderWelcome();
      }
    } catch (err) {
      showStatus(err?.message || 'Không tải được chỉ mục từ điển.', true, () =>
        init()
      );
      $stage.innerHTML =
        '<div class="dict-empty-card"><h2>Không tải được dữ liệu từ điển</h2><p>Vui lòng kiểm tra kết nối và bấm Thử lại.</p></div>';
    }
  })();
})();
