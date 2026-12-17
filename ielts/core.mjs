export const canonical=x=>String(x??'').normalize('NFKC').toLowerCase().replace(/[‘’]/g,"'").replace(/[–—]/g,'-').replace(/\s+/g,' ').trim();
const nums={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
export const answerNorm=x=>String(nums[canonical(x)]??canonical(x));
export function alternatives(raw){const out=[];for(const s of String(raw||'').replace(/\(in any order\)/ig,'').split(/\s*(?:\||;|\/|\bor\b)\s*/i)){let variants=[s];for(let pass=0;pass<4;pass++){let changed=false;variants=variants.flatMap(v=>{const m=v.match(/\(([^()]*)\)/);if(!m)return[v];changed=true;return[v.replace(m[0],''),v.replace(m[0],m[1])];});if(!changed)break;}out.push(...variants);}return[...new Set(out.map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean))];}
export function answerLimitLabel(q) {
 if (!q.maxWords) return '';
 const mode = q.numberMode || (q.allowNumber ? 'and-or' : 'words');
 return `Tối đa ${q.maxWords} từ${mode === 'or' ? ' hoặc một số' : mode === 'and-or' ? ' và/hoặc một số' : ''}`;
}

const numberToken = /^[£$€]?[+-]?\d[\d.,:/-]*(?:%|st|nd|rd|th)?$/;
function matchesKey(value, q) {
 const answer = answerNorm(value);
 return q.accepted.flatMap(alternatives).some(key => answerNorm(key) === answer);
}

export function meetsLimit(value, q) {
 if (!q.maxWords) return true;
 const tokens = canonical(value).replace(q.answerSet ? /[,;&]/g : /$^/g, ' ')
  .split(/\s+/).filter(token => token && token !== '-' && !(q.answerSet && token === 'and'));
 if (q.numberMode) {
  const numbers = tokens.filter(token => numberToken.test(token) ||
   (q.numberMode !== 'words' && Object.hasOwn(nums, token))).length;
  const words = tokens.length - numbers;
  const followsInstructions = words <= q.maxWords && (
   q.numberMode === 'words' ? numbers === 0 :
    numbers <= 1 && (q.numberMode !== 'or' || !numbers || !words)
  );
  return followsInstructions || matchesKey(value, q);
 }
 const wordCount = tokens.filter(token => !(q.allowNumber &&
  (/^[£$€]?\d[\d.,:/-]*%?$/.test(token) || Object.hasOwn(nums, token)))).length;
 // Some published keys explicitly list answers longer than the printed limit.
 return wordCount <= q.maxWords || (!q.answerSet && matchesKey(value, q));
}
export function matchesAnswer(v,q){if(q.answerSet){const tokens=canonical(v).replace(/[,;&]/g,' ').split(/\s+/).filter(w=>w&&w!=='and').sort();return JSON.stringify(tokens)===JSON.stringify([...q.answerSet].sort());}return !!canonical(v) && matchesKey(v,q);}
export function referenceBand(n,skill){const cut=skill==='reading'?[[39,9],[37,8.5],[35,8],[33,7.5],[30,7],[27,6.5],[23,6],[19,5.5],[15,5],[13,4.5],[10,4],[8,3.5],[6,3],[4,2.5],[2,2],[1,1]]:[[39,9],[37,8.5],[35,8],[32,7.5],[30,7],[26,6.5],[23,6],[18,5.5],[16,5],[13,4.5],[10,4],[8,3.5],[6,3],[4,2.5],[2,2],[1,1]];return cut.find(([min])=>n>=min)?.[1]??0;}
export function scoreTest(test,answers,selected){const qs=test.parts.filter(p=>selected.includes(p.number)).flatMap(p=>p.questions),items=qs.map(q=>({number:q.number,part:q.part,actual:String(answers[q.number]||''),accepted:q.accepted,ok:matchesAnswer(answers[q.number],q),skipped:!canonical(answers[q.number]),overLimit:!meetsLimit(answers[q.number],q)}));for(const g of test.multiGroups||[]){const present=g.numbers.filter(n=>items.some(i=>i.number===n));if(!present.length)continue;const vals=[...new Set(present.flatMap(n=>String(answers[n]||'').toUpperCase().split(/[,;\s]+/).filter(Boolean)))],correct=vals.length<=present.length?vals.filter(x=>g.accepted.includes(x)):[],ordered=[...correct,...vals.filter(x=>!g.accepted.includes(x))],filled=present.filter(n=>canonical(answers[n])).length;present.forEach((n,i)=>Object.assign(items.find(x=>x.number===n),{actual:ordered[i]||'',ok:i<correct.length,skipped:i>=Math.max(correct.length,filled),group:g.numbers,groupSelected:vals,accepted:g.accepted}));}const correct=items.filter(x=>x.ok).length,skipped=items.filter(x=>x.skipped).length;return{correct,total:items.length,wrong:items.length-correct-skipped,skipped,band:items.length===40?referenceBand(correct,test.skill):null,items};}
export const secondsRemaining=(deadline,now=Date.now())=>deadline?Math.max(0,Math.ceil((deadline-now)/1000)):null;
