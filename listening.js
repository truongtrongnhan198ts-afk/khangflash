'use strict';
window.KListening=(()=>{
 const revision='315',cache=new Map(),pending=new Map();let context=null;
 const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const actor=()=>String(window.KStore?.get?.().accountKey||'guest');
 const selectedSource=()=>typeof source==='string'?source:'all';
 const key=c=>'tidian:listening:'+revision+':'+actor()+':'+selectedSource()+':'+c.id;
 const valid=()=>context&&mode==='listen'&&currentCard()?.id===context.card.id&&actor()===context.actor&&selectedSource()===context.source;
 const state=()=>context.state.listening;
 const busy=()=>!!(valid()&&(state()?.saving||state()?.solved&&!state()?.saved));
 const matches=c=>!!c&&c.studyKind!=='grammar';
 function remember(){if(!valid())return;const d=state();if(!d.row||d.advanced)return;const saved={en:d.row.en,draft:d.draft||'',hinted:!!d.hinted,revealed:d.revealed||[],mistake:!!d.mistake,trail:d.trail||[],solved:!!d.solved,gaveUp:!!d.gaveUp,saved:!!d.saved,progressSaved:!!d.progressSaved,eventId:d.eventId,occurredAt:d.occurredAt,reviewId:d.reviewId,reviewAt:d.reviewAt};try{localStorage.setItem(key(context.card),JSON.stringify(saved));}catch{}}
 function restore(c,rows,selectedSource){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(key(c))||'null');}catch{}
  const allowed=rows.filter(r=>KVocabularyGameExample.allowsSource(r.origins,selectedSource));
  const example=allowed.find(r=>r.en===saved?.en)||allowed[0]||KVocabularyGameExample.fromCard(c,selectedSource,true);
  if(!example)return null;
  const meaning=window.KVocabularyMeanings?.meaning(c.id,example.meaning)??example.meaning;
  const row=meaning===example.meaning?example:{...example,meaning};
  return{row,draft:'',revealed:[],trail:[],...(saved?.en===row.en?saved:{}),loading:false};
 }
 async function load(c){
  const shard=c.id.slice(0,2);
  if(!pending.has(shard))pending.set(shard,fetch('/listening-bank/'+shard+'.json?v='+revision).then(r=>{
   if(r.status===404)return {};
   if(!r.ok)throw Error('network');
   return r.json();
  }).then(rows=>{for(const[id,row]of Object.entries(rows))cache.set(id,row);}).catch(err=>{pending.delete(shard);throw err;}));
  await pending.get(shard);
  const row=cache.get(c.id);
  return row?.term===c.term&&Array.isArray(row.examples)?row.examples:[];
 }
 async function initialise(){
  const owner=context,d=state();
  if(d.loading||d.row||d.unavailable)return;
  d.loading=true;
  d.loadError=false;
  try{
   const rows=await load(owner.card);
   if(!valid()||state()!==d||actor()!==owner.actor)return;
   const restored=restore(owner.card,rows,owner.source);
   if(restored){
    Object.assign(d,restored);
    if(d.saved){sessionDone.add(owner.card.id);answered=true;}
   }else d.unavailable=true;
  }catch{
   d.loadError=true;
  }finally{
   d.loading=false;
   if(valid()&&state()===d&&actor()===owner.actor)draw();
  }
 }
 const canonical=s=>String(s).normalize('NFC').toLowerCase().replace(/[’‘]/g,"'").replace(/\b([a-z]+)ise(s|d)?\b/g,'$1ize$2').replace(/\b([a-z]+)ising\b/g,'$1izing').replace(/\btravellers?\b/g,x=>x.replace('ll','l')).replace(/\brumours?\b/g,x=>x.replace('ou','o')).replace(/\bpedestrianisation\b/g,'pedestrianization').replace(/[.,!?;:“”"']/g,'').replace(/[-–—]/g,' ').trim().replace(/\s+/g,' ');
 function hint(){const d=state();if(d.solved||d.saving)return;const chars=Array.from(d.row.answer),hidden=chars.flatMap((ch,i)=>/\p{L}|\p{N}/u.test(ch)&&!d.revealed.includes(i)?[i]:[]);if(!hidden.length)return;d.hinted=true;d.revealed.push(hidden[Math.floor(Math.random()*hidden.length)]);remember();draw();focus();}
 function mask(){const d=state();return Array.from(d.row.answer).map((ch,i)=>/\p{L}|\p{N}/u.test(ch)&&!d.revealed.includes(i)?'_':ch).join('');}
 function focus(){if(!valid())return;const input=context.slot.querySelector('#kl-answer');if(input&&!input.disabled)input.focus();}
 async function speak(){if(!valid()||!state().row)return;const owner=context;const ok=await window.KVoice?.speak(state().row.en);if(valid()&&context===owner&&ok===false){state().message='Chưa phát được câu. Mở Chọn giọng để kiểm tra rồi bấm nghe lại.';draw();}}
 async function submit(gaveUp=false){if(!valid())return;const d=state();if(!d.row||d.solved||d.saving)return;const answer=d.draft.trim();if(!gaveUp&&!answer){d.message='Gõ cụm từ nghe được trước nhé.';draw();focus();return;}
  if(!gaveUp&&canonical(answer)!==canonical(d.row.answer)){d.mistake=true;if(d.trail.length<10)d.trail.push(answer);const actual=canonical(answer).split(' '),expected=canonical(d.row.answer).split(' ');const count=expected.filter((x,i)=>x===actual[i]).length;d.message='Chưa đúng · '+count+'/'+expected.length+' từ đúng vị trí. Nghe lại và sửa; phần đã gõ vẫn được giữ.';remember();draw();focus();return;}
  d.solved=true;d.gaveUp=gaveUp;d.message='';remember();draw();await save();
 }
 async function save(){if(!valid())return;const owner=context,d=state(),c=owner.card;if(!d.solved||d.saved||d.saving)return;const ok=!d.mistake&&!d.gaveUp;d.saving=true;d.error='';d.reviewId ||= crypto.randomUUID();d.reviewAt ||= new Date().toISOString();d.eventId ||= crypto.randomUUID();d.occurredAt ||= new Date().toISOString();remember();draw();
  try{if(!d.progressSaved){await setProgress(c.id,ok?'known':'review',ok?(d.hinted?2:3):1,d.reviewId,d.reviewAt,{correct:ok,hinted:!!d.hinted,mode:'listen'});d.progressSaved=true;remember();}
   if(actor()!==owner.actor)throw Error('account changed');
   await KPractice.attempt({id:d.eventId,occurredAt:d.occurredAt,kind:'vocabulary',cardId:c.id,question:'Listening · '+d.row.en.slice(0,d.row.start)+'______'+d.row.en.slice(d.row.end),actual:[...d.trail,d.gaveUp?'Xem đáp án':d.draft].join(' | '),answer:d.row.answer,explanation:'Đáp án: '+d.row.answer+' — '+d.row.meaning+'\n'+d.row.en+'\n'+d.row.translation,category:KPractice.classify(c),ok});d.saved=true;
  }catch{d.error='Chưa lưu được tiến độ. Câu trả lời vẫn được giữ; bấm Thử lưu lại.';}
  finally{d.saving=false;if(valid()&&state()===d&&actor()===owner.actor){remember();draw();}}
 }
 function draw(){if(!valid())return;const d=state(),{slot,right,deck,counter}=context;
  if(!d.row){slot.innerHTML=`<div class="kl-inner"><span class="kl-kicker">LISTENING · NGHE RỒI GÕ</span><h3>Listen.<br>Fill the gap.</h3><p role="status">${d.unavailable?'Chưa có câu nghe chứa cụm từ này trong nguồn đang chọn.':d.loadError?'Chưa tải được câu nghe.':'Đang tải câu nghe…'}</p>${d.loadError?'<button class="kl-primary" data-kl="reload">Tải lại câu nghe</button>':''}</div>`;right.innerHTML=`<div class="fg-deck">${deck}${counter}</div><h2>Nghe rồi gõ.</h2><p>Nghe cả câu, gõ đúng cụm còn thiếu.</p>${d.unavailable?KVocabularyGameExample.skipControls('kl'):''}`;return;}
  const q=d.row,wordCount=q.answer.trim().split(/\s+/).length,base=q.term||context.card.term;
  slot.innerHTML=`<div class="kl-inner"><span class="kl-kicker">LISTENING · NGHE CÂU, GÕ CỤM TỪ</span><div class="kl-audio"><button type="button" class="kl-play" data-kl="speak"><span aria-hidden="true">▶</span> ${d.spoken?'Nghe lại câu':'Nghe câu'}</button><span>Giữ giọng đọc đã chọn</span></div><p class="kl-sentence" lang="en">${e(q.en.slice(0,q.start))}<span class="kl-gap ${d.solved?'is-solved':''}">${d.solved?e(q.answer):'________'}</span>${e(q.en.slice(q.end))}</p><form id="kl-form"><label for="kl-answer">Cụm còn thiếu · ${wordCount} từ</label><div class="kl-entry"><input id="kl-answer" maxlength="240" value="${e(d.draft)}" placeholder="Gõ cụm từ vừa nghe…" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="kl-message" ${d.solved?'disabled':''}><button class="kl-primary" type="submit" ${d.solved?'disabled':''}>Kiểm tra ↵</button></div></form>${d.hinted&&!d.solved?`<p class="kl-hint">Gợi ý: <span>${e(mask())}</span></p>`:''}<p id="kl-message" class="kl-message" aria-live="polite">${e(d.message||'')}</p>${d.solved?`<section class="kl-explanation" role="status"><strong>${d.gaveUp?'Đã xem đáp án':d.mistake?'✓ Đã sửa đúng':d.hinted?'✓ Đúng · có dùng gợi ý':'✓ Chính xác!'}</strong><p><b>Đáp án: ${e(q.answer)}</b> — ${e(q.meaning)}</p><p lang="en">${e(q.en)}</p><p class="kl-translation">${e(q.translation)}</p>${canonical(base)!==canonical(q.answer)?`<p class="kl-base">Từ gốc trên thẻ: <b>${e(base)}</b>. Phần gõ là dạng dùng trong câu.</p>`:''}${q.note?`<p class="kl-base">${e(q.note)}</p>`:''}${d.mistake||d.gaveUp?'<p class="kl-base">Đã ghi nhận lượt cần ôn lại để không mất dấu chỗ vừa nhầm.</p>':''}</section>`:''}</div>`;
  right.innerHTML=`<div class="fg-deck">${deck}${counter}</div><div class="kl-heading"><span class="kl-kicker">LUYỆN NGHE TRONG NGỮ CẢNH</span><h2>Nghe rồi gõ.</h2><p>Nghe cả câu. Gõ phần khuyết, không chép lại cả câu.</p></div>${d.solved?`${d.error?`<p class="kl-error" role="alert">${e(d.error)}</p>`:''}<button class="kl-primary" data-kl="${d.saved?'next':'retry'}" ${d.saving?'disabled':''}>${d.saving?'Đang lưu…':d.saved?'Thẻ tiếp theo →':'Thử lưu lại'}</button>${d.saved?'<p class="kl-help">Enter hoặc Space để sang thẻ tiếp.</p>':''}`:`<div class="kl-tools"><button type="button" class="kl-secondary" data-kl="hint">Gợi ý một chữ</button><button type="button" class="kl-link" data-kl="giveup">Xem đáp án</button></div><p class="kl-help">Sai vẫn giữ chữ đã gõ để sửa. Không phân biệt viết hoa và dấu câu.</p>`}`;
 }
 function render(ctx){context={...ctx,actor:actor(),source:selectedSource()};const {slot,right,state:s}=context;const scopeId=actor()+':'+selectedSource();if(s.listeningScope!==scopeId){s.listening={loading:false};s.listeningScope=scopeId;}s.listening||={loading:false};slot.classList.add('kl-paper');right.classList.add('kl-controls');slot.closest('.td-study-board')?.classList.add('kl-board');initialise();draw();}
 function reset(){remember();if(context)window.KVoice?.stop?.();context=null;}
 document.addEventListener('input',ev=>{if(ev.target.id==='kl-answer'&&valid()&&!state().solved){state().draft=ev.target.value;remember();}});
 document.addEventListener('submit',ev=>{if(ev.target.id==='kl-form'&&valid()){ev.preventDefault();submit();}});
 function next(){if(!valid()||!state().saved)return;try{localStorage.removeItem(key(context.card));}catch{}const d=state();d.advanced=true;context.move(1);}
 document.addEventListener('click',ev=>{const b=ev.target.closest('[data-kl]');if(!b||b.disabled||!valid())return;const d=state();if(b.dataset.kl==='skip'&&d.unavailable){context.move(1);return;}if(b.dataset.kl!=='reload'&&!d.row)return;switch(b.dataset.kl){case'reload':initialise();draw();break;case'speak':d.spoken=true;speak();b.innerHTML='<span aria-hidden="true">▶</span> Nghe lại câu';focus();break;case'hint':hint();break;case'giveup':submit(true);break;case'retry':save();break;case'next':next();break;}});
 document.addEventListener('keydown',ev=>{if(!valid()||ev.defaultPrevented||ev.isComposing||ev.repeat||ev.altKey||ev.ctrlKey||ev.metaKey||ev.shiftKey||document.querySelector('dialog[open]'))return;const d=state();if(d.solved&&d.saved&&['Enter',' '].includes(ev.key)&&!ev.target.closest('input,textarea,select,a,button,[contenteditable="true"]')){ev.preventDefault();next();}});
 window.addEventListener('pagehide',remember);
 return{matches,render,reset,busy,speak:()=>{if(valid()&&state()?.row){state().spoken=true;return speak();}},inspect:()=>valid()?state():null,canonical};
})();
