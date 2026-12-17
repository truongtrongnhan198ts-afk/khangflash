'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { parseHTML } = require('linkedom');

function study() {
  const { document } = parseHTML('<main><section data-study-mounted><div class="td-study-columns"><div data-td="rotate"><div data-td="front"></div><div data-td="back"><div><header><button data-td-action="speak"></button></header><p data-td="meaning"></p><div><h2>Ví dụ</h2><p data-td="example"></p></div></div></div></div><div class="td-study-controls"><button data-rating="1"></button><button data-rating="2"></button><button data-rating="3"></button><button data-rating="4"></button></div></div></section></main>');
  const mount = document.querySelector('main');
  const root = mount.firstElementChild;
  const back = root.querySelector('[data-td="back"]');
  const timers = new Map(), requests = [];
  const context = {
    document, AbortController,
    cancelAnimationFrame() {},
    setTimeout(callback, delay) { timers.set(callback, delay); return callback; },
    clearTimeout(callback) { timers.delete(callback); },
    fetch() { return new Promise(resolve => requests.push(resolve)); }
  };
  context.window = context;
  for (const name of ['flashcard-back.js', 'reference-ui.js']) {
    runInNewContext(readFileSync(join(__dirname, '..', name), 'utf8'), context, { filename: name });
  }
  context.KFlashcardBack.render(root, { id: 'rise', term: 'a sharp rise' }, { example: true }, '', {});
  return {
    back, requests,
    flip: value => context.TDUi.flipStudy(mount, value),
    expire: delay => [...timers].find(([, ms]) => ms === delay)?.[0](),
  };
}

function respond(resolve) {
  resolve({ status: 200, ok: true, json: async () => ({
    'card:rise': [['report a sharp rise', 'ghi nhận mức tăng mạnh']]
  }) });
}

const settle = () => new Promise(resolve => setImmediate(resolve));

test('a second flip recovers collocations that arrived after the first flip timed out', async () => {
  const s = study();
  s.flip(true);
  assert.equal(s.back.style.visibility, 'hidden');
  s.expire(2500);
  assert.equal(s.back.style.visibility, 'visible');
  respond(s.requests[0]);
  await settle();
  assert.doesNotMatch(s.back.textContent, /report a sharp rise/);
  s.flip(false);
  s.flip(true);
  await settle();
  assert.equal(s.back.style.visibility, 'visible');
  assert.match(s.back.textContent, /report a sharp rise/);
  assert.equal(s.requests.length, 1);
});

test('a second flip retries a failed collocation request', async () => {
  const s = study();
  s.flip(true);
  s.requests[0]({ status: 503, ok: false });
  await settle();
  assert.equal(s.back.style.visibility, 'visible');
  s.flip(false);
  s.flip(true);
  assert.equal(s.requests.length, 2);
  respond(s.requests[1]);
  await settle();
  assert.match(s.back.textContent, /report a sharp rise/);
});

test('a hung request expires so later flips can fetch the collocation shard again', async () => {
  const s = study();
  s.flip(true);
  s.expire(2500);
  assert.equal(s.back.style.visibility, 'visible');
  s.expire(8000);
  await settle();
  s.flip(false);
  s.flip(true);
  assert.equal(s.requests.length, 2);
  respond(s.requests[1]);
  await settle();
  assert.match(s.back.textContent, /report a sharp rise/);
});
