'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {parseHTML} = require('linkedom');
const {createService} = require('../feed-service.cjs');

const voaArticle = 'https://learningenglish.voanews.com/a/123.html';
function rss(items) {
  const entries = items.map(({title, url, date, intro = '', enclosure = ''}) =>
    `<item><title>${title}</title><link>${url}</link><pubDate>${date.toUTCString()}</pubDate><description>${intro}</description>${enclosure}</item>`);
  return `<rss version="2.0"><channel><title>News</title>${entries.join('')}</channel></rss>`;
}

test('News excludes RSS items whose publication time has not arrived', async () => {
  const now = Date.now();
  const service = createService(async () => new Response(rss([
    {title:'Scheduled for later', url:'https://www.bbc.com/news/articles/1', date:new Date(now + 3600000)},
    {title:'Published today', url:'https://www.bbc.com/news/articles/2', date:new Date(now - 1000)},
    {title:'Older news', url:'https://www.bbc.com/news/articles/3', date:new Date(now - 86400000)}
  ])));
  const {items} = await service.list('news', {source:'BBC'});
  assert.deepEqual(items.map(item => item.title), ['Published today', 'Older news']);
});

test('BBC topics that share a feed URL retain their own section metadata', async () => {
  let requests = 0;
  const service = createService(async () => {
    requests++;
    return new Response(rss([
      {title:'A new report', url:'https://www.bbc.com/news/articles/1', date:new Date(Date.now() - 1000)}
    ]));
  });
  const climate = await service.list('news', {source:'BBC', topic:'climate'});
  const nature = await service.list('news', {source:'BBC', topic:'nature'});
  assert.equal(climate.items[0].topic, 'climate');
  assert.equal(nature.items[0].topic, 'nature');
  assert.deepEqual(nature.items[0].sectionTopics, ['nature', 'science_and_environment']);
  assert.deepEqual(nature.items[0].programTopics, ['nature', 'science_and_environment']);
  assert.equal(requests, 1);
});

test('VOA numeric-only article URLs are eligible for the full-text feed and reader', async () => {
  const service = createService(async url => new Response(url === voaArticle
    ? '<div class="wsw"><p>This text belongs to the VOA article.</p></div>'
    : rss([{title:'VOA article', url:voaArticle, intro:'A summary of the article.', date:new Date(Date.now() - 1000)}])));
  const {items} = await service.list('news', {source:'VOA Learning English', full:'1'});
  assert.deepEqual(items.map(item => item.url), [voaArticle]);
  assert.deepEqual((await service.article(items[0].url)).paragraphs, ['This text belongs to the VOA article.']);
});

test('VOA numeric feeds require textual metadata before advertising the reader', async () => {
  const audioUrl = 'https://learningenglish.voanews.com/a/456.html';
  const unknownUrl = 'https://learningenglish.voanews.com/a/789.html';
  const date = new Date(Date.now() - 1000);
  const service = createService(async () => new Response(rss([
    {title:'Article with an introduction', url:voaArticle, intro:'A summary of the article.', date},
    {title:'Audio episode', url:audioUrl, intro:'The host discusses this topic.', date,
      enclosure:'<enclosure type="audio/mpeg" url="https://audio.example.com/episode.mp3" length="10"/>'},
    {title:'Item with unknown format', url:unknownUrl, date,
      enclosure:'<enclosure type="image/jpeg" url="https://audio.example.com/cover.jpg" length="10"/>'}
  ])));
  const list = await service.list('news', {source:'VOA Learning English'});
  assert.deepEqual(list.items.map(item => [item.url, item.fullText]), [
    [voaArticle, true], [audioUrl, false], [unknownUrl, false]
  ]);
  const full = await service.list('news', {source:'VOA Learning English', full:'1'});
  assert.deepEqual(full.items.map(item => item.url), [voaArticle]);
});

