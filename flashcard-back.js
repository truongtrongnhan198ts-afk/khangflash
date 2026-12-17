'use strict';
window.KFlashcardBack = (() => {
  const panels = new WeakMap();
  const shards = new Map();
  const normalize = term => term.toLowerCase().replace(/[’‘]/g, "'").trim().replace(/\s+/g, ' ');

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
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

  function renderCollocationNode(entry) {
    const parsed = parseCollocationItem(entry);
    if (!parsed) return null;
    const li = element('li', parsed.vi ? 'kf-colloc-item kf-colloc-bilingual' : 'kf-colloc-item');
    li.append(element('span', 'kf-colloc-en', parsed.en));
    if (parsed.vi) li.append(element('span', 'kf-colloc-vi', parsed.vi));
    return li;
  }

  function load(term, cardId) {
    let hash = 2166136261;
    for (let i = 0; i < term.length; i++) hash = Math.imul(hash ^ term.charCodeAt(i), 16777619);
    const termShard = (hash >>> 0) % 32;
    const shard = window.KCardLanguageData?.shard(cardId, termShard) ?? termShard;
    if (!shards.has(shard)) {
      const controller = new AbortController();
      const options = {signal: controller.signal};
      let timer;
      const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('Collocations timed out'));
        }, 8000);
      });
      const response = fetch('/flashcard-collocations/' + shard + '.json?v=3', options).then(result => {
        // GitHub web uploads may place the generated shards at the repository root.
        return result.status === 404 ? fetch('/' + shard + '.json?v=3', options) : result;
      }).then(result => {
        if (!result.ok) throw new Error('Collocations unavailable');
        return result.json();
      });
      shards.set(shard, Promise.race([response, deadline]).catch(() => {
        shards.delete(shard);
        return null;
      }).finally(() => clearTimeout(timer)));
    }
    return shards.get(shard).then(rows => {
      if (!rows) return null;
      return rows['card:' + cardId] ?? (shard === termShard ? rows[term] : undefined) ?? [];
    });
  }

  function setup(root) {
    const back = root.querySelector('[data-td="back"]');
    const meaning = back.querySelector('[data-td="meaning"]');
    const original = meaning.parentElement;
    const header = original.firstElementChild;
    const example = back.querySelector('[data-td="example"]');
    const exampleColumn = example.parentElement;
    exampleColumn.classList.add('kf-back-example');
    const exampleHeader = exampleColumn.firstElementChild;
    exampleHeader.classList.add('kf-back-example-heading');
    const speaker = header.querySelector('[data-td-action="speak"]');
    speaker.title = 'Nghe câu ví dụ';
    speaker.setAttribute('aria-label', speaker.title);
    exampleHeader.append(speaker);
    const translation = element('p', 'kf-back-translation');
    const vocabulary = element('section', 'kf-back-box kf-back-example-vocabulary');
    const vocabularyList = element('ul', '');
    vocabulary.append(element('h3', '', 'Từ vựng & cụm từ'), vocabularyList);
    example.after(translation, vocabulary);
    const secondExample = element('section', 'kf-back-box kf-back-second-example');
    const secondHeader = element('div', 'kf-back-example-heading');
    const secondSpeaker = speaker.cloneNode(true);
    secondSpeaker.removeAttribute('data-td-action');
    secondSpeaker.title = 'Nghe ví dụ 2';
    secondSpeaker.setAttribute('aria-label', secondSpeaker.title);
    const applicationFrame = element('p', 'kf-back-application-frame');
    secondHeader.append(element('h3', '', 'Khung ứng dụng'), secondSpeaker);
    const secondText = element('p', 'kf-back-second-text');
    secondText.lang = 'en';
    const secondTranslation = element('p', 'kf-back-translation');
    secondExample.append(secondHeader, applicationFrame, secondText, secondTranslation);
    const explanation = element('section', 'kf-back-box kf-back-analysis');
    const explanationText = element('p', '');
    explanation.append(element('h3', '', 'Hiểu câu'), explanationText);
    exampleColumn.append(explanation, secondExample);
    const speak = (event, text) => {
      if (!text) return;
      event.stopPropagation();
      window.KVoice?.speak(text);
    };
    speaker.addEventListener('click', event => speak(event, speaker.dataset.exampleSentence));
    secondSpeaker.addEventListener('click', event => speak(event, secondText.textContent));

    const columns = element('div', 'kf-back-columns');
    columns.setAttribute('role', 'region');
    columns.setAttribute('aria-label', 'Nghĩa, cụm từ và ví dụ');
    const meaningColumn = element('div', 'kf-back-meaning');
    const usage = element('section', 'kf-back-box');
    const usageText = element('p', 'kf-back-usage');
    usage.append(element('h3', '', 'Dùng khi nào?'), usageText);
    const collocations = element('section', 'kf-back-box');
    const list = element('ul', 'kf-back-collocations');
    collocations.append(element('h3', '', 'Cụm hay đi cùng'), list);
    meaningColumn.append(header, meaning, usage, collocations);
    columns.append(meaningColumn, exampleColumn);
    original.replaceWith(columns);

    const ratingRow = element('div', 'kf-back-ratings');
    root.querySelector('.td-study-columns').after(ratingRow);
    const controls = root.querySelector('.td-study-controls');
    const ratings = [1, 2, 3, 4].map(rating => {
      const button = controls.querySelector('[data-rating="' + rating + '"]');
      const marker = document.createComment('rating location');
      button.before(marker);
      return {button, marker};
    });
    return {
      exampleColumn, speaker, translation, secondExample, secondText, secondTranslation,
      explanation, explanationText, vocabulary, vocabularyList, applicationFrame, usage, usageText, collocations, list, ratingRow, ratings,
    };
  }

  function setFlipped(root, flipped) {
    const panel = panels.get(root);
    if (!panel) return false;
    root.classList.toggle('kf-back-open', flipped);
    for (const rating of panel.ratings) {
      const {button, marker} = rating;
      const interval = button.querySelector('[class~="text-[11px]"]');
      if (flipped) {
        if (interval) {
          if (interval !== rating.interval || interval.textContent !== rating.backLabel) {
            rating.interval = interval;
            rating.label = interval.textContent;
          }
          const date = button.dataset.reviewDue?.split('-').reverse().slice(0, 2).join('/');
          rating.backLabel = '(' + (date && Number(button.dataset.rating) >= 3
            ? date : rating.label.replace(/\s*·\s*\d+$/, '')) + ')';
          interval.textContent = rating.backLabel;
        }
        if (button.parentElement !== panel.ratingRow) panel.ratingRow.append(button);
      } else {
        if (interval && interval === rating.interval) interval.textContent = rating.label;
        rating.interval = null;
        if (marker.nextSibling !== button) marker.after(button);
      }
    }
    return true;
  }

  function render(root, card, options, usage, variant) {
    let panel = panels.get(root);
    if (!panel) {
      panel = setup(root);
      panels.set(root, panel);
    }
    panel.exampleColumn.hidden = !options.example;
    const rich = !!variant?.secondExample;
    panel.speaker.dataset.exampleSentence = rich ? variant.example : '';
    panel.translation.textContent = rich ? variant.exampleTranslation : '';
    panel.translation.hidden = !rich;
    panel.vocabulary.hidden = !rich;
    panel.vocabularyList.replaceChildren();
    if (rich) {
      const sample = normalize(variant.example);
      const padded = ' ' + sample.replace(/[.,!?;:()]/g, ' ') + ' ';
      const contextualPhrases = (variant.collocations || [])
        .map(parseCollocationItem)
        .filter(item => item && normalize(item.en) !== normalize(card.term)
          && padded.includes(' ' + normalize(item.en) + ' '));
      for (const item of [{en: card.term, vi: variant.definition}, ...contextualPhrases]) {
        const li = element('li', '');
        li.append(element('strong', '', item.en), document.createTextNode(': ' + item.vi));
        panel.vocabularyList.append(li);
      }
    }
    panel.applicationFrame.textContent = rich ? card.term : '';
    panel.secondExample.hidden = !rich;
    panel.secondText.textContent = variant?.secondExample ?? '';
    panel.secondTranslation.textContent = variant?.secondExampleTranslation ?? '';
    const context = [variant?.usage, variant?.originalSource?.usage, card.usage]
      .find(value => typeof value === 'string' && value.trim())?.trim();
    const usageHint = (rich && context) || usage || (card.id === '174695a93d95c0'
      ? 'Dùng khi nói về bậc học, chương trình hoặc chính sách giáo dục. Primary school thường chỉ trường tiểu học.'
      : '');
    const analysis = rich ? (variant.exampleExplanation?.trim() || usage) : '';
    panel.usage.hidden = !usageHint;
    panel.usageText.textContent = usageHint;
    panel.explanation.hidden = !analysis || analysis === usageHint;
    panel.explanationText.textContent = panel.explanation.hidden ? '' : analysis;
    const term = normalize(card.term);
    const inline = window.KCardLanguageData?.collocations(card.id) ?? variant?.collocations;
    if (panel.cardId !== card.id || panel.term !== term || panel.inline !== inline) {
      stopPreparing(root);
      panel.cardId = card.id;
      panel.term = term;
      panel.inline = inline;
      panel.collocationsReady = false;
      panel.collocations.hidden = true;
      panel.list.replaceChildren();
    }
    prepareCollocations(root);
  }

  function prepareCollocations(root) {
    const panel = panels.get(root);
    if (!panel || panel.collocationsReady) return;
    if (panel.pending) return panel.pending;

    const draw = phrases => {
      const nodes = phrases.map(renderCollocationNode).filter(Boolean);
      if (!nodes.length) return;
      panel.list.replaceChildren(...nodes);
      panel.collocations.hidden = false;
    };
    if (panel.inline?.length) {
      draw(panel.inline);
      panel.collocationsReady = true;
      return;
    }

    const request = {};
    panel.request = request;
    panel.pending = load(panel.term, panel.cardId).then(items => {
      if (panel.request !== request || !Array.isArray(items)) return;
      draw(items);
      panel.collocationsReady = true;
    }).finally(() => {
      if (panel.request === request) panel.pending = null;
    });
    return panel.pending;
  }

  function pending(root) { return panels.get(root)?.pending; }

  function stopPreparing(root) {
    const panel = panels.get(root);
    if (!panel?.pending) return;
    panel.request = null;
    panel.pending = null;
  }

  // Fit the study frame without changing the layout of the practice games.
  let fittedRoot;
  let frameObserver;
  let frameRequest;
  let fittedSize;
  let clearTools;
  let measureFrame;

  function fit(root) {
    if (root === fittedRoot) { measureFrame?.(); return; }
    if (root !== fittedRoot) {
      frameObserver?.disconnect();
      clearTools?.();
      cancelAnimationFrame(frameRequest);
      fittedRoot = root;
      fittedSize = '';
      measureFrame = null;
      root.classList.add('kf-fit-study');
      const frame = root.querySelector('.td-study-frame');
      const scroll = root.querySelector('.td-study-scroll');
      if (!frame || !scroll) return;

      const rail = frame.querySelector('.td-study-rail');
      const compact = matchMedia('(max-width: 760px)');
      if (rail && typeof rail.showPopover === 'function') {
        const tools = element('button', 'kf-fit-tools', 'Công cụ thẻ');
        tools.type = 'button';
        rail.id = 'kf-fit-study-tools';
        tools.setAttribute('popovertarget', rail.id);
        tools.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
        });
        frame.prepend(tools);
        const syncTools = () => {
          if (compact.matches) rail.setAttribute('popover', 'auto');
          else rail.removeAttribute('popover');
        };
        compact.addEventListener('change', syncTools);
        clearTools = () => compact.removeEventListener('change', syncTools);
        syncTools();
      }

      const readSize = () => [scroll.clientWidth, scroll.clientHeight, frame.offsetWidth, frame.offsetHeight].join(':');
      const measure = () => {
        frameRequest = 0;
        if (!root.isConnected) { frameObserver?.disconnect(); clearTools?.(); return; }
        const size = readSize();
        if (fittedSize === size) return;
        const padding = getComputedStyle(scroll);
        const height = scroll.clientHeight - parseFloat(padding.paddingTop) - parseFloat(padding.paddingBottom) - 1;
        const assess = scale => {
          frame.style.setProperty('--kf-frame-scale', scale);
          return frame.offsetHeight * scale;
        };
        if (height > 0 && assess(1) > height) {
          let low = 0;
          let high = 1;
          // Wider logical lines let lengthy examples fit at a larger text size.
          for (let i = 0; i < 6; i++) {
            const middle = (low + high) / 2;
            if (assess(middle) <= height) low = middle;
            else high = middle;
          }
          assess(low || height / frame.offsetHeight);
        }
        fittedSize = readSize();
      };
      measureFrame = measure;
      frameObserver = new ResizeObserver(() => {
        if (!frameRequest) frameRequest = requestAnimationFrame(measure);
      });
      frameObserver.observe(frame);
      frameObserver.observe(scroll);
      measure();
    }
  }
  return {render, setFlipped, pending, prepareCollocations, stopPreparing, fit, parseCollocationItem};
})();
