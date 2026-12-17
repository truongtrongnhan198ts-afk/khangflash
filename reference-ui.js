'use strict';
window.TDUi=(()=>{
 const fetchText=u=>fetch(u).then(r=>{if(!r.ok)throw Error('Không tải được giao diện');return r.text();});
 let templates={},pendingTemplates;const modeStyles=new WeakMap();
 function loadTemplates(){
  if(pendingTemplates)return pendingTemplates;
  const files={
   dashboard:'tid-assets/dashboard.html?v=240-study-fixes',
   study:'tid-assets/study.html?v=20261212-single-pos',
   personal:'tid-assets/personal-deck.html',
   decks:'tid-assets/deck-templates.json',
   icons:'tid-assets/icons.json'
  };
  const entries={dashboard:['dashboard'],flashcard:['study'],library:['personal','decks'],'flashcard-picker':['personal','decks']};
  const keys=entries[document.body?.dataset.page]||Object.keys(files);
  pendingTemplates=Promise.all(keys.map(async key=>{
   const url=files[key];
   const data=key==='decks'||key==='icons'?await fetch(url).then(r=>r.json()):await fetchText(url);
   return [key,data];
  })).then(pairs=>templates=Object.fromEntries(pairs));
  return pendingTemplates;
 }
 function fragment(name){const t=document.createElement('template');t.innerHTML=templates[name];return t.content;}
 function exampleSentence(card,variant){
  return variant?.example||variant?.context||card.variants.find(v=>v.example)?.example||'';
 }
 function put(root,key,value){root.querySelectorAll(`[data-td="${key}"]`).forEach(x=>x.textContent=value);}
 const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function serialize(root){const d=document.createElement('div');d.append(root);return d.innerHTML;}
 function dashboard(library,stats,counts,streak,calendar){const root=fragment('dashboard');
 const panels={hero:'goal',streak:'streak',skills:'vocabulary',count:'exam',cal:'calendar',history:'skills'};
 root.querySelectorAll('.td-ov-grid > section').forEach(section=>{
  const panel=panels[section.style.gridArea];
  if(panel)section.dataset.dashboardPanel=panel;
 });
 const c=counts();for(const [key,v] of Object.entries({band:stats.settings.band.toFixed(1),streak:streak(),studied:c.studied,due:c.due,strong:c.strong,medium:c.medium,weak:c.weak,forgotten:c.forgotten}))put(root,key,v);
 const wheel=root.querySelector('[data-td="band-wheel"]');wheel.setAttribute('aria-valuenow',stats.settings.band);wheel.dataset.tdAction='band';const options=[...wheel.querySelectorAll('[data-td^="band-option-"]')];for(const x of options){const val=Number(x.textContent);const row=x.parentElement;row.style.transform=`rotateX(${(val-stats.settings.band)*48}deg) translateZ(120px)`;row.style.opacity=Math.abs(val-stats.settings.band)>1.5?0:Math.max(0,1-Math.abs(stats.settings.band-val)*.436364);x.style.fontSize=val===stats.settings.band?'50px':'34px';}const today=(stats.learningActivity||stats.activity).find(a=>a.date===stats.today)?.count||0;put(root,'streak-note',today?`Hôm nay đã học ${today} lượt`:streak()?`Đang giữ chuỗi ${streak()} ngày · học tiếp hôm nay`:'Học một bài hôm nay để bắt đầu chuỗi mới');
 const date=new Date(stats.today+'T12:00:00Z'),shortDate=stats.today.split('-').reverse().slice(0,2).join('/');put(root,'today-summary',new Intl.DateTimeFormat('vi-VN',{weekday:'long',timeZone:'Asia/Bangkok'}).format(date)+', '+shortDate+' · Hôm nay · '+(today?today+' hoạt động học':'chưa học'));put(root,'quote-date','CÂU HÔM NAY · '+shortDate);
 const summary=root.querySelector('[data-td="studied"]')?.parentElement;if(summary){const g=document.createElement('span');g.style.display='block';g.textContent='Ngữ pháp: đã học '+c.grammarStudied+' bài · '+c.grammarDue+' bài đến hạn';summary.append(g);}
 const memory=root.querySelector('[data-td="strong"]')?.closest('[title]');if(memory){memory.title='Nhớ chắc: mức 4 · Hơi nhớ: mức 2–3 · Mới nhớ: mức 1 · Cần học lại: trả lời sai';memory.setAttribute('aria-label',memory.title);}
 const weekLabels=[...root.querySelectorAll('span')].filter(x=>/^(T[2-7]|CN)$/.test(x.textContent));const activity=new Map((stats.learningActivity||stats.activity).map(a=>[a.date,a.count]));weekLabels.forEach((x,i)=>{const d=new Date(Date.parse(stats.today+'T00:00:00Z')+(i-6)*86400000),iso=d.toISOString().slice(0,10);x.textContent=['CN','T2','T3','T4','T5','T6','T7'][d.getUTCDay()];const cell=x.parentElement;cell.title=iso+' · '+(activity.get(iso)||0)+' hoạt động học';cell.dataset.studyActivity=activity.get(iso)?'done':'empty';cell.dataset.studyToday=String(iso===stats.today);cell.style.opacity=activity.get(iso)?'1':'.55';const dot=cell.querySelector('div');if(dot){dot.style.background=activity.get(iso)?'#ffc02e':'rgba(255,255,255,.2)';dot.style.borderStyle=iso===stats.today?'dashed':'solid';}cell.style.background=iso===stats.today?'rgba(255,255,255,.15)':'transparent';cell.setAttribute('aria-label',cell.title);});
 const due=root.querySelector('[data-td="due-area"]');due.innerHTML='<span class="text-[12px] font-bold tracking-[0.14em] text-[#f1e7fc]">CẦN ÔN HÔM NAY</span><div class="flex gap-1.5 flex-wrap mt-2">'+stats.cards.filter(c=>c.due<=stats.today&&library.cards.some(x=>x.id===c.card_id&&x.studyKind!=='grammar')).slice(0,6).map(p=>`<span class="rounded-full bg-white text-[#1b1d22] px-2 py-1 text-[11px] font-bold">${e(library.cards.find(c=>c.id===p.card_id)?.term||'')}</span>`).join('')+'</div><a class="td-small-dark" href="due.html?start=1">Ôn ngay</a>';
 const exam=stats.settings.exam_date;const days=exam?Math.ceil((Date.parse(exam+'T00:00:00Z')-Date.parse(stats.today+'T00:00:00Z'))/86400000):null;put(root,'countdown',days===null?'?':Math.max(days,0));put(root,'countdown-label',days===null?'chưa đặt':'ngày còn lại');put(root,'exam-heading',days===null?'Chưa đặt ngày thi, bấm lịch để chọn.':days>0?'Từng ngày một, tiến gần mục tiêu.':'Hôm nay là ngày thi. Chúc bạn tự tin!');root.querySelector('#exam-date').value=exam;root.querySelector('#calendar').innerHTML=calendar();return serialize(root);}
 function deckProgress(cards,state){
  const rows=new Map((state?.cards||[]).map(p=>[p.card_id,p]));
  let known=0,review=0;for(const c of cards){const status=rows.get(c.id)?.status;if(status==='known')known++;else if(status==='review')review++;}
  const learned=known+review,total=cards.length,percent=total?known/total*100:0;
  const rate=percent>0&&percent<.1?'<0,1':(percent===100?'100':Math.min(99.9,Math.round(percent*10)/10).toLocaleString('vi-VN'));
  return{known,review,learned,total,rate,label:`Đã học ${learned}/${total} · Nhớ ${known} · Cần ôn ${review}`};
 }
 function deck(title,description,cards,index,url,state){const progress=deckProgress(cards,state);let t=templates.decks[index%templates.decks.length];t=t.replace('{{COUNT}} THẺ · {{RATE}}% THUỘC','{{COUNT}} THẺ · {{RATE}}% THUỘC<br><span data-deck-progress style="display:inline-block;margin-top:5px;font-size:12px;line-height:1.5;letter-spacing:0;text-transform:none;color:#1b1d22">{{PROGRESS}}</span>');const values={TITLE:title,DESCRIPTION:description,URL:url,COUNT:cards.length,RATE:progress.rate,PROGRESS:progress.label};for(let i=0;i<4;i++)values['WORD'+i]=cards[i]?.term||'';for(const [k,v] of Object.entries(values))t=t.replaceAll('{{'+k+'}}',e(v));return t;}

 function wordPOS(card,variant){
  if(card.studyKind==='grammar'||card.lexicalKind!=='word'||/\s/.test(card.term))return '';
  const codes=variant?.partOfSpeech||card.partOfSpeech,allowed=['n','v','adj','adv','pron','prep','conj','det','interj','num'];
  return Array.isArray(codes)&&codes.length&&codes.every(x=>allowed.includes(x))?'('+codes.join(', ')+')':'';
 }
 // Use the selected sense first; never borrow a structure from another variant.
 function usageText(card,variant){
  const candidates=[variant?.usagePattern,variant?.originalSource?.usagePattern,variant?.usage,variant?.originalSource?.usage,card?.usagePattern,card?.usage];
  return candidates.find(value=>typeof value==='string'&&value.trim())?.trim()||window.KCardLanguageData?.usage(card?.id)||'';
 }
 const typeLabels={
  n:'Danh từ',noun:'Danh từ','noun phrase':'Cụm danh từ',v:'Động từ',verb:'Động từ','verb phrase':'Cụm động từ',
  'verb collocation':'Cụm động từ','phrasal verb':'Cụm động từ có tiểu từ','phrasal verbs':'Cụm động từ có tiểu từ',phrasal:'Cụm động từ có tiểu từ',
  adj:'Tính từ',adjective:'Tính từ','adjective phrase':'Cụm tính từ',adv:'Trạng từ',adverb:'Trạng từ','adverb phrase':'Cụm trạng từ',
  'prepositional phrase':'Cụm giới từ',idiom:'Thành ngữ',preposition:'Giới từ',
  conjunction:'Liên từ',conj:'Liên từ',pronoun:'Đại từ',pron:'Đại từ',prep:'Giới từ',determiner:'Từ hạn định',det:'Từ hạn định',interjection:'Thán từ',interj:'Thán từ',numeral:'Số từ',num:'Số từ',phrase:'Cụm từ'
 };
 const typeHeading=/^(?:cụm\s+)?(?:danh từ|động từ|tính từ|trạng từ|giới từ|thành ngữ)(?:\s+(?:cố định|học thuật|kết hợp|có tiểu từ))?$/i;
 function wordTypeLabel(raw){
  const fields=(Array.isArray(raw)?raw:[raw]).filter(value=>typeof value==='string'&&value.trim());
  const localized=fields.flatMap(value=>{
   const short=value.trim();
   const key=short.replace(/^\(([^()]+)\)$/,'$1').toLowerCase();
   const known=Object.hasOwn(typeLabels,key)?typeLabels[key]:'';
   if(known)return [known];
   return short.replace(/\(([^()]+)\)/g,(group,name)=>typeLabels[name.trim().toLowerCase()]||/^collocation$/i.test(name)?'':group)
    .split(/\s+[–—·-]\s+|[;|/]\s*/)
    .map(part=>part.trim())
    .filter(Boolean)
    .map(part=>Object.hasOwn(typeLabels,part.toLowerCase())?typeLabels[part.toLowerCase()]:part);
  });
  const nounPhrase=localized.find(label=>/^cụm danh từ(?:$|\s)/i.test(label));
  const labels=new Map();
  for(const label of localized){
   const normalized=label.toLowerCase();
   if(nounPhrase&&normalized!==nounPhrase.toLowerCase()&&/^(?:cụm )?danh từ(?:$|\s)/i.test(label))continue;
   if(!labels.has(normalized))labels.set(normalized,label);
  }
  return [...labels.values()].join(' / ');
 }
 function frontWordType(card,variant,fallback='Từ / cụm từ'){
  const type=[variant?.partOfSpeechLabel,card.partOfSpeechLabel,variant?.partOfSpeech,card.partOfSpeech]
   .map(wordTypeLabel).find(Boolean);
  const category=card.learningCategory||card.label;
  if(type)return type;
  if(['Phrasal verbs','Verb collocations','Idiom','Idiom · Speaking'].includes(category)){
   return wordTypeLabel(category==='Verb collocations'?'verb collocation':category==='Idiom · Speaking'?'idiom':category);
  }
  return fallback;
 }
 function frontUsage(text){
  // Strip a leading type field only when it is followed by a usage formula.
  const wrapper=text.startsWith('<')&&text.endsWith('>');
  const value=wrapper?text.slice(1,-1).trim():text;
  const heading=/^([^;:·]+)[;:·]\s*/.exec(value);
  if(!heading)return text;
  const candidates=heading[1].split(/\s+[–—-]\s+|\s*\/\s*/).map(label=>label.replace(/\s*\([^()]+\)\s*$/,'').trim());
  const isType=candidates.every(label=>typeHeading.test(label)||Object.hasOwn(typeLabels,label.toLowerCase()));
  return isType?frontUsage(value.slice(heading[0].length)):text;
 }
 function renderUsage(root,card,variant){
  root.querySelectorAll('[data-card-usage]').forEach(el=>el.remove());
  if((variant?.source==='climb-writing'||card.curatedEditorial||card.curatedRewrite)&&variant?.secondExample){
   const term=root.querySelector('[data-td="front"] [data-td="term"]');
   if(!term)return;
   const frame=document.createElement('div');
   frame.dataset.cardUsage='';
   frame.className='kf-climb-front-frame';
   frame.setAttribute('aria-label','Khung cấu trúc');
   const example=window.KFlashcardBack?.parseCollocationItem(variant.collocations?.[0]);
   if(!example?.en)return;
   frame.textContent=example.en;
   term.after(frame);
   return;
  }
  if(variant?.secondExample)return;
  const front=root.querySelector('[data-td="front"]'),text=frontUsage(usageText(card,variant));if(!front||!text)return;
  const row=document.createElement('div');row.dataset.cardUsage='';row.setAttribute('aria-label','Cách dùng');row.style.cssText='font-size:clamp(14px,2.5cqi,18px);line-height:1.55;margin:8px 0;overflow-wrap:anywhere;white-space:pre-wrap;color:inherit;';
  const title=document.createElement('strong');title.textContent='Cách dùng: ';row.append(title,document.createTextNode(text));
  const anchor=front.querySelector('[data-word-pos]')||front.querySelector('[data-td="ipa"]')||front.querySelector('[data-td="term"]');if(anchor)anchor.after(row);else front.append(row);
 }
 function renderFrontWordType(root,card,variant,frontMeaning){
  const front=root.querySelector('[data-td="front"]');
  const anchor=front?.querySelector('[data-td="term"]');
  if(!anchor)return;
  let label=front.querySelector('[data-word-pos]');
  if(!label){
   label=document.createElement('span');
   label.dataset.wordPos='';
   label.className='kf-front-word-type';
   label.setAttribute('aria-label','Loại từ');
   anchor.after(label);
  }
  const type=frontWordType(card,variant);
  const count=frontMeaning?null:window.KNounCountability?.forTerm(card.term,type);
  label.textContent=count?.text||type;
  if(count)label.dataset.kfCountability=count.kind;
  else label.removeAttribute('data-kf-countability');
 }
 function prepareStudyExample(root,ex,card,variant,enabled){
  const example=exampleSentence(card,variant);
  const previous=root.querySelector('[data-example-explanation]');
  if(enabled&&example&&window.KExampleExplain){
   const detailVariant=variant.example===example?variant:card.variants.find(entry=>entry.example===example);
   const note=(detailVariant?.exampleExplanation||detailVariant?.note||'').split(/(?:\s*\|\s*)?Nguồn\s*:/i)[0].trim();
   const fallback={
    note,
    term:card.term,
    meaning:detailVariant?.definition||variant.definition,
    translation:detailVariant?.exampleTranslation||'',
    full:!!(variant.secondExample&&variant.exampleTranslation),
    pattern:frontUsage(detailVariant?.usagePattern||detailVariant?.originalSource?.usagePattern||''),
    wordType:frontWordType(card,detailVariant),
    usage:detailVariant?.usage||'',
    shownUsage:(variant.secondExample&&(variant.usage||variant.originalSource?.usage||card.usage))||usageText(card,variant)
   };
   if(previous?.dataset.exampleExplanation!==example||previous.dataset.exampleFallback!==JSON.stringify(fallback)){
    previous?.remove();
    ex.insertAdjacentHTML('afterend',KExampleExplain.placeholder(example,fallback));
   }
  }else previous?.remove();
 }
 function showStudyFace(root,flipped){
  const front=root.querySelector('[data-td="front"]'),back=root.querySelector('[data-td="back"]');
  root.querySelector('[data-td="rotate"]').style.transform=`rotateY(${flipped?180:0}deg)`;
  front.style.visibility=flipped?'hidden':'visible';
  front.style.pointerEvents=flipped?'none':'auto';
  back.style.visibility=flipped?'visible':'hidden';
  back.style.pointerEvents=flipped?'auto':'none';
 }
 const flipRequests=new WeakMap();
 function setBackBusy(root,busy){
  root.toggleAttribute('data-back-loading',busy);
  let message=root.querySelector('[data-back-status]');
  if(busy&&!message){
   message=document.createElement('span');
   message.dataset.backStatus='';
   message.className='kf-back-status';
   message.setAttribute('role','status');
   root.querySelector('[data-td="front"]').append(message);
   message.textContent='Đang chuẩn bị mặt sau…';
  }
  if(!busy)message?.remove();
 }
 function presentStudy(root,flipped){
  const back=window.KFlashcardBack;
  const loading=flipRequests.get(root);
  if(loading)clearTimeout(loading.timer);
  flipRequests.delete(root);
  const show=()=>{
   setBackBusy(root,false);
   back?.setFlipped(root,flipped);
   showStudyFace(root,flipped);
   back?.fit(root);
  };
  if(!flipped){show();return;}
  const explanation=root.querySelector('[data-example-explanation]');
  const collocations=back?.prepareCollocations?.(root)??back?.pending?.(root);
  const waits=[window.KExampleExplain?.prepare(explanation),collocations].filter(Boolean);
  if(!waits.length){show();return;}
  back?.setFlipped(root,false);
  showStudyFace(root,false);
  setBackBusy(root,true);
  const request={timer:null};
  const finish=(timedOut=false)=>{
   if(flipRequests.get(root)!==request)return;
   flipRequests.delete(root);
   clearTimeout(request.timer);
   if(!root.isConnected)return;
   if(timedOut){
    window.KExampleExplain?.stopPreparing(explanation);
    back?.stopPreparing(root);
   }
   show();
  };
  request.timer=setTimeout(()=>finish(true),2500);
  flipRequests.set(root,request);
  Promise.allSettled(waits).then(()=>finish());
 }
 function flipStudy(mount,flipped){
  const root=mount?.querySelector('[data-study-mounted]');
  if(!root)return false;
  const previous=root.querySelector('[data-example-explanation]');
  if(flipped&&['error','timeout'].includes(previous?.dataset.loaded))delete previous.dataset.loaded;
  presentStudy(root,flipped);
  return true;
 }
 function study(card,variant,o,mount){if(variant.secondExample&&o.frontMeaning)o={...o,frontMeaning:false};const reuse=!!mount?.querySelector('[data-study-mounted]');const root=reuse?mount:fragment('study');put(root,'term',o.frontMeaning?variant.definition:card.term);put(root,'meaning',o.frontMeaning?card.term:variant.definition);put(root,'ipa',o.ipa?(card.ipa||variant.ipa||window.KIPA?.peek(card.term,o.voice)?.text||'Đang tra phiên âm…'):'');put(root,'example',o.example?(exampleSentence(card,variant)||'Thẻ này chưa có câu ví dụ trong tài liệu gốc.'):'');put(root,'number',String(o.index+1).padStart(2,'0'));put(root,'counter',`Thẻ ${o.index+1}/${o.total}`);put(root,'topic',`${o.topic} (${o.topicTotal??o.total})`);put(root,'remaining',`Còn ${Math.max(0,o.remaining??o.total)} từ nữa nè!`);put(root,'known-counter',o.known);put(root,'review-counter',o.review);put(root,'new-counter',Math.max(0,o.total-o.known-o.review));const saved=window.KStore?.get().cards.find(x=>x.card_id===card.id);const state=window.KStore?.get();const plans=saved?.ratingPlans||state?.newCardPlans;root.querySelectorAll('[data-rating]').forEach(b=>{const rate=Number(b.dataset.rating),plan=plans?.[rate];b.removeAttribute('data-review-due');b.removeAttribute('title');let small=[...b.querySelectorAll('span')].find(x=>x.classList.contains('text-[11px]'));if(!small){small=document.createElement('span');small.className='text-[11px]';b.append(small);}small.textContent=(plan?(plan.retained?'Giữ lịch '+plan.due.split('-').reverse().slice(0,2).join('/'):plan.days===1?'Ôn ngày mai':plan.days+' ngày'):'Đang tải lịch')+' · '+rate;if(plan){b.dataset.reviewDue=plan.due;b.title='Hẹn ôn '+plan.due.split('-').reverse().join('/')+'. '+({1:'Cần học lại.',2:'Cần gợi ý: giữ mức nhớ, ôn sớm hơn.',3:'Nhớ đúng: tăng mức nhớ.',4:'Dễ: tăng mức nhớ và giãn lịch.'})[rate];}});root.querySelectorAll('[data-rating]').forEach(b=>b.disabled=!!o.readOnly);if(o.mode==='learn'){root.querySelectorAll('[data-td="counter"]').forEach(counter=>{counter.parentElement.querySelectorAll('.td-card-navigation,.td-return-current').forEach(x=>x.remove());counter.removeAttribute('title');counter.insertAdjacentHTML('beforebegin',`<span class="td-card-navigation"><button type="button" data-action="prev" aria-label="Thẻ trước" title="Thẻ trước" ${o.canPrevious?'':'disabled'}>‹ Trước</button><button type="button" data-action="next" aria-label="Thẻ tiếp theo" title="Thẻ tiếp theo" ${o.canFollowing?'':'disabled'}>Sau ›</button></span>`);if(o.readOnly){root.querySelectorAll('[data-rating]').forEach(b=>b.disabled=true);counter.insertAdjacentHTML('afterend','<button type="button" class="td-return-current" data-action="return-current">Tiếp tục học</button>');counter.title='Xem lại · không thay đổi tiến độ';}});}renderFrontWordType(root,card,variant,o.frontMeaning);renderUsage(root,card,variant);
 const term=root.querySelector('[data-td="term"]');const frontText=o.frontMeaning?variant.definition:card.term;term.style.removeProperty('font-size');term.style.setProperty('--term-max',frontText.length<=12?'64px':frontText.length<=28?'48px':frontText.length<=60?'36px':'28px');root.querySelector('[data-td="card-flip"]').classList.add('td-flip-card');
 for(const a of ['ipa','example','auto']){const b=root.querySelector('[data-td-action="'+a+'"]');if(b){const on=!!o[a];b.setAttribute('aria-pressed',String(on));b.style.background=on?'var(--fc-rail-on, #ffffff)':'rgba(255,255,255,.16)';b.style.color=on?'var(--fc-rail-on-ink, #2d6154)':'#ffffff';b.title=({ipa:'Hiện IPA từng từ',example:'Hiện câu ví dụ trên thẻ',auto:'Tự phát âm ngay và khi chuyển thẻ'})[a]+(on?' · đang bật':' · đang tắt');}}const ipa=root.querySelector('[data-td="ipa"]');ipa.hidden=!o.ipa;const ex=root.querySelector('[data-td="example"]');ex.hidden=!o.example;prepareStudyExample(root,ex,card,variant,o.example);
 root.querySelectorAll('[data-mode]').forEach(x=>{if(!modeStyles.has(x))modeStyles.set(x,{border:x.style.borderColor,background:x.style.background});const original=modeStyles.get(x);x.style.borderColor=original.border;x.style.background=original.background;const active=x.dataset.mode===(o.selectedMode||o.mode);x.setAttribute('aria-checked',String(active));x.setAttribute('aria-pressed',String(active));x.classList.toggle('bg-d-accent/15',active);x.classList.toggle('inset-ring-2',active);x.classList.toggle('inset-ring-d-accent',active);x.classList.toggle('td-mode-active',active);if(!active){x.style.borderColor='transparent';x.style.background='transparent';}});
 for(const [counter,group] of [['known','known'],['review','due'],['new','new']]){const el=root.querySelector('[data-td="'+counter+'-counter"]');if(el){if(o.reviewCounts)el.textContent=o.reviewCounts[group];el.closest('button').dataset.tdAction='review-'+group;}}
 const target=root.querySelector('#td-study-root');if(!reuse){const wrapper=target.firstElementChild;wrapper.classList.add('td-study-scroll');wrapper.firstElementChild.classList.add('td-study-wide');const frame=target.querySelector('[style*="zoom"]');if(frame){frame.style.removeProperty('zoom');frame.style.removeProperty('height');frame.classList.add('td-study-frame');const layout=frame.firstElementChild;layout.classList.add('td-study-layout');const board=layout.querySelector('section');board.classList.add('td-study-board');const columns=board.querySelector('div.relative.flex-1');columns.classList.add('td-study-columns');columns.firstElementChild.classList.add('td-study-word-pane');columns.lastElementChild.classList.add('td-study-controls');layout.lastElementChild.classList.add('td-study-rail');}const voiceButton=target.querySelector('[data-td-action="voice"]');if(voiceButton){const label=voiceButton.querySelector('span');if(label)label.textContent=o.voice==='en-US'?'US':'UK';}const exampleButton=target.querySelector('[data-td-action="example"]');if(exampleButton){const buttons=['synonyms','antonyms'].map(a=>{const b=document.createElement('button');b.type='button';b.className=exampleButton.className;b.dataset.tdAction=a;b.textContent=a==='synonyms'?'Synonym':'Antonym';b.style.background='rgba(255,255,255,.16)';b.style.color='#fff';return b;});exampleButton.after(...buttons);}const rail=target.querySelector('.td-study-rail');if(rail){const overview=document.createElement('button');overview.type='button';overview.className='td-overview-launch';overview.dataset.openOverview='';overview.innerHTML='<span class="td-overview-launch-icon" aria-hidden="true">☷</span><span><strong>Danh sách từ</strong><small>'+String(o.overviewTotal??o.topicTotal??o.total)+' mục trong bộ</small></span>';rail.prepend(overview);}}const overview=target.querySelector('.td-overview-launch small');if(overview)overview.textContent=String(o.overviewTotal??o.topicTotal??o.total)+' mục trong bộ';const voiceLabel=target.querySelector('[data-td-action="voice"] span');if(voiceLabel)voiceLabel.textContent=o.voice==='en-US'?'US':'UK';target.style.setProperty('--fc-bg',o.color||'#dbeee3');target.style.setProperty('--fc-rail','#347362');target.style.setProperty('--fc-rail-on-ink','#2d6154');
 for(const button of root.querySelectorAll('[data-rating]'))button.setAttribute('aria-label',button.textContent.trim()+'. '+button.title);
 window.KFlashcardBack?.render(target,card,o,usageText(card,variant),variant);
 if(mount){
  if(!reuse){target.setAttribute('data-study-mounted','');mount.replaceChildren(root);}
  presentStudy(target,o.flipped);
  return;
 }showStudyFace(target,o.flipped);window.KFlashcardBack?.setFlipped(target,o.flipped);return serialize(root);}
 function modes(selected){const panel=fragment('study').querySelector('[data-mode]')?.closest('section');if(!panel)return '';panel.classList.add('memory-modes');panel.setAttribute('aria-label','Chọn chế độ luyện tập');for(const b of panel.querySelectorAll('[data-mode]')){const on=b.dataset.mode===selected;for(const cls of ['bg-d-accent/15','inset-ring-2','inset-ring-d-accent','td-mode-active'])b.classList.toggle(cls,on);b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-checked',String(on));if(!on){b.style.borderColor='transparent';b.style.background='transparent';}}return panel.outerHTML;}
 return{get ready(){return loadTemplates();},wordTypeLabel,frontWordType,frontUsage,renderFrontWordType,exampleSentence,dashboard,deck,deckProgress,study,flipStudy,modes,wordPOS,usageText,renderUsage,personal:()=>templates.personal,icons:()=>templates.icons,put};
})();
// Controls shared by the exact reference layout and the site's own saved data.
document.addEventListener('click',e=>{const x=e.target.closest('[data-td-action]');if(!x)return;const a=x.dataset.tdAction;if(document.body.dataset.page==='flashcard')return;if(a==='due')location.href='due.html?start=1';if(a==='exam')window.KPlan?.open();if(a==='schedule')location.href='schedule.html';if(a==='writing')location.href='writing.html';if(a==='reading')location.href='news.html';if(a==='listen')location.href='podcasts.html';if(a==='quote'){const p=x.querySelector('p');if(p)p.textContent=p.textContent.includes('Chép câu')?'Đặt một câu mới để kiểm tra bạn đã hiểu cách dùng.':'Chép câu ví dụ, đừng chỉ chép nghĩa.';}if(a==='band'){window.KPlan?.open();}});

document.addEventListener('keydown',e=>{if(e.target.closest('[data-td="band-wheel"]')&&['Enter',' '].includes(e.key)){e.preventDefault();window.KPlan?.open();}});
