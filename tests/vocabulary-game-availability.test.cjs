const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const data = JSON.parse(read('data.json'));
const tick = () => new Promise(resolve => setImmediate(resolve));
const authored = data.cards.find(card => card.id === '1f6f1f6cc63db8');
const unbanked = data.cards.find(card => card.id === 'vnew15-0390');
const files = {listen: 'listening.js', cloze: 'sentence-doctor.js'};
const bank = {listen: 'listening-bank', cloze: 'sentence-doctor-bank'};
const run = (context, file) => vm.runInContext(read(file), context, {filename: file});

async function exercise(mode, card, source, fetchBank) {
 const handlers = {};
 const requests = [];
 const node = () => ({classList: {add() {}}, closest() {}, setAttribute() {}, innerHTML: ''});
 const model = {state: {}, card, slot: node(), right: node(), move(delta) {this.moves = (this.moves || 0) + delta;}};
 model.move = model.move.bind(model);
 const world = {
  mode, source, topic: 'all', currentCard: () => card, shuffle: xs => xs,
  localStorage: {getItem: () => null}, addEventListener() {},
  document: {addEventListener: (event, fn) => {handlers[event] = fn;}},
  fetch: async url => {
   requests.push(url);
   if(fetchBank) return fetchBank(requests.length);
   try {return Response.json(JSON.parse(read(url.split('?')[0])));}
   catch (error) {if(error.code === 'ENOENT')return new Response('', {status: 404});throw error;}
  }
 };
 world.window = world;
 const context = vm.createContext(world);
 run(context, 'vocabulary-game-example.js');
 run(context, files[mode]);
 const game = mode === 'listen' ? world.KListening : world.KSentenceDoctor;
 game.render(model);
 await tick();
 return {
  game, model, requests, world,
  click(action) {handlers.click({target: {closest: () => ({dataset: mode === 'listen' ? {kl: action} : {sd: action}})}});}
 };
}

for(const mode of Object.keys(files)) {
 test(`${mode} preserves a valid authored exercise`, async () => {
  const rows = JSON.parse(read(`${bank[mode]}/1f.json`))[authored.id];
  const {game} = await exercise(mode, authored, 'forumflash');
  if(mode === 'listen') assert.equal(game.inspect().row.en, rows.examples[0].en);
  else assert.ok(rows.sources.some(row => row.en === game.inspectQuestion().source));
 });

 test(`${mode} uses the real active-source example when a matching bank row is absent`, async () => {
  const source = unbanked.variants[0].source;
  const en = unbanked.variants[0].example;
  const {game, requests} = await exercise(mode, unbanked, source);
  const state = game.inspect();
  if(mode === 'listen') {
   assert.equal(state.row.en, en);
   assert.equal(en.slice(state.row.start, state.row.end), unbanked.term);
   assert.equal(state.row.translation, unbanked.variants[0].exampleTranslation);
  } else {
   assert.equal(game.inspectQuestion().source, en);
   assert.equal(game.inspectQuestion().error, null);
  }
  assert.equal(requests.length, 1);
 });

 test(`${mode} falls back only to an example from the selected source`, async () => {
  const variant = {...authored.variants[0], source: 'another-source',
   example: 'Funding early childhood education helped local families.'};
  const card = {...authored, variants: [...authored.variants, variant]};
  const {game} = await exercise(mode, card, variant.source);
  const en = mode === 'listen' ? game.inspect().row?.en : game.inspectQuestion()?.source;
  assert.equal(en, variant.example);
 });

 test(`${mode} reports missing examples without retrying and lets the user advance`, async () => {
  const {game, model, requests, click} = await exercise(mode, authored, 'unknown-source');
  assert.equal(game.inspect().unavailable, true);
  assert.match(model.slot.innerHTML, /nguồn đang chọn/);
  assert.doesNotMatch(model.slot.innerHTML + model.right.innerHTML, /data-(kl|sd)="reload"/);
  game.render(model);
  await tick();
  assert.equal(requests.length, 1);
  click('skip');
  assert.equal(model.moves, 1);
 });

 test(`${mode} keeps retry available after a failed bank request`, async () => {
  const {game, model, click} = await exercise(mode, authored, 'forumflash',
   count => count === 1 ? new Response('', {status: 503}) : Response.json({}));
  assert.equal(game.inspect().loadError, true);
  assert.match(model.slot.innerHTML + model.right.innerHTML, /data-(kl|sd)="reload"/);
  click('reload');
  await tick();
  assert.ok(game.inspect().row);
 });
}

test('Listening skips substring-only and ambiguous matches', async () => {
 const card = {...unbanked, term: 'car', variants: [
  {source: 'pdf-1', example: 'A scarf kept her warm.'},
  {source: 'pdf-1', example: 'The car hit another car.'}
 ]};
 const {game, model} = await exercise('listen', card, 'pdf-1');
 assert.equal(game.inspect().unavailable, true);
 assert.match(model.slot.innerHTML, /cụm từ/);
});

