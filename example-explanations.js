'use strict';
window.KExampleExplain=(()=>{
 const cache=new Map(),pending=new Map(),revision='20261216-source-151';let index,originalIndex,dailyIndex;
 const dailyPending=new Map();
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const placeholder=(sentence,fallback,cssClass='')=>sentence?`<div class="${esc(cssClass)}" data-example-explanation="${esc(sentence)}" data-example-fallback="${esc(JSON.stringify(fallback))}"></div>`:'';
 const paragraph=(label,text)=>text?`<p><strong>${label}</strong> ${esc(text)}</p>`:'';
 const modals=/\b(can|could|may|might|must|should|will|would)\s*$/i;
 const determiners=/\b(a|an|the|this|that|these|those|some|many|several|each|every)\s*$/i;
 const prepositions={
  across:'phạm vi áp dụng',among:'nhóm hoặc đối tượng liên quan',as:'vai trò hoặc cách nhìn',
  because:'nguyên nhân',by:'cách thực hiện hoặc tác nhân',during:'thời gian diễn ra',
  for:'đối tượng, mục đích hoặc khoảng thời gian',from:'nguồn, điểm xuất phát hoặc phạm vi bắt đầu',
  in:'bối cảnh, thời gian hoặc phạm vi',into:'đích đến hoặc trạng thái chuyển sang',
  of:'đối tượng hoặc nội dung được bổ nghĩa',on:'chủ đề hoặc đối tượng liên quan',
  than:'vế dùng để so sánh',through:'phương tiện hoặc cách thực hiện',
  to:'đích đến hoặc hành động tiếp theo',with:'thành phần hoặc đối tượng đi kèm',
  without:'điều kiện vắng mặt hoặc điều cần tránh'
 };
 const conjunctions={
  although:'ý nhượng bộ',because:'nguyên nhân',even:'điều kiện hoặc nhấn mạnh',if:'điều kiện',
  unless:'điều kiện ngoại lệ',when:'hoàn cảnh hoặc thời điểm',whereas:'ý đối chiếu',while:'hai ý diễn ra đồng thời hoặc được đặt cạnh nhau'
 };
 const snippet=(text,end=false)=>{
  const words=text.trim().split(/\s+/).filter(Boolean);
  const part=(end?words.slice(-6):words.slice(0,6)).join(' ');
  return words.length>6?(end?'… '+part:part+' …'):part;
 };
 function locateTarget(sentence,term){
  const locate=window.KFCardBlastSentenceRescue?.locateTargetInExample;
  if(!locate)return null;
  const direct=locate(term,sentence);
  if(direct.ok)return direct;
  const words=term.trim().split(/\s+/);
  const modifiers=/^(?:a|an|the|one['’]s|oneself|sb|sth)$/i;
  const functionWord=/^(?:at|in|as|on|to|of|out|by|with|and|or|for)$/i;
  const key=words.filter(word=>!modifiers.test(word)&&!functionWord.test(word));
  if(words.length<3||words.length>8||key.length<2)return null;
  const escape=word=>word.replace(/[.*+?^{}${}()|[\]\\]/g,'\\$&').replace(/[’‘']/g,"['’‘]");
  const token="[a-z]+(?:['’-][a-z]+)*";
  const possessive="(?:my|your|his|her|its|our|their|one['’]s|[a-z]+['’]s)";
  const pieces=words.map((word,i)=>{
   if(modifiers.test(word))return /^one['’]s$/i.test(word)?`(?:${possessive}\\s+)?`:/^(?:a|an|the)$/i.test(word)?'(?:(?:a|an|the)\\s+)?':`(?:${token}\\s+)?`;
   const anchor=escape(word);
   const forms=i===0||i===words.length-1?`(?:${anchor}|${anchor}(?:s|es|ed|d|ing)${word.endsWith('e')?'|'+escape(word.slice(0,-1))+'(?:ed|ing)':''})`:anchor;
   const gap=i===0||functionWord.test(word)?'':`(?:${token}\\s+){0,2}?`;
   return gap+forms+(i<words.length-1?'\\s+':'');
  });
  // Limit the match to one uninterrupted clause and preserve the text the learner sees.
  const relaxed=new RegExp('(?<![a-z0-9])('+pieces.join('').replace(/\\s\+$/,'')+')(?![a-z0-9])','i').exec(sentence);
  if(!relaxed)return null;
  const start=relaxed.index,end=start+relaxed[1].length;
  if(relaxed[1].trim().split(/\s+/).length>words.length+4)return null;
  return {ok:true,matchedText:relaxed[1],beforeText:sentence.slice(0,start),afterText:sentence.slice(end),expanded:true};
 }
 function studyFromSentence(sentence,x){
  const match=locateTarget(sentence,x.term);
  if(!match)return null;
  const {beforeText,matchedText,afterText}=match;
  const noun=/danh từ/i.test(x.wordType);
  const verb=/động từ/i.test(x.wordType);
  const modal=modals.exec(beforeText)?.[1];
  const det=determiners.exec(beforeText)?.[1];
  const infinitive=/\bto\s*$/i.test(beforeText);
  const perfect=/\b(had|has|have)\s*$/i.exec(beforeText)?.[1];
  const degree=/\b(too|very|more|most|less|least|quite|so)\s*$/i.exec(beforeText)?.[1];
  const lastWord=/([a-z]+)\s*$/i.exec(matchedText)?.[1]?.toLowerCase();
  const connector=/^\s*(?:,\s*)?([a-z]+)\b/i.exec(afterText)?.[1]?.toLowerCase();
  const opener=/^\s*([a-z]+)\b/i.exec(sentence)?.[1]?.toLowerCase();
  const left=snippet(beforeText,true),right=snippet(afterText);
  const cues=[];
  if(modal&&verb)cues.push(`Sau ${modal}, cụm động từ bắt đầu bằng động từ nguyên mẫu.`);
  if(infinitive&&verb)cues.push('To đứng trước dạng nguyên mẫu của cụm động từ.');
  if(perfect&&verb&&matchedText.toLowerCase()!==x.term.toLowerCase())cues.push(`「${perfect} ${matchedText}」 dùng trợ động từ ${perfect} trước dạng phân từ của động từ.`);
  if(degree&&/tính từ|trạng từ/i.test(x.wordType))cues.push(`「${degree}」 đứng trước 「${matchedText}」 để chỉ mức độ.`);
  if(det&&noun)cues.push(`「${det}」 đứng trước cụm danh từ 「${matchedText}」 để xác định hoặc giới hạn đối tượng.`);
  if(conjunctions[opener]&&beforeText.includes(','))cues.push(`Phần mở đầu bằng ${opener} đưa ${conjunctions[opener]}; dấu phẩy tách nó khỏi phần chính.`);
  if(conjunctions[connector]&&connector!=='because')cues.push(`Phần theo sau dùng 「${connector}」 để nêu ${conjunctions[connector]}.`);
  if(prepositions[lastWord]&&right&&!/^[.!?,;:]+$/.test(right))cues.push(`「${right}」 là phần nối tiếp sau 「${lastWord}」 trong cụm.`);
  else if(prepositions[connector])cues.push(`Sau cụm này, ${connector} mở phần có thể chỉ ${prepositions[connector]}: 「${right}」.`);

  const normalized=s=>s.normalize('NFC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
  const different=normalized(matchedText)!==normalized(x.term);
  const note=x.note||(match.expanded
   ? `So sánh 「${x.term}」 với cách triển khai 「${matchedText}」 trong ví dụ. Các từ chèn vào bổ sung thông tin cho cụm.`
   : different
   ? `Dạng trên thẻ là 「${x.term}」; đối chiếu với dạng 「${matchedText}」 được dùng trong câu.`
   : modal&&verb?`Giữ động từ nguyên mẫu ngay sau ${modal} khi dùng lại mẫu này.`
   : det&&noun?`Khi dùng lại cụm, chọn từ hạn định theo ngữ cảnh. Ví dụ hiện dùng 「${det}」.`
   : connector&&prepositions[connector]?`Khi đọc hoặc viết lại câu, giữ 「${connector}」 nếu muốn nối cụm với cùng loại thông tin theo sau.`
   : '');
  return {analysis:cues.join(' '),note,frame:[left,`[${matchedText}]`,right].filter(part=>part&&!/^[.!?,;:]+$/.test(part)).join(' ')};
 }
 function sourceDetails(sentence,x,reviewed){
  if(x.editorialOnly)return reviewed?.note?'':paragraph('Hiểu câu:',x.note);
  const rawPattern=x.pattern||'';
  const normalizeUsage=text=>String(text||'').trim().replace(/^<\s*|\s*>$/g,'').replace(/\s+/g,' ');
  const alreadyShown=normalizeUsage(rawPattern)===normalizeUsage(x.shownUsage);
  const usageProse=!rawPattern.includes('+')&&/\s(?:là|diễn tả|dùng để|dùng khi|chỉ việc|mang nghĩa)\s/i.test(rawPattern);
  const usageNote=[x.note,usageProse&&!alreadyShown?rawPattern:''].filter(Boolean).join(' ');
  const lesson=studyFromSentence(sentence,{...x,note:usageNote});
  const translation=!reviewed?.translation&&x.translation&&!x.full?paragraph('Dịch nghĩa:',x.translation):'';
  const analysis=reviewed?.note?'':paragraph('Gợi ý đọc câu:',lesson?.analysis);
  const noteText=reviewed?.note?usageNote:lesson?.note||usageNote;
  const note=normalizeUsage(noteText)!==normalizeUsage(x.shownUsage)&&normalizeUsage(noteText)!==normalizeUsage(reviewed?.note)
   ? paragraph('Ghi chú cách dùng:',noteText):'';
  const isPattern=!usageProse&&!alreadyShown&&rawPattern.includes('+');
  const frame=!reviewed?.structure?.frame&&isPattern?paragraph('Mẫu cấu trúc tham khảo:',rawPattern):'';
  const unmatched=!lesson&&!reviewed?.note
   ? paragraph('Cần đối chiếu:',`Chưa xác định được vị trí của 「${x.term}」 trong ví dụ nên chưa thể phân tích cụm theo câu này.`):'';
  return translation+analysis+note+frame+unmatched;
 }
 function practiceHTML(items){
  if(!items?.length)return '';
  return '<p><strong>Cụm hay đi cùng:</strong></p><ul>'+items.map(item=>
   `<li><strong>${esc(item.phrase)}</strong>: ${esc(item.meaning)}<br><em lang="en">${esc(item.example)}</em><br>${esc(item.translation)}</li>`
  ).join('')+'</ul>';
 }
 function html(x,omitTranslation){return (omitTranslation?'':paragraph('Dịch nghĩa:',x.translation))+(x.chunks?.length?'<p><strong>Từ vựng & cụm từ:</strong></p><ul>'+x.chunks.map(c=>`<li><strong>${esc(c.phrase)}</strong>: ${esc(c.meaning)}</li>`).join('')+'</ul>':'')+paragraph('Hiểu câu:',x.note)+paragraph('Dùng như thế nào?',x.usage)+practiceHTML(x.practice)+(x.structure?paragraph('Khung ứng dụng:',x.structure.frame)+'<p>'+esc(x.structure.why)+'</p><p><em>'+esc(x.structure.example)+'</em><br>'+esc(x.structure.translation)+'</p>':'');}
 async function sentenceId(sentence){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sentence));
  return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('').slice(0,24);
 }
 async function readJSON(file){
  const response=await fetch('/example-explanations/'+file+'.json?v='+revision);
  if(!response.ok)throw Error('Explanation unavailable');
  return response.json();
 }
 async function rowById(id){
  index??=readJSON('index').then(ids=>new Set(ids)).catch(error=>{index=undefined;throw error;});
  if(!(await index).has(id))return;
  const shard=id.slice(0,2);
  if(!pending.has(shard))pending.set(shard,readJSON(shard).catch(error=>{pending.delete(shard);throw error;}));
  return (await pending.get(shard))[id];
 }
 async function dailyRow(id){
  dailyIndex??=readJSON('daily-example-index').then(ids=>new Set(ids)).catch(()=>{dailyIndex=undefined;return new Set();});
  if(!(await dailyIndex).has(id))return;
  const group=Math.floor(parseInt(id[0],16)/4);
  if(!dailyPending.has(group)){
   dailyPending.set(group,readJSON('daily-'+group).catch(()=>{dailyPending.delete(group);return {};}));
  }
  return (await dailyPending.get(group))[id];
 }
 async function lookup(sentence){
  if(cache.has(sentence))return cache.get(sentence);
  const id=await sentenceId(sentence);
  const row=await dailyRow(id)||await rowById(id);
  if(row&&row.en!==sentence)throw Error('Example mismatch');
  if(row)cache.set(sentence,row);
  return row;
 }
 async function lookupOriginal(sentence){
  originalIndex??=readJSON('original-example-index').catch(error=>{originalIndex=undefined;throw error;});
  const id=(await originalIndex)[await sentenceId(sentence)];
  if(!id)return;
  const row=await rowById(id);
  if(row?.translation&&row.chunks?.length&&row.note&&await sentenceId(row.en)===id)return row;
 }
 const rendering=new WeakMap();
 function prepare(el){
   if(!el)return;
   const active=rendering.get(el);
   if(active)return active;
   if(el.dataset.loaded)return;
   el.dataset.loaded='pending';
   const sentence=el.dataset.exampleExplanation;
   const fallback=JSON.parse(el.dataset.exampleFallback||'{}');
   const present=()=>el.isConnected&&rendering.get(el)===work&&el.dataset.loaded==='pending'&&el.dataset.exampleExplanation===sentence;
   el.innerHTML=sourceDetails(sentence,fallback);
   const work=(async()=>{
    const exact=await lookup(sentence);
    const original=exact?.translation||fallback.full||fallback.translation?null:await lookupOriginal(sentence);
    if(!present())return;
    if(original){
     const example=`<p><strong>Ví dụ gốc có bản dịch</strong><br><em lang="en">${esc(original.en)}</em></p>`;
     el.innerHTML=(exact?html(exact,false):'')+example+html(original,false);
     el.hidden=false;
     el.dataset.loaded='original';
     return;
    }
    el.innerHTML=(exact?html(exact,fallback.full):'')+sourceDetails(sentence,fallback,exact);
    el.hidden=!el.innerHTML;
    el.dataset.loaded=exact?'true':'source';
   })().catch(()=>{
    if(!present())return;
    el.hidden=false;
    el.dataset.loaded='error';
    el.insertAdjacentHTML('beforeend','<p>Chưa tải được phân tích chi tiết. Kiểm tra kết nối rồi mở lại thẻ.</p>');
   }).finally(()=>{if(rendering.get(el)===work)rendering.delete(el);});
   rendering.set(el,work);
   return work;
 }
 function stopPreparing(el){
  if(el?.dataset.loaded!=='pending')return;
  rendering.delete(el);
  el.dataset.loaded='timeout';
  el.hidden=false;
  el.insertAdjacentHTML('beforeend','<p>Phân tích chi tiết chưa tải xong. Mở lại thẻ để thử lại.</p>');
 }
 function mount(root=document){root.querySelectorAll('[data-example-explanation]').forEach(prepare);}
 const observer=new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('[data-example-explanation]')||n.querySelector?.('[data-example-explanation]')))))mount();});
 function start(){mount();observer.observe(document.body,{childList:true,subtree:true});}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 return{placeholder,html,mount,prepare,stopPreparing,lookup,studyFromSentence};
})();
