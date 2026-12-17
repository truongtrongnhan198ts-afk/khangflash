'use strict';
// Authored grammar edits, per-card lazy banks, and practice history separate from SRS recall.
window.KSentenceDoctor=(()=>{
 const revision='312',cache=new Map(),pending=new Map(),drafts=new Map(),history=new Map();let context=null;
 const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const actor=()=>String(window.KStore?.get?.().accountKey||'guest');
 const scope=()=>actor()+':'+(typeof topic==='string'?topic:'all')+':'+(typeof source==='string'?source:'all');
 const storageKey=c=>'tidian:doctor:'+revision+':'+actor()+':'+c.id;
 const fallbackKey=c=>storageKey(c)+':example:'+context.source;
 const draftKey=c=>state().row?.fallback?fallbackKey(c):storageKey(c);
 const batchKey=()=> 'tidian:doctor-batch:'+revision+':'+scope();
 const matches=c=>!!c&&c.studyKind!=='grammar';
 const valid=()=>context&&mode==='cloze'&&currentCard()?.id===context.card.id&&scope()===context.scope;
 const state=()=>context.state.doctor;
 const busy=()=>!!(valid()&&(state()?.saving||state()?.solved&&!state()?.saved));
 function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))||fallback;}catch{return fallback;}}
 function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{}}
 function remember(){if(!valid())return;const d=state();write(draftKey(context.card),{example:d.row?.fallback?d.row.sources[0].en:undefined,question:d.question,selected:d.selected,mistake:d.mistake,solved:d.solved,saved:d.saved,actual:d.actual,eventId:d.eventId,occurredAt:d.occurredAt,round:d.round,trail:d.trail||[]});}
 function batch(){const key=scope();if(!history.has(key)){const rows=read(batchKey(),[]);history.set(key,Array.isArray(rows)?rows.filter(x=>typeof x?.cardId==='string'&&typeof x?.note==='string').slice(-6):[]);}return history.get(key);}
 function chunks(text){return text.trim().match(/(?:\S+\s*){1,4}/g)?.map(x=>x.trim())||[];}
 function makeQuestion(row,previous){const edits=row.edits||[],sources=row.sources||[];if(!sources.length)throw Error('missing examples');
  const allowed=sources.map((x,i)=>i).filter(i=>KVocabularyGameExample.allowsSource(sources[i].origins,context.source));const eligible=edits.map((x,i)=>({kind:'edit',index:i,source:x.source})).filter(x=>allowed.includes(x.source));const choices=[...eligible,...allowed.map(i=>({kind:'keep',source:i}))];if(!choices.length)throw Error('No example for selected source');
  let selection;if(previous){const different=choices.filter(x=>JSON.stringify(x)!==JSON.stringify(previous));selection=shuffle(different.length?different:choices)[0];}
  else selection=eligible.length&&Math.random()<.68?shuffle(eligible)[0]:{kind:'keep',source:shuffle(allowed)[0]};
  if(selection.kind==='edit')selection.source=edits[selection.index].source;
  return selection;
 }
 function question(){const d=state(),row=d.row,sel=d.question,s=row.sources[sel.source];const meaning=window.KVocabularyMeanings?.meaning(context.card.id,s.meaning)??s.meaning;
  if(sel.kind==='keep'){const target=(row.displayTerm||row.term).toLowerCase();const note=(s.chunks||[]).find(x=>x.phrase?.toLowerCase().includes(target)||target.includes(x.phrase?.toLowerCase()))||(s.chunks||[])[0];return{parts:chunks(s.en),error:null,options:[],answer:null,note:note?note.phrase+' — '+note.meaning:(row.displayTerm||row.term)+' — '+(meaning||context.card.definition||''),why:'Câu ví dụ này giữ nguyên cách dùng đúng. '+(note?.meaning||'Không cần sửa chỉ vì một cách diễn đạt chưa quen mắt.'),translation:s.translation,source:s.en,meaning};}
  const x=row.edits[sel.index],before=chunks(s.en.slice(0,x.start)),after=chunks(s.en.slice(x.end)),wrong=x.bad[d.round%2],error=before.length;
  return{parts:[...before,wrong,...after],error,options:[x.answer,...x.bad],answer:x.answer,note:x.note,why:x.why,translation:s.translation,source:s.en,meaning,original:x.answer};
 }
 async function load(card){
  const shard=card.id.slice(0,2);
  if(!pending.has(shard))pending.set(shard,fetch('/sentence-doctor-bank/'+shard+'.json?v='+revision).then(r=>{
   if(r.status===404)return {};
   if(!r.ok)throw Error('bank unavailable');
   return r.json();
  }).then(rows=>{for(const[id,row]of Object.entries(rows)){if(Array.isArray(row.sources)&&row.sources.length&&Array.isArray(row.edits))cache.set(id,row);}}).catch(err=>{pending.delete(shard);throw err;}));
  await pending.get(shard);
  const row=cache.get(card.id);
  return row?.term===card.term?row:null;
 }
 function initialise(d,row,c){
  const key=row.fallback?fallbackKey(c):storageKey(c);
  const restored=drafts.get(key)||read(key,null);
  const q=restored?.question;
  const licensed=q&&row.sources[q.source]&&KVocabularyGameExample.allowsSource(row.sources[q.source].origins,context.source)
   &&(!row.fallback||restored.example===row.sources[0].en)
   &&(q.kind==='keep'||q.kind==='edit'&&row.edits[q.index]?.source===q.source);
  if(licensed){
   Object.assign(d,{question:q,selected:restored.selected,mistake:!!restored.mistake,solved:!!restored.solved,
    saved:!!restored.saved,actual:restored.actual||'',eventId:restored.eventId,occurredAt:restored.occurredAt,
    trail:Array.isArray(restored.trail)?restored.trail.slice(-10):[],round:Number.isInteger(restored.round)?restored.round:0});
  }else{
   d.question=makeQuestion(row);
   d.round=0;
   d.selected=null;
   d.trail=[];
  }
  d.optionOrder=shuffle([0,1,2]);
  d.row=row;
 }
 function newQuestion(){if(!valid()||busy())return;const d=state(),previous=d.question,row=d.row,round=(d.round||0)+1;Object.assign(d,{question:makeQuestion(row,previous),round,trail:[],selected:null,mistake:false,solved:false,saved:false,actual:'',eventId:null,occurredAt:null,message:'',error:'',translation:false,summary:false,optionOrder:shuffle([0,1,2])});remember();draw();}
 function markWrong(message,actual){const d=state();d.mistake=true;d.trail||=[];if(actual&&d.trail.length<10)d.trail.push(actual);d.message=message;remember();draw();}
 async function solve(actual){const d=state();d.solved=true;d.actual=actual;d.message='';remember();draw();await save();}
 async function save(){if(!valid())return;const d=state();if(!d.solved||d.saved||d.saving)return;const c=context.card,q=question(),owner=context;d.saving=true;d.error='';d.eventId ||= crypto.randomUUID();d.occurredAt ||= new Date().toISOString();remember();draw();
  try{if(!window.KPractice?.attempt)throw Error('practice unavailable');await KPractice.attempt({id:d.eventId,occurredAt:d.occurredAt,kind:'vocabulary',cardId:c.id,question:'Bác sĩ câu chữ · '+(d.row.displayTerm||c.term)+'\n'+q.parts.join(' '),actual:[...(d.trail||[]),'Chốt: '+d.actual].join(' | '),answer:q.error===null?'Giữ nguyên câu':q.answer,explanation:q.note+'\n'+q.why,category:KPractice.classify(c),ok:!d.mistake});d.saved=true;
   if(valid()&&state()===d&&context.actor===owner.actor){let rows=batch();if(!rows.some(x=>x.eventId===d.eventId)){if(rows.length===6&&!rows.some(x=>x.cardId===c.id))rows.length=0;const same=rows.findIndex(x=>x.cardId===c.id);if(same>=0)rows.splice(same,1);rows.push({eventId:d.eventId,cardId:c.id,term:d.row.displayTerm||c.term,note:q.note,mistake:d.mistake});write(batchKey(),rows);}if(rows.length===6)d.summary=true;remember();}
  }catch{d.error='Chưa lưu được lịch sử. Câu trả lời vẫn được giữ; bấm “Thử lưu lại”.';}
  finally{d.saving=false;if(valid()&&state()===d&&context.actor===owner.actor){remember();draw();}}
 }
 function summary(){const rows=batch(),missed=rows.filter(x=>x.mistake),items=(missed.length?missed:rows).slice(-3);return `<section class="sd-result" role="status"><span class="sd-kicker">CÔ ĐỌNG LƯỢT VỪA CHƠI</span><h3>${rows.filter(x=>!x.mistake).length}/${rows.length} câu đúng ngay</h3><p>${missed.length?'Ưu tiên những điểm vừa nhầm:':'Những cách dùng nên giữ lại:'}</p><ul>${items.map(x=>`<li><b>${e(x.note)}</b><span class="sd-summary-term">${e(x.term)}</span></li>`).join('')}</ul></section>`;}
 function draw(){if(!valid())return;const d=state(),{slot,right,deck,counter}=context;
  if(!d.row){slot.innerHTML='<div class="sd-paper-inner"><span class="sd-kicker">BÁC SĨ CÂU CHỮ</span><h3>Keep it.<br>Or fix it.</h3><p role="status">'+(d.unavailable?'Chưa có câu ví dụ phù hợp trong nguồn đang chọn.':d.loadError?'Chưa tải được tình huống cho thẻ này.':'Đang tải tình huống của thẻ…')+'</p></div>';right.innerHTML=`<div class="fg-deck">${deck}${counter}</div><h2>Bác sĩ câu chữ.</h2>${d.unavailable?KVocabularyGameExample.skipControls('sd'):d.loadError?'<p class="sd-status is-wrong" role="alert">Kiểm tra kết nối rồi thử lại. Các chế độ học khác vẫn dùng được.</p><button class="sd-primary" data-sd="reload">Tải lại tình huống</button>':''}`;return;}
  const q=question(),rows=batch();let sentence=q.parts.map((part,i)=>`<button type="button" class="sd-chunk ${d.selected===i?'is-selected':''} ${d.solved&&q.error===i?'is-fixed':''}" data-sd-part="${i}" aria-pressed="${d.selected===i}" ${d.solved||d.row.fallback?'disabled':''}>${e(d.solved&&i===q.error?q.answer:part)}</button>`).join(' ');
  slot.innerHTML=`<div class="sd-paper-inner"><span class="sd-kicker">BÁC SĨ CÂU CHỮ · TỪ TRONG BỘ ĐANG HỌC</span><h3>Keep it.<br>Or fix it.</h3><p class="sd-lead">Có câu sai, có câu đã đúng. Đọc cả câu trước khi quyết định.</p><div class="sd-sentence" lang="en" aria-label="Câu cần đánh giá">${sentence}</div><div class="sd-card-tag">${e(d.row.displayTerm||context.card.term)} <span>${e(q.meaning||definition(context.card))}</span></div></div>`;
  let actions='';
  if(d.solved){actions=`<section class="sd-feedback" role="status"><strong>${q.error===null?'✓ Giữ nguyên là đúng':'✓ Đã sửa đúng'}</strong><p>${e(q.why)}</p><div class="sd-takeaway">${e(q.note)}</div>${q.translation?`<button type="button" class="sd-translation-toggle" data-sd="translation" aria-expanded="${!!d.translation}">${d.translation?'Ẩn bản dịch':'Xem nghĩa cả câu'}</button>${d.translation?`<p class="sd-translation">${e(q.translation)}</p>`:''}`:''}${d.error?`<p class="sd-status is-wrong" role="alert">${e(d.error)}</p>`:''}<button class="sd-primary" data-sd="${d.saved?'advance':'retry'}" ${d.saving?'disabled':''}>${d.saving?'Đang lưu lịch sử…':d.saved?'Thẻ tiếp theo →':'Thử lưu lại'}</button>${d.saved&&rows.length===6?'<button type="button" class="sd-keep" data-sd="summary">Xem phần cô đọng · 6 thẻ</button>':''}</section>${d.summary?summary():''}${d.row.sources.length+d.row.edits.length>1?`<button type="button" class="sd-back" data-sd="restart" ${!d.saved||d.saving?'disabled':''}>Thử tình huống khác của thẻ này</button>`:''}`;}
  else actions=`<p class="sd-instruction">${d.row.fallback?'Đọc câu ví dụ của thẻ và quan sát cách dùng cụm từ. Chọn “Giữ nguyên câu” để xem phần giải thích.':'Bấm vào cụm cần sửa bên trái. Nếu câu đã đúng, chọn “Giữ nguyên câu”.'}</p>${d.selected!==null&&d.selected===q.error?`<div class="sd-options" aria-label="Chọn cách sửa"><p>Sửa cụm đã chọn thành:</p>${d.optionOrder.map(i=>`<button type="button" data-sd-option="${i}" lang="en">${e(q.options[i])}</button>`).join('')}</div>`:''}<button type="button" class="sd-keep" data-sd="keep">✓ Giữ nguyên câu</button><p class="sd-status ${d.message?'is-wrong':''}" role="status">${e(d.message||(d.row.fallback?'':'Chỉ sửa khi bạn tìm được lý do. Vị trí câu và đáp án thay đổi giữa các lượt.'))}</p>`;
  right.innerHTML=`<div class="fg-deck">${deck}${counter}</div><div class="sd-heading"><span class="sd-kicker">TÌM LỖI · SỬA ĐÚNG · NHỚ GỌN</span><h2>Bác sĩ câu chữ.</h2><p>${d.solved?'Đã xử lý tình huống':'Một thẻ · một tình huống'} <span>·</span> Không giới hạn thời gian</p><div class="sd-progress" aria-label="Tiến độ lượt 6 thẻ">${Array.from({length:6},(_,i)=>`<i class="${i<rows.length?'is-done':''}"></i>`).join('')}</div></div>${actions}<p class="sd-scope">Lưu vào lịch sử luyện tập; không tự nâng mức nhớ hoặc thay lịch ôn từ. ${rows.length}/6 tình huống trong lượt.</p>`;
 }
 async function request(){
  if(!valid())return;
  const owner=context,d=state();
  if(d.loading||d.row||d.unavailable)return;
  d.loading=true;
  d.loadError=false;
  draw();
  try{
   let row=await load(owner.card);
   if(!valid()||state()!==d||context.actor!==owner.actor)return;
   if(!row?.sources.some(item=>KVocabularyGameExample.allowsSource(item.origins,owner.source))){
    const example=KVocabularyGameExample.fromCard(owner.card,owner.source);
    row=example?{term:owner.card.term,sources:[example],edits:[],fallback:true}:null;
   }
   if(row)initialise(d,row,owner.card);
   else d.unavailable=true;
  }catch{
   d.loadError=true;
  }finally{
   d.loading=false;
   if(valid()&&state()===d&&context.actor===owner.actor)draw();
  }
 }
 function render(config){
  if(!matches(config.card))return false;
  context={...config,actor:actor(),scope:scope(),source:typeof source==='string'?source:'all'};
  if(config.state.doctorScope!==context.scope){
   config.state.doctorScope=context.scope;
   config.state.doctor={row:null,loading:false,loadError:false,selected:null,mistake:false,solved:false,saved:false,saving:false};
  }
  config.slot.classList.add('sd-paper');
  config.slot.setAttribute('aria-label','Câu cần đánh giá');
  config.right.classList.add('sd-controls');
  config.slot.closest('.td-study-board')?.classList.add('sd-board');
  draw();
  if(!state().row)request();
  return true;
 }
 document.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||b.disabled||!valid())return;const d=state();if(b.dataset.sd==='reload'){request();return;}if(b.dataset.sd==='skip'&&d.unavailable){context.move(1);return;}if(!d.row)return;const q=question();
  if(b.dataset.sd==='translation'&&d.solved){d.translation=!d.translation;draw();return;}
  if(b.dataset.sd==='retry'){save();return;}
  if(b.dataset.sd==='summary'&&d.saved){d.summary=!d.summary;draw();return;}
  if(b.dataset.sd==='restart'){newQuestion();return;}
  if(b.dataset.sd==='advance'&&d.saved&&!d.saving){drafts.delete(draftKey(context.card));try{localStorage.removeItem(draftKey(context.card));}catch{}sessionDone.add(context.card.id);context.move(1);return;}
  if(d.solved||d.saving)return;
  if(b.hasAttribute('data-sd-part')){d.selected=Number(b.dataset.sdPart);if(d.selected!==q.error)markWrong('Cụm này không cần sửa. Kiểm tra phần còn lại, hoặc giữ nguyên nếu cả câu đã đúng.','Đã đánh dấu nhầm: '+q.parts[d.selected]);else{d.message='';remember();draw();}return;}
  if(b.hasAttribute('data-sd-option')&&d.selected===q.error){const i=Number(b.dataset.sdOption);if(!Number.isInteger(i)||!q.options[i])return;if(q.options[i]===q.answer)solve(q.answer);else markWrong('Cách sửa này chưa phù hợp. Lựa chọn đang xét vẫn được giữ để bạn thử lại.','Đã thử: '+q.options[i]);return;}
  if(b.dataset.sd==='keep'){if(q.error===null)solve('Giữ nguyên câu');else markWrong('Câu vẫn có một chỗ cần sửa. Kiểm tra cách các từ kết hợp với nhau.','Đã giữ nguyên câu có lỗi');}
 });
 return{matches,render,busy,reset:()=>{if(valid()&&state()?.row){remember();drafts.set(draftKey(context.card),read(draftKey(context.card),{}));}context=null;},inspect:()=>valid()?state():null,inspectQuestion:()=>valid()&&state()?.row?question():null};
})();
