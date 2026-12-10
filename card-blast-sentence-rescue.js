(() => {
  'use strict';

  if (typeof window === 'undefined' || location.pathname.startsWith('/admin')) return;
  const MODULE_VERSION = '20261116-refined-v8';
  let activeGameClose=null, mountSerial=0;
  if (window.KFCardBlastSentenceRescue?.version === MODULE_VERSION) return;

  // Dọn dẹp các khung kiểm tra tạm (#kf-audit-pre*) nếu còn sót từ bước rà soát trước
  for (const id of ['kf-audit-pre', 'kf-audit-pre2', 'kf-audit-pre3', 'kf-audit-pre4', 'kf-audit-pre5', 'kf-audit-panel']) {
    document.getElementById(id)?.remove();
  }

  // ===========================================================================
  // 1. CSS PHONG CÁCH PASTEL SÁNG DỊU & BỐ CỤC VỪA MÀN HÌNH (CÔ LẬP TRONG #kf-sr-root)
  // ===========================================================================
  const STYLE_ID = 'kf-sr-styles-v3';
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #kf-audit-pre,#kf-audit-pre2,#kf-audit-pre3,#kf-audit-pre4,#kf-audit-pre5,#kf-audit-panel{display:none!important}
      #kf-sr-root, #kf-sr-root * {
        box-sizing: border-box;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }
      #kf-sr-root[data-sr-theme="mint"] {
        --sr-bg-frame: #f5fbf8;
        --sr-bg-stage: #dff0e8;
        --sr-bg-card: #fcfffe;
        --sr-bg-dock: #eaf6f0;
        --sr-bg-input: #ffffff;
        --sr-border-soft: #b8decc;
        --sr-border-strong: #68b892;
        --sr-text-main: #163628;
        --sr-text-muted: #466b5a;
        --sr-accent: #267d5b;
        --sr-accent-hover: #1d6347;
        --sr-accent-soft: #cdebe0;
        --sr-badge: #b5e3ce;
        --sr-hl-bg: #fef3c7;
        --sr-hl-text: #92400e;
      }
      #kf-sr-root[data-sr-theme="sky"] {
        --sr-bg-frame: #f6faff;
        --sr-bg-stage: #dcebf8;
        --sr-bg-card: #fcfeff;
        --sr-bg-dock: #eaf3fc;
        --sr-bg-input: #ffffff;
        --sr-border-soft: #b6d3ee;
        --sr-border-strong: #6ba4d9;
        --sr-text-main: #163048;
        --sr-text-muted: #466582;
        --sr-accent: #2668a3;
        --sr-accent-hover: #1c5080;
        --sr-accent-soft: #d0e5f8;
        --sr-badge: #bcdaf6;
        --sr-hl-bg: #fef08a;
        --sr-hl-text: #78350f;
      }
      #kf-sr-root[data-sr-theme="lavender"] {
        --sr-bg-frame: #faf8fe;
        --sr-bg-stage: #e4e0f5;
        --sr-bg-card: #fdfcff;
        --sr-bg-dock: #f0edfa;
        --sr-bg-input: #ffffff;
        --sr-border-soft: #c5bde6;
        --sr-border-strong: #9384cf;
        --sr-text-main: #251e40;
        --sr-text-muted: #574e78;
        --sr-accent: #5b49a0;
        --sr-accent-hover: #483884;
        --sr-accent-soft: #ddd7f3;
        --sr-badge: #cdc4ee;
        --sr-hl-bg: #fef3c7;
        --sr-hl-text: #92400e;
      }
      #kf-sr-root[data-sr-theme="peach"] {
        --sr-bg-frame: #fff8f5;
        --sr-bg-stage: #f7e2d9;
        --sr-bg-card: #fffdfb;
        --sr-bg-dock: #faece6;
        --sr-bg-input: #ffffff;
        --sr-border-soft: #ecc1b0;
        --sr-border-strong: #da8f73;
        --sr-text-main: #3d2219;
        --sr-text-muted: #744d40;
        --sr-accent: #bd593a;
        --sr-accent-hover: #9e462b;
        --sr-accent-soft: #f8d9ce;
        --sr-badge: #f3c5b5;
        --sr-hl-bg: #fef08a;
        --sr-hl-text: #854d0e;
      }

      #kf-sr-root {
        width: 100%;
        max-width: 920px;
        margin: 8px auto;
        color: var(--sr-text-main);
        user-select: none;
      }
      .kf-sr-shell {
        background-color: var(--sr-bg-frame);
        border: 2px solid var(--sr-border-soft);
        border-radius: 18px;
        box-shadow: 0 10px 26px -10px rgba(22, 54, 40, 0.14);
        overflow: hidden;
      }
      .kf-sr-header {
        padding: 8px 12px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        background-color: var(--sr-bg-frame);
      }
      .kf-sr-stage {
        background-color: var(--sr-bg-stage);
        border-top: 1.5px solid var(--sr-border-soft);
        border-bottom: 1.5px solid var(--sr-border-soft);
        position: relative;
        height: 245px;
        overflow: hidden;
      }
      .kf-sr-subbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 4px 12px;
        font-size: 11px;
        font-weight: 600;
        color: var(--sr-text-muted);
        background-color: rgba(255, 255, 255, 0.48);
        border-bottom: 1px solid var(--sr-border-soft);
      }
      .kf-sr-card {
        background-color: var(--sr-bg-card);
        border: 2px solid var(--sr-border-strong);
        border-radius: 14px;
        box-shadow: 0 6px 18px -6px rgba(22, 54, 40, 0.12);
        padding: 10px 14px;
        position: absolute;
        left: 50%;
        top: 0;
        width: min(95%, 780px);
        will-change: transform;
        transform: translate3d(-50%, 6px, 0);
        transition: border-color 0.15s ease, background-color 0.15s ease;
      }
      .kf-sr-card.is-rescued {
        border-color: #16a34a;
        background-color: #f0fdf4;
      }
      .kf-sr-card.is-missed {
        border-color: #dc2626;
        background-color: #fef2f2;
      }
      .kf-sr-sentence {
        font-size: clamp(0.92rem, 1.35vw, 1.06rem);
        line-height: 1.48;
        color: #1e293b;
        font-weight: 500;
        word-break: break-word;
        overflow-wrap: anywhere;
        user-select: text;
      }
      .kf-sr-blank {
        display: inline-block;
        background-color: var(--sr-accent-soft);
        color: var(--sr-accent);
        border-bottom: 2px solid var(--sr-border-strong);
        border-radius: 6px;
        padding: 0 8px;
        margin: 0 2px;
        font-weight: 700;
      }
      .kf-sr-hl {
        display: inline-block;
        background-color: var(--sr-hl-bg);
        color: var(--sr-hl-text);
        border: 1px solid #f59e0b;
        border-radius: 6px;
        padding: 0 8px;
        margin: 0 2px;
        font-weight: 800;
      }
      .kf-sr-dock {
        background-color: var(--sr-bg-dock);
        padding: 10px 12px;
      }
      .kf-sr-input {
        width: 100%;
        padding: 8px 12px;
        border-radius: 12px;
        border: 2px solid var(--sr-border-strong);
        background-color: var(--sr-bg-input);
        color: var(--sr-text-main);
        font-size: 14px;
        font-weight: 500;
        outline: none;
      }
      .kf-sr-btn-primary {
        background-color: var(--sr-accent);
        color: #ffffff;
        border: none;
        border-radius: 11px;
        padding: 7px 13px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
      }
      .kf-sr-btn-primary:hover:not(:disabled) {
        background-color: var(--sr-accent-hover);
      }
      .kf-sr-btn-soft {
        background-color: var(--sr-accent-soft);
        color: var(--sr-text-main);
        border: 1px solid var(--sr-border-soft);
        border-radius: 11px;
        padding: 7px 11px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
      }
      .kf-sr-btn-soft:hover:not(:disabled) {
        filter: brightness(0.96);
      }
      .kf-sr-floor {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 4px;
        background: repeating-linear-gradient(90deg, #f87171 0px, #f87171 12px, transparent 12px, transparent 22px);
        opacity: 0.6;
        pointer-events: none;
      }
      .kf-sr-overlay {
        position: absolute;
        inset: 0;
        background: rgba(15, 23, 42, 0.35);
        backdrop-filter: blur(1.5px);
        z-index: 25;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 12px;
      }
      .kf-sr-modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.42);
        backdrop-filter: blur(1.5px);
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 12px;
      }
      .kf-sr-hidden {
        display: none !important;
      }
      @keyframes kfSrShake {
        0%, 100% { transform: translateX(0); }
        25% { transform: translateX(-5px); }
        75% { transform: translateX(5px); }
      }
      .kf-sr-shake {
        animation: kfSrShake 0.22s ease-in-out;
        border-color: #ef4444 !important;
        background-color: #fef2f2 !important;
      }
      .kf-sr-mode-launcher-card {
        cursor: pointer;
        transition: transform 0.15s ease, box-shadow 0.15s ease;
      }
      .kf-sr-mode-launcher-card:hover {
        transform: translateY(-2px);
      }
    `;
    style.textContent += "/* Quiet pastel playing surface. All rules are isolated to this game. */\n#kf-sr-root{position:fixed!important;inset:12px!important;z-index:9990!important;width:auto!important;max-width:none!important;height:calc(100dvh - 24px)!important;margin:0!important;border-radius:28px;background:var(--sr-bg-frame);box-shadow:0 0 0 20px #182c3c55,0 24px 100px #143f4420;overflow:hidden;color:var(--sr-text-main);font-size:15px}\n#kf-sr-root,#kf-sr-root *{font-family:'Be Vietnam Pro','Inter',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif!important;box-sizing:border-box;letter-spacing:-.015em}\n#kf-sr-root>.kf-sr-shell{height:100%;display:grid;grid-template-rows:auto minmax(0,1fr) auto;border:1px solid var(--sr-border-soft);border-radius:28px;box-shadow:none}\n#kf-sr-root>.kf-sr-shell>.kf-sr-header{min-height:78px;padding:16px 24px;gap:12px;background:var(--sr-bg-frame)}\n#kf-sr-root button{font-size:13px!important;font-weight:650!important;padding:10px 14px!important;border-radius:12px!important;line-height:1.4;transition:background .15s,box-shadow .15s}\n#kf-sr-root button:focus-visible,#kf-sr-root select:focus-visible{outline:3px solid var(--sr-border-strong);outline-offset:3px}\n#kf-sr-root .kf-sr-header>div:first-child>span:nth-child(2){font-size:15px!important;padding:8px 14px!important;border-radius:12px!important;letter-spacing:-.035em}\n#kf-sr-root .kf-sr-header>div:first-child>span{font-size:13px!important}\n#kf-sr-root .kf-sr-stage{height:auto!important;min-height:0;background:radial-gradient(ellipse at 12% 10%,#ffffff75,transparent 52%),linear-gradient(145deg,var(--sr-bg-stage),var(--sr-accent-soft));border:0;overflow:hidden}\n#kf-sr-root .kf-sr-subbar{position:absolute;top:0;left:0;right:0;z-index:2;padding:12px 25px;font-size:12px;border:0;background:transparent}\n#kf-sr-root .kf-sr-subbar>span:last-child{display:none}\n#kf-sr-root .kf-sr-card{width:min(1040px,calc(100% - 64px));padding:24px 28px;border:1px solid var(--sr-border-strong);border-radius:22px;box-shadow:0 16px 40px -15px #244b4f35;background:var(--sr-bg-card);max-height:calc(100% - 86px);overflow:auto;scrollbar-width:thin}\n#kf-sr-root .kf-sr-card>div:first-child{padding-bottom:14px!important;margin-bottom:17px!important;border-bottom:1px solid var(--sr-border-soft)!important}\n#kf-sr-root #kf-sr-topic,#kf-sr-root #kf-sr-pos{font-size:11px!important;padding:5px 9px!important;border-radius:7px!important;font-weight:600!important}\n#kf-sr-root #kf-sr-meaning{font-size:14px!important;font-weight:600!important;color:var(--sr-text-main)!important}\n#kf-sr-root .kf-sr-sentence{font-size:clamp(18px,1.65vw,23px)!important;line-height:1.8!important;font-weight:500!important;letter-spacing:-.025em!important;color:var(--sr-text-main)}\n#kf-sr-root .kf-sr-blank{padding:2px 10px;border:1px dashed var(--sr-border-strong);border-radius:9px;font-size:.9em;line-height:1.55;white-space:normal;max-width:100%;font-weight:650}\n#kf-sr-root .kf-sr-hl{background:var(--sr-accent-soft);border:1px solid var(--sr-border-strong);color:var(--sr-text-main);border-radius:9px;padding:1px 8px}\n#kf-sr-root .kf-sr-dock{padding:20px max(24px,calc((100% - 1080px)/2));background:var(--sr-bg-frame);border-top:1px solid var(--sr-border-soft)}\n#kf-sr-root #kf-sr-form{gap:10px!important}\n#kf-sr-root #kf-sr-input{min-height:54px;padding:14px 18px;font-size:17px;font-weight:500;border:1.5px solid var(--sr-border-soft);border-radius:15px;box-shadow:0 3px 12px #2c585508}\n#kf-sr-root #kf-sr-input:focus{border-color:var(--sr-accent);box-shadow:0 0 0 3px var(--sr-accent-soft)}\n#kf-sr-root #kf-sr-form>div:nth-child(2){gap:8px!important}\n#kf-sr-root #kf-sr-input-status{font-size:12px!important;color:var(--sr-text-muted)}\n#kf-sr-root .kf-sr-floor{height:3px;opacity:.3;background:var(--sr-border-strong)}\n#kf-sr-root>.kf-sr-shell~details{display:none}\n#kf-sr-root .kf-sr-overlay{background:#eef8f2b8;backdrop-filter:blur(8px);z-index:5}\n#kf-sr-root .kf-sr-overlay>.kf-sr-shell{padding:28px!important;border:1px solid var(--sr-border-soft);border-radius:24px;box-shadow:0 16px 60px #234b4320}\n#kf-sr-root .kf-sr-modal-backdrop{position:absolute;inset:0;z-index:30;background:#23434835;backdrop-filter:blur(7px);padding:24px}\n#kf-sr-root #kf-sr-settings-modal>.kf-sr-shell{background:var(--sr-bg-frame);padding:26px!important;max-width:580px!important;max-height:100%!important;border-radius:24px;border:1px solid var(--sr-border-soft);box-shadow:0 24px 90px #243f4429;overflow:auto}\n#kf-sr-root #kf-sr-settings-modal h3{font-size:19px!important;letter-spacing:-.04em}\n#kf-sr-root #kf-sr-settings-modal>.kf-sr-shell>div:nth-child(2){gap:18px!important;font-size:13px!important}\n#kf-sr-root #kf-sr-settings-modal select{font:inherit;color:var(--sr-text-main);min-height:38px;border-radius:10px;border:1px solid var(--sr-border-soft);padding:7px 10px;background:white;max-width:100%}\n#kf-sr-root #kf-sr-settings-modal [style*=\"font-weight:700\"]{font-weight:600!important}\n#kf-sr-root .sr-source-label{display:flex;align-items:center;justify-content:space-between;gap:15px;font-size:14px;font-weight:600}\n#kf-sr-root .sr-coverage{font-size:12px;color:var(--sr-text-muted);margin:7px 0 20px}\n#kf-sr-root #kf-sr-btn-infinite{display:none}\n#kf-sr-root #kf-sr-settings-modal>div>div:nth-child(2)>div:nth-child(3){grid-template-columns:1fr!important}\n#kf-sr-root #kf-sr-btn-open-native-voice{font-size:12px!important}\n#kf-sr-root #kf-sr-pause-overlay h3,#kf-sr-root #kf-sr-end-title{font-size:22px!important;letter-spacing:-.045em}\n#kf-sr-root #kf-sr-feedback-text{font-size:13px!important;font-weight:600!important}\n#kf-sr-root #kf-sr-btn-save-settings{font-size:12px!important}\n#kf-sr-root .kf-sr-diff-btn{white-space:normal;min-height:58px}\n@media(max-width:800px){#kf-sr-root{inset:0!important;height:100dvh!important;border-radius:0}#kf-sr-root>.kf-sr-shell{border-radius:0}#kf-sr-root>.kf-sr-shell>.kf-sr-header{padding:10px 14px;min-height:0}#kf-sr-root .kf-sr-dock{padding:12px 14px max(12px,env(safe-area-inset-bottom))}#kf-sr-root .kf-sr-card{width:calc(100% - 28px);padding:16px 18px}#kf-sr-root .kf-sr-sentence{font-size:18px!important;line-height:1.65!important}#kf-sr-root .kf-sr-subbar{padding:10px 15px;font-size:11px}#kf-sr-root #kf-sr-mode-hint{max-width:100%}#kf-sr-root button{padding:9px 11px!important;font-size:12px!important}#kf-sr-root .kf-sr-modal-backdrop{padding:12px}#kf-sr-root #kf-sr-settings-modal>.kf-sr-shell{padding:18px!important}#kf-sr-root #kf-sr-form>div:first-child{min-width:100%!important}#kf-sr-root .kf-sr-header>div:first-child>span:nth-child(2){display:none}}\n@media(prefers-reduced-motion:reduce){#kf-sr-root *{transition:none!important;animation:none!important}}\n";
    style.textContent += "\n/* Compact CardBlast-style chooser and settings. */\n.kf-sr-native-hidden{display:none!important}\n#kf-sr-root{position:relative!important;inset:auto!important;z-index:2!important;width:100%!important;height:clamp(680px,80svh,820px)!important;min-width:0!important;margin:0!important;border-radius:24px!important;box-shadow:0 8px 28px #28445310!important;grid-column:1;grid-row:1}\n#kf-sr-root.sr-is-fullscreen{position:fixed!important;inset:12px!important;width:auto!important;height:calc(100dvh - 24px)!important;z-index:9990!important}\n#kf-sr-root>.kf-sr-shell{border-radius:24px!important}\n#kf-sr-root>.kf-sr-shell>.kf-sr-header{padding:12px 18px;min-height:66px}\n#kf-sr-root .kf-sr-header{flex-wrap:wrap}\n#kf-sr-root .kf-sr-header>div{flex-wrap:wrap}\n#kf-sr-root .kf-sr-header button{padding:8px 11px!important;font-size:12px!important}\n#kf-sr-root .kf-sr-modal-backdrop{padding:16px;background:#24445730;backdrop-filter:blur(3px)}\n#kf-sr-root #kf-sr-settings-modal>.sr-settings-panel{max-width:680px!important;padding:24px!important;background:linear-gradient(155deg,#f3faf8,#e9f2fa)!important;border:1px solid #c1d9df;box-shadow:0 18px 60px #213e5726;max-height:100%!important;border-radius:22px}\n#kf-sr-root .sr-eyebrow{display:block;font-size:10px;font-weight:750;letter-spacing:.14em;color:#56817e}\n#kf-sr-root #kf-sr-settings-modal h3{font-size:23px!important;color:#203e50;letter-spacing:-.035em}\n#kf-sr-root .sr-settings-body{display:grid!important;grid-template-columns:minmax(0,1fr) 180px;gap:18px!important;font-size:13px}\n#kf-sr-root .sr-settings-main{grid-column:1/-1}\n#kf-sr-root .sr-source-label{font-size:12px;color:#516e7e}\n#kf-sr-root #kf-sr-source{max-width:240px;background:#ffffffb3;border-color:#c4d9e1}\n#kf-sr-root .sr-coverage{font-size:11px;margin:6px 0 16px;color:#6b8491}\n#kf-sr-root .kf-sr-diff-btn{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-height:99px;text-align:left;padding:14px!important;background:#ffffff91!important;border:1.5px solid #c7dce4!important;color:#345369!important;border-radius:14px!important;box-shadow:none}\n#kf-sr-root .kf-sr-diff-btn b{font-size:16px;font-weight:700}\n#kf-sr-root .kf-sr-diff-btn small{font-size:11px;color:#5c7b88;font-weight:500}\n#kf-sr-root .kf-sr-diff-btn .sr-diff-preview{font-size:11px;font-weight:600;letter-spacing:.04em;color:#6a8a94}\n#kf-sr-root .kf-sr-diff-btn[aria-pressed=true]{background:#d7eee6!important;border-color:#4d9e88!important;box-shadow:0 0 0 2px #4d9e8814}\n#kf-sr-root .kf-sr-diff-btn[aria-pressed=true] b{color:#206953}\n#kf-sr-root .sr-speed-setting,#kf-sr-root .sr-lives-setting{padding:14px;border:1px solid #c7dce4;border-radius:14px;background:#ffffff85;min-width:0;display:block!important}\n#kf-sr-root .sr-lives-setting>div:last-child{display:none!important}\n#kf-sr-root #kf-sr-set-speed{accent-color:#388f7c;height:20px;margin:7px 0 0}\n#kf-sr-root .sr-range-labels{display:flex;justify-content:space-between;font-size:10px;color:#78919e}\n#kf-sr-root #kf-sr-lives-select{margin-top:7px;min-height:37px;font-size:12px}\n#kf-sr-root .sr-voice-setting{grid-column:1/-1;padding:14px 16px;border:1px solid #c7dce4;border-radius:14px;background:#ffffff80;display:flex;flex-direction:column;gap:9px}\n#kf-sr-root .sr-voice-setting>div:first-child>span{font-size:13px;color:#345369}\n#kf-sr-root .sr-voice-setting button{background:#e0edf1;color:#365b6d;border:1px solid #c4dbe3;padding:7px 11px!important;font-size:12px!important}\n#kf-sr-root .sr-voice-setting label{font-size:12px;color:#516e7e}\n#kf-sr-root .sr-voice-setting input{accent-color:#388f7c;width:15px;height:15px}\n#kf-sr-root .sr-settings-footer{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid #c7dce4;padding-top:16px;margin-top:18px}\n#kf-sr-root #kf-sr-btn-restart{flex:1;background:#308775;color:#fff;border:1px solid #308775;padding:12px 20px!important;font-size:14px!important;border-radius:12px!important}\n#kf-sr-root #kf-sr-btn-save-settings{background:transparent;color:#4b6c7b;border:1px solid #bdD4de;padding:12px 16px!important}\n#kf-sr-root #kf-sr-btn-close-settings{background:transparent;border:0;color:#6d8791;padding:7px 10px!important}\n#kf-sr-mode-card{font-family:inherit!important}\n#kf-sr-mode-card .sr-mode-visual{background:linear-gradient(150deg,#d5eee5,#d9eaf8);color:#2b7562;position:relative;display:flex;align-items:center;justify-content:center}\n#kf-sr-mode-card .sr-mini-sentence{display:block;width:155px;transform:rotate(-5deg);background:#f7fffc;padding:13px 12px;border:1px solid #9ecabf;border-radius:12px;box-shadow:6px 7px 0 #b8ddd44d;font-size:13px;line-height:1.6;font-weight:600;text-align:left;color:#3f6671}\n#kf-sr-mode-card .sr-mini-sentence em{font-style:normal;color:#26775e;background:#d4eee1;border-bottom:2px solid #66af93;padding:1px 3px;white-space:nowrap}\n#kf-sr-mode-card .sr-mode-visual>i{position:absolute;right:10px;bottom:10px;font-size:10px!important;white-space:nowrap;letter-spacing:.04em}#kf-sr-mode-card>p{max-width:28ch;margin-inline:auto}\n@media(max-width:700px){#kf-sr-root{height:740px!important}#kf-sr-root.sr-is-fullscreen{inset:0!important;height:100dvh!important}#kf-sr-root .sr-settings-body{grid-template-columns:minmax(0,1fr) 140px;gap:12px!important}#kf-sr-root #kf-sr-settings-modal>.sr-settings-panel{padding:18px!important}#kf-sr-root .kf-sr-diff-btn{padding:10px!important;min-height:100px}#kf-sr-root .sr-diff-preview{font-size:9px!important}#kf-sr-root .sr-source-label{flex-wrap:wrap;gap:7px}#kf-sr-root .sr-settings-footer{flex-wrap:wrap}#kf-sr-root .sr-speed-setting,#kf-sr-root .sr-lives-setting{padding:10px}}\n@media(max-width:420px){#kf-sr-root .sr-settings-body{grid-template-columns:1fr}#kf-sr-root .sr-settings-main,#kf-sr-root .sr-voice-setting{grid-column:1}#kf-sr-root .kf-sr-diff-btn small{font-size:10px}}\n";
    document.head.appendChild(style);
  }

  // ===========================================================================
  // 2. XỬ LÝ NGÔN NGỮ: TÌM CỤM MỤC TIÊU (CÓ BIẾN THỂ HỢP LỆ & RANH GIỚI TỪ \b)
  // ===========================================================================
  const IRREGULAR_VERBS = {
    be: ['be', 'am', 'is', 'are', 'was', 'were', 'been', 'being'],
    have: ['have', 'has', 'had', 'having'],
    do: ['do', 'does', 'did', 'done', 'doing'],
    go: ['go', 'goes', 'went', 'gone', 'going'],
    make: ['make', 'makes', 'made', 'making'],
    take: ['take', 'takes', 'took', 'taken', 'taking'],
    get: ['get', 'gets', 'got', 'gotten', 'getting'],
    give: ['give', 'gives', 'gave', 'given', 'giving'],
    keep: ['keep', 'keeps', 'kept', 'keeping'],
    break: ['break', 'breaks', 'broke', 'broken', 'breaking'],
    cost: ['cost', 'costs', 'costing'],
    cut: ['cut', 'cuts', 'cutting'],
    hit: ['hit', 'hits', 'hitting'],
    put: ['put', 'puts', 'putting'],
    set: ['set', 'sets', 'setting'],
    run: ['run', 'runs', 'ran', 'running'],
    come: ['come', 'comes', 'came', 'coming'],
    see: ['see', 'sees', 'saw', 'seen', 'seeing'],
    speak: ['speak', 'speaks', 'spoke', 'spoken', 'speaking'],
    say: ['say', 'says', 'said', 'saying'],
    think: ['think', 'thinks', 'thought', 'thinking'],
    know: ['know', 'knows', 'knew', 'known', 'knowing'],
    stand: ['stand', 'stands', 'stood', 'standing'],
    hold: ['hold', 'holds', 'held', 'holding'],
    bring: ['bring', 'brings', 'brought', 'bringing'],
    buy: ['buy', 'buys', 'bought', 'buying'],
    catch: ['catch', 'catches', 'caught', 'catching'],
    feel: ['feel', 'feels', 'felt', 'feeling'],
    find: ['find', 'finds', 'found', 'finding'],
    leave: ['leave', 'leaves', 'left', 'leaving'],
    lose: ['lose', 'loses', 'lost', 'losing'],
    pay: ['pay', 'pays', 'paid', 'paying'],
    read: ['read', 'reads', 'reading'],
    sell: ['sell', 'sells', 'sold', 'selling'],
    send: ['send', 'sends', 'sent', 'sending'],
    sit: ['sit', 'sits', 'sat', 'sitting'],
    spend: ['spend', 'spends', 'spent', 'spending'],
    tell: ['tell', 'tells', 'told', 'telling'],
    throw: ['throw', 'throws', 'threw', 'thrown', 'throwing'],
    wear: ['wear', 'wears', 'wore', 'worn', 'wearing'],
    win: ['win', 'wins', 'won', 'winning'],
    write: ['write', 'writes', 'wrote', 'written', 'writing'],
    burn: ['burn', 'burns', 'burned', 'burnt', 'burning'],
    bite: ['bite', 'bites', 'bit', 'bitten', 'biting'],
    blow: ['blow', 'blows', 'blew', 'blown', 'blowing'],
    draw: ['draw', 'draws', 'drew', 'drawn', 'drawing'],
    drive: ['drive', 'drives', 'drove', 'driven', 'driving'],
    eat: ['eat', 'eats', 'ate', 'eaten', 'eating'],
    fall: ['fall', 'falls', 'fell', 'fallen', 'falling'],
    fly: ['fly', 'flies', 'flew', 'flown', 'flying'],
    grow: ['grow', 'grows', 'grew', 'grown', 'growing'],
    lead: ['lead', 'leads', 'led', 'leading'],
    meet: ['meet', 'meets', 'met', 'meeting'],
    ride: ['ride', 'rides', 'rode', 'ridden', 'riding'],
    rise: ['rise', 'rises', 'rose', 'risen', 'rising']
  };

  function escapeRegex(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function buildWordInflectionPattern(word, isFirstToken) {
    const clean = word.toLowerCase().replace(/[’‘`]/g, "'");
    if (clean === "one's" || clean === 'your' || clean === 'my' || clean === 'his' || clean === 'her' || clean === 'their') {
      return "(?:one['’]s|my|your|his|her|its|our|their|[a-z]+['’]s)";
    }
    if (clean === 'oneself' || clean === 'yourself') {
      return '(?:oneself|myself|yourself|himself|herself|ourselves|themselves)';
    }
    if (clean === 'somebody' || clean === 'someone' || clean === 'sb') {
      return '(?:somebody|someone|people|a person|[a-z]+)';
    }
    if (clean === 'something' || clean === 'sth') {
      return '(?:something|[a-z]+)';
    }
    if (clean.includes("'")) {
      const base = clean.replace(/'s$/, '');
      return `${escapeRegex(base)}(?:['’]s|s['’])?`;
    }
    if (IRREGULAR_VERBS[clean]) {
      return `(?:${IRREGULAR_VERBS[clean].map(escapeRegex).join('|')})`;
    }
    if (isFirstToken && clean.length >= 4 && /^[a-z]+$/.test(clean)) {
      const forms = new Set([clean, `${clean}s`, `${clean}es`, `${clean}d`, `${clean}ed`, `${clean}ing`]);
      if (clean.endsWith('e')) {
        const stem = clean.slice(0, -1);
        forms.add(`${stem}ing`);
        forms.add(`${stem}ed`);
      } else if (clean.endsWith('y') && !/[aeiou]y$/.test(clean)) {
        const stem = clean.slice(0, -1);
        forms.add(`${stem}ies`);
        forms.add(`${stem}ied`);
      }
      return `(?:${[...forms].map(escapeRegex).join('|')})`;
    }
    return escapeRegex(word).replace(/['’]/g, "['’]");
  }

  function locateTargetInExample(term, exampleText) {
    const rawTerm = String(term ?? '').trim();
    const rawExample = String(exampleText ?? '');
    if (!rawTerm || !rawExample) {
      return { ok: false, reason: 'Thiếu cụm từ hoặc câu ví dụ trống.' };
    }
    const direct=new RegExp('(?<![A-Za-z0-9])('+escapeRegex(rawTerm).replace(/[’‘']/g,"['’‘]").replace(/\s+/g,'\\s+')+')(?![A-Za-z0-9])','i').exec(rawExample);
    if(direct)return {ok:true,matchedText:direct[1],startIndex:direct.index,endIndex:direct.index+direct[1].length,beforeText:rawExample.slice(0,direct.index),afterText:rawExample.slice(direct.index+direct[1].length)};
    const tokens = rawTerm.split(/\s+/).filter(Boolean);
    if (!tokens.length) {
      return { ok: false, reason: 'Cụm từ không hợp lệ.' };
    }
    const patternParts = tokens.map((tok, idx) =>
      buildWordInflectionPattern(tok, idx === 0)
    );
    const fullRegex = new RegExp(`\\b(${patternParts.join('\\s+')})\\b`, 'i');
    const match = rawExample.match(fullRegex);
    if (!match || typeof match.index !== 'number') {
      return {
        ok: false,
        reason: `Không tìm thấy nguyên cụm "${rawTerm}" theo ranh giới từ độc lập trong câu example.`
      };
    }
    const matchedText = match[1];
    const startIndex = match.index;
    const endIndex = startIndex + matchedText.length;
    return {
      ok: true,
      matchedText,
      startIndex,
      endIndex,
      beforeText: rawExample.slice(0, startIndex),
      afterText: rawExample.slice(endIndex)
    };
  }

  function normalizeQuotesAndSpaces(str) {
    return String(str ?? '')
      .replace(/[’‘`]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function stripMinorPunctuation(str) {
    return normalizeQuotesAndSpaces(str)
      .replace(/[.,;!?—–\-:()"]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function gradeUserSubmission(userInput, item, difficulty) {
    const cleanInput = normalizeQuotesAndSpaces(userInput);
    if (!cleanInput) {
      return { ok: false, reason: 'Ô nhập đang trống.' };
    }
    if (difficulty === 'hard') {
      const expectedTokens = stripMinorPunctuation(item.example).split(' ').filter(Boolean);
      const actualTokens = stripMinorPunctuation(cleanInput).split(' ').filter(Boolean);
      if (actualTokens.length < expectedTokens.length) {
        return {
          ok: false,
          reason: `Còn thiếu từ (${actualTokens.length}/${expectedTokens.length} từ). Không được bỏ sót từ nội dung.`
        };
      }
      if (actualTokens.length > expectedTokens.length) {
        return {
          ok: false,
          reason: `Thừa từ (${actualTokens.length}/${expectedTokens.length} từ). Không tự đổi nội dung câu.`
        };
      }
      for (let i = 0; i < expectedTokens.length; i++) {
        if (actualTokens[i] !== expectedTokens[i]) {
          return {
            ok: false,
            reason: `Sai từ ở vị trí thứ ${i + 1}. Hãy kiểm tra lại hoặc bấm Hiện cả câu.`
          };
        }
      }
      return { ok: true, mode: 'full-sentence' };
    }

    const targetMatched = stripMinorPunctuation(item.matchedText);
    const targetTerm = stripMinorPunctuation(item.term);
    const candidate = stripMinorPunctuation(cleanInput);
    const candidateWords = candidate.split(' ').filter(Boolean);
    const expectedWords = targetMatched.split(' ').filter(Boolean);

    if (candidate === targetMatched) {
      return { ok: true, mode: 'target-phrase' };
    }
    if (candidateWords.length < expectedWords.length) {
      return {
        ok: false,
        reason: `Còn thiếu từ (${candidateWords.length}/${expectedWords.length} từ của cụm mục tiêu).`
      };
    }
    return {
      ok: false,
      reason: 'Chưa khớp cụm mục tiêu. Hãy thử lại hoặc bấm Hiện từ.'
    };
  }

  function renderPhraseSlots(text) {
    const words = stripMinorPunctuation(text).split(' ').filter(Boolean);
    return '<span class="sr-phrase-slots" aria-hidden="true">' + words.map(word =>
      '<span class="sr-word-slots">' + Array.from(word, () => '<span class="sr-letter-slot"></span>').join('') + '</span>'
    ).join('') + '</span>';
  }

  function phraseInputPreview(value, target) {
    const expected = stripMinorPunctuation(target).split(' ').filter(Boolean);
    const typed = stripMinorPunctuation(value).split(' ').filter(Boolean);
    const words = expected.map((word, i) => {
      const inputWord = Array.from(typed[i] || '');
      return Array.from(word, (letter, j) => ({character: inputWord[j] || '', wrong: !!inputWord[j] && inputWord[j] !== letter}));
    });
    const wrong = typed.length > expected.length || typed.some((word, i) => {
      const targetWord = expected[i] || '';
      return !targetWord.startsWith(word) || (i < typed.length - 1 && word !== targetWord);
    });
    return {words, wrong};
  }

  function computeFallDurationMs(item, difficulty, speedMultiplier) {
    const exampleChars = item.example.length;
    const targetChars = item.matchedText.length;
    let baseSeconds = 11.0 + exampleChars * 0.07 + targetChars * 0.16;
    if (difficulty === 'hard') {
      baseSeconds = 14.0 + exampleChars * 0.115;
    }
    const clampedBase = Math.min(difficulty==='hard'?150:60, Math.max(12.0, baseSeconds));
    const adjustedSeconds = clampedBase / Math.max(0.4, speedMultiplier);
    return Math.round(adjustedSeconds * 1000);
  }

  function computeHardPreviewDurationMs(item) {
    const words = item.example.trim().split(/\s+/).length;
    return Math.min(10000, Math.max(2500, words * 210));
  }

  function computeHintDurationMs(item, hintType) {
    const textLen = hintType === 'sentence' ? item.example.length : item.matchedText.length;
    return Math.min(4000, Math.max(1000, Math.round(950 + textLen * 24)));
  }

  // ===========================================================================
  // 3. NẠP DỮ LIỆU THẺ ĐANG HOẠT ĐỘNG TỪ TRANG WEB (TÔN TRỌNG THẺ ĐÃ GỘP/ẨN)
  // ===========================================================================
  let cachedSiteCards = null;

  async function loadActiveCardsFromSite(scope="active") {
    let selected=[];
    // 1. Ưu tiên lấy từ bộ bài đang nạp của KCardBlast.inspect().deck (nếu đã chọn bộ bài trong phiên)
    try {
      const inspected = window.KCardBlast?.inspect?.();
      if (inspected && Array.isArray(inspected.deck) && inspected.deck.length > 0) {
        selected=inspected.deck;
      }
    } catch (_) {}

    try{if(!selected.length&&typeof sessionCards!=='undefined'&&sessionCards.length)selected=sessionCards;else if(!selected.length&&typeof pool!=='undefined'&&Array.isArray(pool))selected=pool;}catch{}
    if(scope==='active'&&selected.length)return selected.filter(c=>c?.studyKind!=='grammar');
    // 2. Lấy từ /data.json (đã được window.KFForumFlashMerge tự động lọc thẻ phụ đã gộp)
    if (!cachedSiteCards) {
      try {
        const res = await fetch('/data.json');
        if (res.ok) {
          const data = await res.json();
          if (window.KFForumFlashMerge?.apply) {
            window.KFForumFlashMerge.apply(data);
          }
          cachedSiteCards = Array.isArray(data?.cards) ? data.cards : [];
        }
      } catch (_) {}
    }

    const rawList = cachedSiteCards || [];
    if(scope==='all')return rawList.filter(c=>c?.studyKind!=='grammar');
    const params = new URLSearchParams(location.search);
    const topicParam = params.get('topic') || 'all';
    const sourceParam = params.get('source') || 'all';

    return rawList.filter(c => {
      if (!c || c.studyKind === 'grammar') return false;
      if (sourceParam && sourceParam !== 'all') {
        const hasSource =
          c.sourceTopics?.[sourceParam] ||
          (Array.isArray(c.variants) && c.variants.some(v => v?.source === sourceParam));
        if (!hasSource) return false;
      }
      if (topicParam && topicParam !== 'all') {
        const inTopics =
          (Array.isArray(c.topics) && c.topics.includes(topicParam)) ||
          (Array.isArray(c.sourceTopics?.[sourceParam]) &&
            c.sourceTopics[sourceParam].includes(topicParam)) ||
          (Array.isArray(c.sourceTopics?.forumflash) &&
            c.sourceTopics.forumflash.includes(topicParam));
        if (!inTopics) return false;
      }
      return true;
    });
  }

  function preparePlayableDeck(rawCards) {
    const valid=[],skipped=[],seen=new Set();
    const archived=window.KFForumFlashMerge?.enabled!==false&&window.KFForumFlashMerge?.archived instanceof Map?new Set(window.KFForumFlashMerge.archived.keys()):new Set();
    for(const card of rawCards||[]){
      if(!card?.id||card.studyKind==='grammar'||card.hidden||card.archived||card.mergedInto||archived.has(card.id))continue;
      const variants=[...(card.variants||[])];if(card.example)variants.push({example:card.example,definition:card.definition});
      let count=0;
      for(const v of variants){
        const examples=[v.example,...(Array.isArray(v.examples)?v.examples.map(x=>typeof x==='string'?x:x?.example):[])].filter(x=>typeof x==='string'&&x.trim());
        for(const example of examples){
          const key=card.id+'|'+example;if(seen.has(key))continue;seen.add(key);count++;
          const match=locateTargetInExample(card.term,example);
          valid.push({id:card.id,key,term:card.term,definition:v.definition||card.definition||'',partOfSpeech:card.partOfSpeech||card.label||'Từ vựng',topic:card.topic||card.topics?.[0]||'KhangFlash',example,clozeReady:match.ok,matchedText:match.ok?match.matchedText:card.term,beforeText:match.ok?match.beforeText:example,afterText:match.ok?match.afterText:''});
        }
      }
      if(!count)skipped.push({id:card.id,term:card.term,reason:'Chưa có example.'});
    }
    return {valid,skipped};
  }

  async function prepareDeckSmooth(cards,onProgress){
    const valid=[],skipped=[],seen=new Set();
    for(let i=0;i<cards.length;i+=150){const batch=preparePlayableDeck(cards.slice(i,i+150));for(const item of batch.valid)if(!seen.has(item.key)){seen.add(item.key);valid.push(item);}skipped.push(...batch.skipped);onProgress?.(Math.min(i+150,cards.length),cards.length);if(cards.length>150)await new Promise(resolve=>setTimeout(resolve,0));}
    return {valid,skipped};
  }

  // ===========================================================================
  // 4. TÍCH HỢP BỘ CHỌN GIỌNG HIỆN CÓ CỦA WEBSITE (window.KVoice + speechSynthesis)
  // ===========================================================================
  const THEMES = [
    { id: 'mint', label: 'Mint' },
    { id: 'sky', label: 'Xanh trời' },
    { id: 'lavender', label: 'Lavender' },
    { id: 'peach', label: 'Đào' }
  ];

  const audioCache = new Map();
  let availableVoices = [];
  let selectedVoiceURI = '';
  let useSiteKVoice = true;
  let ttsRate = 1.0;
  let autoReadOnRescue = true;
  let activeSpeechToken = 0;
  let lastSpokenText = '';

  function getActiveVoiceSignature() {
    if (useSiteKVoice && window.KVoice) {
      const accent = typeof window.KVoice.accent === 'function' ? window.KVoice.accent() : 'uk';
      const kv = localStorage.getItem('khang-voice') || '';
      const piper = localStorage.getItem('kf_piper_selection_v1') || '';
      return `kvoice:${accent}:${kv}:${piper}:${ttsRate.toFixed(2)}`;
    }
    return `synth:${selectedVoiceURI || 'default'}:${ttsRate.toFixed(2)}`;
  }

  function makeAudioCacheKey(text) {
    return `${normalizeQuotesAndSpaces(text)}::${getActiveVoiceSignature()}`;
  }

  function cancelCurrentSpeech() {
    activeSpeechToken++;const status=document.getElementById('kf-sr-audio-state');if(status)status.textContent='';const root=document.getElementById('kf-sr-root');if(root?.dataset.srAudioStatus==='loading')root.dataset.srAudioStatus='cancelled';
    try {
      if (window.KVoice && typeof window.KVoice.stop === 'function') {
        window.KVoice.stop();
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  function preloadUpcomingAudio(queueSlice, statusEl) {
    const texts = [];
    for (const item of queueSlice.slice(0, 3)) {
      if (!item || !item.example) continue;
      const key = makeAudioCacheKey(item.example);
      if (!audioCache.has(key)) {
        if(audioCache.size>=12)audioCache.delete(audioCache.keys().next().value);
        audioCache.set(key, {
          text: item.example,
          sig: getActiveVoiceSignature(),
          rate: ttsRate,
          at: Date.now()
        });
      }
      texts.push(item.example);
    }
    if (useSiteKVoice && window.KVoice && typeof window.KVoice.prepare === 'function' && texts.length) {
      try {
        const region = typeof window.KVoice.accent === 'function' ? window.KVoice.accent() : undefined;
        window.KVoice.prepare(texts, region);
      } catch (_) {}
    }
    if (statusEl) {
      statusEl.textContent = `Đã yêu cầu tải trước ${texts.length} câu · phát bằng giọng đang chọn`;
    }
  }

  // ===========================================================================
  // 5. KHỞI TẠO GIAO DIỆN & LOGIC CHẾ ĐỘ "CỨU TỪ — NHỚ CÂU VÍ DỤ" TRONG #stage
  // ===========================================================================
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function mountSentenceRescueGame(stageContainer, onExitToPicker) {
    injectStyles();
    cancelCurrentSpeech();

    const ticket=++mountSerial;if(activeGameClose)activeGameClose();
    await window.KFExpandedBaseReady;
    const rawCards = await loadActiveCardsFromSite();if(ticket!==mountSerial)return;
    let deckPrep = await prepareDeckSmooth(rawCards);if(ticket!==mountSerial)return;

    // Khởi tạo khung DOM của chế độ chơi
    const wrapper = document.createElement('div');
    wrapper.id = 'kf-sr-root';wrapper.className='td-study-board';wrapper.dataset.srVersion=MODULE_VERSION;
    wrapper.setAttribute('data-sr-theme', 'mint');
    wrapper.innerHTML = `
      <div class="kf-sr-shell">
        <!-- 1. Thanh chính thu gọn (Chỉ giữ: Tiến độ, Mạng, Tạm dừng, Màu, Cài đặt + nút Đổi cách chơi) -->
        <header class="kf-sr-header">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;font-size:12px;">
            <button id="kf-sr-btn-back" type="button" class="kf-sr-btn-soft" style="padding:5px 10px;">
              ← Đổi cách chơi
            </button>
            <span style="padding:4px 10px;border-radius:8px;font-weight:800;background:var(--sr-badge);color:var(--sr-text-main);">
              Cứu từ · Nhớ câu
            </span>
            <span style="font-weight:600;">
              Tiến độ: <strong id="kf-sr-rescued" style="color:#15803d;">0</strong>/<span id="kf-sr-total">${deckPrep.valid.length}</span>
              <span style="font-size:11px;color:var(--sr-text-muted);">(Còn <strong id="kf-sr-queue">${deckPrep.valid.length}</strong>)</span>
            </span>
            <span style="font-weight:600;">
              Mạng: <span id="kf-sr-lives" style="font-weight:800;color:#e11d48;">❤️❤️❤️</span>
            </span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <button id="kf-sr-btn-pause" type="button" class="kf-sr-btn-primary">⏸ Tạm dừng</button>
            <button id="kf-sr-btn-theme" type="button" class="kf-sr-btn-soft">🎨 Màu: <span id="kf-sr-theme-name">Mint</span></button>
            <button id="kf-sr-btn-fullscreen" type="button" class="kf-sr-btn-soft">⛶ Phóng to</button>
              <button id="kf-sr-btn-settings" type="button" class="kf-sr-btn-soft">⚙️ Cài đặt</button>
          </div>
        </header>

        <!-- 2. Vùng rơi câu ví dụ -->
        <section id="kf-sr-stage" class="kf-sr-stage">
          <div class="kf-sr-subbar">
            <span id="kf-sr-mode-hint">Mức 1 (Dễ): Điền cụm từ còn thiếu.</span>
            <span>Không tự sửa lịch ôn / mức nhớ flashcard</span>
          </div>

          <article id="kf-sr-card" class="kf-sr-card">
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;padding-bottom:4px;border-bottom:1px solid #f1f5f9;font-size:12px;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span id="kf-sr-topic" style="padding:2px 7px;border-radius:5px;font-weight:700;font-size:10px;background:var(--sr-accent-soft);color:var(--sr-accent);">Chủ đề</span>
                <span id="kf-sr-pos" style="padding:2px 6px;border-radius:5px;background:#f1f5f9;color:#334155;font-weight:600;font-size:10px;">Từ loại</span>
                <span id="kf-sr-meaning" style="font-weight:700;color:#0f172a;">Nghĩa: ...</span>
              </div>
              <div style="display:flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:var(--sr-text-muted);">
                <span id="kf-sr-allowance">⏱ 16.0s</span>
                <button id="kf-sr-btn-speak" type="button" style="padding:2px 8px;border-radius:6px;background:#f1f5f9;border:none;cursor:pointer;font-weight:700;color:#334155;">🔊 Nghe</button>
              </div>
            </div>

            <!-- Thanh đếm ngược xem trước mức Khó -->
            <div id="kf-sr-hard-wrap" class="kf-sr-hidden" style="margin-bottom:6px;">
              <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:700;color:#92400e;margin-bottom:2px;">
                <span>👀 Ghi nhớ nguyên câu trước khi ẩn...</span>
                <span id="kf-sr-hard-time">3.5s</span>
              </div>
              <div style="width:100%;height:4px;background:#fef3c7;border-radius:99px;overflow:hidden;">
                <div id="kf-sr-hard-fill" style="height:100%;width:100%;background:#f59e0b;"></div>
              </div>
            </div>

            <!-- Thanh đếm ngược Trợ giúp (1-4s) -->
            <div id="kf-sr-hint-wrap" class="kf-sr-hidden" style="margin-bottom:6px;">
              <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:700;color:#075985;margin-bottom:2px;">
                <span id="kf-sr-hint-label">💡 Trợ giúp (tự ẩn)...</span>
                <span id="kf-sr-hint-time">2.0s</span>
              </div>
              <div style="width:100%;height:4px;background:#e0f2fe;border-radius:99px;overflow:hidden;">
                <div id="kf-sr-hint-fill" style="height:100%;width:100%;background:#0ea5e9;"></div>
              </div>
            </div>

            <div id="kf-sr-sentence" class="kf-sr-sentence"></div>

            <div id="kf-sr-feedback-box" class="kf-sr-hidden" style="margin-top:6px;padding-top:6px;border-top:1px solid #e2e8f0;font-size:12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
              <div id="kf-sr-feedback-text" style="font-weight:700;"></div>
              <button id="kf-sr-btn-next-miss" type="button" class="kf-sr-btn-primary kf-sr-hidden" style="padding:4px 10px;">Đã nhớ · Tiếp tục (Enter) →</button>
            </div>
          </article>

          <!-- Màn phủ Tạm dừng -->
          <div id="kf-sr-pause-overlay" class="kf-sr-overlay kf-sr-hidden">
            <div class="kf-sr-shell" style="padding:16px;max-width:400px;width:100%;text-align:center;">
              <h3 style="font-size:15px;font-weight:800;margin:0 0 4px;">⏸ Trò chơi đang tạm dừng</h3>
              <p id="kf-sr-pause-reason" style="font-size:12px;color:var(--sr-text-muted);margin:0 0 12px;">
                Thời gian và chuyển động đã dừng. Bấm Tiếp tục chơi khi bạn sẵn sàng.
              </p>
              <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:12px;padding:8px;border-radius:10px;background:#fff;border:1px solid var(--sr-border-soft);font-size:12px;">
                <span style="font-weight:600;">Tốc độ rơi:</span>
                <input id="kf-sr-pause-speed" type="range" min="0.5" max="1.8" step="0.1" value="1.0" style="width:100px;cursor:pointer;" />
                <span id="kf-sr-pause-speed-lbl" style="font-weight:800;min-width:34px;">1.0x</span>
              </div>
              <div style="display:flex;justify-content:center;gap:8px;">
                <button id="kf-sr-btn-resume" type="button" class="kf-sr-btn-primary">▶ Tiếp tục chơi</button>
                <button id="kf-sr-btn-restart-overlay" type="button" class="kf-sr-btn-soft">↻ Chơi lại từ đầu</button>
              </div>
            </div>
          </div>

          <!-- Màn phủ Kết thúc -->
          <div id="kf-sr-end-overlay" class="kf-sr-overlay kf-sr-hidden">
            <div class="kf-sr-shell" style="padding:16px;max-width:420px;width:100%;text-align:center;">
              <h3 id="kf-sr-end-title" style="font-size:16px;font-weight:800;margin:0 0 6px;">🎉 Hoàn thành phiên Cứu từ!</h3>
              <p style="font-size:12px;color:var(--sr-text-muted);margin:0 0 12px;">
                Kết quả game không tự thay đổi mức nhớ flashcard hoặc lịch ôn ngày mai.
              </p>
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;font-size:12px;">
                <div style="padding:8px;border-radius:10px;background:#fff;border:1px solid var(--sr-border-soft);">
                  <div style="font-size:10px;color:var(--sr-text-muted);">Đã cứu</div>
                  <div id="kf-sr-end-rescued" style="font-size:15px;font-weight:800;color:#15803d;">0/0</div>
                </div>
                <div style="padding:8px;border-radius:10px;background:#fff;border:1px solid var(--sr-border-soft);">
                  <div style="font-size:10px;color:var(--sr-text-muted);">Chạm đáy</div>
                  <div id="kf-sr-end-missed" style="font-size:15px;font-weight:800;color:#e11d48;">0</div>
                </div>
                <div style="padding:8px;border-radius:10px;background:#fff;border:1px solid var(--sr-border-soft);">
                  <div style="font-size:10px;color:var(--sr-text-muted);">Chuỗi cao nhất</div>
                  <div id="kf-sr-end-streak" style="font-size:15px;font-weight:800;color:#b45309;">0</div>
                </div>
              </div>
              <button id="kf-sr-btn-play-again" type="button" class="kf-sr-btn-primary">Chơi lại</button>
            </div>
          </div>

          <div class="kf-sr-floor"></div>
        </section>

        <!-- 3. Ô nhập cố định ở đáy khung game + 2 nút Trợ giúp ("Hiện từ" & "Hiện cả câu") -->
        <section class="kf-sr-dock">
          <form id="kf-sr-form" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;" autocomplete="off">
            <div style="flex:1;min-width:210px;">
              <input id="kf-sr-input" type="text" class="kf-sr-input" placeholder="Gõ cụm từ còn thiếu rồi nhấn Enter..." spellcheck="false" autocapitalize="off" />
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <button id="kf-sr-btn-submit" type="submit" class="kf-sr-btn-primary">✓ Cứu câu (Enter)</button>
              <button id="kf-sr-btn-hint-word" type="button" class="kf-sr-btn-soft" title="Hiện cụm từ mục tiêu 1–4s rồi tự ẩn (Alt+H)">💡 Hiện từ</button>
              <button id="kf-sr-btn-hint-sent" type="button" class="kf-sr-btn-soft" title="Hiện toàn bộ câu ví dụ 1–4s rồi tự ẩn">👁️ Hiện cả câu</button>
            </div>
          </form>
          <div style="margin-top:4px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;font-size:11px;color:var(--sr-text-muted);">
            <span id="kf-sr-input-status">Nhập đúng phần còn thiếu · Enter để kiểm tra</span>
            <div style="display:flex;align-items:center;gap:6px;">
              <span id="kf-sr-audio-state" role="status" style="font-size:11px;"></span><span id="kf-sr-audio-err" class="kf-sr-hidden" style="color:#be123c;font-weight:700;">⚠ Âm thanh lỗi</span>
              <button id="kf-sr-btn-retry-audio" type="button" class="kf-sr-hidden" style="padding:2px 8px;border-radius:6px;background:#fef3c7;color:#92400e;border:1px solid #f59e0b;font-weight:700;cursor:pointer;">↻ Thử lại âm thanh</button>
            </div>
          </div>
        </section>
      </div>

      <!-- 4. Bảng Cài đặt (Mức khó, Tốc độ, Số mạng, Vô hạn mạng, Giọng đọc, Chơi lại) -->
      <div id="kf-sr-settings-modal" class="kf-sr-modal-backdrop kf-sr-hidden">
        <div class="kf-sr-shell sr-settings-panel" style="width:100%;">
          <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:8px;margin-bottom:12px;border-bottom:1px solid var(--sr-border-soft);">
            <div><span class="sr-eyebrow">CỨU TỪ · NHỚ CÂU</span><h3 style="margin:4px 0 0;">Chọn cách thử thách</h3></div>
            <button id="kf-sr-btn-close-settings" type="button" class="kf-sr-btn-soft" style="padding:4px 10px;">✕ Đóng</button>
          </div>

          <div class="sr-settings-body">
            <div class="sr-settings-main">
              <label class="sr-source-label">Bộ câu <select id="kf-sr-source"><option value="active">Phiên / bộ đang học</option><option value="all">Toàn bộ flashcard</option></select></label>
              <p id="kf-sr-coverage" class="sr-coverage"></p>
              <div style="font-weight:700;margin-bottom:6px;">Mức độ</div>
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
                <button type="button" data-sr-diff="easy" class="kf-sr-diff-btn kf-sr-btn-soft"><b>Dễ</b><small>Điền từ theo ngữ cảnh</small><span class="sr-diff-preview">m _ _ _ a _ _ _ _ _ _ _ _ _</span></button>
                <button type="button" data-sr-diff="medium" class="kf-sr-diff-btn kf-sr-btn-soft"><b>Vừa</b><small>Tự nhớ cụm từ</small><span class="sr-diff-preview">________</span></button>
                <button type="button" data-sr-diff="hard" class="kf-sr-diff-btn kf-sr-btn-soft"><b>Khó</b><small>Ghi nhớ cả câu</small><span class="sr-diff-preview">[ câu đang ẩn ]</span></button>
              </div>
            </div>

            <div class="sr-speed-setting">
              <div style="display:flex;justify-content:space-between;margin-bottom:4px;font-weight:700;">
                <span>Tốc độ rơi</span>
                <span id="kf-sr-set-speed-lbl">1.0x</span>
              </div>
              <input id="kf-sr-set-speed" type="range" min="0.5" max="1.8" step="0.1" value="1.0" style="width:100%;cursor:pointer;" /><div class="sr-range-labels"><span>Thư thả</span><span>Thử thách</span></div>
            </div>

            <div class="sr-lives-setting">
              <div>
                <div style="font-weight:700;margin-bottom:4px;">Số mạng</div>
                <select id="kf-sr-lives-select" style="width:100%;padding:7px;border-radius:10px;border:1px solid var(--sr-border-strong);background:#fff;font-weight:600;">
                  <option value="3" selected>3 mạng (Tiêu chuẩn)</option>
                  <option value="5">5 mạng (Thư thả)</option>
                  <option value="7">7 mạng (Luyện dài)</option>
                  <option value="infinite">∞ Mạng vô hạn</option>
                </select>
              </div>
              <div style="display:flex;align-items:flex-end;">
                <button id="kf-sr-btn-infinite" type="button" class="kf-sr-btn-soft" style="width:100%;padding:8px;">
                  ∞ Vô hạn mạng: <span id="kf-sr-inf-lbl">Tắt</span>
                </button>
              </div>
            </div>

            <div class="sr-voice-setting">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <span style="font-weight:700;">Giọng đọc</span>
                <button id="kf-sr-btn-open-native-voice" type="button" class="kf-sr-btn-soft" style="padding:4px 8px;font-size:11px;">
                  Đổi giọng →
                </button>
              </div>
              <div style="display:flex;gap:6px;">
                <select id="kf-sr-voice-select" style="flex:1;padding:6px;border-radius:10px;border:1px solid var(--sr-border-strong);background:#fff;font-weight:600;"></select>
                <button id="kf-sr-btn-test-voice" type="button" class="kf-sr-btn-soft">🔊 Nghe thử</button>
              </div>
              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
                <label style="font-weight:600;">
                  Tốc độ đọc:
                  <select id="kf-sr-tts-rate" style="padding:4px 8px;border-radius:8px;border:1px solid var(--sr-border-strong);background:#fff;font-weight:600;">
                    <option value="0.85">0.85x</option>
                    <option value="1" selected>1.0x</option>
                    <option value="1.15">1.15x</option>
                  </select>
                </label>
                <label style="display:flex;align-items:center;gap:5px;font-weight:600;cursor:pointer;">
                  <input id="kf-sr-auto-tts" type="checkbox" checked />
                  <span>Tự đọc khi cứu đúng</span>
                </label>
              </div>
            </div>
          </div>

          <div class="sr-settings-footer">
            <button id="kf-sr-btn-restart" type="button" class="kf-sr-btn-soft">Chơi lại</button>
            <button id="kf-sr-btn-save-settings" type="button" class="kf-sr-btn-primary">Lưu cài đặt</button>
          </div>
        </div>
      </div>

      <!-- 5. Ngăn Chẩn đoán thu gọn -->
      <details class="kf-sr-shell" style="margin-top:8px;padding:6px 12px;font-size:11px;">
        <summary style="cursor:pointer;font-weight:700;color:var(--sr-text-muted);">
          🔧 Chẩn đoán kỹ thuật & Thẻ bỏ qua an toàn (Thu gọn)
        </summary>
        <div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--sr-border-soft);display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;color:var(--sr-text-muted);">
          <span id="kf-sr-diag-cache">Giọng sẽ được tải trước khi chơi</span>
          <span>Đã lọc bỏ an toàn: <strong id="kf-sr-diag-skipped">${deckPrep.skipped.length}</strong> thẻ (không khớp ranh giới từ trong example)</span>
          <span id="kf-sr-diag-pace">Nhịp cuối phiên: Tiêu chuẩn (850ms)</span>
        </div>
      </details>
    `;

    const nativeShell=stageContainer.querySelector('.cb-shell, .td-study-board');
    const gameHost=nativeShell?.parentElement||stageContainer;
    if(nativeShell){nativeShell.classList.add('kf-sr-native-hidden');gameHost.insertBefore(wrapper,nativeShell);}else gameHost.prepend(wrapper);
    const controller=new AbortController();
    wrapper.querySelector('#kf-sr-btn-fullscreen').addEventListener('click',()=>{const full=wrapper.classList.toggle('sr-is-fullscreen');wrapper.querySelector('#kf-sr-btn-fullscreen').textContent=full?'↙ Thu nhỏ':'⛶ Phóng to';if(full)setPaused(true,'Đã phóng to. Bấm Tiếp tục khi sẵn sàng.');});

    // Tham chiếu phần tử
    function updateCoverage(){const n=deckPrep.valid.filter(x=>x.clozeReady).length;wrapper.querySelector('#kf-sr-coverage').textContent=n+' câu điền cụm · '+deckPrep.valid.length+' câu nhớ toàn văn';}
    updateCoverage();
    const elStage = wrapper.querySelector('#kf-sr-stage');
    const elCard = wrapper.querySelector('#kf-sr-card');
    const elTopic = wrapper.querySelector('#kf-sr-topic');
    const elPos = wrapper.querySelector('#kf-sr-pos');
    const elMeaning = wrapper.querySelector('#kf-sr-meaning');
    const elAllowance = wrapper.querySelector('#kf-sr-allowance');
    const elSentence = wrapper.querySelector('#kf-sr-sentence');
    const elFeedbackBox = wrapper.querySelector('#kf-sr-feedback-box');
    const elFeedbackText = wrapper.querySelector('#kf-sr-feedback-text');
    const elBtnNextMiss = wrapper.querySelector('#kf-sr-btn-next-miss');
    const elHardWrap = wrapper.querySelector('#kf-sr-hard-wrap');
    const elHardTime = wrapper.querySelector('#kf-sr-hard-time');
    const elHardFill = wrapper.querySelector('#kf-sr-hard-fill');
    const elHintWrap = wrapper.querySelector('#kf-sr-hint-wrap');
    const elHintLabel = wrapper.querySelector('#kf-sr-hint-label');
    const elHintTime = wrapper.querySelector('#kf-sr-hint-time');
    const elHintFill = wrapper.querySelector('#kf-sr-hint-fill');
    const elInput = wrapper.querySelector('#kf-sr-input');
    const elForm = wrapper.querySelector('#kf-sr-form');
    const elInputStatus = wrapper.querySelector('#kf-sr-input-status');
    const elAudioErr = wrapper.querySelector('#kf-sr-audio-err');
    const elBtnRetryAudio = wrapper.querySelector('#kf-sr-btn-retry-audio');
    const elRescued = wrapper.querySelector('#kf-sr-rescued');
    const elTotal = wrapper.querySelector('#kf-sr-total');
    const elQueue = wrapper.querySelector('#kf-sr-queue');
    const elLives = wrapper.querySelector('#kf-sr-lives');
    const elModeHint = wrapper.querySelector('#kf-sr-mode-hint');
    const elPauseOverlay = wrapper.querySelector('#kf-sr-pause-overlay');
    const elPauseReason = wrapper.querySelector('#kf-sr-pause-reason');
    const elEndOverlay = wrapper.querySelector('#kf-sr-end-overlay');
    const elEndTitle = wrapper.querySelector('#kf-sr-end-title');
    const elEndRescued = wrapper.querySelector('#kf-sr-end-rescued');
    const elEndMissed = wrapper.querySelector('#kf-sr-end-missed');
    const elEndStreak = wrapper.querySelector('#kf-sr-end-streak');
    const elSettingsModal = wrapper.querySelector('#kf-sr-settings-modal');
    const elVoiceSelect = wrapper.querySelector('#kf-sr-voice-select');
    const elDiagCache = wrapper.querySelector('#kf-sr-diag-cache');
    const elDiagPace = wrapper.querySelector('#kf-sr-diag-pace');

    const state = {
      mounted: true,
      total:0,completed:new Set(),hadError:false, geometry:{stage:500,card:180},perf:{frames:0,gaps:0,max:0,total:0,reported:0},
      themeIdx: 0,
      difficulty: 'easy',
      speedMultiplier: 1.0,
      initialLives: 3,
      infiniteLives: false,
      lives: 3,
      rescuedCount: 0,
      missedCount: 0,
      streak: 0,
      bestStreak: 0,
      queue: [],
      currentItem: null,
      phase: 'ready',
      paused: true,
      fallElapsedMs: 0,
      fallDurationMs: 15000,
      hardPreviewRemainingMs: 0,
      hardPreviewTotalMs: 0,
      hintRemainingMs: 0,
      hintTotalMs: 0,
      hintMode: 'word',
      lastFrameTime: 0,
      rafId: 0,
      transitionTimerId: 0
    };

    function speakText(text) {
      if (!text) return;
      lastSpokenText = text;
      elAudioErr.classList.add('kf-sr-hidden');
      elBtnRetryAudio.classList.add('kf-sr-hidden');
      cancelCurrentSpeech();
      const myToken = activeSpeechToken;const audioStarted=performance.now();wrapper.dataset.srAudioStatus='loading';delete wrapper.dataset.srAudioMs;wrapper.dataset.srAudioVoice=getActiveVoiceSignature();wrapper.querySelector('#kf-sr-audio-state').textContent='Đang chuẩn bị giọng… Bạn vẫn có thể gõ.';

      if (useSiteKVoice && window.KVoice && typeof window.KVoice.speak === 'function') {
        setTimeout(() => {
          if (myToken !== activeSpeechToken) return;
          try {
            const region = typeof window.KVoice.accent === 'function' ? window.KVoice.accent() : undefined;
            Promise.resolve(window.KVoice.speak(text, region)).then(ok => {
              if(myToken!==activeSpeechToken||!state.mounted)return;wrapper.dataset.srAudioMs=String(Math.round(performance.now()-audioStarted));wrapper.dataset.srAudioStatus=ok===false?'error':'started';wrapper.querySelector('#kf-sr-audio-state').textContent=ok===false?'Chưa phát được · Bấm thử lại':'Đang phát câu…';
              if (ok === false && myToken === activeSpeechToken) {
                elAudioErr.classList.remove('kf-sr-hidden');
                elBtnRetryAudio.classList.remove('kf-sr-hidden');
              }
            }).catch(() => {
              if(myToken!==activeSpeechToken||!state.mounted)return;
              elAudioErr.classList.remove('kf-sr-hidden');
              elBtnRetryAudio.classList.remove('kf-sr-hidden');
            });
          } catch (_) {
            elAudioErr.classList.remove('kf-sr-hidden');
            elBtnRetryAudio.classList.remove('kf-sr-hidden');
          }
        }, 0);
        return;
      }

      if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
        elAudioErr.classList.remove('kf-sr-hidden');
        elBtnRetryAudio.classList.remove('kf-sr-hidden');
        return;
      }

      setTimeout(() => {
        if (myToken !== activeSpeechToken) return;
        try {
          const utter = new SpeechSynthesisUtterance(text);
          const chosen = availableVoices.find(v => v.voiceURI === selectedVoiceURI);
          if (chosen) {
            utter.voice = chosen;
            utter.lang = chosen.lang || 'en-US';
          } else {
            utter.lang = 'en-US';
          }
          utter.rate = ttsRate;utter.onstart=()=>{if(myToken===activeSpeechToken&&state.mounted){wrapper.dataset.srAudioMs=String(Math.round(performance.now()-audioStarted));wrapper.dataset.srAudioStatus='started';wrapper.querySelector('#kf-sr-audio-state').textContent='Đang phát câu…';}};
          utter.onerror = ev => {
            if (ev && ev.error !== 'canceled' && ev.error !== 'interrupted') {
              elAudioErr.classList.remove('kf-sr-hidden');
              elBtnRetryAudio.classList.remove('kf-sr-hidden');
            }
          };
          window.speechSynthesis.speak(utter);
        } catch (_) {
          elAudioErr.classList.remove('kf-sr-hidden');
          elBtnRetryAudio.classList.remove('kf-sr-hidden');
        }
      }, 0);
    }

    function updateHud() {
      wrapper.querySelector('#kf-sr-set-speed').value = String(state.speedMultiplier);
      wrapper.querySelector('#kf-sr-set-speed-lbl').textContent = `${state.speedMultiplier.toFixed(1)}x`;
      wrapper.querySelector('#kf-sr-pause-speed').value = String(state.speedMultiplier);
      wrapper.querySelector('#kf-sr-pause-speed-lbl').textContent = `${state.speedMultiplier.toFixed(1)}x`;

      elLives.textContent = state.infiniteLives ? '∞' : (state.lives > 0 ? '❤️'.repeat(state.lives) : '💔 0');
      wrapper.querySelector('#kf-sr-inf-lbl').textContent = state.infiniteLives ? 'Bật' : 'Tắt';
      elRescued.textContent = String(state.rescuedCount);
      elTotal.textContent = String(state.phase==='ready'?deckPrep.valid.filter(x=>state.difficulty==='hard'||x.clozeReady).length:state.total);
      const remaining = state.queue.length + (state.currentItem && state.phase === 'falling' ? 1 : 0);
      elQueue.textContent = state.phase==='ready'?'sẵn sàng':String(remaining);
      elDiagPace.textContent = remaining <= 3 ? 'Nhịp cuối phiên: Nhanh (320ms)' : 'Nhịp cuối phiên: Tiêu chuẩn (850ms)';

      wrapper.querySelectorAll('.kf-sr-diff-btn').forEach(btn => {
        const active = btn.getAttribute('data-sr-diff') === state.difficulty;
        btn.setAttribute('aria-pressed',String(active));
      });

      const hints = {
        easy: 'Mức 1 (Dễ): Điền cụm từ còn thiếu.',
        medium: 'Mức 2 (Vừa): Ẩn hoàn toàn cụm mục tiêu, tự nhớ và gõ lại.',
        hard: 'Mức 3 (Khó): Xem nguyên câu ít giây rồi ẩn; gõ lại toàn bộ câu example.'
      };
      elModeHint.textContent = hints[state.difficulty];
      elInput.placeholder =
        state.difficulty === 'hard'
          ? 'Gõ lại toàn bộ câu example rồi nhấn Enter...'
          : 'Gõ cụm từ còn thiếu rồi nhấn Enter...';
    }

    function renderCardContent() {
      const item = state.currentItem;
      if (!item) return;

      elTopic.textContent = item.topic;
      elPos.textContent = item.partOfSpeech;
      elMeaning.textContent = `Nghĩa: ${item.definition}`;
      elAllowance.textContent = `⏱ ${(state.fallDurationMs / 1000).toFixed(1)}s`;

      if (state.phase === 'rescued' || state.phase === 'missed-review') {
        elHardWrap.classList.add('kf-sr-hidden');
        elHintWrap.classList.add('kf-sr-hidden');
        elSentence.innerHTML = item.clozeReady?`${escapeHtml(item.beforeText)}<span class="kf-sr-hl">${escapeHtml(item.matchedText)}</span>${escapeHtml(item.afterText)}`:escapeHtml(item.example);
        return;
      }

      if (state.hintRemainingMs > 0) {
        if (state.hintMode === 'sentence') {
          elSentence.innerHTML =
            `${escapeHtml(item.example)}`;
        } else if (state.difficulty === 'hard' && state.hardPreviewRemainingMs <= 0) {
          elSentence.innerHTML =
            `<span class="kf-sr-blank">🔒 Câu đang ẩn</span> · Cụm mục tiêu: <span class="kf-sr-hl">💡 ${escapeHtml(item.matchedText)}</span>`;
        } else {
          elSentence.innerHTML =
            `${escapeHtml(item.beforeText)}<span class="kf-sr-hl">💡 ${escapeHtml(item.matchedText)}</span>${escapeHtml(item.afterText)}`;
        }
        return;
      }

      if (state.difficulty === 'hard') {
        if (state.hardPreviewRemainingMs > 0) {
          elSentence.innerHTML = `<span style="font-weight:600;color:#0f172a;">${escapeHtml(item.example)}</span>`;
        } else {
          const wc = item.example.trim().split(/\s+/).length;
          elSentence.innerHTML = `<span class="kf-sr-blank">🔒 Đã ẩn nguyên câu (${wc} từ) — Hãy gõ lại toàn bộ câu ví dụ bên dưới</span>`;
        }
      } else {
        elSentence.innerHTML = escapeHtml(item.beforeText) + renderPhraseSlots(item.matchedText) + escapeHtml(item.afterText);
        updatePhrasePreview(false);
      }
    }

    function updatePhrasePreview(updateStatus) {
      if (state.phase !== 'falling' || !state.currentItem || state.difficulty === 'hard') return;
      const preview = phraseInputPreview(elInput.value, state.currentItem.matchedText);
      const groups = elSentence.querySelectorAll('.sr-word-slots');
      groups.forEach((group, i) => {
        Array.from(group.children).forEach((tile, j) => {
          const cell = preview.words[i]?.[j];
          tile.textContent = cell?.character || '';
          tile.toggleAttribute('data-wrong', !!cell?.wrong);
          tile.toggleAttribute('data-filled', !!cell?.character);
        });
      });
      if (updateStatus) {
        if (preview.wrong) elInput.setAttribute('aria-invalid', 'true');
        else elInput.removeAttribute('aria-invalid');
        const message = preview.wrong ? '✕ Chưa khớp. Sửa chữ màu đỏ hoặc kiểm tra khoảng cách giữa các từ.' : 'Nhập đúng phần còn thiếu · Enter để kiểm tra';
        if (elInputStatus.textContent !== message) elInputStatus.textContent = message;
      }
    }

    function updateCardPos() {
      const sh = state.geometry.stage;
      const ch = state.geometry.card;
      const maxY = Math.max(0, sh - ch - 90);
      const ratio = Math.min(1, Math.max(0, state.fallElapsedMs / Math.max(1, state.fallDurationMs)));
      const y = 58 + ratio * maxY;
      elCard.style.transform = `translate3d(-50%, ${y.toFixed(1)}px, 0)`;
    }

    function clearTimer() {
      if (state.transitionTimerId) {
        clearTimeout(state.transitionTimerId);
        state.transitionTimerId = 0;
      }
    }

    function spawnNextCard() {
      clearTimer();
      cancelCurrentSpeech();
      if (!state.queue.length) {
        finishSession(true);
        return;
      }
      const next = state.queue.shift();
      state.currentItem = next;state.hadError=false;
      state.phase = 'falling';
      state.fallElapsedMs = 0;
      state.fallDurationMs = computeFallDurationMs(next, state.difficulty, state.speedMultiplier);
      state.hintRemainingMs = 0;
      state.hintTotalMs = 0;

      if (state.difficulty === 'hard') {
        state.hardPreviewTotalMs = computeHardPreviewDurationMs(next);
        state.hardPreviewRemainingMs = state.hardPreviewTotalMs;
        elHardWrap.classList.remove('kf-sr-hidden');
      } else {
        state.hardPreviewTotalMs = 0;
        state.hardPreviewRemainingMs = 0;
        elHardWrap.classList.add('kf-sr-hidden');
      }

      elHintWrap.classList.add('kf-sr-hidden');
      elCard.classList.remove('is-rescued', 'is-missed');
      elFeedbackBox.classList.add('kf-sr-hidden');
      elBtnNextMiss.classList.add('kf-sr-hidden');
      elCard.style.visibility='visible';elInput.disabled = false;
      elInput.value = '';
      elInput.removeAttribute('aria-invalid');
      elInputStatus.textContent='Nhập đúng phần còn thiếu · Enter để kiểm tra';
      if (!state.paused) elInput.focus();

      preloadUpcomingAudio([next, ...state.queue], elDiagCache);
      renderCardContent();
      updateCardPos();
      updateHud();
    }

    function handleRescueSuccess() {
      if (!state.currentItem || state.phase !== 'falling') return;
      state.phase = 'rescued';
      const needsRepeat=state.hadError;
      if(needsRepeat){if(!state.queue.some(x=>x.key===state.currentItem.key))state.queue.splice(Math.min(2,state.queue.length),0,{...state.currentItem});}else state.completed.add(state.currentItem.key);
      state.rescuedCount=state.completed.size;
      state.streak++;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;

      elCard.classList.remove('is-missed');
      elCard.classList.add('is-rescued');
      renderCardContent();

      elFeedbackBox.classList.remove('kf-sr-hidden');
      elFeedbackText.style.color = '#15803d';
      elFeedbackText.textContent=needsRepeat?"✓ Đã sửa đúng! Câu sẽ quay lại sau vài lượt để nhớ chắc hơn.":`✓ Chính xác! Đã cứu cụm "${state.currentItem.matchedText}".`;
      elBtnNextMiss.textContent='Câu tiếp theo →';elBtnNextMiss.classList.remove('kf-sr-hidden');

      if (autoReadOnRescue) {
        speakText(state.currentItem.example);
      }
      updateHud();
      if(autoReadOnRescue)return;
      const delay = state.queue.length <= 3 ? 320 : 850;
      clearTimer();
      state.transitionTimerId = setTimeout(() => {
        if (!state.paused && state.mounted) spawnNextCard();
      }, delay);
    }

    function handleHitBottom() {
      if (!state.currentItem || state.phase !== 'falling') return;
      state.phase = 'missed-review';
      state.missedCount++;
      state.streak = 0;
      if (!state.infiniteLives) {
        state.lives = Math.max(0, state.lives - 1);
      }
      const requeueIdx = Math.min(state.queue.length, 2);
      state.queue.splice(requeueIdx, 0, state.currentItem);

      elCard.classList.remove('is-rescued');
      elCard.classList.add('is-missed');
      renderCardContent();

      elFeedbackBox.classList.remove('kf-sr-hidden');
      elFeedbackText.style.color = '#be123c';
      elFeedbackText.textContent = `⚠ Chạm đáy! Đáp án: "${state.currentItem.matchedText}" (quay lại sau ${requeueIdx + 1} lượt).`;
      elBtnNextMiss.textContent='Đã nhớ · Tiếp tục →';elBtnNextMiss.classList.remove('kf-sr-hidden');
      updateHud();

      if (!state.infiniteLives && state.lives <= 0) {
        clearTimer();
        state.transitionTimerId = setTimeout(() => {
          if (state.mounted&&!state.paused) finishSession(false);
        }, 1300);
      }
    }

    function finishSession(completed) {
      clearTimer();
      cancelCurrentSpeech();
      state.phase = 'ended';
      elInput.disabled = true;
      elEndTitle.textContent = completed
        ? '🎉 Hoàn thành xuất sắc phiên Cứu từ!'
        : '💔 Hết mạng — Hãy thử lại nhé!';
      elEndRescued.textContent = `${state.rescuedCount}/${state.total}`;
      elEndMissed.textContent = String(state.missedCount);
      elEndStreak.textContent = String(state.bestStreak);
      elEndOverlay.classList.remove('kf-sr-hidden');
      updateHud();
    }

    function setPaused(flag, reason = '') {
      if (state.phase === 'ended') return;
      state.paused = Boolean(flag);
      const pauseBtn = wrapper.querySelector('#kf-sr-btn-pause');
      if (state.paused) {
        clearTimer();
        cancelCurrentSpeech();
        elPauseReason.textContent =
          reason || 'Thời gian và chuyển động đã dừng. Bấm Tiếp tục chơi khi bạn sẵn sàng.';
        elPauseOverlay.classList.remove('kf-sr-hidden');
        if (pauseBtn) pauseBtn.textContent = '▶ Tiếp tục';
      } else {
        elPauseOverlay.classList.add('kf-sr-hidden');
        if (pauseBtn) pauseBtn.textContent = '⏸ Tạm dừng';
        state.lastFrameTime = performance.now();
        if(!state.infiniteLives&&state.lives<=0){finishSession(false);return;}
        if (state.phase === 'rescued'&&!autoReadOnRescue) {
          spawnNextCard();
        } else {
          elInput.focus();
        }
      }
      updateHud();
    }

    function triggerHint(mode = 'word') {
      if (!state.currentItem || state.phase !== 'falling' || state.paused) return;
      const m = mode === 'sentence' ? 'sentence' : 'word';
      const dur = computeHintDurationMs(state.currentItem, m);
      state.hintMode = m;
      state.hintTotalMs = dur;
      state.hintRemainingMs = dur;
      elHintLabel.textContent =
        m === 'sentence' ? '👁️ Đang hiện cả câu (tự ẩn)...' : '💡 Đang hiện từ mục tiêu (tự ẩn)...';
      elHintWrap.classList.remove('kf-sr-hidden');
      renderCardContent();
      elInput.focus();
    }

    function startSession() {
      if(state.loading){elInputStatus.textContent='Đang chuẩn bị bộ câu…';return;}
      clearTimer();
      cancelCurrentSpeech();
      state.perf={frames:0,gaps:0,max:0,total:0,reported:0};state.completed.clear();state.hadError=false;state.rescuedCount = 0;
      state.missedCount = 0;
      state.streak = 0;
      state.bestStreak = 0;
      state.lives = state.initialLives;
      const eligible=deckPrep.valid.filter(x=>state.difficulty==='hard'||x.clozeReady);
      state.total=eligible.length;state.queue=eligible.map(x=>({...x}));
      for(let i=state.queue.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[state.queue[i],state.queue[j]]=[state.queue[j],state.queue[i]];}
      if(!state.queue.length){elInputStatus.textContent='Không có câu khớp chắc chắn. Chọn Nhớ cả câu trong Cài đặt để dùng toàn bộ example.';return;}
      wrapper.querySelector('#kf-sr-btn-resume').textContent='Tiếp tục chơi';state.paused = false;
      elPauseOverlay.classList.add('kf-sr-hidden');
      elEndOverlay.classList.add('kf-sr-hidden');
      elSettingsModal.classList.add('kf-sr-hidden');
      const pauseBtn = wrapper.querySelector('#kf-sr-btn-pause');
      if (pauseBtn) pauseBtn.textContent = '⏸ Tạm dừng';
      state.lastFrameTime = performance.now();
      spawnNextCard();
    }

    function tick(now) {
      if (!state.mounted || !document.body.contains(wrapper)) {
        closeGame();
        return;
      }
      if (!state.lastFrameTime) state.lastFrameTime = now;
      const rawDt=Math.max(0,now-state.lastFrameTime);
      if(!state.paused&&state.phase==='falling'&&!document.hidden){const m=state.perf;m.frames++;m.total+=rawDt;m.max=Math.max(m.max,rawDt);if(rawDt>50)m.gaps++;if(now-m.reported>=1000){m.reported=now;wrapper.dataset.srFrameMs=(m.total/Math.max(1,m.frames)).toFixed(1);wrapper.dataset.srMaxFrameMs=m.max.toFixed(1);wrapper.dataset.srFrameGaps=String(m.gaps);wrapper.dataset.srFrames=String(m.frames);}}
      const dt = Math.min(80, rawDt);
      state.lastFrameTime = now;

      if (!state.paused && state.phase === 'falling' && state.currentItem) {
        if (state.hintRemainingMs > 0) {
          state.hintRemainingMs = Math.max(0, state.hintRemainingMs - dt);
          const s = `${(state.hintRemainingMs / 1000).toFixed(1)}s`;
          if (elHintTime.textContent !== s) elHintTime.textContent = s;
          elHintFill.style.width = `${((state.hintRemainingMs / Math.max(1, state.hintTotalMs)) * 100).toFixed(1)}%`;
          if (state.hintRemainingMs === 0) {
            elHintWrap.classList.add('kf-sr-hidden');
            renderCardContent();
          }
        }
        if (state.difficulty === 'hard' && state.hardPreviewRemainingMs > 0) {
          state.hardPreviewRemainingMs = Math.max(0, state.hardPreviewRemainingMs - dt);
          const s = `${(state.hardPreviewRemainingMs / 1000).toFixed(1)}s`;
          if (elHardTime.textContent !== s) elHardTime.textContent = s;
          elHardFill.style.width = `${((state.hardPreviewRemainingMs / Math.max(1, state.hardPreviewTotalMs)) * 100).toFixed(1)}%`;
          if (state.hardPreviewRemainingMs === 0) {
            elHardWrap.classList.add('kf-sr-hidden');
            renderCardContent();
          }
        }
        const factor = state.hardPreviewRemainingMs > 0 || state.hintRemainingMs > 0 ? 0 : 1;
        state.fallElapsedMs += dt * factor;
        updateCardPos();
        if (state.fallElapsedMs >= state.fallDurationMs) {
          handleHitBottom();
        }
      }
      state.rafId = requestAnimationFrame(tick);
    }

    // Sự kiện tương tác
    elForm.addEventListener('submit', e => {
      e.preventDefault();
      if (state.paused) return;
      if (state.phase === 'missed-review'||state.phase==='rescued') {
        if(!state.infiniteLives&&state.lives<=0){finishSession(false);return;}
        spawnNextCard();
        return;
      }
      if (state.phase !== 'falling' || !state.currentItem) return;
      const verdict = gradeUserSubmission(elInput.value, state.currentItem, state.difficulty);
      if (verdict.ok) {
        elInput.removeAttribute('aria-invalid');
        elInputStatus.textContent = '✓ Chính xác! Đã cứu câu thành công.';
        handleRescueSuccess();
      } else {
        elInput.setAttribute('aria-invalid', 'true');
        if(elInput.value.trim()){state.hadError=true;state.streak=0;}
        elInputStatus.textContent = `✕ ${verdict.reason} Giữ nguyên phần đã gõ để sửa tiếp.`;
        elInput.classList.remove('kf-sr-shake');
        void elInput.offsetWidth;
        elInput.classList.add('kf-sr-shake');
      }
    });

    elInput.addEventListener('input', e => {
      if (e.isComposing) return;
      if (state.difficulty === 'hard') elInput.removeAttribute('aria-invalid');
      else updatePhrasePreview(true);
    });

    elInput.addEventListener('keydown', e => {
      if(e.altKey&&e.key.toLowerCase()==='h') {
        e.preventDefault();
        triggerHint(state.difficulty === 'hard' ? 'sentence' : 'word');
      }
    });

    wrapper.querySelector('#kf-sr-btn-hint-word').addEventListener('click', () => triggerHint('word'));
    wrapper.querySelector('#kf-sr-btn-hint-sent').addEventListener('click', () => triggerHint('sentence'));
    elBtnNextMiss.addEventListener('click', () => {
      if(state.paused)return;if(state.phase==='missed-review'||state.phase==='rescued'){if(!state.infiniteLives&&state.lives<=0)finishSession(false);else spawnNextCard();}
    });
    wrapper.querySelector('#kf-sr-btn-speak').addEventListener('click', () => {
      if (state.currentItem) speakText(state.currentItem.example);
    });
    elBtnRetryAudio.addEventListener('click', () => {
      if (lastSpokenText || state.currentItem?.example) {
        speakText(lastSpokenText || state.currentItem.example);
      }
    });

    wrapper.querySelector('#kf-sr-btn-theme').addEventListener('click', () => {
      state.themeIdx = (state.themeIdx + 1) % THEMES.length;
      const t = THEMES[state.themeIdx];
      wrapper.setAttribute('data-sr-theme', t.id);
      wrapper.querySelector('#kf-sr-theme-name').textContent = t.label;
    });

    wrapper.querySelector('#kf-sr-btn-pause').addEventListener('click', () => setPaused(!state.paused));
    wrapper.querySelector('#kf-sr-btn-resume').addEventListener('click', () => setPaused(false));
    wrapper.querySelector('#kf-sr-btn-restart-overlay').addEventListener('click', startSession);
    wrapper.querySelector('#kf-sr-btn-restart').addEventListener('click', startSession);
    wrapper.querySelector('#kf-sr-btn-play-again').addEventListener('click', startSession);

    wrapper.querySelector('#kf-sr-btn-back').addEventListener('click', () => {
      closeGame();
    });

    // Cài đặt: mở tạm dừng ngay; đóng/lưu giữ nguyên tạm dừng cho đến khi bấm Tiếp tục
    wrapper.querySelector('#kf-sr-btn-settings').addEventListener('click', () => {
      setPaused(true, 'Đã tạm dừng khi mở Cài đặt. Bấm "▶ Tiếp tục chơi" khi bạn sẵn sàng.');
      elSettingsModal.classList.remove('kf-sr-hidden');
    });
    wrapper.querySelector('#kf-sr-btn-close-settings').addEventListener('click', () => {
      elSettingsModal.classList.add('kf-sr-hidden');
    });
    wrapper.querySelector('#kf-sr-btn-save-settings').addEventListener('click', () => {
      const lv = wrapper.querySelector('#kf-sr-lives-select').value;
      if (lv === 'infinite') {
        state.infiniteLives = true;
      } else {
        state.infiniteLives = false;
        state.initialLives = Number(lv) || 3;
        state.lives = state.initialLives;
      }
      ttsRate=Number(wrapper.querySelector('#kf-sr-tts-rate').value)||1;cancelCurrentSpeech();
      autoReadOnRescue = wrapper.querySelector('#kf-sr-auto-tts').checked;
      elSettingsModal.classList.add('kf-sr-hidden');
      preloadUpcomingAudio([state.currentItem, ...state.queue].filter(Boolean), elDiagCache);
      updateHud();
    });

    wrapper.querySelectorAll('.kf-sr-diff-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const d = btn.getAttribute('data-sr-diff');
        if (!d || d === state.difficulty) return;
        if(d!=='hard'&&state.currentItem&&!state.currentItem.clozeReady){elInputStatus.textContent='Câu này chỉ dùng được ở Nhớ cả câu. Bấm Bắt đầu / chơi lại để đổi mức.';return;}
        state.difficulty = d;
        if (state.currentItem && state.phase === 'falling') {
          state.fallDurationMs = computeFallDurationMs(state.currentItem, state.difficulty, state.speedMultiplier);
          if (state.difficulty === 'hard') {
            state.hardPreviewTotalMs = computeHardPreviewDurationMs(state.currentItem);
            state.hardPreviewRemainingMs = state.hardPreviewTotalMs;
            elHardWrap.classList.remove('kf-sr-hidden');
          } else {
            state.hardPreviewRemainingMs = 0;
            elHardWrap.classList.add('kf-sr-hidden');
          }
          renderCardContent();
        }
        updateHud();
      });
    });

    const onSpeedInput = e => {
      const sp = Math.min(1.8, Math.max(0.5, Number(e.target.value) || 1.0));
      const ratio = state.fallDurationMs > 0 ? state.fallElapsedMs / state.fallDurationMs : 0;
      state.speedMultiplier = sp;
      if (state.currentItem) {
        state.fallDurationMs = computeFallDurationMs(state.currentItem, state.difficulty, state.speedMultiplier);
        state.fallElapsedMs = ratio * state.fallDurationMs;
        elAllowance.textContent = `⏱ ${(state.fallDurationMs / 1000).toFixed(1)}s`;
      }
      updateHud();
    };
    wrapper.querySelector('#kf-sr-set-speed').addEventListener('input', onSpeedInput);
    wrapper.querySelector('#kf-sr-pause-speed').addEventListener('input', onSpeedInput);

    wrapper.querySelector('#kf-sr-btn-infinite').addEventListener('click', () => {
      state.infiniteLives = !state.infiniteLives;
      wrapper.querySelector('#kf-sr-lives-select').value = state.infiniteLives ? 'infinite' : String(state.initialLives);
      if (!state.infiniteLives && state.lives <= 0) state.lives = state.initialLives;
      updateHud();
    });

    // Tích hợp giọng đọc gốc của trang (#voice-dialog / KVoice) + speechSynthesis
    function syncVoicesList() {
      const raw = ('speechSynthesis' in window ? window.speechSynthesis.getVoices() : []) || [];
      const en = raw.filter(v => /^en(-|_)/i.test(v.lang));
      availableVoices = en.length ? en : raw;
      elVoiceSelect.innerHTML = '';

      const kvoiceOpt = document.createElement('option');
      kvoiceOpt.value = '__kvoice__';
      kvoiceOpt.textContent = 'Giọng KhangFlash đang chọn';
      elVoiceSelect.appendChild(kvoiceOpt);

      availableVoices.forEach(v => {
        const opt = document.createElement('option');
        opt.value = v.voiceURI;
        opt.textContent = `${v.name} (${v.lang})`;
        elVoiceSelect.appendChild(opt);
      });

      elVoiceSelect.value = useSiteKVoice ? '__kvoice__' : (selectedVoiceURI || '__kvoice__');
      if(!availableVoices.length){wrapper.querySelector('#kf-sr-btn-open-native-voice').parentElement.append(wrapper.querySelector('#kf-sr-btn-test-voice'));elVoiceSelect.parentElement.classList.add('kf-sr-hidden');}
      wrapper.querySelector('#kf-sr-tts-rate').closest('label').classList.toggle('kf-sr-hidden',useSiteKVoice);
    }
    syncVoicesList();wrapper.querySelector('#kf-sr-tts-rate').disabled=useSiteKVoice;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', syncVoicesList);
    }

    elVoiceSelect.addEventListener('change', () => {
      if (elVoiceSelect.value === '__kvoice__') {
        useSiteKVoice = true;
      } else {
        useSiteKVoice = false;
        selectedVoiceURI = elVoiceSelect.value;
      }
      wrapper.querySelector('#kf-sr-tts-rate').disabled=useSiteKVoice;wrapper.querySelector('#kf-sr-tts-rate').closest('label').classList.toggle('kf-sr-hidden',useSiteKVoice);cancelCurrentSpeech();audioCache.clear();
      preloadUpcomingAudio([state.currentItem, ...state.queue].filter(Boolean), elDiagCache);
    });

    wrapper.querySelector('#kf-sr-btn-test-voice').addEventListener('click', () => {
      speakText(state.currentItem?.example || 'Targeted language support can bridge the gap.');
    });

    wrapper.querySelector('#kf-sr-btn-open-native-voice').addEventListener('click', () => {
      const dialog = document.getElementById('voice-dialog');
      if (dialog && typeof dialog.showModal === 'function') {
        dialog.showModal();
        return;
      }
      const nativeBtn = [...document.querySelectorAll('button')].find(b =>
        /Chọn giọng|Giọng đọc/i.test(b.textContent || '')
      );
      if (nativeBtn) nativeBtn.click();
    });



    const resize=new ResizeObserver(entries=>{for(const e of entries){if(e.target===elStage)state.geometry.stage=e.contentRect.height;else if(e.target===elCard)state.geometry.card=e.borderBoxSize?.[0]?.blockSize||elCard.offsetHeight;}});resize.observe(elStage);resize.observe(elCard);
    function closeGame(){if(!state.mounted)return;state.mounted=false;clearTimer();cancelAnimationFrame(state.rafId);cancelCurrentSpeech();controller.abort();resize.disconnect();window.speechSynthesis?.removeEventListener?.('voiceschanged',syncVoicesList);nativeShell?.classList.remove('kf-sr-native-hidden');wrapper.remove();if(activeGameClose===closeGame)activeGameClose=null;}
    activeGameClose=closeGame;
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.mounted&&!state.paused&&state.phase!=='ended')setPaused(true,'Tạm dừng khi chuyển tab.');},{signal:controller.signal});
    document.addEventListener('change',e=>{if(e.target.closest?.('#voice-dialog')){cancelCurrentSpeech();audioCache.clear();setTimeout(()=>{if(state.mounted)preloadUpcomingAudio([state.currentItem,...state.queue].filter(Boolean),elDiagCache);},0);}},{signal:controller.signal});
    document.getElementById('voice-dialog')?.addEventListener('close',()=>{cancelCurrentSpeech();preloadUpcomingAudio([state.currentItem,...state.queue].filter(Boolean),elDiagCache);},{signal:controller.signal});
    window.addEventListener('pagehide',closeGame,{signal:controller.signal});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('#voice-dialog[open]')){if(!elSettingsModal.classList.contains('kf-sr-hidden'))elSettingsModal.classList.add('kf-sr-hidden');else if(!state.paused)setPaused(true);}},{signal:controller.signal});
    wrapper.querySelector('#kf-sr-source').addEventListener('change',async e=>{const control=e.target;control.disabled=true;state.loading=true;cancelCurrentSpeech();try{const cards=await loadActiveCardsFromSite(control.value);if(!state.mounted)return;deckPrep=await prepareDeckSmooth(cards,(n,total)=>{if(state.mounted)wrapper.querySelector('#kf-sr-coverage').textContent='Đang chuẩn bị '+n+' / '+total+' thẻ…';});if(!state.mounted)return;updateCoverage();state.phase='ready';state.currentItem=null;state.queue=[];state.rescuedCount=0;state.total=0;elCard.style.visibility='hidden';elInputStatus.textContent='Đã đổi bộ câu. Bấm Bắt đầu trong Cài đặt.';wrapper.querySelector('#kf-sr-btn-restart').textContent='Bắt đầu bộ câu này';updateHud();}catch{elInputStatus.textContent='Chưa tải được bộ câu. Hãy thử lại.';}finally{state.loading=false;control.disabled=false;}});
    wrapper.querySelector('#kf-sr-btn-resume').addEventListener('click',()=>{if(state.phase==='ready')startSession();});
    wrapper.querySelector('#kf-sr-btn-restart').textContent='Bắt đầu chơi →';
    elPauseOverlay.classList.remove('kf-sr-hidden');elPauseReason.textContent='Chọn mức khó rồi bấm Bắt đầu chơi.';wrapper.querySelector('#kf-sr-btn-resume').textContent='Bắt đầu chơi';
    elSettingsModal.classList.remove('kf-sr-hidden');elCard.style.visibility='hidden';elInput.disabled=true;updateHud();
    state.rafId = requestAnimationFrame(tick);
  }

  // ===========================================================================
  // 6. GẮN THẺ CHẾ ĐỘ "CỨU TỪ · NHỚ CÂU VÍ DỤ" VÀO MÀN HÌNH CHỌN CARDBLAST (#stage)
  // ===========================================================================
  function tryInjectModeCardIntoStage() {
    const stage = document.getElementById('stage');
    if (!stage || document.getElementById('kf-sr-root') || document.getElementById('kf-sr-mode-card')) return;

    const nativeGrid=stage.querySelector('.cb-mode-options');if(!nativeGrid)return;
    const text = stage.textContent || '';
    const isBlastPicker =
      text.includes('Card Blast') &&
      (text.includes('Chọn cách chơi') || text.includes('Bắn chữ') || text.includes('Ong Chính Tả'));
    if (!isBlastPicker) return;

    nativeGrid.style.gridTemplateColumns='repeat(auto-fit,minmax(240px,1fr))';
    const card=document.createElement('button');
    card.type='button';card.id='kf-sr-mode-card';card.className='kf-sr-mode-launcher-card';
    card.innerHTML=`<span class="cb-mode-visual sr-mode-visual" aria-hidden="true"><span class="sr-mini-sentence">A little effort<br>can <em>make a difference.</em></span><i>cứu câu</i></span><b>Cứu từ · Nhớ câu</b><small>Ghi nhớ trong ngữ cảnh</small><p>Điền cụm từ còn thiếu trong câu ví dụ. Thử thách hơn với chế độ nhớ cả câu.</p><span id="kf-sr-launch-btn" class="cb-mode-enter">Chọn chế độ →</span>`;
    nativeGrid.appendChild(card);
    card.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();mountSentenceRescueGame(stage).catch(err=>{console.error(err);card.querySelector('p').textContent='Chưa mở được game. Tải lại trang để thử lại.';});});
  }

  injectStyles();
  const observer = new MutationObserver(() => {
    tryInjectModeCardIntoStage();
  });

  function startObserver() {
    const stage = document.getElementById('stage');
    if (!stage) return;
    observer.observe(stage, { childList: true, subtree: true });
    tryInjectModeCardIntoStage();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startObserver, { once: true });
  } else {
    startObserver();
  }

  window.KFCardBlastSentenceRescue = {
    version: MODULE_VERSION,
    locateTargetInExample,gradeUserSubmission,preparePlayableDeck,computeFallDurationMs,computeHintDurationMs,close:()=>activeGameClose?.(),
    mount: stageEl => mountSentenceRescueGame(stageEl || document.getElementById('stage'))
  };
})();
