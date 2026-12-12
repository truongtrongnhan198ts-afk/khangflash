// Load optional live presentation settings independently of the study shell.
(()=>{if(/^\/admin-live(?:\.html)?\/?$/.test(location.pathname)||window.__KF_LIVE_OVERRIDE_BOOTED__||document.querySelector('script[src*="live-override.js"]'))return;const script=document.createElement('script');script.src='/live-override.js?v=333-large-admin';script.async=true;document.head.appendChild(script);})();
'use strict';
// Remove the retired floating reader, including copies inserted after page load.
// Card pronunciation and its UK/US settings use different labels and stay intact.
(()=>{
 const selector='button,a,[role="button"]';
 const retired=el=>/^[^\p{L}]*Giọng đọc\s*\+$/u.test((el.textContent||'').replace(/\s+/g,' ').trim());
 function removeReader(root){
  if(root.nodeType===3){const control=root.parentElement?.closest(selector);if(control&&retired(control))control.remove();return;}
  if(root.nodeType!==1)return;
  const controls=[...(root.matches(selector)?[root]:[]),...root.querySelectorAll(selector)];
  for(const control of controls)if(retired(control))control.remove();
 }
 removeReader(document.body);
 if(typeof MutationObserver==='function')new MutationObserver(records=>{
  for(const record of records){
   if(record.type==='characterData')removeReader(record.target);
   else for(const node of record.addedNodes){removeReader(node);if(node.parentElement?.matches(selector))removeReader(node.parentElement);}
  }
 }).observe(document.body,{childList:true,subtree:true,characterData:true});
})();
const activePage=document.body.dataset.page||'dashboard';
const links=[['dashboard','dashboard.html','Tổng quan','Tổng quan'],['daily-task','schedule.html#today','Daily Task','Daily Task','Daily Task · Học hôm nay'],['library','library.html','Bộ từ','Bộ từ'],['tu-dien','tu-dien.html','Từ điển','Từ điển','Từ điển · Tra toàn bộ kho từ vựng'],['due','due.html','Flashcard','Thẻ đến hạn ôn'],['games','games.html','Thống kê','Games'],['grammar','grammar.html','Sổ ghi chú','Ngữ pháp'],['writing','writing.html','Sổ ghi chú','Writing'],['ielts-readlis','ielts-readlis.html','Sổ ghi chú','IELTS Read–Lis'],['ielts-speaking','/ielts-speaking.html','Sổ ghi chú','IELTS Speaking'],['knowledge','knowledge.html','Sổ ghi chú','Khám phá kiến thức']];
(()=>{const svg=(d)=>'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';const navIcons={'dashboard':svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),'daily-task':svg('<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 5-5"/>'),'library':svg('<path d="M4 19V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v14M9 19V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v12M14 19l1.2-12.2a1 1 0 0 1 1.1-.9l3 .3a1 1 0 0 1 .9 1.1L19 19M3 19h18"/>'),'tu-dien':svg('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><circle cx="12" cy="9.5" r="2.5"/><path d="M14 11.5l2 2"/>'),'flashcard':svg('<rect x="5" y="7" width="14" height="12" rx="2"/><path d="M8 4h10a2 2 0 0 1 2 2v9"/><path d="M9 12h6M9 15h4"/>'),'due':svg('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>'),'games':svg('<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M6 12.5h4M8 10.5v4"/><circle cx="15.5" cy="11.5" r=".75"/><circle cx="17.5" cy="13.5" r=".75"/>'),'grammar':svg('<path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2z"/><path d="M22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/>'),'writing':svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),'ielts-readlis':svg('<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>'),'news':svg('<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8M15 18h-5M10 6h8v4h-8z"/>'),'podcasts':svg('<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3M8 22h8"/>'),'schedule':svg('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 14h2M12 14h2M16 14h.01M8 17h2M12 17h2"/>'),'knowledge':svg('<path d="M9 18h6M10 21h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/>'),'history':svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>')} ;navIcons['ielts-speaking']=navIcons.podcasts;navIcons.theme=svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>');
 const searchIcon=svg('<circle cx="10.5" cy="10.5" r="5.5"/><path d="M15 15l5 5"/>');document.getElementById('sidebar').innerHTML=`<a class="side-brand" href="dashboard.html"><img src="tid-assets/logo.webp" alt="The IELTS Dictionary"><div><strong>The IELTS</strong><small>DICTIONARY</small></div></a><div class="sidebar-tools-top"><button class="theme-button" id="theme-toggle" aria-label="Chế độ sáng / tối">${navIcons.theme}</button><button class="sidebar-toggle" id="sidebar-toggle" aria-label="Mở menu học tập" title="Mở / thu gọn menu" aria-expanded="false" aria-controls="sidebar-menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div><div class="side-intro"><small>${activePage==='flashcard'?'FLASHCARD · ÔN TẬP':activePage==='tu-dien'?'TỪ ĐIỂN · TRA CỨU TOÀN KHO':'TỔNG QUAN · TIẾN ĐỘ LUYỆN ĐỀ'}</small><strong>${activePage==='flashcard'?'Lật thẻ, nhớ từ lâu hơn':'Chào Khang, hôm nay luyện đề nhé!'}</strong></div><div class="side-lookup"><label class="side-search" for="side-word-search">${searchIcon}<input id="side-word-search" type="search" placeholder="Tra từ vựng…" aria-label="Tra từ tiếng Anh hoặc tiếng Việt" autocomplete="off" aria-controls="side-word-results" aria-expanded="false"></label><div id="side-word-results" class="side-word-results" hidden></div></div><p class="side-label">HỌC TẬP</p><nav class="side-nav" id="sidebar-menu" aria-label="Các phần học">${links.map(([id,url,,name,tip])=>`<a href="${url}" title="${tip||name}" class="${(activePage===id||(activePage==='flashcard-picker'&&id==='flashcard'))?'active':''}" aria-label="${tip||name}" ${(activePage===id||(activePage==='flashcard-picker'&&id==='flashcard'))?'aria-current="page"':''}><span class="nav-icon">${navIcons[id]||navIcons.flashcard}</span><span class="nav-label">${name}</span>${id==='due'?'<span class="due-notification-badge" hidden aria-hidden="true"></span>':''}</a>`).join('')}</nav><div class="side-bottom"><span class="side-avatar">…</span><span class="side-profile-name">Đang kiểm tra tài khoản…</span></div>`;
 const profile=document.querySelector('.side-bottom');
 async function refreshSession(){
  if(!profile?.getClientRects().length)return;
  try{
   const response=await fetch('/api/session',{credentials:'same-origin',cache:'no-store'});
   if(!response.ok)throw Error('session');
   const session=await response.json();
   const name=session.authenticated?session.displayName:'Chế độ khách · Đăng nhập';
   profile.replaceChildren();
   const avatar=document.createElement('span');avatar.className='side-avatar';avatar.textContent=session.authenticated?Array.from(name)[0].toUpperCase():'↗';
   const label=document.createElement('span');label.className='side-profile-name';label.textContent=name;
   const link=document.createElement('a');link.style.cssText='display:flex;align-items:center;gap:12px;color:inherit;text-decoration:none';
   link.href='/signin-with-chatgpt?return_to='+encodeURIComponent(location.pathname+location.search+location.hash);link.target='_top';
   link.title=session.authenticated?'Đã đăng nhập: '+name:'Kết nối tài khoản ChatGPT với trang này';link.setAttribute('aria-label',link.title);
   if(session.authenticated){profile.title=link.title;profile.append(avatar,label);}else{link.append(avatar,label);profile.append(link);}
  }catch{profile.querySelector('.side-profile-name')?.replaceChildren(document.createTextNode('Chưa kiểm tra được tài khoản'));}
 }
 refreshSession();
 window.addEventListener('focus',refreshSession);
 const wordInput=document.getElementById('side-word-search'),wordBox=document.getElementById('side-word-results');
 const wordEscape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const wordNorm=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/\s+/g,' ').trim();
 let wordData,wordLoading,wordVersion=0,wordLimit=20;
 async function searchWords(){const version=++wordVersion,q=wordNorm(wordInput.value);wordBox.hidden=!q;wordInput.setAttribute('aria-expanded',String(!!q));if(!q)return;
 wordBox.innerHTML='<p role="status">Đang tìm…</p>';
 try{if(!wordData){wordLoading ||= fetch('/data.json').then(r=>{if(!r.ok)throw Error('data');return r.json();}).then(d=>d.cards.filter(c=>c.studyKind!=='grammar').map(c=>({card:c,key:wordNorm(c.term+' '+c.definition+' '+c.variants.map(v=>v.definition||'').join(' ')),term:wordNorm(c.term)}))).catch(e=>{wordLoading=null;throw e;});wordData=await wordLoading;}if(version!==wordVersion)return;
 const hits=wordData.filter(x=>x.key.includes(q)).sort((a,b)=>(b.term===q)-(a.term===q)||(b.term.startsWith(q))-(a.term.startsWith(q)));
 wordBox.innerHTML=`<p role="status">${hits.length} kết quả</p>${hits.slice(0,wordLimit).map(({card:c})=>{const v=c.variants.find(v=>v.source!=='forumflash')||c.variants[0]||{};return `<details class="side-word-hit"><summary><strong>${wordEscape(c.term)}</strong><span>${wordEscape(v.definition||c.definition)}</span></summary>${v.example?`<p>${wordEscape(v.example)}</p>`:''}<a href="flashcard.html?card=${encodeURIComponent(c.id)}&status=all#study">Mở thẻ này</a></details>`;}).join('')}${!hits.length?'<p>Không tìm thấy trong thư viện. Thử từ ngắn hơn hoặc nghĩa tiếng Việt.</p>':''}${hits.length>wordLimit?'<button type="button" data-side-more>Xem thêm</button>':''}`;
 }catch{if(version===wordVersion)wordBox.innerHTML='<p role="status">Không tải được dữ liệu. <button type="button" data-side-retry>Thử lại</button></p>';}}
 wordInput.addEventListener('input',()=>{wordLimit=20;searchWords();});wordInput.addEventListener('focus',()=>{if(wordInput.value.trim())searchWords();});wordInput.addEventListener('keydown',e=>{if(e.key==='Escape'){++wordVersion;wordBox.hidden=true;wordInput.setAttribute('aria-expanded','false');}});
 wordBox.addEventListener('click',e=>{if(e.target.closest('[data-side-more]')){wordLimit+=20;searchWords();}if(e.target.closest('[data-side-retry]'))searchWords();});
 document.addEventListener('click',e=>{if(!e.target.closest('.side-lookup')){++wordVersion;wordBox.hidden=true;wordInput.setAttribute('aria-expanded','false');}});
 const themeButton=document.getElementById('theme-toggle');
 function applyTheme(mode){
  document.documentElement.dataset.kfTheme=mode;
  document.body.classList.toggle('theme-light',mode==='light');
  document.body.classList.toggle('dark',mode==='dark');
  themeButton.setAttribute('aria-pressed',String(mode==='dark'));
 }
 let initialTheme=document.documentElement.dataset.kfTheme||'light';
 try{initialTheme=localStorage.getItem('khangflash.theme')==='dark'?'dark':'light';}catch{}
 applyTheme(initialTheme);
 themeButton.addEventListener('click',()=>{
  const mode=document.documentElement.dataset.kfTheme==='light'?'dark':'light';
  applyTheme(mode);
  try{localStorage.setItem('khangflash.theme',mode);}catch{}
 });
 window.addEventListener('storage',event=>{
  if(event.key==='khangflash.theme')applyTheme(event.newValue==='dark'?'dark':'light');
 });
 const side=document.getElementById('sidebar'),toggle=document.getElementById('sidebar-toggle');
 const setExpanded=value=>{side.classList.toggle('expanded',value);toggle.setAttribute('aria-expanded',String(value));toggle.setAttribute('aria-label',value?'Thu gọn menu học tập':'Mở menu học tập');if(!value){++wordVersion;wordBox.hidden=true;wordInput.setAttribute('aria-expanded','false');}};
 toggle.onclick=()=>setExpanded(!side.classList.contains('expanded'));
 if(window.matchMedia&&window.matchMedia('(hover: hover) and (min-width: 601px)').matches){
  let hoverTimer=0;
  side.addEventListener('mouseenter',()=>{clearTimeout(hoverTimer);setExpanded(true);});
  side.addEventListener('mouseleave',()=>{clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>{if(document.activeElement!==wordInput&&wordBox.hidden)setExpanded(false);},140);});
 }
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&side.classList.contains('expanded')){setExpanded(false);toggle.focus();}});
 document.addEventListener('click',event=>{if(side.classList.contains('expanded')&&!side.contains(event.target)&&!event.target.closest('.side-word-results'))setExpanded(false);});

 if(!navigator.connection?.saveData&&matchMedia('(hover: hover) and (pointer: fine)').matches){
  const nav=side.querySelector('.side-nav');
  const hinted=new Set();
  let hintTimer;
  nav.addEventListener('pointerover',event=>{
   const link=event.target.closest('a[href]:not([aria-current="page"])');
   if(!link||link.contains(event.relatedTarget))return;
   const url=new URL(link.href);
   url.hash='';
   if(url.origin!==location.origin||url.pathname===location.pathname||hinted.has(url.href))return;
   clearTimeout(hintTimer);
   hintTimer=setTimeout(()=>{
    hinted.add(url.href);
    const hint=document.createElement('link');
    hint.rel='prefetch';
    hint.as='document';
    hint.href=url.href;
    document.head.append(hint);
   },140);
  });
  nav.addEventListener('pointerout',event=>{
   const link=event.target.closest('a');
   if(link&&!link.contains(event.relatedTarget))clearTimeout(hintTimer);
  });
 }

 if(window.KStore){
  let cardKinds=null,lastCount=-1,lastVocabulary=-1,refreshing=false,lastRefresh=0;
  const dueLink=document.querySelector('.side-nav a[href="due.html"]');
  function updateDue(state){
   if(!cardKinds)return;
   const due=new Set();
   let vocabulary=0;
   for(const card of state.cards){
    if(card.due>state.today||due.has(card.card_id)||!cardKinds.has(card.card_id))continue;
    due.add(card.card_id);
    if(cardKinds.get(card.card_id))vocabulary++;
   }
   const count=due.size;
   if(count===lastCount&&vocabulary===lastVocabulary)return;
   lastCount=count;
   lastVocabulary=vocabulary;
   const grammar=count-vocabulary,breakdown=`${vocabulary} từ vựng · ${grammar} bài ngữ pháp`;
   dueLink.classList.toggle('has-due-notification',count>0);
   const badge=dueLink.querySelector('.due-notification-badge');
   badge.hidden=!count;
   badge.textContent=count>99?'99+':String(count);
   const label=count?`Thẻ đến hạn ôn · ${breakdown}`:'Thẻ đến hạn ôn · Không có mục đến hạn';
   dueLink.title=label;
   dueLink.setAttribute('aria-label',label);
   document.getElementById('due-notification-status').textContent=count?`${breakdown} đến hạn cần ôn.`:'Không còn mục đến hạn ôn.';
  }
  const live=document.createElement('span');live.id='due-notification-status';live.className='due-notification-sr';live.setAttribute('role','status');live.setAttribute('aria-live','polite');document.getElementById('sidebar').appendChild(live);
  KStore.onChange(updateDue);
  Promise.all([fetch('study-badge-catalog.json?v=317').then(r=>{if(!r.ok)throw Error('data');return r.json();}),KStore.load()]).then(([data])=>{cardKinds=new Map(data.cards.map(c=>[c.id,c.studyKind!=='grammar']));updateDue(KStore.get());}).catch(()=>{});
  async function refreshDue(){
   if(document.hidden||refreshing||KStore.pending?.()||Date.now()-lastRefresh<1500)return;
   refreshing=true;
   lastRefresh=Date.now();
   try{await KStore.refresh?.();}catch{}finally{refreshing=false;}
  }
  document.addEventListener('visibilitychange',refreshDue);window.addEventListener('focus',refreshDue);window.addEventListener('pageshow',e=>{if(e.persisted)refreshDue();});setInterval(refreshDue,60000);
 }
})();
