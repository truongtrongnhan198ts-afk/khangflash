/* KhangFlash Standalone Local API Shim (100% self-hosted on Vercel) */
(() => {
  'use strict';

  
  /* KF_LOAD_KNOWLEDGE_TREE_V1 */
  (function loadKnowledgeTreeModule() {
    if (typeof window === 'undefined' || window.__KF_KT_LOADER__) return;
    if (!/^\/(flashcards|flashcard|library)(?:\.html)?\/?$/i.test(location.pathname)) return;
    window.__KF_KT_LOADER__ = true;
    const s = document.createElement('script');
    s.src = '/knowledge-tree.js?v=20261122-v1';
    s.defer = true;
    (document.head || document.documentElement).appendChild(s);
  })();

/* KF_COMPACT_DECK_GRID_V1 */
  (function injectCompactDeckGridStyle() {
    if (typeof document === 'undefined' || document.getElementById('kf-compact-deck-grid')) return;
    const css = [
      '.deck-grid{grid-template-columns:repeat(auto-fill,minmax(230px,1fr))!important;gap:12px!important;}',
      '@media(max-width:640px){.deck-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important;}}',
      '.deck-grid .deck{min-height:152px!important;border-radius:18px!important;padding:14px 14px 12px!important;justify-content:space-between!important;}',
      '.deck-grid .deck h2{font-size:18px!important;line-height:1.22!important;margin:0 0 5px!important;}',
      '.deck-grid .deck>p{font-size:12px!important;line-height:1.4!important;display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important;}',
      '.deck-grid .deck .deck-meta{font-size:11px!important;margin:8px 0 2px!important;letter-spacing:.02em!important;}',
      '.deck-grid .deck .deck-art{display:none!important;}',
      '.deck-grid .deck .deck-link-label{font-size:11px!important;margin-top:8px!important;}',
      '.deck-grid .deck .deck-stat{font-size:28px!important;margin:6px 0 0!important;}',
      '.deck-grid .deck .deck-grid-lines{height:40%!important;opacity:.65!important;}'
    ].join('\n');
    const st = document.createElement('style');
    st.id = 'kf-compact-deck-grid';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();
  if (window.__KF_LOCAL_API_SHIM__) return;
  window.__KF_LOCAL_API_SHIM__ = true;
  // Only this handler may acknowledge local progress; legacy repair hooks must not erase outboxes.
  window.__KF_DURABLE_PROGRESS__ = true;

  const themeRoot = document.documentElement;
  let theme = 'light';
  try { if (localStorage.getItem('khangflash.theme') === 'dark') theme = 'dark'; } catch {}
  themeRoot.dataset.kfTheme = theme;
  const themeLink = document.createElement('link');
  themeLink.rel = 'stylesheet';
  themeLink.href = '/workspace-style.css?v=20261212-bright-fast';
  document.head.appendChild(themeLink);
  function applyTheme(mode) {
    themeRoot.dataset.kfTheme = mode;
    document.body?.classList.toggle('theme-light', mode === 'light');
    document.body?.classList.toggle('dark', mode === 'dark');
  }
  document.addEventListener('DOMContentLoaded', () => applyTheme(themeRoot.dataset.kfTheme), { once: true });

  const origFetch = window.fetch.bind(window);
  // Pre-inject custom-theme.css & pre-fetch live-override-custom.js early so Flashcard/Library/Games never flashes 3,099 base cards before jumping to 13,064 cards
  const isAdminLive = /^\/admin-live(?:\.html)?\/?$/.test(location.pathname) || new URLSearchParams(location.search).get('tidianLive') === 'off';
  const kfSp = new URLSearchParams(location.search); const kfTopicParam = (kfSp.get('topic') || '').trim(); if (/^\/flashcard(?:\.html)?\/?$/i.test(location.pathname) && kfTopicParam && kfTopicParam.toLowerCase() !== 'all' && !kfSp.get('source') && !kfSp.get('category') && !kfSp.get('plan') && !kfSp.get('recommended') && !kfSp.get('day')) { window.__KF_STATIC_TOPIC_ID__ = kfTopicParam; }
  const needsVocabGate = !window.__KF_STATIC_TOPIC_ID__ && /^\/(flashcard|flashcards|library|games|due|dashboard)(?:\.html)?\/?$/.test(location.pathname);
  if (!isAdminLive) {
    if (!document.getElementById('kf-custom-theme-link')) {
      const link = document.createElement('link');
      link.id = 'kf-custom-theme-link';
      link.rel = 'stylesheet';
      link.href = '/custom-theme.css';
      (document.head || document.documentElement).appendChild(link);
    }
    if (!document.getElementById('kf-dashboard-clean-style')) {
      const st = document.createElement('style');
      st.id = 'kf-dashboard-clean-style';
      st.textContent = '#kf-today-sync-status{display:none!important;}';
      (document.head || document.documentElement).appendChild(st);
    }
    window.__KF_LIVE_PREFETCH__ = Promise.resolve('');
    if (needsVocabGate) {
      window.__KF_BASE_MERGE_DONE__ = false;
      window.__KF_BASE_MERGE_READY__ = new Promise(resolve => {
        const done = () => {
          // Cache hooks may set DONE before invoking this resolver. Promise.resolve is already idempotent.
          window.__KF_BASE_MERGE_DONE__ = true;
          resolve();
        };
        window.__KF_RESOLVE_BASE_MERGE__ = done;
        setTimeout(done, 12000);
      });
    } else {
      window.__KF_BASE_MERGE_DONE__ = true;
      window.__KF_BASE_MERGE_READY__ = Promise.resolve();
    }
  } else {
    window.__KF_BASE_MERGE_DONE__ = true;
    window.__KF_BASE_MERGE_READY__ = Promise.resolve();
  }
  const K = {
    study: 'kf_vercel_study_v1',
    practice: 'kf_vercel_practice_v1',
    notebook: 'kf_vercel_notebook_v1',
    plan: 'kf_vercel_plan_v1',
    knowledge: 'kf_vercel_knowledge_v1',
    manualDone: 'kf_fp_manual_done_v1'
  };

  function todayIso(date) {
    const d = date || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDaysIso(iso, days) {
    const parts = String(iso || todayIso()).split('-').map(Number);
    const d = new Date(parts[0], (parts[1] || 1) - 1, (parts[2] || 1) + Number(days || 0));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function diffDaysIso(fromIso, toIso) {
    const a = String(fromIso || todayIso()).split('-').map(Number);
    const b = String(toIso || todayIso()).split('-').map(Number);
    const t1 = Date.UTC(a[0], (a[1] || 1) - 1, a[2] || 1);
    const t2 = Date.UTC(b[0], (b[1] || 1) - 1, b[2] || 1);
    return Math.max(1, Math.round((t2 - t1) / 86400000));
  }

  function computeRatingPlans(prev, todayStr) { const t = todayStr || todayIso(); const reps = prev && typeof prev.reps === 'number' ? prev.reps : 0; const interval = prev && typeof prev.interval === 'number' ? prev.interval : 0; const ease = prev && typeof prev.ease === 'number' ? prev.ease : 2.5; const isEarly = Boolean(prev && prev.status === 'known' && prev.due && prev.due > t); let d1 = 1, d2, d3, d4, D1, S1, D2, S2, D3, S3, D4, S4; if (!prev || reps <= 0) { d1 = 1; D1 = 7.2; S1 = 0.5; d2 = 2; D2 = 6.2; S2 = 1.8; d3 = 3; D3 = 5.0; S3 = 3.2; d4 = 8; D4 = 3.2; S4 = 8.0; } else { const S = (prev.fsrs_s > 0) ? prev.fsrs_s : Math.max(1, interval || 3); const D = (prev.fsrs_d >= 1 && prev.fsrs_d <= 10) ? prev.fsrs_d : Math.min(10, Math.max(1, 7.5 - (ease - 1.3) * 2)); const elapsed = Math.max(1, prev.last_reviewed ? diffDaysIso(prev.last_reviewed, t) : (interval || 1)); const R = Math.pow(1 + (19 / 81) * (elapsed / Math.max(0.5, S)), -0.5); D1 = Math.min(10, D + 1.15); S1 = Math.max(1, S * 0.32); d1 = 1; D2 = Math.min(10, D + 0.45); S2 = Math.max(1, S * Math.max(1.2, 1 + 0.35 * (11 - D2) * Math.pow(S, -0.2) * (Math.exp(0.15 * (1 - R)) - 1))); d2 = Math.min(365, Math.max(1, Math.round(S2))); D3 = Math.max(1, D - 0.12); S3 = Math.max(S * 1.45, S * (1 + Math.exp(1.15) * (11 - D3) * Math.pow(S, -0.2) * (Math.exp(0.15 * (1 - R)) - 1))); d3 = Math.min(365, Math.max(interval + 1, Math.round(S3))); D4 = Math.max(1, D - 0.65); S4 = S3 * 1.38; d4 = Math.min(365, Math.max(d3 + 2, Math.round(S4))); } const r2 = v => +v.toFixed(2); return { 1: { days: d1, due: addDaysIso(t, d1), retained: false, fsrs_d: r2(D1), fsrs_s: r2(S1) }, 2: { days: d2, due: addDaysIso(t, d2), retained: false, fsrs_d: r2(D2), fsrs_s: r2(S2) }, 3: isEarly ? { days: diffDaysIso(t, prev.due), due: prev.due, retained: true, fsrs_d: r2(D3), fsrs_s: r2(S3) } : { days: d3, due: addDaysIso(t, d3), retained: false, fsrs_d: r2(D3), fsrs_s: r2(S3) }, 4: isEarly ? { days: diffDaysIso(t, prev.due), due: prev.due, retained: true, fsrs_d: r2(D4), fsrs_s: r2(S4) } : { days: d4, due: addDaysIso(t, d4), retained: false, fsrs_d: r2(D4), fsrs_s: r2(S4) } }; }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (error) {
      if (Object.values(K).includes(key)) throw Error('Bản lưu không đọc được; giữ nguyên dữ liệu để phục hồi.');
      return fallback;
    }
  }

  function writeJson(key, value) {
    const json = JSON.stringify(value);
    try { localStorage.setItem(key, json); }
    catch (error) {
      if (error && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED' || error.code === 22 || error.code === 1014)) {
        // These are disposable rendering caches, never progress or outbox records.
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && k.startsWith('kf_hub_snap_v1:')) localStorage.removeItem(k);
        }
        localStorage.setItem(key, json); // A failed retry must reject the save.
        return;
      }
      throw error;
    }
  }

  function mergeRows(current, incoming, key) {
    const rowKey = row => String(row[key] || row.id || (key === 'event_id' ? JSON.stringify(row) : ''));
    const rows = new Map((current || []).filter(Boolean).map(row => [rowKey(row), row]));
    for (const row of incoming || []) {
      if (!row || !rowKey(row)) continue;
      const id = rowKey(row), old = rows.get(id);
      if (!old || String(row.updated_at || row.created_at || '') > String(old.updated_at || old.created_at || '')) {
        rows.set(id, { ...old, ...row, ...(row[key] || row.id ? { [key]: row[key] || row.id } : {}) });
      }
    }
    return [...rows.values()];
  }

  function migrateStudy(st) {
    if (st.progressMigration === 1) return st;
    // Do not delete or rewrite any recovery source. Merge once, before a fresh empty GET can replace it.
    const cached = readJson('kf_kstore_fast_v1', null);
    if (cached && !cached.guest && (!cached.accountKey || cached.accountKey === st.accountKey)) {
      st.cards = mergeRows(st.cards, cached.cards, 'card_id');
      st.history = mergeRows(st.history, cached.history, 'event_id');
      st.activity = mergeRows(st.activity, cached.activity, 'date');
      st.learningActivity = mergeRows(st.learningActivity, cached.learningActivity, 'date');
      st.settings = { ...cached.settings, ...st.settings };
    }
    // Legacy backup rows are single-user local records. Existing authoritative card rows always win.
    const backup = readJson('kf_local_srs_backup_v5', {});
    const known = new Set(st.cards.map(c => String(c.card_id || c.id)));
    for (const [id, value] of Object.entries(backup || {})) {
      if (value && typeof value === 'object' && !known.has(id) && (value.status || value.due || value.last_reviewed || value.last_review)) {
        st.cards.push({ ...value, card_id: id }); known.add(id);
      }
    }
    st.progressMigration = 1;
    writeJson(K.study, st);
    return st;
  }

  function jsonRes(obj, status = 200) {
    return new Response(JSON.stringify(obj), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }

  function getStudyState() {
    const t = todayIso();
    const def = {
      guest: false,
      accountKey: 'khangflash-local',
      today: t,
      cards: [],
      settings: { band: 9, daily_goal: 20, exam_date: '' },
      history: [],
      activity: [],
      learningActivity: []
    };
    const st = readJson(K.study, def);
    st.guest = false;
    st.accountKey = st.accountKey || 'khangflash-local';
    st.today = t;
    if (!Array.isArray(st.cards)) st.cards = [];
    if (!st.settings || typeof st.settings !== 'object') st.settings = { band: 9, daily_goal: 20, exam_date: '' };
    if (!Array.isArray(st.history)) st.history = [];
    if (!Array.isArray(st.activity)) st.activity = [];
    if (!Array.isArray(st.learningActivity)) st.learningActivity = [];
    migrateStudy(st);
    st.newCardPlans = computeRatingPlans(null, t);
    st.cards = st.cards.map(c => (c && typeof c === 'object' ? { ...c, ratingPlans: computeRatingPlans(c, t) } : c));
    return st;
  }

  function handleStudy(method, body) {
    const st = getStudyState();
    const occurred = body?.occurred_at ? new Date(body.occurred_at) : null;
    const t = occurred && Number.isFinite(occurred.getTime()) ? todayIso(occurred) : todayIso();
    if (method === 'POST' && body && typeof body === 'object') {
      if (body.account_key && body.account_key !== st.accountKey) return jsonRes({ error: 'Tài khoản lưu tiến độ không khớp.' }, 409);
      if (body.event_id && st.history.some(h => h.event_id === body.event_id)) return jsonRes({ ok: true, duplicate: true, cards: st.cards, activityDate: t });
      if (body.settings && typeof body.settings === 'object') {
        st.settings = { ...st.settings, ...body.settings };
      }
      if (body.action === 'settings') {
        if (body.band != null) st.settings.band = body.band;
        if (body.daily_goal != null) st.settings.daily_goal = body.daily_goal;
        if (body.exam_date != null) st.settings.exam_date = body.exam_date;
      }
      const reviews = Array.isArray(body.reviews)
        ? body.reviews
        : (body.card_id || body.id ? [body] : []);
      if (reviews.length) {
        const byId = new Map(st.cards.map(c => [c.card_id || c.id, c]));
        const updatedCards = [];
        for (const r of reviews) {
          const cid = r.card_id || r.id;
          if (!cid) continue;
          const prev = byId.get(cid) || { card_id: cid, reps: 0, interval: 0, ease: 2.5, lapses: 0 };
          const rawRate = typeof r.rating === 'number'
            ? r.rating
            : (typeof r.quality === 'number'
              ? (r.quality <= 1 ? 1 : r.quality === 2 ? 2 : r.quality >= 4 ? 4 : 3)
              : (r.ok === false || r.status === 'review' || r.status === 'again' ? 1 : 3));
          const rate = Math.max(1, Math.min(4, Math.round(rawRate)));
          const plans = computeRatingPlans(prev, t);
          const chosenPlan = plans[rate] || plans[3];

          let reps = prev.reps || 0;
          let interval = chosenPlan.days;
          let ease = prev.ease || 2.5;
          let lapses = prev.lapses || 0;

          if (rate === 1) {
            reps = 0;
            interval = 1;
            lapses += 1;
            ease = Math.max(1.3, +(ease - 0.2).toFixed(2));
          } else if (rate === 2) {
            reps = Math.max(1, reps);
            ease = Math.max(1.3, +(ease - 0.1).toFixed(2));
          } else if (rate === 3) {
            reps = chosenPlan.retained ? Math.max(1, reps) : reps + 1;
          } else {
            reps = chosenPlan.retained ? Math.max(1, reps) : (reps === 0 ? 2 : reps + 1);
            ease = Math.min(3.0, +(ease + 0.15).toFixed(2));
          }

          const nextStatus = rate === 1 ? 'review' : (r.status || 'known');
          const nextCard = {
            ...prev,
            card_id: cid,
            status: nextStatus,
            rating: rate,
            reps,
            interval,
            ease,
            lapses,
            due: r.due || chosenPlan.due,
            last_reviewed: t, fsrs_d: chosenPlan.fsrs_d, fsrs_s: chosenPlan.fsrs_s,
            updated_at: new Date().toISOString()
          };
          nextCard.ratingPlans = computeRatingPlans(nextCard, t);
          byId.set(cid, nextCard);
          updatedCards.push(nextCard);
        }
        st.cards = [...byId.values()];
        if (!st.activity.some(a => (typeof a === 'string' ? a : a.date) === t)) {
          st.activity.push({ date: t, count: updatedCards.length });
        } else {
          st.activity = st.activity.map(a => {
            if (typeof a === 'string' && a === t) return { date: t, count: 1 + updatedCards.length };
            if (a && a.date === t) return { ...a, count: (a.count || 0) + updatedCards.length };
            return a;
          });
        }
        let learning = st.learningActivity.find(a => a.date === t);
        if (learning) learning.count = (learning.count || 0) + updatedCards.length;
        else st.learningActivity.push({ date: t, count: updatedCards.length });
        st.history.unshift({ event_id: body.event_id || crypto.randomUUID(), date: t, type: body.game || 'Flashcard', count: updatedCards.length, score: body.score || 0, total: body.total ?? updatedCards.length, occurred_at: body.occurred_at || new Date().toISOString(), created_at: new Date().toISOString() });
        writeJson(K.study, st);
        return jsonRes({ ok: true, duplicate: false, ...st, cards: updatedCards, updatedCards, activityDate: t });
      }
      writeJson(K.study, st);
      return jsonRes({ ok: true, ...st });
    }
    return jsonRes(st);
  }

  function getPracticeState() {
    const t = todayIso();
    const def = {
      ok: true,
      guest: false,
      accountKey: 'khangflash-local',
      today: t,
      questions: [],
      errors: [],
      attempts: [],
      values: [],
      entries: [],
      articles: []
    };
    const st = readJson(K.practice, def);
    st.ok = true;
    st.guest = false;
    st.accountKey = st.accountKey || 'khangflash-local';
    st.today = t;
    if (!Array.isArray(st.questions)) st.questions = [];
    if (!Array.isArray(st.errors)) st.errors = [];
    if (!Array.isArray(st.attempts)) st.attempts = [];
    if (!Array.isArray(st.values)) st.values = [];
    if (!Array.isArray(st.entries)) st.entries = [];
    if (!Array.isArray(st.articles)) st.articles = [];
    return st;
  }

  function handlePractice(method, body) {
    const st = getPracticeState();
    const now = new Date().toISOString();
    if (method === 'POST' && body && typeof body === 'object') {
      if (body.account_key && body.account_key !== st.accountKey) return jsonRes({ error: 'Tài khoản lưu bài học không khớp.' }, 409);
      if (body.action === 'value' && body.key) {
        const idx = st.values.findIndex(v => v.key === body.key);
        const currentRevision = idx >= 0 ? st.values[idx].revision || 0 : 0;
        if (body.revision != null && body.revision !== currentRevision) {
          if (idx >= 0 && JSON.stringify(st.values[idx].value) === JSON.stringify(body.value)) return jsonRes({ ok: true, revision: currentRevision, duplicate: true });
          return jsonRes({ error: 'Bản lưu đã thay đổi. Đối chiếu trước khi ghi đè.', revision: currentRevision }, 409);
        }
        const rev = currentRevision + 1;
        const row = { key: body.key, value: body.value, revision: rev, updated_at: now };
        if (idx >= 0) st.values[idx] = row;
        else st.values.push(row);
        writeJson(K.practice, st);
        return jsonRes({ ok: true, ...st, row, revision: rev });
      }
      if (body.action === 'attempt' && body.value && typeof body.value === 'object') {
        const val = { ...body.value, occurred_at: body.occurred_at || now };
        if (val.id && st.attempts.some(a => a.id === val.id)) return jsonRes({ ok: true, duplicate: true, date: st.today });
        if (!st.attempts.some(a => a.id && a.id === val.id)) {
          st.attempts.push(val);
          if (st.attempts.length > 2000) st.attempts = st.attempts.slice(-2000);
        }
        const qid = val.qid;
        if (qid) {
          const qIdx = st.questions.findIndex(q => q.qid === qid);
          const prev = qIdx >= 0 ? st.questions[qIdx] : { qid, kind: val.kind || 'grammar', reps: 0, lapses: 0, correct: 0, total: 0 };
          const nextQ = {
            ...prev,
            kind: val.kind || prev.kind,
            card_id: val.cardId || prev.card_id || '',
            context_id: val.contextId || prev.context_id || '',
            seen: (prev.seen || prev.total || 0) + 1,
            mistakes: (prev.mistakes || prev.lapses || 0) + (val.ok ? 0 : 1),
            last_seen: val.occurred_at,
            success_days: val.ok ? (prev.success_days || 0) + (prev.last_success_date !== st.today ? 1 : 0) : 0,
            last_success_date: val.ok ? st.today : prev.last_success_date,
            category: val.category || prev.category || '',
            question: val.question || prev.question || '',
            answer: val.answer || prev.answer || '',
            explanation: val.explanation || prev.explanation || '',
            total: (prev.total || 0) + 1,
            correct: (prev.correct || 0) + (val.ok ? 1 : 0),
            lapses: (prev.lapses || 0) + (val.ok ? 0 : 1),
            last_ok: !!val.ok,
            updated_at: now
          };
          if (qIdx >= 0) st.questions[qIdx] = nextQ;
          else st.questions.push(nextQ);
          if (!val.ok) {
            const eIdx = st.errors.findIndex(e => e.qid === qid);
            const errRow = { ...nextQ, actual: val.actual || '', occurred_at: val.occurred_at };
            if (eIdx >= 0) st.errors[eIdx] = errRow;
            else st.errors.push(errRow);
          }
        }
        writeJson(K.practice, st);
        return jsonRes({ ok: true, ...st, attempt: val });
      }
      writeJson(K.practice, st);
      return jsonRes({ ok: true, ...st });
    }
    return jsonRes(st);
  }

  function handleNotebook(method, body) {
    const st = readJson(K.notebook, { ok: true, guest: false, entries: [] });
    if (!Array.isArray(st.entries)) st.entries = [];
    if (!Array.isArray(st.articles)) st.articles = st.entries.filter(x => x && x.url);
    const accountKey = getStudyState().accountKey;
    if (method === 'POST' && body && typeof body === 'object') {
      if (body.account_key && body.account_key !== accountKey) return jsonRes({ error: 'Tài khoản sổ từ không khớp.' }, 409);
      const id = body.id || body.word || crypto.randomUUID();
      const idx = st.entries.findIndex(e => e.id === id);
      const rev = idx >= 0 ? (st.entries[idx].revision || 0) + 1 : 1;
      const entry = { ...body, id, revision: rev, updated_at: new Date().toISOString() };
      if (idx >= 0) st.entries[idx] = entry;
      else st.entries.push(entry);
      writeJson(K.notebook, st);
      return jsonRes({ ok: true, guest: false, accountKey, revision: rev, entry, entries: st.entries });
    }
    return jsonRes({ ok: true, guest: false, accountKey: getStudyState().accountKey, entries: st.entries, articles: st.articles });
  }

  function handleNewsNotebook(method, body, url) {
    const st = readJson(K.notebook, { entries: [], articles: [] });
    if (!Array.isArray(st.articles)) st.articles = (st.entries || []).filter(x => x && x.url);
    const accountKey = getStudyState().accountKey;
    const articleUrl = body?.url || url;
    if (!articleUrl || !/^https?:\/\//i.test(articleUrl)) return jsonRes({ error: 'Thiếu URL bài báo hợp lệ.' }, 400);
    const index = st.articles.findIndex(x => x.url === articleUrl);
    const previous = st.articles[index] || { url: articleUrl, notes: '', words: [], revision: 0 };
    if (method === 'POST') {
      if (body.account_key && body.account_key !== accountKey) return jsonRes({ error: 'Tài khoản ghi chú không khớp.' }, 409);
      if (body.revision != null && body.revision !== previous.revision) return jsonRes({ error: 'Ghi chú đã thay đổi. Đối chiếu bản lưu trước.', revision: previous.revision }, 409);
      const article = { ...previous, title: body.title || previous.title || '', notes: String(body.notes || ''), words: Array.isArray(body.words) ? body.words : previous.words, revision: previous.revision + 1, updated_at: new Date().toISOString() };
      if (index < 0) st.articles.push(article); else st.articles[index] = article;
      writeJson(K.notebook, st);
      return jsonRes({ ...article, ok: true, guest: false, accountKey });
    }
    return jsonRes({ ...previous, ok: true, guest: false, accountKey });
  }

  function handleLearningPlan(method, body) {
    const st = readJson(K.plan, { ok: true, guest: false, plan: null });
    if (method === 'POST' && body && typeof body === 'object') {
      st.ok = true;
      st.guest = false;
      if ('plan' in body) st.plan = body.plan;
      writeJson(K.plan, st);
      return jsonRes(st);
    }
    return jsonRes({ ok: true, guest: false, plan: st.plan || null });
  }
window.__KF_SAVE_LEARNING_PLAN__ = function(plan) { return handleLearningPlan('POST', { plan }); };
  // Portable backup of durable progress. Restores only missing rows, never older versions over current work.
  function backupDevicePlan(accountKey, incoming) {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(Error('Bộ nhớ lịch không khả dụng.'));
      const request = indexedDB.open('kf-device-learning-plan-v1', 1);
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('plans')) request.result.createObjectStore('plans'); };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(Error('Bộ nhớ lịch đang bị khóa.'));
      request.onsuccess = () => {
        const db = request.result;
        let result;
        try {
          const tx = db.transaction('plans', incoming === undefined ? 'readonly' : 'readwrite'), store = tx.objectStore('plans');
          const get = store.get(accountKey);
          get.onsuccess = () => { result = get.result || null; if (!result && incoming) { store.put(incoming, accountKey); result = incoming; } };
          tx.oncomplete = () => { db.close(); resolve(result); };
          tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || Error('Chưa lưu được lịch.')); };
        } catch (error) { db.close(); reject(error); }
      };
    });
  }
  async function handleBackup(method, body) {
    const accountKey = getStudyState().accountKey;
    const stores = {
      study: { key: K.study, arrays: { cards: 'card_id', history: 'event_id', activity: 'date', learningActivity: 'date' }, objects: ['settings'] },
      practice: { key: K.practice, arrays: { questions: 'qid', errors: 'qid', attempts: 'id', values: 'key', entries: 'id', articles: 'url' } },
      knowledge: { key: K.knowledge, arrays: { entries: 'id' } },
      notebook: { key: K.notebook, arrays: { entries: 'id', articles: 'url' } },
      plan: { key: K.plan, objects: ['plan'] }
    };
    if (method === 'GET') {
      const data = Object.fromEntries(Object.entries(stores).map(([name, spec]) => [name, readJson(spec.key, {})]));
      data.manualDone = readJson('kf_fp_manual_done_v1', {});
      data.devicePlan = await backupDevicePlan(accountKey);
      return jsonRes({ ok: true, format: 'khangflash-progress', version: 1, accountKey, exportedAt: new Date().toISOString(), data });
    }
    const backup = body?.backup;
    const object = value => value && typeof value === 'object' && !Array.isArray(value);
    if (!['preview', 'merge'].includes(body?.action) || backup?.format !== 'khangflash-progress' || backup.version !== 1 || !object(backup.data)) return jsonRes({ error: 'Tệp sao lưu hoặc thao tác không hợp lệ.' }, 400);
    if (backup.accountKey !== accountKey) return jsonRes({ error: 'Bản sao không thuộc tài khoản hiện tại.' }, 409);
    if (JSON.stringify(backup).length > 25000000) return jsonRes({ error: 'Tệp vượt giới hạn 25 MB.' }, 413);
    const summary = [], writes = [];
    const safeKey = key => !['__proto__', 'prototype', 'constructor'].includes(key);
    const comparable = value => JSON.stringify(value, (key, val) => ['ratingPlans', 'today', 'newCardPlans'].includes(key) ? undefined : val);
    for (const [name, spec] of Object.entries(stores)) {
      const input = backup.data[name]; if (input === undefined) continue;
      if (!object(input) || input.accountKey && input.accountKey !== accountKey) return jsonRes({ error: 'Dữ liệu hoặc tài khoản trong bản sao không hợp lệ.' }, 400);
      const current = readJson(spec.key, {}), next = JSON.parse(JSON.stringify(current)), row = { name, missing: 0, conflicts: 0 };
      for (const [field, idField] of Object.entries(spec.arrays || {})) {
        if (input[field] === undefined) continue;
        if (!Array.isArray(input[field]) || input[field].some(x => !object(x))) return jsonRes({ error: 'Danh sách '+name+'.'+field+' không hợp lệ.' }, 400);
        const identity = x => String(x[idField] || (idField === 'card_id' ? x.id : '') || (field === 'history' ? comparable(x) : ''));
        if (input[field].some(x => !identity(x))) return jsonRes({ error: 'Bản sao thiếu mã mục học.' }, 400);
        if (current[field] !== undefined && !Array.isArray(current[field])) throw Error('Bản lưu hiện tại không hợp lệ.');
        next[field] = [...(current[field] || [])]; const byId = new Map(next[field].map(x => [identity(x), x]));
        for (const entry of input[field]) { const id = identity(entry), old = byId.get(id); if (!old) { next[field].push(entry); byId.set(id, entry); row.missing++; } else if (comparable(old) !== comparable(entry)) row.conflicts++; }
      }
      for (const field of spec.objects || []) {
        if (input[field] == null) continue;
        if (!object(input[field])) return jsonRes({ error: 'Nội dung '+field+' không hợp lệ.' }, 400);
        if (current[field] == null) { next[field] = input[field]; row.missing++; }
        else if (field === 'settings') { next[field] = { ...current[field] }; for (const [key, value] of Object.entries(input[field])) if (safeKey(key)) { if (!Object.hasOwn(current[field], key)) { next[field][key] = value; row.missing++; } else if (comparable(current[field][key]) !== comparable(value)) row.conflicts++; } }
        else if (comparable(current[field]) !== comparable(input[field])) row.conflicts++;
      }
      if (row.missing) writes.push([spec.key, next]); summary.push(row);
    }
    const manual = backup.data.manualDone;
    if (manual !== undefined) {
      if (!object(manual)) return jsonRes({ error: 'Trạng thái hoàn thành không hợp lệ.' }, 400);
      const current = readJson('kf_fp_manual_done_v1', {}), next = JSON.parse(JSON.stringify(current)), row = { name: 'manualDone', missing: 0, conflicts: 0 };
      for (const [day, items] of Object.entries(manual)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !object(items)) return jsonRes({ error: 'Ngày hoàn thành không hợp lệ.' }, 400);
        next[day] ||= {}; for (const [id, value] of Object.entries(items)) { if (!/^[0-7]$/.test(id) || ![0, 1, true, false].includes(value)) return jsonRes({ error: 'Ô hoàn thành không hợp lệ.' }, 400); if (!Object.hasOwn(next[day], id)) { next[day][id] = value; row.missing++; } else if (next[day][id] !== value) row.conflicts++; }
      }
      if (row.missing) writes.push(['kf_fp_manual_done_v1', next]); summary.push(row);
    }
    const validPlan = plan => object(plan) && Array.isArray(plan.days) && plan.days.length > 0 && plan.days.every(day => object(day) && Array.isArray(day.cards) && day.cards.every(id => typeof id === 'string' && id.length > 0));
    if (backup.data.plan?.plan && !validPlan(backup.data.plan.plan)) return jsonRes({ error: 'Danh sách ngày học không hợp lệ.' }, 400);
    const device = backup.data.devicePlan, currentDevice = await backupDevicePlan(accountKey);
    if (device != null && (!object(device) || device.accountKey !== accountKey || !validPlan(device.plan))) return jsonRes({ error: 'Lịch trên thiết bị không hợp lệ.' }, 400);
    summary.push({ name: 'devicePlan', missing: device && !currentDevice ? 1 : 0, conflicts: device && currentDevice && comparable(device) !== comparable(currentDevice) ? 1 : 0 });
    const missing = summary.reduce((n, row) => n + row.missing, 0);
    if (body.action === 'merge') {
      // All input is validated before writes. A partial storage failure rejects; retry is additive/idempotent.
      for (const [key, value] of writes) writeJson(key, value);
      if (device && !currentDevice) await backupDevicePlan(accountKey, device);
    }
    return jsonRes({ ok: true, summary, message: body.action === 'merge' ? 'Đã bổ sung '+missing+' mục còn thiếu; giữ nguyên các mục đang có.' : 'Đã kiểm tra bản sao.' });
  }
  function handleKnowledge(method, body) {
    const st = readJson(K.knowledge, { ok: true, guest: false, entries: [] });
    if (!Array.isArray(st.entries)) st.entries = [];
    const accountKey = getStudyState().accountKey;
    if (method === 'POST' && body && typeof body === 'object' && body.id) {
      if (body.account_key && body.account_key !== accountKey) return jsonRes({ error: 'Tài khoản bài đọc không khớp.' }, 409);
      const idx = st.entries.findIndex(e => e.id === body.id);
      const currentRevision = idx >= 0 ? st.entries[idx].revision || 0 : 0;
      if (body.revision != null && body.revision !== currentRevision) return jsonRes({ error: 'Bài đọc đã thay đổi. Đối chiếu bản lưu trước.', revision: currentRevision }, 409);
      const rev = currentRevision + 1;
      const entry = { id: body.id, revision: rev, value: body.value || {} };
      if (idx >= 0) st.entries[idx] = entry;
      else st.entries.push(entry);
      writeJson(K.knowledge, st);
      return jsonRes({ ok: true, guest: false, accountKey, revision: rev, entry, entries: st.entries });
    }
    return jsonRes({ ok: true, guest: false, accountKey, entries: st.entries });
  }


  /* KF_VNEXPRESS_300_SYNC_HOOK + KF_GUARDIAN_400_SYNC_HOOK + KF_VNEXPRESS_400_SYNC_HOOK + KF_VNEXPRESS_500_SYNC_HOOK + KF_VNEXPRESS_700_SYNC_HOOK + KF_VNEXPRESS_1000_SYNC_HOOK: zero-race parallel loaders for /data.json and /example-explanations/* across all pages & games */
  function ensureVnExpress300() {
    if (window.KFVnExpressPhrases300 && window.KFVnExpressPhrases300.version === '2026.11.20-v300-band9-r3') {
      return Promise.resolve(window.KFVnExpressPhrases300);
    }
    if (!window.__KF_VNEXPRESS_READY__) {
      window.__KF_VNEXPRESS_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-300.js?v=20261120-v300-r3', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) {
              new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-300.js')();
            }
          }
        } catch (err) {
          console.warn('[KF Local Shim] VnExpress 300 load failed:', err);
        }
        return window.KFVnExpressPhrases300 || null;
      })();
    }
    return window.__KF_VNEXPRESS_READY__;
  }

  function ensureGuardian400() {
    if (window.KFGuardianPhrases400 && window.KFGuardianPhrases400.version === '2026.11.20-g400-band9-r2') {
      return Promise.resolve(window.KFGuardianPhrases400);
    }
    if (!window.__KF_GUARDIAN_READY__) {
      window.__KF_GUARDIAN_READY__ = (async () => {
        try {
          const r = await origFetch('/guardian-phrases-400.js?v=20261120-g2', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) {
              new Function('"use strict";\n' + code + '\n//# sourceURL=guardian-phrases-400.js')();
            }
          }
        } catch (err) {
          console.warn('[KF Local Shim] Guardian 400 load failed:', err);
        }
        return window.KFGuardianPhrases400 || null;
      })();
    }
    return window.__KF_GUARDIAN_READY__;
  }

  function ensureVnExpress400() {
    if (window.KFVnExpressPhrases400 && window.KFVnExpressPhrases400.version === '2026.11.20-v400-band9-r2') {
      return Promise.resolve(window.KFVnExpressPhrases400);
    }
    if (!window.__KF_VNEXPRESS400_READY__) {
      window.__KF_VNEXPRESS400_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-400.js?v=20261120-v400-r2', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) {
              new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-400.js')();
            }
          }
        } catch (err) {
          console.warn('[KF Local Shim] VnExpress 400 load failed:', err);
        }
        return window.KFVnExpressPhrases400 || null;
      })();
    }
    return window.__KF_VNEXPRESS400_READY__;
  }

  function ensureVnExpress500() {
    if (window.KFVnExpressPhrases500 && window.KFVnExpressPhrases500.version === '2026.11.20-v500-band9-r2') {
      return Promise.resolve(window.KFVnExpressPhrases500);
    }
    if (!window.__KF_VNEXPRESS500_READY__) {
      window.__KF_VNEXPRESS500_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-500.js?v=20261120-v500-r2', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) {
              new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-500.js')();
            }
          }
        } catch (err) {
          console.warn('[KF Local Shim] VnExpress 500 load failed:', err);
        }
        return window.KFVnExpressPhrases500 || null;
      })();
    }
    return window.__KF_VNEXPRESS500_READY__;
  }

  function ensureVnExpress700() {
    if (window.KFVnExpressPhrases700 && window.KFVnExpressPhrases700.version === '2026.11.20-v700-band9-r3') {
      return Promise.resolve(window.KFVnExpressPhrases700);
    }
    if (!window.__KF_VNEXPRESS700_READY__) {
      window.__KF_VNEXPRESS700_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-700.js?v=20261120-v700-r3', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) {
              new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-700.js')();
            }
          }
        } catch (err) {
          console.warn('[KF Local Shim] VnExpress 700 load failed:', err);
        }
        return window.KFVnExpressPhrases700 || null;
      })();
    }
    return window.__KF_VNEXPRESS700_READY__;
  }

  function ensureVnExpress1000() {
    if (window.KFVnExpressPhrases1000 && window.KFVnExpressPhrases1000.version === '2026.11.20-v1000-band9-r2') {
      return Promise.resolve(window.KFVnExpressPhrases1000);
    }
    if (!window.__KF_VNEXPRESS1000_READY__) {
      window.__KF_VNEXPRESS1000_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-1000.js?v=20261120-v1000-r2', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) {
              new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-1000.js')();
            }
          }
        } catch (err) {
          console.warn('[KF Local Shim] VnExpress 1000 load failed:', err);
        }
        return window.KFVnExpressPhrases1000 || null;
      })();
    }
    return window.__KF_VNEXPRESS1000_READY__;
  }


  function ensureVnExpressW6() {
    if (window.KFVnExpressPhrasesW6 && window.KFVnExpressPhrasesW6.version === '2026.11.20-w6-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW6);
    }
    if (!window.__KF_VNEXPRESSW6_READY__) {
      window.__KF_VNEXPRESSW6_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w6.js?v=20261120-w6-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w6.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W6 load failed:', err); }
        return window.KFVnExpressPhrasesW6 || null;
      })();
    }
    return window.__KF_VNEXPRESSW6_READY__;
  }

  function ensureVnExpressW7() {
    if (window.KFVnExpressPhrasesW7 && window.KFVnExpressPhrasesW7.version === '2026.11.20-w7-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW7);
    }
    if (!window.__KF_VNEXPRESSW7_READY__) {
      window.__KF_VNEXPRESSW7_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w7.js?v=20261120-w7-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w7.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W7 load failed:', err); }
        return window.KFVnExpressPhrasesW7 || null;
      })();
    }
    return window.__KF_VNEXPRESSW7_READY__;
  }

  function ensureVnExpressW8() {
    if (window.KFVnExpressPhrasesW8 && window.KFVnExpressPhrasesW8.version === '2026.11.20-w8-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW8);
    }
    if (!window.__KF_VNEXPRESSW8_READY__) {
      window.__KF_VNEXPRESSW8_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w8.js?v=20261120-w8-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w8.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W8 load failed:', err); }
        return window.KFVnExpressPhrasesW8 || null;
      })();
    }
    return window.__KF_VNEXPRESSW8_READY__;
  }

  function ensureVnExpressW9() {
    if (window.KFVnExpressPhrasesW9 && window.KFVnExpressPhrasesW9.version === '2026.11.21-w9-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW9);
    }
    if (!window.__KF_VNEXPRESSW9_READY__) {
      window.__KF_VNEXPRESSW9_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w9.js?v=20261121-w9-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w9.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W9 load failed:', err); }
        return window.KFVnExpressPhrasesW9 || null;
      })();
    }
    return window.__KF_VNEXPRESSW9_READY__;
  }


  function ensureVnExpressW10() {
    if (window.KFVnExpressPhrasesW10 && window.KFVnExpressPhrasesW10.version === '2026.11.21-w10-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW10);
    }
    if (!window.__KF_VNEXPRESSW10_READY__) {
      window.__KF_VNEXPRESSW10_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w10.js?v=20261121-w10-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w10.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W10 load failed:', err); }
        return window.KFVnExpressPhrasesW10 || null;
      })();
    }
    return window.__KF_VNEXPRESSW10_READY__;
  }


  function ensureVnExpressW11() {
    if (window.KFVnExpressPhrasesW11 && window.KFVnExpressPhrasesW11.version === '2026.11.21-w11-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW11);
    }
    if (!window.__KF_VNEXPRESSW11_READY__) {
      window.__KF_VNEXPRESSW11_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w11.js?v=20261121-w11-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w11.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W11 load failed:', err); }
        return window.KFVnExpressPhrasesW11 || null;
      })();
    }
    return window.__KF_VNEXPRESSW11_READY__;
  }


  function ensureVnExpressW12() {
    if (window.KFVnExpressPhrasesW12 && window.KFVnExpressPhrasesW12.version === '2026.11.21-w12-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW12);
    }
    if (!window.__KF_VNEXPRESSW12_READY__) {
      window.__KF_VNEXPRESSW12_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w12.js?v=20261121-w12-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w12.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W12 load failed:', err); }
        return window.KFVnExpressPhrasesW12 || null;
      })();
    }
    return window.__KF_VNEXPRESSW12_READY__;
  }


  function ensureVnExpressW13() {
    if (window.KFVnExpressPhrasesW13 && window.KFVnExpressPhrasesW13.version === '2026.11.21-w13-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW13);
    }
    if (!window.__KF_VNEXPRESSW13_READY__) {
      window.__KF_VNEXPRESSW13_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w13.js?v=20261121-w13-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w13.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W13 load failed:', err); }
        return window.KFVnExpressPhrasesW13 || null;
      })();
    }
    return window.__KF_VNEXPRESSW13_READY__;
  }


  function ensureVnExpressW14() {
    if (window.KFVnExpressPhrasesW14 && window.KFVnExpressPhrasesW14.version === '2026.11.21-w14-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW14);
    }
    if (!window.__KF_VNEXPRESSW14_READY__) {
      window.__KF_VNEXPRESSW14_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w14.js?v=20261121-w14-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w14.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W14 load failed:', err); }
        return window.KFVnExpressPhrasesW14 || null;
      })();
    }
    return window.__KF_VNEXPRESSW14_READY__;
  }


  function ensureVnExpressW15() {
    if (window.KFVnExpressPhrasesW15 && window.KFVnExpressPhrasesW15.version === '2026.11.21-w15-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW15);
    }
    if (!window.__KF_VNEXPRESSW15_READY__) {
      window.__KF_VNEXPRESSW15_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w15.js?v=20261121-w15-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w15.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W15 load failed:', err); }
        return window.KFVnExpressPhrasesW15 || null;
      })();
    }
    return window.__KF_VNEXPRESSW15_READY__;
  }



  function ensureVnExpressW16() {
    if (window.KFVnExpressPhrasesW16 && window.KFVnExpressPhrasesW16.version === '2026.11.21-w16-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW16);
    }
    if (!window.__KF_VNEXPRESSW16_READY__) {
      window.__KF_VNEXPRESSW16_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w16.js?v=20261121-w16-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w16.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W16 load failed:', err); }
        return window.KFVnExpressPhrasesW16 || null;
      })();
    }
    return window.__KF_VNEXPRESSW16_READY__;
  }


  function ensureVnExpressW17() {
    if (window.KFVnExpressPhrasesW17 && window.KFVnExpressPhrasesW17.version === '2026.11.21-w17-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW17);
    }
    if (!window.__KF_VNEXPRESSW17_READY__) {
      window.__KF_VNEXPRESSW17_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w17.js?v=20261121-w17-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w17.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W17 load failed:', err); }
        return window.KFVnExpressPhrasesW17 || null;
      })();
    }
    return window.__KF_VNEXPRESSW17_READY__;
  }


  function ensureVnExpressW18() {
    if (window.KFVnExpressPhrasesW18 && window.KFVnExpressPhrasesW18.version === '2026.11.21-w18-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW18);
    }
    if (!window.__KF_VNEXPRESSW18_READY__) {
      window.__KF_VNEXPRESSW18_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w18.js?v=20261121-w18-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w18.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W18 load failed:', err); }
        return window.KFVnExpressPhrasesW18 || null;
      })();
    }
    return window.__KF_VNEXPRESSW18_READY__;
  }


  function ensureVnExpressW19() {
    if (window.KFVnExpressPhrasesW19 && window.KFVnExpressPhrasesW19.version === '2026.11.21-w19-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW19);
    }
    if (!window.__KF_VNEXPRESSW19_READY__) {
      window.__KF_VNEXPRESSW19_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w19.js?v=20261121-w19-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w19.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W19 load failed:', err); }
        return window.KFVnExpressPhrasesW19 || null;
      })();
    }
    return window.__KF_VNEXPRESSW19_READY__;
  }


  function ensureVnExpressW20() {
    if (window.KFVnExpressPhrasesW20 && window.KFVnExpressPhrasesW20.version === '2026.11.21-w20-band9-r1') {
      return Promise.resolve(window.KFVnExpressPhrasesW20);
    }
    if (!window.__KF_VNEXPRESSW20_READY__) {
      window.__KF_VNEXPRESSW20_READY__ = (async () => {
        try {
          const r = await origFetch('/vnexpress-phrases-w20.js?v=20261121-w20-r1', { cache: 'no-cache', credentials: 'same-origin' });
          if (r && r.ok) {
            const code = await r.text();
            if (code && code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w20.js')();
          }
        } catch (err) { console.warn('[KF Local Shim] VnExpress W20 load failed:', err); }
        return window.KFVnExpressPhrasesW20 || null;
      })();
    }
    return window.__KF_VNEXPRESSW20_READY__;
  }

  function consolidateVnExpressWaves(data) {
    if (!data || !Array.isArray(data.cards)) return data;
    const isVneId = id => /^vnexpress-/i.test(String(id || '')) && String(id || '').toLowerCase() !== 'vnexpress-all';
    const isNewsTopicId = id => /^(vnexpress|guardian)-/i.test(String(id || ''));
    const ALIAS = {
      business: 'economy',
      markets: 'economy',
      property: 'housing',
      traffic: 'transport',
      infrastructure: 'transport',
      travel: 'tourism',
      sports: 'sport',
      world: 'globalisation',
      globalization: 'globalisation',
      urbanization: 'cities',
      urbanisation: 'cities',
      tech: 'technology',
      wellness: 'health',
      medicine: 'health',
      law: 'crime',
      policy: 'government',
      politics: 'government',
      climate: 'environment',
      nature: 'environment',
      animals: 'wildlife',
      music: 'arts',
      lifestyle: 'culture',
      career: 'work',
      employment: 'work',
      jobs: 'work',
      money: 'finance',
      banking: 'finance',
      parenting: 'family',
      children: 'family',
      agriculture: 'food',
      cuisine: 'food',
      language: 'language-communication',
      oceans: 'oceans-water',
      ocean: 'oceans-water',
      water: 'oceans-water',
      population: 'population-migration',
      migration: 'population-migration',
    };
    const EXTRA_META = {
      society: { title: 'Society & Modern Life', description: 'Từ vựng về xu hướng xã hội, lối sống hiện đại và biến chuyển cộng đồng.', accent: 'violet' },
      perspectives: { title: 'Society & Modern Life', description: 'Từ vựng về xu hướng xã hội, lối sống hiện đại và biến chuyển cộng đồng.', accent: 'violet' },
      'language-communication': { title: 'Language & Communication', description: 'Từ vựng bổ sung theo chủ đề Language & Communication.', accent: 'mint' },
      'oceans-water': { title: 'Oceans & Water', description: 'Từ vựng bổ sung theo chủ đề Oceans & Water.', accent: 'blue' },
      'population-migration': { title: 'Population & Migration', description: 'Từ vựng bổ sung theo chủ đề Population & Migration.', accent: 'coral' },
      'general-academic': { title: 'Chủ đề học thuật khác', description: 'Các cụm từ IELTS Band 8.5–9.0 thuộc các lĩnh vực học thuật mở rộng khác.', accent: 'sky' },
    };
    const TITLE_PREFIX_MAP = new Map();
    if (Array.isArray(data.topics)) {
      for (const t of data.topics) {
        if (t && t.id && t.title && !t.id.startsWith('speaking-unit-') && !isNewsTopicId(t.id)) {
          const tl = String(t.title).toLowerCase();
          if (tl.includes('language')) { TITLE_PREFIX_MAP.set('language', t.id); TITLE_PREFIX_MAP.set('language-communication', t.id); }
          if (tl.includes('ocean') || tl.includes('water')) { TITLE_PREFIX_MAP.set('oceans', t.id); TITLE_PREFIX_MAP.set('oceans-water', t.id); }
          if (tl.includes('population') || tl.includes('migration')) { TITLE_PREFIX_MAP.set('population', t.id); TITLE_PREFIX_MAP.set('population-migration', t.id); }
        }
      }
    }

    const validTopicIds = new Set();
    if (Array.isArray(data.topics)) {
      for (const t of data.topics) {
        if (t && t.id && !t.id.startsWith('speaking-unit-') && !isNewsTopicId(t.id)) {
          validTopicIds.add(t.id);
        }
      }
    }

    const createdTopics = new Map();
    function ensureCustomTopic(rawId) {
      const cleanId = String(rawId || 'general-academic').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'general-academic';
      const rawFinal = cleanId === 'perspectives' ? 'society'
        : cleanId === 'language' ? 'language-communication'
        : (cleanId === 'oceans' || cleanId === 'ocean' || cleanId === 'water') ? 'oceans-water'
        : (cleanId === 'population' || cleanId === 'migration') ? 'population-migration'
        : cleanId;
      const finalId = TITLE_PREFIX_MAP.get(rawFinal) || rawFinal;
      if (validTopicIds.has(finalId)) return finalId;
      if (!createdTopics.has(finalId)) {
        const preset = EXTRA_META[finalId];
        const title = preset ? preset.title : finalId.split('-').map(w => w ? w[0].toUpperCase() + w.slice(1) : '').join(' ');
        const desc = preset ? preset.description : `Từ vựng IELTS Band 8.5–9.0 chuyên sâu về chủ đề ${title}.`;
        createdTopics.set(finalId, { id: finalId, title, description: desc, accent: preset ? preset.accent : 'sky' });
        validTopicIds.add(finalId);
      }
      return finalId;
    }

    function pickPrimaryTopic(card) {
      const rawList = [];
      if (Array.isArray(card.topics)) rawList.push(...card.topics);
      if (card.sourceTopics && typeof card.sourceTopics === 'object') {
        for (const arr of Object.values(card.sourceTopics)) {
          if (Array.isArray(arr)) rawList.push(...arr);
        }
      }
      let unmappedTag = '';
      for (const tid of rawList) {
        const s = String(tid || '').trim();
        if (!s || s.startsWith('speaking-unit-') || isNewsTopicId(s)) continue;
        if (validTopicIds.has(s)) return s;
        const mappedTitleId = TITLE_PREFIX_MAP.get(s.toLowerCase());
        if (mappedTitleId && validTopicIds.has(mappedTitleId)) return mappedTitleId;
        const aliased = ALIAS[s.toLowerCase()];
        if (aliased && validTopicIds.has(aliased)) return aliased;
        if (!unmappedTag) unmappedTag = s;
      }
      const ctx = String(card.variants && card.variants[0] && card.variants[0].context || '').toLowerCase();
      for (const [k, v] of Object.entries(ALIAS)) {
        if (ctx.includes(k) && validTopicIds.has(v)) return v;
      }
      const blob = (String(card.term || '') + ' ' + String(card.definition || '')).toLowerCase();
      if (/school|student|universit|learn|teach|curriculum|exam|tuition/.test(blob) && validTopicIds.has('education')) return 'education';
      if (/climate|carbon|emission|flood|typhoon|pollut|forest|waste|green|solar|wind/.test(blob) && validTopicIds.has('environment')) return 'environment';
      if (/hospital|patient|disease|health|medical|mental|vaccine|cancer|diet|sleep/.test(blob) && validTopicIds.has('health')) return 'health';
      if (/\bai\b|chip|semiconductor|cyber|digital|software|robot|data|startup|5g/.test(blob) && validTopicIds.has('technology')) return 'technology';
      if (/metro|airport|traffic|highway|expressway|rail|port|flight|commut/.test(blob) && validTopicIds.has('transport')) return 'transport';
      if (/crime|fraud|corrupt|police|court|prison|law|illegal|smuggl/.test(blob) && validTopicIds.has('crime')) return 'crime';
      if (/policy|government|ministry|reform|tax|regulat|public|parliament/.test(blob) && validTopicIds.has('government')) return 'government';
      if (/tourist|tourism|hotel|visa|heritage|island|destination|travel/.test(blob) && validTopicIds.has('tourism')) return 'tourism';
      if (/house|housing|apartment|rent|real estate|urban|city|cities/.test(blob) && validTopicIds.has('housing')) return 'housing';
      if (/worker|salary|job|employ|layoff|labor|labour|career|workplace/.test(blob) && validTopicIds.has('work')) return 'work';
      if (/food|rice|coffee|farm|agricult|seafood|crop|nutrition/.test(blob) && validTopicIds.has('food')) return 'food';
      if (/bank|inflation|interest rate|stock|bond|gold|mortgage|credit/.test(blob) && validTopicIds.has('finance')) return 'finance';
      if (/trade|tariff|export|import|diplomat|global|asean|geopolit/.test(blob) && validTopicIds.has('globalisation')) return 'globalisation';
      return ensureCustomTopic(unmappedTag || 'general-academic');
    }

    const foundVneWaves = new Set();
    let vneCardCount = 0;

    for (const c of data.cards) {
      if (!c) continue;
      const speakingUnits = Array.isArray(c.topics)
        ? c.topics.filter(t => String(t || '').startsWith('speaking-unit-'))
        : [];
      const primary = pickPrimaryTopic(c);
      c.topics = speakingUnits.length ? [primary, ...speakingUnits] : [primary];

      let isVneCard = false;
      if (Array.isArray(c.variants)) {
        for (const v of c.variants) {
          if (v && isVneId(v.source)) {
            foundVneWaves.add(v.source);
            v.source = 'vnexpress-all';
            isVneCard = true;
          } else if (v && v.source === 'vnexpress-all') {
            isVneCard = true;
          }
        }
      }
      if (c.sourceTopics && typeof c.sourceTopics === 'object') {
        const nextSt = {};
        for (const k of Object.keys(c.sourceTopics)) {
          const mappedKey = isVneId(k) ? 'vnexpress-all' : k;
          if (isVneId(k) || mappedKey === 'vnexpress-all') {
            if (isVneId(k)) foundVneWaves.add(k);
            isVneCard = true;
          }
          if (mappedKey === 'pdf-8' && speakingUnits.length) {
            nextSt[mappedKey] = speakingUnits.slice();
          } else {
            nextSt[mappedKey] = [primary];
          }
        }
        c.sourceTopics = nextSt;
      }
      if (isVneCard) vneCardCount++;
    }

    if (Array.isArray(data.topics)) {
      data.topics = data.topics.filter(t => t && t.id && !isNewsTopicId(t.id));
      for (const ct of createdTopics.values()) {
        if (!data.topics.some(t => t && t.id === ct.id)) data.topics.push(ct);
      }
      // Final title-dedup pass: merge any duplicate non-speaking-unit topic boxes sharing the same title or canonical group
      const canonByTitle = new Map();
      const idRemap = new Map();
      const dedupedTopics = [];
      const cardCountsByTopic = Object.create(null);
      for (const c of data.cards) {
        if (!c || !Array.isArray(c.topics)) continue;
        for (const tid of c.topics) {
          if (tid) cardCountsByTopic[tid] = (cardCountsByTopic[tid] || 0) + 1;
        }
      }
      const normTopicKey = (t) => {
        const raw = String(t.title || t.id).normalize('NFKC').toLowerCase().replace(/&amp;/g, '&').replace(/[\u00a0\s]+/g, ' ').trim();
        if (raw === 'language & communication' || raw === 'language and communication' || raw === 'languages & communication') return 'language & communication';
        if (raw === 'population & migration' || raw === 'population and migration') return 'population & migration';
        if (raw === 'oceans & water' || raw === 'oceans and water' || raw === 'ocean & water' || raw === 'ocean and water') return 'oceans & water';
        return raw;
      };
      // Sort so the box with MORE cards (or non-generic description) wins as canonical keepId
      const groupedByKey = new Map();
      for (const t of data.topics) {
        if (!t || !t.id) continue;
        if (String(t.id).startsWith('speaking-unit-')) continue;
        const tk = normTopicKey(t);
        if (!groupedByKey.has(tk)) groupedByKey.set(tk, []);
        groupedByKey.get(tk).push(t);
      }
      for (const [tk, list] of groupedByKey.entries()) {
        if (list.length > 1) {
          list.sort((a, b) => (cardCountsByTopic[b.id] || 0) - (cardCountsByTopic[a.id] || 0));
          const keepId = list[0].id;
          canonByTitle.set(tk, keepId);
          for (let i = 1; i < list.length; i++) {
            if (list[i].id !== keepId) idRemap.set(list[i].id, keepId);
          }
        } else {
          canonByTitle.set(tk, list[0].id);
        }
      }
      for (const t of data.topics) {
        if (!t || !t.id) continue;
        if (String(t.id).startsWith('speaking-unit-') || !idRemap.has(t.id)) {
          dedupedTopics.push(t);
        }
      }
      if (idRemap.size > 0) {
        data.topics = dedupedTopics;
        for (const c of data.cards) {
          if (!c) continue;
          if (Array.isArray(c.topics)) {
            c.topics = Array.from(new Set(c.topics.map(tid => idRemap.get(tid) || tid)));
          }
          if (c.sourceTopics && typeof c.sourceTopics === 'object') {
            for (const k of Object.keys(c.sourceTopics)) {
              if (Array.isArray(c.sourceTopics[k])) {
                c.sourceTopics[k] = Array.from(new Set(c.sourceTopics[k].map(tid => idRemap.get(tid) || tid)));
              }
            }
          }
        }
      }
      // Rebalance oversized topics (>1050 cards) into under-1000 thematic topics with strict donor floor >=1050 (strictly idempotent)
      if (Array.isArray(data.cards) && data.cards.length > 5000 && Array.isArray(data.topics)) {
        const topicIdByAlias = new Map();
        for (const t of data.topics) {
          if (!t || !t.id) continue;
          const id = String(t.id);
          const tk = String(t.title || id).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
          topicIdByAlias.set(id, id);
          if (tk === 'oceans & water' || tk === 'ocean & water') { topicIdByAlias.set('oceans', id); topicIdByAlias.set('oceans-water', id); }
          if (tk === 'language & communication' || tk === 'languages & communication') { topicIdByAlias.set('language', id); topicIdByAlias.set('language-communication', id); }
          if (tk === 'population & migration') { topicIdByAlias.set('population', id); topicIdByAlias.set('population-migration', id); }
        }
        const RULES = [
          { alias: 'energy', rx: /\b(energy|solar|wind power|renewable|electricity|power grid|fossil fuel|coal|crude oil|natural gas|nuclear power|hydropower|power plant|battery|carbon emission|greenhouse gas|clean fuel|megawatt|kilowatt|decarboniz|geothermal|biofuel)\b/gi },
          { alias: 'oceans', rx: /\b(ocean|marine|sea level|coral|reef|coastal|maritime|fishery|fisheries|seafood|tide|wave|offshore|island|beach|waterway|river|aquatic|flood|water supply|watershed|estuary|mangrove|shipping lane|seaport|plastic waste)\b/gi },
          { alias: 'speaking-weather-seasons', rx: /\b(weather|season|monsoon|typhoon|storm|heatwave|drought|rainfall|temperature|forecast|humid|winter|summer|autumn|spring|cold snap|hot spell|cyclone|el nino|precipitation|extreme heat|landslide)\b/gi },
          { alias: 'housing', rx: /\b(housing|apartment|rent|rental|tenant|landlord|mortgage|real estate|homeowner|condo|property market|living space|residential|affordable home|home price|housing crisis|homebuyer|eviction|suburban home)\b/gi },
          { alias: 'cities', rx: /\b(city|cities|urban|metropolitan|municipal|downtown|suburb|skyline|urban infrastructure|sidewalk|public space|megacity|urbanization|district|street life|civic|smart city|zoning|commuter)\b/gi },
          { alias: 'media', rx: /\b(media|advertising|advertisement|journalis|press|broadcast|social media|influencer|viral|headline|newsroom|propaganda|misinformation|disinformation|marketing campaign|brand awareness|publicity|tabloid|podcast|streaming platform)\b/gi },
          { alias: 'science', rx: /\b(science|scientific|research|laboratory|experiment|scientist|breakthrough|discovery|hypothesis|quantum|genetic|biotech|space exploration|astronomy|physics|chemistry|clinical trial|peer-reviewed|researcher|genome)\b/gi },
          { alias: 'family', rx: /\b(family|parent|parenting|childcare|sibling|elderly care|intergenerational|marriage|divorce|upbringing|kinship|relatives|motherhood|fatherhood|childhood|juvenile|family bond|nuclear family|extended family)\b/gi },
          { alias: 'population', rx: /\b(population|demograph|aging|ageing|birth rate|fertility|migration|migrant|immigrant|emigrant|overpopulation|census|depopulation|elderly ratio|labor force|brain drain|refugee|resettlement)\b/gi },
          { alias: 'language', rx: /\b(language|linguist|bilingual|multilingual|dialect|accent|vocabulary|fluency|translation|interpret|communication skill|slang|mother tongue|literacy|rhetoric|proficiency|native speaker|english|phonetic)\b/gi },
          { alias: 'sport', rx: /\b(sport|exercise|workout|fitness|athlete|marathon|football|soccer|tennis|badminton|swim|gym|training|coach|tournament|championship|match|stadium|medal|olympic|athletic|endurance|league)\b/gi },
          { alias: 'speaking-daily-routine-time-management', rx: /\b(daily|routine|morning|schedule|time management|deadline|habit|productivity|workday|punctual|procrastinat|work-life balance|sleep|burnout|overwork|shift work|daily commute|time-saving|multitask)\b/gi },
          { alias: 'speaking-hobbies-free-time', rx: /\b(hobby|hobbies|leisure|free time|pastime|recreation|collect|gardening|craft|hiking|cycling|camping|weekend getaway|unwinding|outdoor activity|amateur|enthusiast|club|photography)\b/gi },
          { alias: 'speaking-gifts-celebrations', rx: /\b(gift|present|souvenir|festival|holiday|celebrat|tet|lunar new year|ceremony|anniversary|feast|firework|festive|tradition|hospitality|banquet|ritual|commemorat)\b/gi },
          { alias: 'wildlife', rx: /\b(wildlife|species|endangered|biodiversity|habitat|ecosystem|conservation|poaching|animal|fauna|flora|mammal|bird|reptile|sanctuary|national park|extinction|predator|forest)\b/gi },
          { alias: 'arts', rx: /\b(art|artist|music|concert|museum|gallery|exhibition|painting|sculpture|theater|theatre|opera|symphony|literature|poetry|cinema|aesthetic|artistic|masterpiece|craftsmanship)\b/gi },
          { alias: 'equality', rx: /\b(equality|inequality|gender|discrimination|diversity|inclusion|inclusive|minority|marginalized|equity|human rights|empowerment|glass ceiling|pay gap|social justice|accessibility|bias|stereotype)\b/gi }
        ];
        const resolvedRules = [];
        const targetIds = new Set();
        for (const r of RULES) {
          const realId = topicIdByAlias.get(r.alias);
          if (realId) { resolvedRules.push({ id: realId, rx: r.rx }); targetIds.add(realId); }
        }
        const DONOR_FLOOR = 1050;
        const TARGET_CAP = 1060;
        const counts = Object.create(null);
        for (const c of data.cards) {
          if (!c || !Array.isArray(c.topics)) continue;
          const tid = c.topics.find(t => t && !String(t).startsWith('speaking-unit-'));
          if (tid) counts[tid] = (counts[tid] || 0) + 1;
        }
        const candidates = [];
        for (const c of data.cards) {
          if (!c || !Array.isArray(c.topics)) continue;
          const tid = c.topics.find(t => t && !String(t).startsWith('speaking-unit-'));
          if (!tid || targetIds.has(tid) || (counts[tid] || 0) <= DONOR_FLOOR) continue;
          if (/^(grammar|lexical-patterns|phrasal|speaking-cum-|speaking-tranh-)/.test(tid)) continue;
          const v0 = (Array.isArray(c.variants) && c.variants[0]) || {};
          const titleText = String(v0.sourceTitle || '');
          const bodyText = String(c.term || '') + ' ' + String(v0.example || '');
          let bestTarget = null, bestScore = 0;
          for (const r of resolvedRules) {
            const tm = titleText.match(r.rx);
            const bm = bodyText.match(r.rx);
            const score = (tm ? tm.length * 2 : 0) + (bm ? bm.length : 0);
            if (score >= 2 && score > bestScore) { bestScore = score; bestTarget = r.id; }
          }
          if (bestTarget && (counts[bestTarget] || 0) < TARGET_CAP) {
            candidates.push({ card: c, from: tid, to: bestTarget, score: bestScore });
          }
        }
        candidates.sort((a, b) => (b.score - a.score) || String(a.card.id || '').localeCompare(String(b.card.id || '')));
        for (const cand of candidates) {
          if ((counts[cand.from] || 0) <= DONOR_FLOOR) continue;
          if ((counts[cand.to] || 0) >= TARGET_CAP) continue;
          const su = cand.card.topics.filter(t => String(t).startsWith('speaking-unit-'));
          cand.card.topics = [cand.to, ...su];
          if (cand.card.sourceTopics && typeof cand.card.sourceTopics === 'object') {
            for (const k of Object.keys(cand.card.sourceTopics)) {
              cand.card.sourceTopics[k] = [cand.to];
            }
          }
          counts[cand.from]--;
          counts[cand.to] = (counts[cand.to] || 0) + 1;
        }
      }
    }

    if (Array.isArray(data.sources) && vneCardCount > 0) {
      for (const s of data.sources) {
        if (s && isVneId(s.id)) foundVneWaves.add(s.id);
      }
      const wc = Math.max(foundVneWaves.size, Number(data.__kfVneWaveCount || 0));
      if (wc > 0) data.__kfVneWaveCount = wc;
      const wl = wc > 0 ? `${wc} đợt báo chí` : 'nhiều đợt báo chí';
      data.sources = data.sources.filter(s => s && !isVneId(s.id) && s.id !== 'vnexpress-all');
      data.sources.push({
        id: 'vnexpress-all',
        title: `VnExpress International · Tổng hợp (${wl})`,
        category: 'Academic vocabulary',
        originalCount: vneCardCount,
        supplements: 0
      });
    }

    if (typeof data.cardCount === 'number') data.cardCount = data.cards.length;

      // Pass 2: Strict term-only spillover from oversized topics (>1500 cards) into smaller thematic topics (cap 1500, donor floor 1450, strictly idempotent)
      if (Array.isArray(data.cards) && data.cards.length > 5000 && Array.isArray(data.topics)) {
        const SPILL_FLOOR = 1500;
        const SPILL_CAP = 1500;
        const SPILL_RULES = [
          { target: 'finance', rx: /\b(bank|banking|mortgage|loan|credit|debt|savings|household budget|personal finance|interest rate|inflation|recession|pension|insurance|stock market|equity|bond|investor|investment|dividend|bankruptcy|taxpayer|cryptocurrency|fintech|remittance|microfinance|cashless|wallet|overdraft|borrowing|lending|interest-bearing)\b/i },
          { target: 'globalisation', rx: /\b(export|import|tariff|trade war|free trade|supply chain|multinational|cross-border|foreign direct investment|fdi|geopolitic|bilateral|multilateral|customs|outsourcing|offshoring|global market|worldwide|international trade|protectionism|sanction|diplomatic|asean|wto|embargo)\b/i },
          { target: 'work', rx: /\b(worker|employee|employer|workplace|layoff|redundancy|wage|salary|payroll|minimum wage|remote work|hybrid work|gig economy|freelance|unemployment|labor force|labour force|recruitment|hiring|promotion|burnout|overtime|trade union|strike|career|job market|apprenticeship|intern|reskilling|upskilling|workforce)\b/i },
          { target: 'housing', rx: /\b(housing|real estate|property|apartment|condo|mortgage|rent|rental|tenant|landlord|homeowner|homebuyer|eviction|homeless|affordable home|residential|suburban|gentrification|slum|social housing)\b/i },
          { target: 'tourism', rx: /\b(tourist|tourism|hospitality|hotel|resort|airline|aviation|visa|passport|sightseeing|ecotourism|backpacker|itinerary|traveler|traveller|cruise|destination|holidaymaker|souvenir|charter flight)\b/i },
          { target: 'transport', rx: /\b(highway|expressway|metro|subway|railway|railroad|commuter|traffic|congestion|airport|seaport|shipping|logistics|freight|electric vehicle|ev charging|autonomous vehicle|public transit|bus rapid|toll|pedestrian|cycling lane|bike lane|ride-hailing|infrastructure)\b/i },
          { target: 'cities', rx: /\b(urban|city|cities|metropolitan|municipal|downtown|skyline|megacity|urbanization|urbanisation|zoning|sidewalk|public space|civic|smart city|borough|district|sprawl|inner-city)\b/i },
          { target: 'crime', rx: /\b(crime|criminal|fraud|scam|embezzlement|bribery|corruption|money laundering|cybercrime|phishing|ransomware|hacking|theft|robbery|smuggling|trafficking|prosecution|indictment|verdict|prison|detention|law enforcement|police|judiciary|courtroom|litigation|penalty|crackdown|illegal|illicit)\b/i },
          { target: 'equality', rx: /\b(inequality|discrimination|gender gap|pay gap|minority|marginalized|marginalised|disadvantaged|social mobility|inclusivity|diversity|human rights|civil rights|poverty|low-income|welfare|social safety net|empowerment|vulnerable group|underrepresented|prejudice|bias|equity)\b/i },
          { target: 'energy', rx: /\b(solar|wind power|renewable|hydropower|nuclear power|fossil fuel|coal|crude oil|natural gas|electricity|power grid|power plant|battery|megawatt|kilowatt|decarboniz|biofuel|geothermal|energy transition|net-zero|clean energy|green hydrogen|lng|petroleum)\b/i },
          { target: 'oceans-water', rx: /\b(ocean|marine|sea level|coral|reef|coastal|maritime|fishery|fisheries|aquaculture|seafood|tide|offshore|waterway|river|estuary|mangrove|watershed|freshwater|desalination|salinity|seawater|aquifer|groundwater|shipping lane|seaport|oil spill|marine plastic)\b/i },
          { target: 'wildlife', rx: /\b(wildlife|endangered|biodiversity|poaching|habitat|species|ecosystem|conservation|deforestation|reforestation|fauna|flora|predator|mammal|migratory|sanctuary|national park|extinction|animal welfare)\b/i },
          { target: 'speaking-weather-seasons', rx: /\b(typhoon|hurricane|cyclone|monsoon|heatwave|drought|flooding|flash flood|storm|rainfall|precipitation|el nino|la nina|cold snap|blizzard|wildfire|landslide|extreme weather|temperature|seasonal|humidity|forecast)\b/i },
          { target: 'food', rx: /\b(agriculture|agricultural|farming|farmer|crop|harvest|livestock|poultry|fertilizer|pesticide|organic food|food security|nutrition|malnutrition|obesity|diet|dietary|processed food|ultra-processed|restaurant|cuisine|beverage|dairy|grain|rice|coffee|agribusiness|famine)\b/i },
          { target: 'science', rx: /\b(research|researcher|laboratory|experiment|clinical trial|genome|genetic|dna|biotech|quantum|physics|chemistry|astronomy|spacecraft|satellite|observatory|peer-reviewed|hypothesis|breakthrough|molecular|neuroscience|stem cell|microbiology|archaeolog)\b/i },
          { target: 'media', rx: /\b(social media|journalism|journalist|newsroom|broadcast|advertising|advertisement|propaganda|misinformation|disinformation|fake news|algorithmic feed|influencer|content creator|podcast|streaming|tabloid|censorship|press freedom|publicity|viral|clickbait)\b/i },
          { target: 'family', rx: /\b(family|parent|parenting|childcare|childhood|sibling|elderly care|nursing home|intergenerational|marriage|divorce|upbringing|maternity|paternity|juvenile|adolescent|teenager|household|caregiver|kinship)\b/i },
          { target: 'population-migration', rx: /\b(demographic|aging population|ageing population|birth rate|fertility rate|life expectancy|migration|migrant|immigrant|emigrant|refugee|asylum|brain drain|depopulation|overpopulation|census|urban-rural migration|diaspora|resettlement)\b/i },
          { target: 'sport', rx: /\b(athlete|athletic|championship|tournament|olympic|marathon|fitness|workout|exercise|sedentary|stadium|coach|referee|doping|sportsmanship|league|training regimen|physical activity|cardiovascular fitness)\b/i },
          { target: 'arts', rx: /\b(museum|gallery|exhibition|sculpture|painting|architecture|concert|symphony|cinema|film|theater|theatre|literature|novel|poetry|aesthetic|artistic|craftsmanship|performing arts|orchestra)\b/i },
          { target: 'culture', rx: /\b(heritage|tradition|traditional|custom|ritual|festival|folklore|cultural identity|indigenous|multicultural|subculture|etiquette|monument|historic site|unesco|ancestral|gastronomy)\b/i },
          { target: 'language-communication', rx: /\b(language|linguistic|bilingual|multilingual|dialect|accent|translation|interpreter|literacy|rhetoric|persuasion|negotiation|public speaking|interpersonal|miscommunication|jargon|slang|mother tongue|vernacular|proficiency)\b/i }
        ];
        const validSet = new Set(data.topics.filter(t => t && t.id && !String(t.id).startsWith('speaking-unit-')).map(t => t.id));
        const spCounts = Object.create(null);
        const byPrimary = new Map();
        for (const c of data.cards) {
          if (!c || !Array.isArray(c.topics) || !c.topics.length) continue;
          const prim = c.topics.find(tid => tid && !String(tid).startsWith('speaking-unit-'));
          if (!prim) continue;
          spCounts[prim] = (spCounts[prim] || 0) + 1;
          if (!byPrimary.has(prim)) byPrimary.set(prim, []);
          byPrimary.get(prim).push(c);
        }
        const oversized = [...byPrimary.keys()]
          .filter(tid => (spCounts[tid] || 0) > SPILL_CAP)
          .sort((a, b) => (spCounts[b] || 0) - (spCounts[a] || 0) || a.localeCompare(b));
        for (const donorId of oversized) {
          const pool = (byPrimary.get(donorId) || []).slice().sort((a, b) => String(a.id || '').localeCompare(String(b.id || '')));
          for (const c of pool) {
            if ((spCounts[donorId] || 0) <= SPILL_FLOOR) break;
            const term = String(c.term || '');
            if (!term) continue;
            let dest = null;
            for (const rule of SPILL_RULES) {
              if (rule.target === donorId) continue;
              if (!validSet.has(rule.target)) continue;
              if ((spCounts[rule.target] || 0) >= SPILL_CAP) continue;
              if (rule.rx.test(term)) { dest = rule.target; break; }
            }
            if (!dest) continue;
            const speakingUnits = Array.isArray(c.topics) ? c.topics.filter(t => String(t || '').startsWith('speaking-unit-')) : [];
            c.topics = speakingUnits.length ? [dest, ...speakingUnits] : [dest];
            if (c.sourceTopics && typeof c.sourceTopics === 'object') {
              for (const k of Object.keys(c.sourceTopics)) {
                if (k === 'pdf-8' && speakingUnits.length) continue;
                c.sourceTopics[k] = [dest];
              }
            }
            spCounts[donorId]--;
            spCounts[dest] = (spCounts[dest] || 0) + 1;
          }
        }
      }

    return data;
  }

  window.fetch = async function patchedFetch(input, init) {
    try {
      const urlStr = typeof input === 'string' || input instanceof URL ? String(input) : (input && input.url) || '';
      const u = new URL(urlStr, location.origin);
      if (u.origin === location.origin) {
        if (u.pathname === '/data.json') {
          if (window.__KF_STATIC_TOPIC_ID__) { try { const staticRes = await origFetch('/static-data/topics/' + encodeURIComponent(window.__KF_STATIC_TOPIC_ID__) + '.json', { cache: 'force-cache', credentials: 'same-origin' }); if (staticRes && staticRes.ok) return staticRes; } catch (_) {} }
          if (window.__KF_BASE_MERGE_READY__ && !window.__KF_BASE_MERGE_DONE__) {
            await window.__KF_BASE_MERGE_READY__;
          }
          const [res, vne, gdn, vne400, vne500, vne700, vne1000, vnew6, vnew7, vnew8, vnew9, vnew10, vnew11, vnew12, vnew13, vnew14, vnew15, vnew16, vnew17, vnew18, vnew19, vnew20] = await Promise.all([
            origFetch(input, init),
            ensureVnExpress300(),
            ensureGuardian400(),
            ensureVnExpress400(),
            ensureVnExpress500(),
            ensureVnExpress700(),
            ensureVnExpress1000(),
            ensureVnExpressW6(),
            ensureVnExpressW7(),
            ensureVnExpressW8(),
            ensureVnExpressW9(),
            ensureVnExpressW10(),
            ensureVnExpressW11(),
            ensureVnExpressW12(),
            ensureVnExpressW13(),
            ensureVnExpressW14(),
            ensureVnExpressW15(),
            ensureVnExpressW16(),
            ensureVnExpressW17(),
            ensureVnExpressW18(),
            ensureVnExpressW19(),
            ensureVnExpressW20()
          ]);
          const packs = [vne, gdn, vne400, vne500, vne700, vne1000, vnew6, vnew7, vnew8, vnew9, vnew10, vnew11, vnew12, vnew13, vnew14, vnew15, vnew16, vnew17, vnew18, vnew19, vnew20].filter(p => p && typeof p.apply === 'function');
          if (res && res.ok && packs.length) {
            let data = await res.json();
            for (const pack of packs) data = pack.apply(data);
            data = consolidateVnExpressWaves(data);
            return jsonRes(data, res.status);
          }
          return res;
        }
        if (u.pathname === '/example-explanations/index.json') {
          const [res, vne, gdn, vne400, vne500, vne700, vne1000, vnew6, vnew7, vnew8, vnew9, vnew10, vnew11, vnew12, vnew13, vnew14, vnew15, vnew16, vnew17, vnew18, vnew19, vnew20] = await Promise.all([
            origFetch(input, init),
            ensureVnExpress300(),
            ensureGuardian400(),
            ensureVnExpress400(),
            ensureVnExpress500(),
            ensureVnExpress700(),
            ensureVnExpress1000(),
            ensureVnExpressW6(),
            ensureVnExpressW7(),
            ensureVnExpressW8(),
            ensureVnExpressW9(),
            ensureVnExpressW10(),
            ensureVnExpressW11(),
            ensureVnExpressW12(),
            ensureVnExpressW13(),
            ensureVnExpressW14(),
            ensureVnExpressW15(),
            ensureVnExpressW16(),
            ensureVnExpressW17(),
            ensureVnExpressW18(),
            ensureVnExpressW19(),
            ensureVnExpressW20()
          ]);
          const baseIds = res && res.ok ? await res.json() : [];
          const merged = Array.isArray(baseIds) ? baseIds.slice() : [];
          const seen = new Set(merged);
          for (const pack of [vne, gdn, vne400, vne500, vne700, vne1000, vnew6, vnew7, vnew8, vnew9, vnew10, vnew11, vnew12, vnew13, vnew14, vnew15, vnew16, vnew17, vnew18, vnew19, vnew20]) {
            if (pack && Array.isArray(pack.explanationIds)) {
              for (const id of pack.explanationIds) {
                if (!seen.has(id)) {
                  merged.push(id);
                  seen.add(id);
                }
              }
            }
          }
          return jsonRes(merged, 200);
        }
        const shardMatch = u.pathname.match(/^\/example-explanations\/([0-9a-f]{2})\.json$/i);
        if (shardMatch) {
          const shard = shardMatch[1].toLowerCase();
          const [res, vne, gdn, vne400, vne500, vne700, vne1000, vnew6, vnew7, vnew8, vnew9, vnew10, vnew11, vnew12, vnew13, vnew14, vnew15, vnew16, vnew17, vnew18, vnew19, vnew20] = await Promise.all([
            origFetch(input, init).catch(() => null),
            ensureVnExpress300(),
            ensureGuardian400(),
            ensureVnExpress400(),
            ensureVnExpress500(),
            ensureVnExpress700(),
            ensureVnExpress1000(),
            ensureVnExpressW6(),
            ensureVnExpressW7(),
            ensureVnExpressW8(),
            ensureVnExpressW9(),
            ensureVnExpressW10(),
            ensureVnExpressW11(),
            ensureVnExpressW12(),
            ensureVnExpressW13(),
            ensureVnExpressW14(),
            ensureVnExpressW15(),
            ensureVnExpressW16(),
            ensureVnExpressW17(),
            ensureVnExpressW18(),
            ensureVnExpressW19(),
            ensureVnExpressW20()
          ]);
          const baseObj = res && res.ok ? await res.json() : {};
          const extraVne = vne && typeof vne.getShard === 'function' ? vne.getShard(shard) : null;
          const extraGdn = gdn && typeof gdn.getShard === 'function' ? gdn.getShard(shard) : null;
          const extraVne400 = vne400 && typeof vne400.getShard === 'function' ? vne400.getShard(shard) : null;
          const extraVne500 = vne500 && typeof vne500.getShard === 'function' ? vne500.getShard(shard) : null;
          const extraVne700 = vne700 && typeof vne700.getShard === 'function' ? vne700.getShard(shard) : null;
          const extraVne1000 = vne1000 && typeof vne1000.getShard === 'function' ? vne1000.getShard(shard) : null;
          const extraW6 = vnew6 && typeof vnew6.getShard === 'function' ? vnew6.getShard(shard) : null;
          const extraW7 = vnew7 && typeof vnew7.getShard === 'function' ? vnew7.getShard(shard) : null;
          const extraW8 = vnew8 && typeof vnew8.getShard === 'function' ? vnew8.getShard(shard) : null;
          const extraW9 = vnew9 && typeof vnew9.getShard === 'function' ? vnew9.getShard(shard) : null;
          const extraW10 = vnew10 && typeof vnew10.getShard === 'function' ? vnew10.getShard(shard) : null;
          const extraW11 = vnew11 && typeof vnew11.getShard === 'function' ? vnew11.getShard(shard) : null;
          const extraW12 = vnew12 && typeof vnew12.getShard === 'function' ? vnew12.getShard(shard) : null;
          const extraW13 = vnew13 && typeof vnew13.getShard === 'function' ? vnew13.getShard(shard) : null;
          const extraW14 = vnew14 && typeof vnew14.getShard === 'function' ? vnew14.getShard(shard) : null;
          const extraW15 = vnew15 && typeof vnew15.getShard === 'function' ? vnew15.getShard(shard) : null;
          const extraW16 = vnew16 && typeof vnew16.getShard === 'function' ? vnew16.getShard(shard) : null;
          const extraW17 = vnew17 && typeof vnew17.getShard === 'function' ? vnew17.getShard(shard) : null;
          const extraW18 = vnew18 && typeof vnew18.getShard === 'function' ? vnew18.getShard(shard) : null;
          const extraW19 = vnew19 && typeof vnew19.getShard === 'function' ? vnew19.getShard(shard) : null;
          const extraW20 = vnew20 && typeof vnew20.getShard === 'function' ? vnew20.getShard(shard) : null;
          const extras = [extraVne, extraGdn, extraVne400, extraVne500, extraVne700, extraVne1000, extraW6, extraW7, extraW8, extraW9, extraW10, extraW11, extraW12, extraW13, extraW14, extraW15, extraW16, extraW17, extraW18, extraW19, extraW20].filter(x => x && typeof x === 'object');
          if (extras.length) {
            // Prefer the edited example bank over legacy pack explanations for the same sentence.
            return jsonRes(Object.assign({}, ...extras, baseObj), 200);
          }
          if (res) return jsonRes(baseObj, res.status);
          return jsonRes({}, 200);
        }
      }
      if (u.origin === location.origin && u.pathname.startsWith('/api/')) {
        const method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
        let body = null;
        if (init && typeof init.body === 'string') {
          try { body = JSON.parse(init.body); } catch { return jsonRes({ error: 'Dữ liệu lưu không phải JSON hợp lệ.' }, 400); }
        } else if (input instanceof Request && method !== 'GET' && method !== 'HEAD') {
          try { body = await input.clone().json(); } catch { return jsonRes({ error: 'Dữ liệu lưu không phải JSON hợp lệ.' }, 400); }
        }
        if (u.pathname === '/api/session') {
          return jsonRes({
            authenticated: true,
            guest: false,
            displayName: 'Khang',
            user: { name: 'Khang', id: 'owner' }
          });
        }
        const progressRoutes = { '/api/backup': handleBackup, '/api/study': handleStudy, '/api/stats': handleStudy, '/api/practice': handlePractice, '/api/knowledge': handleKnowledge, '/api/learning-plan': handleLearningPlan, '/api/practice/notebook': handleNotebook, '/api/news/notebook': (m, b) => handleNewsNotebook(m, b, u.searchParams.get('url')) };
        if (progressRoutes[u.pathname]) {
          try {
            if (!['GET', 'POST'].includes(method)) return jsonRes({ error: 'Phương thức không được hỗ trợ.' }, 405);
            const run = () => progressRoutes[u.pathname](method, body);
            return await (navigator.locks?.request ? navigator.locks.request('kf-progress-write-v1', run) : run());
          } catch (error) {
            // Never fall through to the non-persistent Vercel compatibility endpoints.
            return jsonRes({ error: 'Chưa ghi được tiến độ trên thiết bị. Giữ bản tạm và thử lưu lại.', storageError: true }, 503);
          }
        }
        if (u.pathname === '/api/tidians/live-override') {
          if (u.searchParams.get('asset')) return origFetch('/live-override-custom.js?v=20261201-ielts-29k5', { cache: 'default' });
          return origFetch('/live-override-data.json', { cache: 'default' });
        }
        if (u.pathname === '/api/ielts/source') {
          const id = u.searchParams.get('id');
          if (!id) return jsonRes({ error: 'Thiếu mã đề IELTS.' }, 400);
          return origFetch(`/ielts/sources/${encodeURIComponent(id)}.json`, { cache: 'default' });
        }
      }
    } catch (e) {
      console.warn('[KF Local Shim] fallback to network', e);
    }
    return origFetch(input, init);
  };
})();
