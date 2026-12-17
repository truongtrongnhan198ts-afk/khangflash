import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { alternatives, matchesAnswer, scoreTest } from '../ielts/core.mjs';
import { readingPassageHtml } from '../ielts/question-context.mjs';

const require = createRequire(import.meta.url);
const { parseHTML } = require('linkedom');
const json = name => JSON.parse(readFileSync(new URL('../ielts/' + name + '.json', import.meta.url)));
const catalog = json('catalog').tests;
const dom = parseHTML('<html></html>').document;
const source = id => {
  const reader = dom.createElement('div');
  reader.innerHTML = json('sources/' + id).html;
  return reader;
};

test('the Reading desk starts at the active passage and ends before its questions', () => {
  for (const [id, part, title, earlierTitle] of [
    ['c20-t2-reading', 3, 'Invasion of the Robot Umpires', 'Manatees'],
    ['c19-t2-reading', 2, 'Athletes and stress', 'The Industrial Revolution in Britain'],
    ['c19-t2-reading', 3, 'An inquiry into the existence of the gifted child', 'Athletes and stress']
  ]) {
    const rendered = dom.createElement('div');
    rendered.innerHTML = readingPassageHtml(source(id), part).html;
    assert.equal(rendered.firstElementChild.textContent.trim(), title);
    assert.ok(!rendered.textContent.includes(earlierTitle), id);
  }
});

test('all 144 Reading views isolate prose without question markers', () => {
  for (const { id } of catalog.filter(t => t.skill === 'reading')) {
    const reader = source(id);
    for (const part of [1, 2, 3]) {
      const rendered = dom.createElement('div');
      const result = readingPassageHtml(reader, part);
      rendered.innerHTML = result.html;
      assert.equal(result.isolated, true, id + ' passage ' + part);
      assert.ok(rendered.textContent.trim().length > 300, id);
      assert.ok(!rendered.querySelector('[data-rl-from],[data-rl-q]'), id);
    }
  }
});

function scoreItem(id, number, actual) {
  const exam = json(id);
  const part = exam.parts.find(p => p.questions.some(q => q.number === number));
  return scoreTest(exam, { [number]: actual }, [part.number]).items.find(q => q.number === number);
}

test('Cambridge 15 Reading credits the keyed spaced hyphen without counting it as a word', () => {
  const id = 'c15-t1-reading';
  assert.equal(scoreItem(id, 20, 'Car - sharing').ok, true);
  assert.equal(scoreItem(id, 20, 'Car - sharing').overLimit, false);
  assert.equal(scoreItem(id, 20, 'Car - sharing scheme').overLimit, true);
});

test('Listening observes the source instructions for words, numbers and mixed answers', () => {
  for (const [id, number, actual, overLimit] of [
    ['c21-t1-listening', 31, 'heavy rain', true],
    ['c21-t1-listening', 31, 'rain 10', true],
    ['c21-t1-listening', 7, 'cotton towel', true],
    ['c21-t1-listening', 2, 'weather 10', false],
    ['c21-t1-listening', 2, 'weather 10 20', true],
    ['c12-t1-listening', 1, 'weather 10', true],
    ['c12-t1-listening', 1, '10', false],
    ['c11-t4-listening', 25, 'a b c', false],
    ['c17-t3-listening', 10, 'boots extra', true],
    ['c18-t3-listening', 5, 'domestic life', false]
  ]) {
    assert.equal(scoreItem(id, number, actual).overLimit, overLimit, id + ' question ' + number);
  }
});

test('Reading credits the listed alternatives when their word counts exceed the prompt limit', () => {
  for (const [id, number, answer, extra] of [
    ['c15-t4-reading', 7, 'leaves and bark', 'leaves and twigs'],
    ['c16-t4-reading', 12, 'the architects’ name', 'the architects’ surname']
  ]) {
    const accepted = scoreItem(id, number, answer);
    assert.equal(accepted.ok, true);
    assert.equal(accepted.overLimit, false);
    const unkeyed = scoreItem(id, number, extra);
    assert.equal(unkeyed.ok, false);
    assert.equal(unkeyed.overLimit, true);
  }
});

test('all Reading and Listening keys remain accepted and score 40/40', () => {
  for (const { id } of catalog) {
    const exam = json(id);
    const answers = {};
    for (const q of exam.parts.flatMap(p => p.questions)) {
      const keys = q.accepted.flatMap(alternatives);
      for (const key of keys) {
        assert.equal(matchesAnswer(key, q), true, id + ' question ' + q.number + ' ' + key);
      }
      answers[q.number] = keys[0];
    }
    for (const g of exam.multiGroups) g.numbers.forEach((number, index) => { answers[number] = g.accepted[index]; });
    assert.equal(scoreTest(exam, answers, exam.parts.map(p => p.number)).correct, 40, id);
  }
});

test('Listening review keeps the explanation open when the source arrives', async t => {
  const id = 'c16-t1-listening';
  const { document, Event, HTMLElement } = parseHTML('<html><div id="rl-app"></div><div id="rl-save"></div><dialog id="rl-dialog"></dialog></html>');
  t.mock.method(document, 'createTreeWalker', () => ({ nextNode: () => null }));
  Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({ top: 0 })
  });
  t.after(() => delete HTMLElement.prototype.getBoundingClientRect);
  const sourceResponse = Promise.withResolvers();
  const result = { answers: { 1: 'wrong answer' }, selected: [1], correct: 0, total: 10, at: 0 };
  const globals = {
    document,
    window: { innerHeight: 800 },
    NodeFilter: { SHOW_TEXT: 4 },
    sessionStorage: {
      getItem: () => JSON.stringify({ version: 'ielts-readlis-1', questions: [], results: [result], step: 1 })
    },
    fetch: async url => {
      if (url.includes('catalog')) return Response.json({ tests: catalog.filter(t => t.id === id) });
      if (url.startsWith('/api/ielts/source')) return sourceResponse.promise;
      if (url.startsWith('ielts/')) return Response.json({ ...json(id), audio: undefined });
      return Response.json({}, { status: 404 });
    }
  };
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  await import('../ielts/readlis.mjs');
  const click = async selector => {
    const button = document.querySelector(selector);
    assert.ok(button, selector + ' ' + document.querySelector('#rl-save').textContent);
    button.dispatchEvent(new Event('click', { bubbles: true }));
    await new Promise(resolve => setImmediate(resolve));
  };
  await click('[data-skill="listening"]');
  await click('[data-open="' + id + '"]');
  await click('[data-history="0"]');
  await click('[data-explain="1"]');
  const explanation = document.querySelector('#rl-explain-1');
  assert.match(explanation.textContent, /egg/i);
  assert.match(explanation.textContent, /chưa có.*bản chép lời/i);
  assert.match(explanation.querySelector('a').href, /with-answer-and-transcript/);
  sourceResponse.resolve(Response.json(json('sources/' + id)));
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(document.querySelector('#rl-reader [data-rl-from]'), document.querySelector('#rl-reader').textContent);
  assert.match(document.querySelector('#rl-explain-1').textContent, /egg/i);
  await click('[data-review-q="2"]');
  assert.equal(document.querySelector('#rl-explain-2').textContent, '');
  await click('[data-review-q="1"]');
  assert.match(document.querySelector('#rl-explain-1').textContent, /egg/i);
});