test('VOA reader excludes player and unrelated content without losing nested or later paragraphs', async () => {
  const html = `
    <script>const template = '<div class="wsw"><p>Fake article from a script.</p></div>';</script>
    <body class="pg-article use-sticky-share">
    <template><div class="wsw"><p>Fake article from an inactive template.</p></div></template>
    <div class="wsw-preview"><p>Unrelated preview text.</p></div>
    <div class = 'article-body wsw'>
      <section><div><p>A nested article paragraph with <strong>emphasis</strong>.</p></div></section>
      <div class="media-player"><p>Playback can be controlled with the keyboard.</p></div>
      <p>No media source currently available.</p>
      <aside><p>Subscribe to breaking news updates.</p></aside>
      <div class="related"><p>Read this unrelated story.</p></div>
      <p>It worked.</p>
      <p>Another paragraph from the article.</p>
    </div>
    <div><p>This other section is outside the article.</p></div>
    </body>`;
  const service = createService(async () => new Response(html));
  const {paragraphs} = await service.article(voaArticle);
  assert.deepEqual(paragraphs, [
    'A nested article paragraph with emphasis.',
    'It worked.',
    'Another paragraph from the article.'
  ]);
});

function loadWriting({lesson, draft} = {}) {
  const {document} = parseHTML('<html><body><main id="writing-root"></main></body></html>');
  const location = new URL('https://example.test/writing');
  if (lesson) location.searchParams.set('lesson', lesson.id);
  const context = {
    window: {
      KPractice: {
        esc: value => value ?? '',
        preview: true,
        load: () => Promise.resolve(),
        get: key => key === 'checkpoint:writing:' + lesson?.id
          ? {version:1, questions:[{draft, revealed:[], submitted:true}], step:0}
          : undefined
      },
      KWritingData: {version:1, lessons:lesson ? [lesson] : []},
      addEventListener() {}
    },
    document,
    location,
    URL,
    URLSearchParams
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'writing.js'), 'utf8'), context);
  return {writing:context.window.KWriting, document};
}

test('Writing gives credit for percent written out or written with the sign', () => {
  const {writing:{compare}} = loadWriting();
  assert.equal(compare('The share was 60 percent.', 'The share was 60%.').exact, true);
  assert.equal(compare('The share was 60.5 %.', 'The share was 60.5 percent.').exact, true);
});

test('Writing treats per cent as the same percentage unit as percent and the sign', () => {
  const {writing:{compare}} = loadWriting();
  const model = 'The share was 96 per cent last year.';
  assert.equal(compare('The share was 96% last year.', model).exact, true);
  assert.equal(compare('The share was 96 percent last year.', model).exact, true);
  assert.equal(compare('The share was 96 last year.', model).exact, false);
});

test('Writing highlights both model words for per cent and subsequent matching words', async () => {
  const {document} = loadWriting({
    lesson:{
      id:'test-percentage', step:1, title:'Percentage practice', task2Source:'test',
      questions:[{en:'The share was 96 per cent last year.', vi:'Bản mẫu.', paragraph:0}]
    },
    draft:'The share was 96% last year.'
  });
  await new Promise(resolve => setImmediate(resolve));
  const highlights = [...document.querySelectorAll('.w-essay-word.is-matched')].map(word => word.textContent);
  assert.deepEqual(highlights, ['The', 'share', 'was', '96', 'per', 'cent', 'last', 'year.']);
});

test('Writing reports an omitted percentage unit as missing from a real Task 1 model', () => {
  const {writing:{compare}} = loadWriting();
  const lesson = require('../task1-translations/t1-bar-01.json');
  const model = lesson.questions.map(question => question.en).join(' ');
  const comparison = compare(model.replace(/%/g, ''), model);
  assert.equal(comparison.exact, false);
  assert.ok(comparison.parts.some(part => part.kind === 'missing' && part.text.includes('%')));
  assert.equal(compare(model.replace(/%/g, ' percent'), model).exact, true);
});
