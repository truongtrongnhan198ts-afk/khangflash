'use strict';
window.KExampleExplain=(()=>{
 const cache=new Map(),pending=new Map(),revision='20261212-card-polish';let index;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const placeholder=(sentence,fallback)=>sentence?`<div data-example-explanation="${esc(sentence)}" data-example-fallback="${esc(JSON.stringify(fallback))}"></div>`:'';
 function sourceDetails(x){
  const translation=x.translation&&!x.full?paragraph('Dịch nghĩa:',x.translation):'';
  if(x.note)return translation+paragraph('Ghi chú cách dùng:',x.note);
  if(x.full)return '';
  const pattern=x.pattern?paragraph('Cấu trúc tham khảo:',x.pattern):'';
  const term=x.term&&x.meaning?paragraph('Từ mục tiêu:',x.term+' — '+x.meaning):'';
  return translation+term+pattern+'<p>Ví dụ này chưa có phần phân tích từng ý.</p>';
 }
 const paragraph=(label,text)=>`<p><strong>${label}</strong> ${esc(text)}</p>`;
 function html(x,omitTranslation){return (omitTranslation?'':paragraph('Dịch nghĩa:',x.translation))+'<p><strong>Từ vựng & cụm từ:</strong></p><ul>'+x.chunks.map(c=>`<li><strong>${esc(c.phrase)}</strong>: ${esc(c.meaning)}</li>`).join('')+'</ul>'+(x.note?paragraph('Hiểu câu:',x.note):'')+(x.structure?paragraph('Khung ứng dụng:',x.structure.frame)+'<p>'+esc(x.structure.why)+'</p><p><em>'+esc(x.structure.example)+'</em><br>'+esc(x.structure.translation)+'</p>':'');}
 async function lookup(sentence){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sentence)),id=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('').slice(0,24),shard=id.slice(0,2);index??=fetch('/example-explanations/index.json?v='+revision).then(r=>{if(!r.ok)throw Error('Explanation unavailable');return r.json();}).then(ids=>new Set(ids)).catch(error=>{index=undefined;throw error;});if(!(await index).has(id))return; if(!pending.has(shard))pending.set(shard,fetch('/example-explanations/'+shard+'.json?v='+revision).then(r=>{if(!r.ok)throw Error('Explanation unavailable');return r.json();}).catch(error=>{pending.delete(shard);throw error;}));const rows=await pending.get(shard),row=rows[id];if(row?.en!==sentence)throw Error('Example mismatch');cache.set(sentence,row);return row;}
 function mount(root=document){root.querySelectorAll('[data-example-explanation]').forEach(el=>{if(el.dataset.loaded)return;el.dataset.loaded='pending';const sentence=el.dataset.exampleExplanation;const fallback=JSON.parse(el.dataset.exampleFallback||'{}');const apply=row=>{
 if(!el.isConnected||el.dataset.exampleExplanation!==sentence)return;
 el.innerHTML=row?html(row,fallback.full):sourceDetails(fallback);
 el.hidden=!el.innerHTML;
 el.dataset.loaded=row?'true':'source';
 };if(cache.has(sentence))apply(cache.get(sentence));else lookup(sentence).then(apply).catch(()=>{apply();if(!el.isConnected)return;el.hidden=false;el.dataset.loaded='error';el.insertAdjacentHTML('beforeend','<p>Chưa tải được phân tích chi tiết. Kiểm tra kết nối rồi mở lại thẻ.</p>');});});}
 const observer=new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('[data-example-explanation]')||n.querySelector?.('[data-example-explanation]')))))mount();});
 function start(){mount();observer.observe(document.body,{childList:true,subtree:true});}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 return{placeholder,html,mount,lookup};
})();
