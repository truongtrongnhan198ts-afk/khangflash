'use strict';

window.KVocabularyGameExample = (() => {
 function allowsSource(origins, selectedSource) {
  return !selectedSource || selectedSource === 'all' || origins?.includes(selectedSource);
 }

 function termMatch(sentence, term, unique) {
  if(!term || term.length > 240 || !/\p{L}/u.test(term) || /[\[\]]/.test(term))return null;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
   .replace(/['’]/g, "['’]").replace(/\s+/g, '\\s+');
  const pattern = new RegExp("(?<![\\p{L}\\p{N}'’_-])" + escaped + "(?![\\p{L}\\p{N}'’_-])", 'giu');
  const matches = [...sentence.matchAll(pattern)];
  if(!matches.length || unique && matches.length !== 1)return null;
  const [{0: answer, index: start}] = matches;
  return {answer, start, end:start + answer.length};
 }

 function fromCard(card, selectedSource, needsGap = false) {
  const term = card.term?.trim();
  const variants = (card.variants || []).filter(v => v?.source && allowsSource([v.source], selectedSource));
  const preferred = variants.find(v => v.source !== 'forumflash');
  const ordered = preferred ? [preferred, ...variants.filter(v => v !== preferred)] : variants;
  for(const v of ordered) {
   for(const [example, translation] of [[v.example, v.exampleTranslation], [v.secondExample, v.secondExampleTranslation]]) {
    const en = typeof example === 'string' ? example.trim() : '';
    if(!/\p{L}/u.test(en) || !/[.!?]["'”’)]?$/.test(en) || en.split(/\s+/).length < 3)continue;
    const gap = termMatch(en, term, needsGap);
    if(!gap || !/\p{L}/u.test(en.slice(0, gap.start) + en.slice(gap.end)))continue;
    return {en, ...gap, term, origins:[v.source], meaning:v.definition || card.definition || '',
     translation:translation || ''};
   }
  }
  return null;
 }

 function skipControls(attribute) {
  const hasNext = typeof pool === 'undefined' || index < pool.length - 1;
  return hasNext
   ? '<button type="button" class="fg-primary" data-' + attribute + '="skip">Bỏ qua thẻ này →</button>'
   : '<button type="button" class="fg-primary" data-game-link="learn">Đổi sang lật thẻ</button>';
 }

 return {allowsSource, fromCard, skipControls};
})();
