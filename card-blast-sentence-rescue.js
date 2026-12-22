(() => {
  'use strict';

  if (typeof window === 'undefined' || location.pathname.startsWith('/admin')) return;
  const MODULE_VERSION = '20261222-rescue-redesign';
  let activeGameClose=null, mountSerial=0;
  if (window.KFCardBlastSentenceRescue?.version === MODULE_VERSION) return;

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
    ).join(' ') + '</span>';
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
    const wholeSentence = difficulty === 'hard';
    const answer = wholeSentence ? item.example : item.matchedText;
    const baseSeconds = wholeSentence ? 14 : 15;
    return Math.round(1000 * baseSeconds * KTypingPace.factor(answer) / Math.max(0.4, speedMultiplier));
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
  function activeCards() {
    if (typeof pool === 'undefined' || !window.FullPlan?.isDictionaryOnlyCard) return [];
    return pool.filter(card => card.studyKind !== 'grammar'
      && !window.FullPlan.isDictionaryOnlyCard(card)
      && (typeof sessionDone === 'undefined' || !sessionDone.has(card.id)));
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
          valid.push({id:card.id,key,term:card.term,definition:v.definition||card.definition||'',partOfSpeech:window.TDUi?.frontWordType(card,v,'')||'',topic:card.topic||card.topics?.[0]||'KhangFlash',example,clozeReady:match.ok,matchedText:match.ok?match.matchedText:card.term,beforeText:match.ok?match.beforeText:example,afterText:match.ok?match.afterText:''});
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

  async function mountSentenceRescueGame(stageContainer) {
    if (!stageContainer) return;
    cancelCurrentSpeech();
    const picker = stageContainer.querySelector('.cb-mode-options');

    const ticket=++mountSerial;if(activeGameClose)activeGameClose();
    await window.KFExpandedBaseReady;
    const rawCards = activeCards();if(ticket!==mountSerial)return;
    const deckPrep = await prepareDeckSmooth(rawCards);
    if (ticket !== mountSerial || (picker && !picker.isConnected)) return;

    // Khởi tạo khung DOM của chế độ chơi
    const wrapper = document.createElement('div');
    wrapper.id = 'kf-sr-root';wrapper.className='td-study-board';wrapper.dataset.srVersion=MODULE_VERSION;
    wrapper.setAttribute('data-sr-theme', 'mint');
    wrapper.innerHTML = `
      <div class="kf-sr-shell">
        <header class="kf-sr-header">
          <h2><span class="sr-title-mark" aria-hidden="true"></span>Cứu từ <span class="sr-title-divider">·</span> Nhớ câu</h2>
          <button id="kf-sr-btn-back" class="kf-sr-btn-soft" type="button">← Đổi cách chơi</button>
        </header>
        <aside class="sr-hud" aria-label="Tiến độ phiên chơi">
          <div class="sr-mode-status"><strong id="kf-sr-mode-hint"></strong><span id="kf-sr-queue"></span></div>
          <div class="sr-score">
            <span>Câu đã cứu</span><strong><b id="kf-sr-rescued">0</b><span class="sr-total"> / <span id="kf-sr-total">0</span></span></strong>
            <div class="sr-progress" aria-hidden="true"><i id="kf-sr-progress"></i></div>
          </div>
          <div class="sr-stats">
            <div><span>Chuỗi đúng</span><strong id="kf-sr-streak">0</strong></div>
            <div><span>Mạng còn</span><strong id="kf-sr-lives">3</strong></div>
          </div>
          <div class="sr-actions">
            <button id="kf-sr-btn-pause" class="kf-sr-btn-soft" type="button">Tạm dừng</button>
            <button id="kf-sr-btn-theme" class="kf-sr-btn-soft" type="button">Màu <span id="kf-sr-theme-name">Mint</span></button>
            <button id="kf-sr-btn-fullscreen" class="kf-sr-btn-soft" type="button" aria-pressed="false">Phóng to</button>
            <button id="kf-sr-btn-settings" class="kf-sr-btn-soft" type="button">Cài đặt</button>
          </div>
        </aside>
        <section id="kf-sr-stage" class="kf-sr-stage" aria-label="Sân chơi">
          <div class="sr-timer kf-sr-hidden" id="kf-sr-timer">
            <span>Thời gian còn</span>
            <div class="sr-track" aria-hidden="true"><i id="kf-sr-time-fill"></i></div>
            <strong id="kf-sr-allowance"></strong>
          </div>
          <article id="kf-sr-card" class="kf-sr-card">
            <div class="sr-card-meta">
              <div><span id="kf-sr-topic"></span><span id="kf-sr-pos"></span></div>
              <button id="kf-sr-btn-speak" class="kf-sr-btn-soft" type="button">Nghe câu</button>
            </div>
            <p class="sr-meaning"><span>Nghĩa</span><strong id="kf-sr-meaning"></strong></p>
            <div id="kf-sr-hard-wrap" class="sr-countdown kf-sr-hidden">
              <div><span>Đọc và ghi nhớ câu</span><span id="kf-sr-hard-time"></span></div>
              <div class="sr-track"><i id="kf-sr-hard-fill"></i></div>
            </div>
            <div id="kf-sr-hint-wrap" class="sr-countdown kf-sr-hidden">
              <div><span id="kf-sr-hint-label"></span><span id="kf-sr-hint-time"></span></div>
              <div class="sr-track"><i id="kf-sr-hint-fill"></i></div>
            </div>
            <p id="kf-sr-sentence" class="kf-sr-sentence"></p>
            <div id="kf-sr-feedback-box" class="sr-feedback kf-sr-hidden">
              <p id="kf-sr-feedback-text" role="status"></p>
              <button id="kf-sr-btn-next-miss" class="kf-sr-btn-primary kf-sr-hidden" type="button">Câu tiếp theo →</button>
            </div>
          </article>
          <div class="kf-sr-floor" aria-hidden="true"></div>
          <div id="kf-sr-pause-overlay" class="kf-sr-overlay kf-sr-hidden">
            <section class="sr-overlay-panel" aria-labelledby="kf-sr-pause-title">
              <span class="sr-panel-mark" aria-hidden="true">Ⅱ</span>
              <h3 id="kf-sr-pause-title">Đang tạm dừng</h3>
              <p id="kf-sr-pause-reason"></p>
              <label class="sr-pause-speed">Tốc độ rơi <input id="kf-sr-pause-speed" type="range" min="0.5" max="1.8" step="0.1" value="1" /><b id="kf-sr-pause-speed-lbl">1.0x</b></label>
              <div class="sr-overlay-actions">
                <button id="kf-sr-btn-resume" class="kf-sr-btn-primary" type="button">Tiếp tục chơi</button>
                <button id="kf-sr-btn-restart-overlay" class="kf-sr-btn-soft" type="button">Chơi lại từ đầu</button>
              </div>
            </section>
          </div>
          <div id="kf-sr-end-overlay" class="kf-sr-overlay kf-sr-hidden">
            <section class="sr-overlay-panel" aria-labelledby="kf-sr-end-title">
              <span class="sr-panel-mark" aria-hidden="true">✓</span>
              <h3 id="kf-sr-end-title"></h3>
              <div class="sr-results">
                <div><span>Đã cứu</span><b id="kf-sr-end-rescued">0/0</b></div>
                <div><span>Chạm đáy</span><b id="kf-sr-end-missed">0</b></div>
                <div><span>Chuỗi cao nhất</span><b id="kf-sr-end-streak">0</b></div>
              </div>
              <button id="kf-sr-btn-play-again" class="kf-sr-btn-primary" type="button">Chơi lại →</button>
            </section>
          </div>
        </section>
        <section class="kf-sr-dock" aria-label="Trả lời">
          <form id="kf-sr-form" autocomplete="off">
            <input aria-label="Câu trả lời" id="kf-sr-input" type="text" class="kf-sr-input" spellcheck="false" autocapitalize="off" enterkeyhint="go" />
            <button id="kf-sr-btn-submit" class="kf-sr-btn-primary" type="submit">Cứu câu <kbd>↵</kbd></button>
          </form>
          <div class="sr-dock-meta">
            <span id="kf-sr-input-status" role="status"></span>
            <div class="sr-hints">
              <button id="kf-sr-btn-hint-word" class="kf-sr-btn-soft" type="button" title="Alt+H">Hiện từ</button>
              <button id="kf-sr-btn-hint-sent" class="kf-sr-btn-soft" type="button">Hiện cả câu</button>
            </div>
          </div>
          <span id="kf-sr-audio-state" role="status"></span>
          <span id="kf-sr-audio-err" class="kf-sr-hidden">Âm thanh lỗi</span>
          <button id="kf-sr-btn-retry-audio" class="kf-sr-btn-soft kf-sr-hidden" type="button">Thử lại âm thanh</button>
        </section>
      </div>
      <div id="kf-sr-settings-modal" class="kf-sr-modal-backdrop kf-sr-hidden" role="dialog" aria-modal="true" aria-labelledby="kf-sr-settings-title">
        <section class="sr-settings-panel">
          <div class="sr-settings-intro">
            <div>
              <span class="sr-eyebrow">Cứu từ · Nhớ câu</span>
              <h3 id="kf-sr-settings-title">Chọn cách chơi</h3>
              <p>Điền cụm từ trong câu ví dụ trước khi chạm đáy, hoặc thử nhớ cả câu.</p>
            </div>
            <button id="kf-sr-btn-close-settings" class="kf-sr-btn-soft" type="button" aria-label="Đóng cài đặt">✕</button>
          </div>
          <div class="sr-settings-body">
            <div class="sr-difficulties" role="group" aria-label="Độ khó">
              <button type="button" data-sr-diff="easy" class="kf-sr-diff-btn"><span class="sr-tiling" aria-hidden="true"><i>m</i><i></i><i></i><i></i></span><b>Điền có gợi ý</b><small>Dễ · Có sẵn chữ đầu</small></button>
              <button type="button" data-sr-diff="medium" class="kf-sr-diff-btn"><span class="sr-tiling" aria-hidden="true"><i></i><i></i><i></i><i></i></span><b>Tự nhớ cụm</b><small>Vừa · Dựa vào ngữ cảnh</small></button>
              <button type="button" data-sr-diff="hard" class="kf-sr-diff-btn"><span class="sr-tiling sr-tiling-lines" aria-hidden="true"><i></i><i></i></span><b>Nhớ cả câu</b><small>Khó · Đọc rồi gõ lại</small></button>
            </div>
            <p id="kf-sr-coverage" class="sr-coverage"></p>
            <label class="sr-setting">
              <span>Tốc độ rơi <b id="kf-sr-set-speed-lbl">1.0x</b></span>
              <input id="kf-sr-set-speed" type="range" min="0.5" max="1.8" step="0.1" value="1" />
            </label>
            <label class="sr-setting">
              <span>Số mạng</span>
              <select id="kf-sr-lives-select">
                <option value="3" selected>3 mạng</option><option value="5">5 mạng</option><option value="7">7 mạng</option><option value="infinite">Vô hạn</option>
              </select>
            </label>
            <div class="sr-setting sr-voice-setting">
              <div class="sr-voice-header"><b>Giọng đọc</b><button id="kf-sr-btn-open-native-voice" class="kf-sr-btn-soft" type="button">Đổi giọng</button></div>
              <div class="sr-voice-preview"><select id="kf-sr-voice-select" aria-label="Giọng đọc"></select><button id="kf-sr-btn-test-voice" class="kf-sr-btn-soft" type="button">Nghe thử</button></div>
              <div class="sr-voice-options">
                <label>Tốc độ đọc <select id="kf-sr-tts-rate"><option value="0.85">0.85x</option><option value="1" selected>1.0x</option><option value="1.15">1.15x</option></select></label>
                <label><input id="kf-sr-auto-tts" type="checkbox" /> Tự đọc khi cứu đúng</label>
              </div>
            </div>
          </div>
          <div class="sr-settings-footer">
            <button id="kf-sr-btn-save-settings" class="kf-sr-btn-soft" type="button">Lưu cài đặt</button>
            <button id="kf-sr-btn-restart" class="kf-sr-btn-primary" type="button">Bắt đầu chơi →</button>
          </div>
        </section>
      </div>
      <span id="kf-sr-diag-cache" hidden></span>
    `;

    const nativeShell=stageContainer.querySelector('.cb-shell, .td-study-board');
    const gameHost=nativeShell?.parentElement||stageContainer;
    if(nativeShell){nativeShell.classList.add('kf-sr-native-hidden');gameHost.insertBefore(wrapper,nativeShell);}else gameHost.prepend(wrapper);
    const controller = new AbortController();
    const fullscreenButton = wrapper.querySelector('#kf-sr-btn-fullscreen');
    function setFullscreen(expanded) {
      wrapper.classList.toggle('sr-is-fullscreen', expanded);
      if (expanded) document.body.append(wrapper);
      else if (nativeShell) gameHost.insertBefore(wrapper, nativeShell);
      else gameHost.prepend(wrapper);
      fullscreenButton.textContent = expanded ? 'Thu nhỏ' : 'Phóng to';
      fullscreenButton.setAttribute('aria-pressed', String(expanded));
      if (!state.paused && state.phase !== 'ended') setPaused(true);
      else fullscreenButton.focus();
    }
    fullscreenButton.addEventListener('click', () => {
      setFullscreen(!wrapper.classList.contains('sr-is-fullscreen'));
    });

    // Tham chiếu phần tử
    const clozeCount = deckPrep.valid.filter(item => item.clozeReady).length;
    wrapper.querySelector('#kf-sr-coverage').textContent = deckPrep.valid.length
      ? `${clozeCount} câu điền cụm · ${deckPrep.valid.length} câu để luyện nhớ`
      : 'Bộ từ này chưa có câu ví dụ để chơi.';
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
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
    const elShell = wrapper.querySelector('.kf-sr-shell');
    const elTimer = wrapper.querySelector('#kf-sr-timer');
    const elTimeFill = wrapper.querySelector('#kf-sr-time-fill');
    const elProgress = wrapper.querySelector('#kf-sr-progress');
    const elStreak = wrapper.querySelector('#kf-sr-streak');
    const elResume = wrapper.querySelector('#kf-sr-btn-resume');
    const elPauseButton = wrapper.querySelector('#kf-sr-btn-pause');
    const elStart = wrapper.querySelector('#kf-sr-btn-restart');
    const elSave = wrapper.querySelector('#kf-sr-btn-save-settings');
    const elCloseSettings = wrapper.querySelector('#kf-sr-btn-close-settings');
    const elLivesSelect = wrapper.querySelector('#kf-sr-lives-select');
    wrapper.querySelector('#kf-sr-auto-tts').checked = autoReadOnRescue;
    wrapper.querySelector('#kf-sr-tts-rate').value = String(ttsRate);

    const state = {
      mounted: true,
      total:0,completed:new Set(),hadError:false, geometry:{stage:500,card:180},perf:{frames:0,gaps:0,max:0,total:0,reported:0},
      themeIdx: 0,
      difficulty: 'easy',
      selectedDifficulty: 'easy',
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

      wrapper.dataset.srPhase = state.phase;
      elLives.textContent = state.infiniteLives ? '∞' : String(state.lives);
      elStreak.textContent = String(state.streak);
      elRescued.textContent = String(state.rescuedCount);
      const ready = state.phase === 'ready';
      const total = ready ? (state.difficulty === 'hard' ? deckPrep.valid.length : clozeCount) : state.total;
      elTotal.textContent = String(total);
      elProgress.style.transform = `scaleX(${total ? state.rescuedCount / total : 0})`;
      elQueue.textContent = ready ? '' : `Còn ${total - state.rescuedCount} câu`;
      elTimer.classList.toggle('kf-sr-hidden', ready || state.phase === 'ended');
      elPauseButton.disabled = ready || state.phase === 'ended';
      elSave.hidden = ready || state.phase === 'ended' || state.selectedDifficulty !== state.difficulty;
      elStart.disabled = !(state.selectedDifficulty === 'hard' ? deckPrep.valid.length : clozeCount);
      elStart.textContent = ready ? 'Bắt đầu chơi →' : 'Chơi lại từ đầu →';

      wrapper.querySelectorAll('.kf-sr-diff-btn').forEach(btn => {
        const active = btn.dataset.srDiff === state.selectedDifficulty;
        btn.setAttribute('aria-pressed',String(active));
      });

      const hints = {
        easy: 'Điền có gợi ý',
        medium: 'Tự nhớ cụm',
        hard: 'Nhớ cả câu'
      };
      elModeHint.textContent = hints[state.difficulty];
      elInput.placeholder =
        state.difficulty === 'hard'
          ? 'Gõ lại cả câu tiếng Anh…'
          : 'Gõ cụm từ còn thiếu…';
    }

    function renderCardContent() {
      const item = state.currentItem;
      if (!item) return;

      const label=window.TDUi?.wordTypeLabel(item.topic)||item.topic;
      elTopic.textContent=label;
      elTopic.hidden=label===item.partOfSpeech;
      elPos.textContent=item.partOfSpeech;
      elPos.hidden=!item.partOfSpeech;
      elMeaning.textContent = item.definition;
      updateClock();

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
      const firstLetter = state.difficulty === 'easy' ? stripMinorPunctuation(state.currentItem.matchedText)[0] : '';
      groups.forEach((group, i) => {
        Array.from(group.children).forEach((tile, j) => {
          const cell = preview.words[i]?.[j];
          const hint = i === 0 && j === 0 ? firstLetter : '';
          tile.textContent = cell?.character || hint || '';
          tile.toggleAttribute('data-hint', !!hint && !cell?.character);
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

    function updateClock() {
      const remaining = Math.max(0, state.fallDurationMs - state.fallElapsedMs);
      const seconds = `${Math.ceil(remaining / 1000)} giây`;
      if (elAllowance.textContent !== seconds) elAllowance.textContent = seconds;
      elTimer.classList.toggle('is-urgent', remaining < 4500);
      elTimeFill.style.transform = `scaleX(${remaining / Math.max(1, state.fallDurationMs)})`;
    }

    function updateCardPos() {
      const sh = state.geometry.stage;
      const ch = state.geometry.card;
      const maxY = Math.max(0, sh - ch - 65);
      const ratio = Math.min(1, Math.max(0, state.fallElapsedMs / Math.max(1, state.fallDurationMs)));
      const y = 50 + (reducedMotion.matches ? 0 : ratio * maxY);
      elCard.style.setProperty('--sr-fall', `${y.toFixed(1)}px`);
      updateClock();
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
      elInputStatus.textContent = state.difficulty === 'hard'
        ? 'Gõ cả câu · Enter để kiểm tra'
        : 'Gõ phần còn thiếu · Enter để kiểm tra';
      if (!state.paused) elInput.focus();

      preloadUpcomingAudio([next, ...state.queue.slice(0, 2)], elDiagCache);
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
      elFeedbackText.textContent = needsRepeat
        ? '✓ Đã sửa đúng. Câu này sẽ quay lại để luyện thêm.'
        : '✓ Chính xác! Đã cứu câu.';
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
      elFeedbackText.textContent = !state.infiniteLives && state.lives === 0
        ? 'Hết giờ. Xem lại đáp án trước khi xem kết quả.'
        : 'Hết giờ. Xem đáp án, câu này sẽ quay lại để luyện thêm.';
      elBtnNextMiss.textContent = !state.infiniteLives && state.lives === 0 ? 'Xem kết quả →' : 'Câu tiếp theo →';
      elBtnNextMiss.classList.remove('kf-sr-hidden');
      updateHud();

      elBtnNextMiss.focus();
    }

    function finishSession(completed) {
      clearTimer();
      cancelCurrentSpeech();
      state.phase = 'ended';
      elInput.disabled = true;
      elEndTitle.textContent = completed
        ? 'Đã cứu hết các câu'
        : 'Đã hết mạng';
      elEndRescued.textContent = `${state.rescuedCount}/${state.total}`;
      elEndMissed.textContent = String(state.missedCount);
      elEndStreak.textContent = String(state.bestStreak);
      elEndOverlay.classList.remove('kf-sr-hidden');
      updateHud();
      wrapper.querySelector('#kf-sr-btn-play-again').focus();
    }

    function setPaused(flag, reason = '') {
      if (state.phase === 'ended') return;
      state.paused = Boolean(flag);
      if (state.paused) {
        clearTimer();
        cancelCurrentSpeech();
        elPauseReason.textContent =
          reason || 'Thời gian và chuyển động đã dừng. Bấm Tiếp tục chơi khi bạn sẵn sàng.';
        elPauseOverlay.classList.remove('kf-sr-hidden');
        wrapper.querySelector('#kf-sr-pause-title').textContent = 'Đang tạm dừng';
        elPauseButton.textContent = 'Tiếp tục';
        elResume.focus();
      } else {
        elPauseOverlay.classList.add('kf-sr-hidden');
        elPauseButton.textContent = 'Tạm dừng';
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
      state.difficulty = state.selectedDifficulty;
      applySettings();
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
      elShell.inert = false;
      elPauseButton.textContent = 'Tạm dừng';
      state.lastFrameTime = performance.now();
      spawnNextCard();
    }

    function tick(now) {
      if (!state.mounted || !wrapper.isConnected || !gameHost.isConnected) {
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
    elResume.addEventListener('click', () => state.phase === 'ready' ? openSettings() : setPaused(false));
    wrapper.querySelector('#kf-sr-btn-restart-overlay').addEventListener('click', startSession);
    wrapper.querySelector('#kf-sr-btn-restart').addEventListener('click', startSession);
    wrapper.querySelector('#kf-sr-btn-play-again').addEventListener('click', startSession);

    wrapper.querySelector('#kf-sr-btn-back').addEventListener('click', () => {
      closeGame();
    });

    // Cài đặt: mở tạm dừng ngay; đóng/lưu giữ nguyên tạm dừng cho đến khi bấm Tiếp tục
    function openSettings() {
      if (state.phase !== 'ready' && state.phase !== 'ended') setPaused(true);
      state.selectedDifficulty = state.difficulty;
      elLivesSelect.value = state.infiniteLives ? 'infinite' : String(state.initialLives);
      elShell.inert = true;
      elSettingsModal.classList.remove('kf-sr-hidden');
      updateHud();
      elSettingsModal.querySelector('[aria-pressed="true"]')?.focus();
    }

    function closeSettings() {
      elSettingsModal.classList.add('kf-sr-hidden');
      elShell.inert = false;
      state.selectedDifficulty = state.difficulty;
      if (state.phase === 'ended') wrapper.querySelector('#kf-sr-btn-play-again').focus();
      else elResume.focus();
    }

    function applySettings() {
      const lives = elLivesSelect.value;
      state.infiniteLives = lives === 'infinite';
      if (!state.infiniteLives) {
        const limit = Number(lives);
        if (limit !== state.initialLives) state.lives = limit;
        state.initialLives = limit;
      }
      ttsRate = Number(wrapper.querySelector('#kf-sr-tts-rate').value) || 1;
      autoReadOnRescue = wrapper.querySelector('#kf-sr-auto-tts').checked;
      cancelCurrentSpeech();
    }

    wrapper.querySelector('#kf-sr-btn-settings').addEventListener('click', openSettings);
    elCloseSettings.addEventListener('click', closeSettings);
    elSave.addEventListener('click', () => {
      applySettings();
      closeSettings();
      updateHud();
    });

    wrapper.querySelectorAll('.kf-sr-diff-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedDifficulty = btn.dataset.srDiff;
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
        updateClock();
      }
      updateHud();
    };
    wrapper.querySelector('#kf-sr-set-speed').addEventListener('input', onSpeedInput);
    wrapper.querySelector('#kf-sr-pause-speed').addEventListener('input', onSpeedInput);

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
      const voicePreview = wrapper.querySelector('.sr-voice-preview');
      const testVoice = wrapper.querySelector('#kf-sr-btn-test-voice');
      (availableVoices.length ? voicePreview : wrapper.querySelector('.sr-voice-header')).append(testVoice);
      voicePreview.classList.toggle('kf-sr-hidden', !availableVoices.length);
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
      preloadUpcomingAudio([state.currentItem, ...state.queue.slice(0, 3)].filter(Boolean), elDiagCache);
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
    document.addEventListener('change',e=>{if(e.target.closest?.('#voice-dialog')){cancelCurrentSpeech();audioCache.clear();setTimeout(()=>{if(state.mounted)preloadUpcomingAudio([state.currentItem,...state.queue.slice(0, 3)].filter(Boolean),elDiagCache);},0);}},{signal:controller.signal});
    document.getElementById('voice-dialog')?.addEventListener('close',()=>{cancelCurrentSpeech();preloadUpcomingAudio([state.currentItem,...state.queue.slice(0, 3)].filter(Boolean),elDiagCache);},{signal:controller.signal});
    window.addEventListener('pagehide',closeGame,{signal:controller.signal});
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || document.querySelector('#voice-dialog[open]')) return;
      if (!elSettingsModal.classList.contains('kf-sr-hidden')) closeSettings();
      else if (wrapper.classList.contains('sr-is-fullscreen')) setFullscreen(false);
      else if (!state.paused && state.phase !== 'ended') setPaused(true);
    }, {signal:controller.signal});
    elPauseOverlay.classList.remove('kf-sr-hidden');
    wrapper.querySelector('#kf-sr-pause-title').textContent = 'Sẵn sàng chơi?';
    elPauseReason.textContent = 'Chọn mức độ và tốc độ để bắt đầu.';
    elResume.textContent = 'Chọn cách chơi →';
    elCard.style.visibility = 'hidden';
    elInput.disabled = true;
    updateHud();
    openSettings();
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
    const card = document.createElement('button');
    card.type = 'button';
    card.id = 'kf-sr-mode-card';
    card.className = 'kf-sr-mode-launcher-card';
    card.innerHTML=`<span class="cb-mode-visual sr-mode-visual" aria-hidden="true"><span class="sr-mini-sentence">Small changes can<br><em>make a difference.</em></span></span><b>Cứu từ · Nhớ câu</b><p>Điền cụm từ còn thiếu hoặc gõ lại cả câu từ trí nhớ.</p><span id="kf-sr-launch-btn" class="cb-mode-enter">Chọn chế độ →</span>`;
    nativeGrid.appendChild(card);
    card.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();mountSentenceRescueGame(stage).catch(err=>{console.error(err);card.querySelector('p').textContent='Chưa mở được game. Tải lại trang để thử lại.';});});
  }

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