test('Games and Daily Task agree with the eligible review queue for stored legacy progress', async () => {
 const hidden = data.cards.find(card => card.id === '006bd8ea268164');
 const grammar = {id: 'grammar-demo', studyKind: 'grammar', term: 'grammar'};
 const library = {cards:[hidden, authored, grammar], cardAliases: {'previous-id': authored.id}};
 const today = '2026-12-17';
 const state = {today, cards: [
  {card_id:hidden.id, due:today},
  {card_id:'deleted-card', due:today},
  {card_id:'previous-id', due:'2026-12-18'}
 ]};
 const world = {
  addEventListener() {},
  document: {addEventListener() {}, body:{dataset:{page:'dashboard'}}},
  KStore: {get: () => state, load: () => new Promise(() => {})},
  KPractice: {load: async () => {}, refresh: async () => {}, get: () => ({saved:true})},
  fetch: async url => Response.json(url.includes('study-catalog') ? {reading:[], writing:[]} : {entries:[]})
 };
 world.window = world;
 const context = vm.createContext(world);
 vm.runInContext(read('full-plan.js').replace('return{load,build,', 'return{done,load,build,'), context);
 const full = world.FullPlan;
 await full.load();
 const games = vm.runInContext(read('games.js') + '\n;({filterGameLibrary,dueNotice,setData:data=>gd=data})', context);
 games.setData(games.filterGameLibrary(library));

 const day = {day:1, date:today, cards:[hidden.id,'deleted-card','previous-id',authored.id],
  reading:[], writing:[], listening:0, news:0};
 const review = () => full.tasks(day, library, state).find(task => task.id === 'review');
 assert.equal(full.tasks(day, library, state).find(task => task.id === 'vocab').count, '1/1 từ hôm nay');
 assert.equal(full.done(day, state, library), true);
 assert.equal(review().done, true);
 assert.match(games.dueNotice(), /Đã hoàn thành/);
 assert.match(full.todayHtml({start:today, exam:today, curriculum:{finish:today}, days:[day], learningDays:1},library,state), /1 từ vựng mới \+ 0 thẻ ngữ pháp/);
 const maintenance = () => full.todayHtml({days:[{date:'2026-12-16'}]},library,state);
 assert.match(maintenance(), /0 thẻ cần ôn/);

 state.cards.push({card_id:grammar.id, due:today});
 assert.equal(review().href, 'grammar.html?status=due');
 assert.match(games.dueNotice(), /Còn 1/);
 assert.match(maintenance(), /1 thẻ cần ôn/);

 state.cards.push({card_id:authored.id, due:today});
 assert.equal(review().href, 'flashcard.html?status=due&mode=learn');
 assert.match(games.dueNotice(), /Còn 2/);
});

test('Sentence Doctor skips an example that lacks the target phrase', async () => {
 const card = {...unbanked, variants:[{
  source:'pdf-1', example:'The retailer reopened before the next collection arrived.'
 }]};
 const {game} = await exercise('cloze', card, 'pdf-1');
 assert.equal(game.inspect().unavailable, true);
});

test('Switching sources replaces a loaded Sentence Doctor exercise', async () => {
 const source = 'another-source';
 const variant = {source, example:'Funding early childhood education helped local families.'};
 const card = {...authored, variants:[...authored.variants,variant]};
 const {game, model, world, requests} = await exercise('cloze', card, 'forumflash');
 const original = game.inspectQuestion().source;
 world.source = source;
 game.render(model);
 await tick();
 assert.notEqual(game.inspectQuestion().source, original);
 assert.equal(game.inspectQuestion().source, variant.example);
 assert.equal(requests.length, 1);
});

test('The final unavailable exercise can switch to a mode that uses the card', async () => {
 const {game, model, world} = await exercise('listen', authored, 'unknown-source');
 world.pool = [authored];
 world.index = 0;
 game.render(model);
 assert.match(model.right.innerHTML, /data-game-link="learn"/);
 assert.doesNotMatch(model.right.innerHTML, /data-kl="skip"/);
});

test('The Flashcard due empty state links only to actual due grammar cards', () => {
 const app = read('app.js');
 const today = '2026-12-17';
 const nodes = {'stage':{}, 'source-details':{}};
 const state = {today, cards:[
  {card_id:'hidden', due:today},
  {card_id:'deleted', due:today},
  {card_id:'outside-vocab-set', due:today},
  {card_id:'grammar', due:'2026-12-18'}
 ]};
 const world = {
  $: id => nodes[id], KStore: {get: () => state}, DATA: {cards:[
   {id:'hidden', vocabularyMixHidden:true}, {id:'outside-vocab-set'}, {id:'grammar', studyKind:'grammar'}
  ]},
  currentCard: () => null, studyVocabulary: new Set(), mode:'learn', status:'due', progress:{}, sessionCards:[],
  sessionDone:new Set(), planIds:null, replayPending:false, dailyWritingSession:false
 };
 world.window = world;
 const context = vm.createContext(world);
 vm.runInContext(app.slice(app.indexOf('let dueState='), app.indexOf('const explicitReviewSession')), context);
 const stage = app.slice(app.indexOf('function renderStage()'), app.indexOf('const v=variant(c);', app.indexOf('function renderStage()')));
 vm.runInContext(stage + '}', context);
 world.renderStage();
 assert.doesNotMatch(nodes.stage.innerHTML, /grammar\.html\?status=due/);
 assert.match(nodes.stage.innerHTML, /Còn 0 từ đến hạn/);

 state.cards[3].due = today;
 vm.runInContext('refreshDue()', context);
 world.renderStage();
 assert.match(nodes.stage.innerHTML, /Còn 1 mục ngữ pháp đến hạn/);
 assert.match(nodes.stage.innerHTML, /grammar\.html\?status=due/);
});
