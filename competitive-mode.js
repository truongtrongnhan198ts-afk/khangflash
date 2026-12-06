/* KhangFlash Competitive Mode · Per-card countdown timer (narrow-rail responsive layout) */
(() => {
  'use strict';
  if (window.KFCompetitiveMode) return;

  const STORAGE_KEY = 'kf_competitive_mode_v1';
  const MIN_SEC = 5, MAX_SEC = 600, DEFAULT_SEC = 60;
  const PRESETS = [
    { sec: 30, label: '30 giây' },
    { sec: 45, label: '45 giây' },
    { sec: 60, label: '1 phút' },
    { sec: 90, label: '1p 30s' },
    { sec: 120, label: '2 phút' }
  ];

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        const sec = Number(raw.durationSec);
        return {
          enabled: !!raw.enabled,
          durationSec: Number.isFinite(sec) ? Math.max(MIN_SEC, Math.min(MAX_SEC, Math.round(sec))) : DEFAULT_SEC,
          panelOpen: !!raw.panelOpen
        };
      }
    } catch {}
    return { enabled: false, durationSec: DEFAULT_SEC, panelOpen: false };
  }

  const cfg = loadState();
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ enabled: cfg.enabled, durationSec: cfg.durationSec, panelOpen: cfg.panelOpen })); } catch {}
  }

  let currentCardSig = '', remainingMs = cfg.durationSec * 1000, lastTickAt = 0, timedOutSig = '', tickTimer = null, deferNoticeUntil = 0;

  function formatClock(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  function injectStyles() {
    if (document.getElementById('kf-comp-styles')) return;
    const st = document.createElement('style');
    st.id = 'kf-comp-styles';
    st.textContent = `
      #td-study-root .kf-comp-wrap, #td-study-root .kf-comp-wrap * { box-sizing: border-box !important; }
      #td-study-root .kf-comp-wrap { grid-column: 1 / -1; width: 100%; min-width: 0; max-width: 100%; display: flex; flex-direction: column; gap: 6px; margin-bottom: 2px; overflow: hidden; }
      #td-study-root .kf-comp-toggle { width: 100% !important; min-width: 0 !important; min-height: 0 !important; height: auto !important; margin: 0 !important; padding: 10px 12px !important; border: 0 !important; border-radius: 16px !important; display: flex !important; flex-direction: column !important; align-items: center !important; justify-content: center !important; gap: 4px !important; cursor: pointer; font: inherit; background: rgba(255,255,255,.16) !important; color: #fff !important; transition: transform .15s, background-color .15s, color .15s; }
      #td-study-root .kf-comp-toggle:hover { transform: scale(1.02); }
      #td-study-root .kf-comp-toggle.is-on { background: var(--fc-rail-on, #fff) !important; color: var(--fc-rail-on-ink, #f0613d) !important; }
      #td-study-root .kf-comp-toggle.is-warn { background: #fef3c7 !important; color: #b45309 !important; }
      #td-study-root .kf-comp-toggle.is-danger { background: #fee2e2 !important; color: #b91c1c !important; animation: kfCompPulse .7s ease-in-out infinite; }
      #td-study-root .kf-comp-title { display: flex; align-items: center; justify-content: center; gap: 5px; width: 100%; font-size: 13px !important; font-weight: 800 !important; line-height: 1.2 !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #td-study-root .kf-comp-badge { font-variant-numeric: tabular-nums; font-size: 16px !important; font-weight: 900 !important; line-height: 1.1 !important; letter-spacing: .02em; }
      #td-study-root .kf-comp-bar { width: 100%; height: 5px; border-radius: 999px; background: rgba(255,255,255,.24); overflow: hidden; }
      #td-study-root .kf-comp-bar > i { display: block; height: 100%; width: 100%; border-radius: 999px; background: #fff; transition: width .18s linear, background-color .2s; }
      #td-study-root .kf-comp-bar.is-warn > i { background: #fde047; }
      #td-study-root .kf-comp-bar.is-danger > i { background: #fecaca; }
      #td-study-root .kf-comp-gear { width: 100% !important; min-width: 0 !important; min-height: 0 !important; height: auto !important; margin: 0 !important; padding: 6px 10px !important; border: 0 !important; border-radius: 12px !important; background: rgba(255,255,255,.14) !important; color: #fff !important; font-size: 12px !important; font-weight: 700 !important; line-height: 1.2 !important; cursor: pointer; display: flex !important; align-items: center !important; justify-content: center !important; gap: 5px !important; transition: background-color .15s; }
      #td-study-root .kf-comp-gear:hover { background: rgba(255,255,255,.24) !important; }
      #td-study-root .kf-comp-gear[aria-expanded="true"] { background: rgba(0,0,0,.22) !important; }
      #td-study-root .kf-comp-panel { width: 100%; min-width: 0; border-radius: 14px; padding: 8px; background: rgba(0,0,0,.18); display: flex; flex-direction: column; gap: 7px; overflow: hidden; }
      #td-study-root .kf-comp-panel[hidden] { display: none !important; }
      #td-study-root .kf-comp-presets { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; width: 100%; }
      #td-study-root .kf-comp-preset { width: 100% !important; min-width: 0 !important; min-height: 0 !important; height: auto !important; margin: 0 !important; padding: 6px 4px !important; border: 0 !important; border-radius: 9px !important; font-size: 11.5px !important; font-weight: 800 !important; line-height: 1.2 !important; text-align: center !important; cursor: pointer; background: rgba(255,255,255,.16) !important; color: #fff !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #td-study-root .kf-comp-preset:last-child:nth-child(odd) { grid-column: 1 / -1; }
      #td-study-root .kf-comp-preset:hover { background: rgba(255,255,255,.28) !important; }
      #td-study-root .kf-comp-preset.is-active { background: #fff !important; color: var(--fc-rail-on-ink, #f0613d) !important; }
      #td-study-root .kf-comp-custom-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; width: 100%; }
      #td-study-root .kf-comp-field { display: flex; flex-direction: column; gap: 2px; min-width: 0; font-size: 10.5px; font-weight: 700; color: rgba(255,255,255,.9); text-align: center; }
      #td-study-root .kf-comp-field input { width: 100% !important; min-width: 0 !important; height: 30px !important; padding: 4px !important; border-radius: 8px !important; border: 1px solid rgba(255,255,255,.3) !important; background: rgba(255,255,255,.96) !important; color: #0f172a !important; font-size: 13px !important; font-weight: 800 !important; text-align: center !important; font-variant-numeric: tabular-nums; }
      #td-study-root .kf-comp-apply { width: 100% !important; min-width: 0 !important; min-height: 0 !important; height: auto !important; margin: 0 !important; padding: 7px 8px !important; border: 0 !important; border-radius: 9px !important; background: #fff !important; color: var(--fc-rail-on-ink, #f0613d) !important; font-size: 12px !important; font-weight: 800 !important; line-height: 1.2 !important; cursor: pointer; }
      #td-study-root .kf-comp-note { margin: 0; font-size: 10.5px; line-height: 1.35; color: rgba(255,255,255,.88); text-align: center; overflow-wrap: anywhere; }
      @keyframes kfCompPulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.02)} }
    `;
    document.head.appendChild(st);
  }

  function getActiveCardSignature() {
    const ratingBtn = document.querySelector('#td-study-root [data-rating="1"]');
    if (!ratingBtn || ratingBtn.disabled) return '';
    const cardId = window.__KF_ACTIVE_CARD_ID__ || '';
    if (cardId) return 'id:' + cardId;
    const counter = document.querySelector('#td-study-root [data-td="counter"]')?.textContent?.trim() || '';
    const term = document.querySelector('#td-study-root [data-td="term"]')?.textContent?.trim() || '';
    return term ? (counter + '|' + term) : '';
  }

  function isPausedContext() {
    if (document.hidden || document.querySelector('dialog[open]')) return true;
    const ae = document.activeElement;
    return !!(ae && ae.closest('.kf-comp-panel'));
  }

  function setDuration(totalSec) {
    const clamped = Math.max(MIN_SEC, Math.min(MAX_SEC, Math.round(Number(totalSec) || DEFAULT_SEC)));
    cfg.durationSec = clamped;
    remainingMs = clamped * 1000;
    timedOutSig = '';
    saveState();
    syncUI();
  }

  function syncUI() {
    const wrap = document.querySelector('#td-study-root .kf-comp-wrap');
    if (!wrap) return;
    const toggle = wrap.querySelector('.kf-comp-toggle'), badge = wrap.querySelector('.kf-comp-badge'), gear = wrap.querySelector('.kf-comp-gear');
    const bar = wrap.querySelector('.kf-comp-bar'), fill = bar?.querySelector('i'), panel = wrap.querySelector('.kf-comp-panel');
    const minIn = wrap.querySelector('[data-kf-comp-min]'), secIn = wrap.querySelector('[data-kf-comp-sec]'), note = wrap.querySelector('.kf-comp-note');
    const remSec = Math.max(0, remainingMs / 1000);
    const pct = cfg.durationSec > 0 ? Math.max(0, Math.min(100, (remSec / cfg.durationSec) * 100)) : 0;
    const activeSig = getActiveCardSignature();
    const isWarn = cfg.enabled && !!activeSig && remSec <= Math.min(15, cfg.durationSec * 0.3) && remSec > 5;
    const isDanger = cfg.enabled && !!activeSig && remSec <= 5;

    toggle.classList.toggle('is-on', cfg.enabled && !isWarn && !isDanger);
    toggle.classList.toggle('is-warn', isWarn);
    toggle.classList.toggle('is-danger', isDanger);
    toggle.setAttribute('aria-pressed', String(cfg.enabled));
    badge.textContent = !cfg.enabled ? 'Tắt · ' + formatClock(cfg.durationSec) : Date.now() < deferNoticeUntil ? 'Đã dời 20 thẻ' : !activeSig ? 'Tạm nghỉ' : remSec <= 0 ? 'Hết giờ!' : formatClock(remSec);

    if (bar && fill) {
      bar.hidden = !cfg.enabled;
      bar.classList.toggle('is-warn', isWarn);
      bar.classList.toggle('is-danger', isDanger);
      fill.style.width = (activeSig ? pct : 100).toFixed(1) + '%';
    }
    if (gear) {
      gear.setAttribute('aria-expanded', String(cfg.panelOpen));
      gear.textContent = cfg.panelOpen ? '▲ Đóng chỉnh giờ' : '⏱ Chỉnh giờ';
    }
    if (panel) panel.hidden = !cfg.panelOpen;
    wrap.querySelectorAll('.kf-comp-preset').forEach(b => b.classList.toggle('is-active', Number(b.dataset.kfCompPreset) === cfg.durationSec));
    if (minIn && document.activeElement !== minIn) minIn.value = String(Math.floor(cfg.durationSec / 60));
    if (secIn && document.activeElement !== secIn) secIn.value = String(cfg.durationSec % 60);
    if (note) note.textContent = cfg.enabled ? `Hết ${formatClock(cfg.durationSec)} tự chuyển thẻ, thẻ quay lại sau 20 thẻ.` : 'Bật để giới hạn thời gian mỗi thẻ.';
  }

  function handleTimeout(sig) {
    if (timedOutSig === sig) return;
    if (getActiveCardSignature() !== sig) { currentCardSig = getActiveCardSignature(); remainingMs = cfg.durationSec * 1000; timedOutSig = ''; syncUI(); return; }
    timedOutSig = sig;
    syncUI();
    const res = window.KFDeferCard?.(20);
    if (res === 'last') { remainingMs = cfg.durationSec * 1000; timedOutSig = ''; syncUI(); }
    else if (res) { deferNoticeUntil = Date.now() + 1400; currentCardSig = getActiveCardSignature(); remainingMs = cfg.durationSec * 1000; timedOutSig = ''; syncUI(); }
    else { timedOutSig = ''; remainingMs = cfg.durationSec * 1000; syncUI(); }
  }

  function tick() {
    const now = Date.now(), dt = lastTickAt ? Math.min(1000, Math.max(0, now - lastTickAt)) : 0;
    lastTickAt = now;
    if (!cfg.enabled) return;
    const sig = getActiveCardSignature();
    if (!sig) { currentCardSig = ''; remainingMs = cfg.durationSec * 1000; timedOutSig = ''; syncUI(); return; }
    if (sig !== currentCardSig) { currentCardSig = sig; remainingMs = cfg.durationSec * 1000; timedOutSig = ''; syncUI(); return; }
    if (isPausedContext()) return;
    if (remainingMs > 0) {
      remainingMs = Math.max(0, remainingMs - dt);
      syncUI();
      if (remainingMs === 0) handleTimeout(sig);
    }
  }

  function mount() {
    const rail = document.querySelector('#td-study-root .td-study-rail');
    if (!rail || rail.querySelector('.kf-comp-wrap')) return;
    injectStyles();
    const wrap = document.createElement('div');
    wrap.className = 'kf-comp-wrap';
    wrap.innerHTML = `<button type="button" class="kf-comp-toggle" data-kf-comp-toggle aria-pressed="false" title="Bật/tắt Competitive Mode (đếm ngược mỗi thẻ)"><span class="kf-comp-title"><span aria-hidden="true">⚡</span><span>Competitive</span></span><span class="kf-comp-badge">Tắt · 01:00</span></button><div class="kf-comp-bar" hidden><i></i></div><button type="button" class="kf-comp-gear" data-kf-comp-gear aria-expanded="false" aria-label="Chỉnh thời gian Competitive Mode">⏱ Chỉnh giờ</button><div class="kf-comp-panel" hidden><div class="kf-comp-custom-grid"><label class="kf-comp-field">Phút<input type="number" min="0" max="10" step="1" data-kf-comp-min value="1"></label><label class="kf-comp-field">Giây<input type="number" min="0" max="59" step="1" data-kf-comp-sec value="0"></label></div><button type="button" class="kf-comp-apply" data-kf-comp-apply>Áp dụng</button><p class="kf-comp-note"></p></div>`;
    const overview = rail.querySelector('.td-overview-launch');
    if (overview) overview.after(wrap); else rail.prepend(wrap);
    currentCardSig = getActiveCardSignature();
    remainingMs = cfg.durationSec * 1000;
    if (!tickTimer) { lastTickAt = Date.now(); tickTimer = setInterval(tick, 200); }
    syncUI();
  }

  document.addEventListener('click', e => {
    if (e.target.closest('[data-kf-comp-toggle]')) { cfg.enabled = !cfg.enabled; if (cfg.enabled) { currentCardSig = getActiveCardSignature(); remainingMs = cfg.durationSec * 1000; timedOutSig = ''; } saveState(); syncUI(); return; }
    if (e.target.closest('[data-kf-comp-gear]')) { cfg.panelOpen = !cfg.panelOpen; saveState(); syncUI(); return; }
    const p = e.target.closest('[data-kf-comp-preset]');
    if (p) { setDuration(Number(p.dataset.kfCompPreset)); return; }
    const a = e.target.closest('[data-kf-comp-apply]');
    if (a) { const wrap = a.closest('.kf-comp-wrap'); const m = Math.max(0, Math.min(10, parseInt(wrap?.querySelector('[data-kf-comp-min]')?.value, 10) || 0)); const s = Math.max(0, Math.min(59, parseInt(wrap?.querySelector('[data-kf-comp-sec]')?.value, 10) || 0)); setDuration(m * 60 + s); cfg.panelOpen = false; saveState(); syncUI(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-kf-comp-min],[data-kf-comp-sec]')) { e.preventDefault(); e.target.closest('.kf-comp-wrap')?.querySelector('[data-kf-comp-apply]')?.click(); } });
  document.addEventListener('visibilitychange', () => { lastTickAt = Date.now(); });

  function start() {
    mount();
    new MutationObserver(() => {
      mount();
      if (cfg.enabled) { const sig = getActiveCardSignature(); if (sig && sig !== currentCardSig) { currentCardSig = sig; remainingMs = cfg.durationSec * 1000; timedOutSig = ''; syncUI(); } }
    }).observe(document.getElementById('stage') || document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();

  window.KFCompetitiveMode = { getState: () => ({ ...cfg, remainingSec: Math.ceil(remainingMs / 1000) }), setDuration, setEnabled: v => { cfg.enabled = !!v; remainingMs = cfg.durationSec * 1000; timedOutSig = ''; saveState(); syncUI(); }, mount };
})();
