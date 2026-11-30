/* KhangFlash Competitive Mode · Per-card countdown timer (30s–2m presets + custom min/sec) */
(() => {
  'use strict';
  if (window.KFCompetitiveMode) return;

  const STORAGE_KEY = 'kf_competitive_mode_v1';
  const MIN_SEC = 5, MAX_SEC = 600, DEFAULT_SEC = 60;
  const PRESETS = [
    { sec: 30, label: '30s' },
    { sec: 45, label: '45s' },
    { sec: 60, label: '1p' },
    { sec: 90, label: '1p30' },
    { sec: 120, label: '2p' }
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

  let currentCardSig = '', remainingMs = cfg.durationSec * 1000, lastTickAt = 0, timedOutSig = '', tickTimer = null;

  function formatClock(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  function injectStyles() {
    if (document.getElementById('kf-comp-styles')) return;
    const st = document.createElement('style');
    st.id = 'kf-comp-styles';
    st.textContent = `
      .kf-comp-wrap{grid-column:1/-1;display:flex;flex-direction:column;gap:6px;margin-bottom:2px}
      .kf-comp-row{display:flex;gap:6px;align-items:stretch}
      .kf-comp-toggle{flex:1;min-width:0;display:flex;align-items:center;justify-content:space-between;gap:8px;border:0;border-radius:18px;padding:10px 13px;min-height:52px;cursor:pointer;font:inherit;font-size:13.5px;font-weight:800;line-height:1.15;transition:transform .15s,background-color .15s,color .15s;background:rgba(255,255,255,.16);color:#fff;text-align:left}
      .kf-comp-toggle:hover{transform:scale(1.03)}
      .kf-comp-toggle.is-on{background:var(--fc-rail-on,#fff);color:var(--fc-rail-on-ink,#f0613d)}
      .kf-comp-toggle.is-warn{background:#fef3c7;color:#b45309}
      .kf-comp-toggle.is-danger{background:#fee2e2;color:#b91c1c;animation:kfCompPulse .7s ease-in-out infinite}
      .kf-comp-label{display:flex;align-items:center;gap:7px;min-width:0}
      .kf-comp-label span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .kf-comp-badge{font-variant-numeric:tabular-nums;font-size:12.5px;font-weight:800;padding:3px 7px;border-radius:999px;background:rgba(0,0,0,.14);color:inherit;flex-shrink:0}
      .kf-comp-toggle.is-on .kf-comp-badge{background:rgba(240,97,61,.14)}
      .kf-comp-toggle.is-danger .kf-comp-badge{background:rgba(185,28,28,.16)}
      .kf-comp-gear{width:42px;flex-shrink:0;border:0;border-radius:16px;background:rgba(255,255,255,.16);color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:700;transition:background-color .15s,transform .15s}
      .kf-comp-gear:hover{background:rgba(255,255,255,.26);transform:scale(1.04)}
      .kf-comp-gear[aria-expanded="true"]{background:var(--fc-rail-on,#fff);color:var(--fc-rail-on-ink,#f0613d)}
      .kf-comp-bar{height:5px;border-radius:999px;background:rgba(255,255,255,.22);overflow:hidden}
      .kf-comp-bar>i{display:block;height:100%;width:100%;border-radius:999px;background:#fff;transition:width .18s linear,background-color .2s}
      .kf-comp-bar.is-warn>i{background:#fde047}
      .kf-comp-bar.is-danger>i{background:#fecaca}
      .kf-comp-panel{border-radius:16px;padding:10px;background:rgba(0,0,0,.18);display:flex;flex-direction:column;gap:8px}
      .kf-comp-presets{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
      .kf-comp-preset{border:0;border-radius:10px;padding:6px 2px;font-size:11.5px;font-weight:800;cursor:pointer;background:rgba(255,255,255,.16);color:#fff;transition:background-color .15s}
      .kf-comp-preset:hover{background:rgba(255,255,255,.28)}
      .kf-comp-preset.is-active{background:#fff;color:var(--fc-rail-on-ink,#f0613d)}
      .kf-comp-custom{display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;color:rgba(255,255,255,.92)}
      .kf-comp-custom input{width:46px;padding:5px 6px;border-radius:9px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.94);color:#0f172a;font-size:12.5px;font-weight:800;text-align:center;font-variant-numeric:tabular-nums}
      .kf-comp-apply{margin-left:auto;border:0;border-radius:9px;padding:5px 9px;background:#fff;color:var(--fc-rail-on-ink,#f0613d);font-size:11.5px;font-weight:800;cursor:pointer}
      .kf-comp-note{margin:0;font-size:11px;line-height:1.35;color:rgba(255,255,255,.88)}
      @keyframes kfCompPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.02)}}
    `;
    document.head.appendChild(st);
  }

  function getActiveCardSignature() {
    const ratingBtn = document.querySelector('#td-study-root [data-rating="1"]');
    if (!ratingBtn || ratingBtn.disabled) return '';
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
    badge.textContent = !cfg.enabled ? formatClock(cfg.durationSec) : !activeSig ? 'Tạm nghỉ' : remSec <= 0 ? 'Hết giờ!' : formatClock(remSec);

    if (bar && fill) {
      bar.hidden = !cfg.enabled;
      bar.classList.toggle('is-warn', isWarn);
      bar.classList.toggle('is-danger', isDanger);
      fill.style.width = (activeSig ? pct : 100).toFixed(1) + '%';
    }
    if (gear) gear.setAttribute('aria-expanded', String(cfg.panelOpen));
    if (panel) panel.hidden = !cfg.panelOpen;
    wrap.querySelectorAll('.kf-comp-preset').forEach(b => b.classList.toggle('is-active', Number(b.dataset.kfCompPreset) === cfg.durationSec));
    if (minIn && document.activeElement !== minIn) minIn.value = String(Math.floor(cfg.durationSec / 60));
    if (secIn && document.activeElement !== secIn) secIn.value = String(cfg.durationSec % 60);
    if (note) note.textContent = cfg.enabled ? `Mỗi thẻ ${formatClock(cfg.durationSec)} · Hết giờ tự chấm Quên và sang thẻ mới.` : 'Bật để giới hạn thời gian mỗi thẻ (30s–2p hoặc tự chỉnh phút/giây).';
  }

  function handleTimeout(sig) {
    if (timedOutSig === sig) return;
    timedOutSig = sig;
    syncUI();
    const forgotBtn = document.querySelector('#td-study-root [data-rating="1"]');
    if (forgotBtn && !forgotBtn.disabled) forgotBtn.click();
  }

  function tick() {
    const now = Date.now(), dt = lastTickAt ? Math.min(1000, Math.max(0, now - lastTickAt)) : 0;
    lastTickAt = now;
    if (!cfg.enabled) return;
    const sig = getActiveCardSignature();
    if (!sig) { syncUI(); return; }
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
    wrap.innerHTML = `<div class="kf-comp-row"><button type="button" class="kf-comp-toggle" data-kf-comp-toggle aria-pressed="false" title="Bật/tắt Competitive Mode (đếm ngược mỗi thẻ)"><span class="kf-comp-label"><span aria-hidden="true">⚡</span><span>Competitive</span></span><span class="kf-comp-badge">01:00</span></button><button type="button" class="kf-comp-gear" data-kf-comp-gear aria-expanded="false" aria-label="Chỉnh thời gian Competitive Mode" title="Chỉnh phút / giây">⏱</button></div><div class="kf-comp-bar" hidden><i></i></div><div class="kf-comp-panel" hidden><div class="kf-comp-presets">${PRESETS.map(p => `<button type="button" class="kf-comp-preset" data-kf-comp-preset="${p.sec}">${p.label}</button>`).join('')}</div><div class="kf-comp-custom"><input type="number" min="0" max="10" step="1" data-kf-comp-min aria-label="Số phút" value="1"><span>p</span><input type="number" min="0" max="59" step="1" data-kf-comp-sec aria-label="Số giây" value="0"><span>s</span><button type="button" class="kf-comp-apply" data-kf-comp-apply>Đặt</button></div><p class="kf-comp-note"></p></div>`;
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
    if (a) { const wrap = a.closest('.kf-comp-wrap'); const m = Math.max(0, Math.min(10, parseInt(wrap?.querySelector('[data-kf-comp-min]')?.value, 10) || 0)); const s = Math.max(0, Math.min(59, parseInt(wrap?.querySelector('[data-kf-comp-sec]')?.value, 10) || 0)); setDuration(m * 60 + s); }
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
