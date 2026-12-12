'use strict';
const decks=[
 [1,'Daily routines','What part of your day do you enjoy most?','Has your routine changed in recent years?','Do you prefer planning your day in advance?'],
 [1,'Public transport','How do you usually travel around your city?','What do you like about public transport?','Would you change anything about your commute?'],
 [1,'Learning languages','When do you use English outside class?','What helps you remember new words?','Which language would you like to learn next?'],
 [2,'A useful app','Describe an app that helped you solve a problem.',['How you found it','What problem you had','How you used the app','Explain why it was useful']],
 [2,'A quiet place','Describe a quiet place where you like to spend time.',['Where the place is','How you discovered it','What you do there','Explain how you feel there']],
 [2,'A skill you learned','Describe a skill you learned from another person.',['What the skill was','Who taught you','How you practised','Explain how you use it now']],
 [3,'Technology and habits','How has technology changed the way people organise their day?','Who should help people develop healthy digital habits?','Will workplaces become less dependent on screens in the future?'],
 [3,'Cities and transport','What makes a public transport system attractive?','Should cities prioritise cyclists over private cars?','How might transport needs differ between age groups?'],
 [3,'Education and practical skills','Which skills should schools teach alongside academic subjects?','What can people learn more effectively from a mentor?','How should employers support lifelong learning?']
];
const el=id=>document.getElementById('speaking-'+id);
const localStudio=document.body.dataset.speakingLocal==='true';
const pcBridge=location.origin==='https://khangflash.vercel.app'?'http://127.0.0.1:8766':'';
const pcKey='khangflash-speaking-pc';
const engineKey='khangflash-speaking-engine';
let pcToken='';
let pcMode=localStudio;
const pairingCode=/^[a-zA-Z0-9_-]{43}$/;
function storePairing(token){
 pcToken=token;
 pcMode=true;
 try{
  localStorage.setItem(pcKey,token);
  localStorage.setItem(engineKey,'pc');
 }catch{}
}
if(pcBridge){
 const pairing=new URLSearchParams(location.hash.slice(1)).get('pc');
 if(pairing!==null)history.replaceState(null,'',location.pathname+location.search);
 if(pairing&&pairingCode.test(pairing))storePairing(pairing);
 else try{
  const saved=localStorage.getItem(pcKey)||'';
  pcToken=pairingCode.test(saved)?saved:'';
  const preference=localStorage.getItem(engineKey);
  pcMode=preference==='pc'||Boolean(pcToken&&preference!=='gemini');
 }catch{}
}
const gradeLabel=()=>pcMode?'Chấm trên PC':'Chấm bản thu bằng AI';

function updateEngine(){
 el('engine-choice').hidden=!pcBridge;
 el('engine').value=pcMode?'pc':'gemini';
 el('connect-pc').hidden=!pcBridge||!pcMode;
 el('pc-status').hidden=!pcBridge||!pcMode;
 if(!pcMode)el('pair-form').hidden=true;
 if(pcBridge&&pcMode){
  el('pc-status').textContent=pcToken?'Bấm Kiểm tra kết nối PC để thử dịch vụ trên laptop.':'Chưa ghép máy. Bấm Kiểm tra kết nối PC để nhập mã.';
 }
 el('grade').textContent=gradeLabel();
 el('provider').textContent=pcMode?'Faster-whisper và Qwen trên PC':'Giám khảo Gemini · nghe bản thu';
 el('processing-note').textContent=pcMode?'Bản thu được chấm ngay trên máy này.':'Khi bạn bấm chấm, bản thu được gửi đến Gemini để nhận xét.';
 if(localStudio)document.querySelector('.speaking-hero > p').textContent='Luyện từng câu, nghe bản thu và nhận xét tiếng Anh trên PC.';
}
updateEngine();
el('engine').onchange=()=>{
 if(!pcBridge)return;
 pcMode=el('engine').value==='pc';
 try{localStorage.setItem(engineKey,pcMode?'pc':'gemini');}catch{}
 updateEngine();
};
function showPairingForm(message){
 el('pc-status').textContent=message;
 el('pair-form').hidden=false;
 el('pair-code').focus();
}
el('connect-pc').onclick=()=>{
 if(!pcToken){
  showPairingForm('Tab này chưa ghép với PC. Nhập mã kết nối bên dưới.');
  return;
 }
 checkPC();
};
el('pair-form').onsubmit=event=>{
 event.preventDefault();
 const token=el('pair-code').value.trim();
 if(!pairingCode.test(token)){
  showPairingForm('Mã kết nối gồm 43 ký tự. Hãy chép nguyên dòng mã từ bộ kết nối.');
  return;
 }
 storePairing(token);
 el('pair-code').value='';
 checkPC();
};
async function checkPC(){
 el('connect-pc').disabled=true;
 el('pair-submit').disabled=true;
 el('pc-status').textContent='Đang kết nối với dịch vụ trên PC…';
 try{
  const status=await speakingJson(pcBridge+'/api/speaking-local/status?check=1',pcOptions(AbortSignal.timeout(20000)));
  el('pair-form').hidden=true;
  el('pc-status').textContent=status.ollama_error
   ? 'Đã ghép PC. '+status.ollama_error
   : status.whisper_ready===false
    ? 'Đã ghép PC. Python đang chạy bộ kết nối chưa tìm thấy faster-whisper.'
    : 'Đã kết nối PC. Bạn có thể chấm bản thu.';
 }catch(error){
  if(error.httpStatus===401){
   pcToken='';
   try{localStorage.removeItem(pcKey);}catch{}
   showPairingForm('Mã đã lưu không khớp. Hãy nhập lại mã trên laptop.');
  }else{
   el('pc-status').textContent=pcError(error);
  }
 }finally{
  el('connect-pc').disabled=false;
  el('pair-submit').disabled=false;
 }
}
let clip=null, grading=null, attempt=null;
let feedbackSession=null;
let savedAttempts=[];
const audioLimit=3*1024*1024;
const fileTypes={wav:'audio/wav',mp3:'audio/mpeg',webm:'audio/webm'};
const extensions={'audio/wav':'wav','audio/mpeg':'mp3','audio/webm':'webm','audio/mp4':'m4a','audio/ogg':'ogg'};
const openHistory=new Promise((resolve,reject)=>{
 const request=indexedDB.open('khangflash-speaking-recordings',1);
 request.onupgradeneeded=()=>request.result.createObjectStore('recordings',{keyPath:'id'});
 request.onsuccess=()=>resolve(request.result);
 request.onerror=()=>reject(request.error);
});
async function historyRequest(mode,operation){
 const db=await openHistory;
 return new Promise((resolve,reject)=>{
  const transaction=db.transaction('recordings',mode);
  const request=operation(transaction.objectStore('recordings'));
  transaction.oncomplete=()=>resolve(request.result);
  transaction.onabort=()=>reject(transaction.error);
 });
}
function extension(audio){return extensions[audio.type.split(';')[0]]||'webm';}
function exportAttempt(entry){
 return encodeAudio(entry.audio).then(audioBase64=>{
  const backup=new Blob([JSON.stringify({...entry,audio:undefined,mimeType:entry.audio.type,audioBase64})],{type:'application/json'});
  const url=URL.createObjectURL(backup);
  const link=node('a','');link.href=url;link.download='khangflash-speaking-'+entry.id+'.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
 });
}
async function refreshHistory(){
 try{
  const entries=await historyRequest('readonly',store=>store.getAll());
  entries.sort((a,b)=>b.createdAt-a.createdAt);
  savedAttempts=entries;
  updateTopicProgress();
  el('history-status').textContent=entries.length?'':'Chưa có bản thu đã lưu.';
  el('history').replaceChildren(...entries.map(entry=>{
   const item=node('li','');
   const caption='Part '+entry.part+' · '+entry.topic+' · '+new Date(entry.createdAt).toLocaleString('vi-VN');
   const open=node('button','Mở bản thu');open.type='button';
   open.onclick=()=>{
    if(busy())return;
    if(!savedQuestion(entry))el('history-status').textContent='Không tìm thấy câu hỏi của bản thu.';
   };
   const backup=node('button','Xuất audio và kết quả');backup.type='button';
   backup.onclick=()=>exportAttempt(entry).catch(()=>{el('history-status').textContent='Chưa xuất được bản thu.';});
   const remove=node('button','Xóa bản thu');remove.type='button';
   remove.onclick=async()=>{
    if(attempt?.id===entry.id&&grading)return;
    if(!confirm('Xóa bản thu này khỏi lịch sử trên thiết bị?'))return;
    try{
     await historyRequest('readwrite',store=>store.delete(entry.id));
     if(attempt?.id===entry.id){clearClip();buttons();}
     await refreshHistory();
    }catch{el('history-status').textContent='Chưa xóa được bản thu.';}
   };
   const band=!entry.result?'Chưa chấm':Number.isFinite(entry.result.overall_band)?'Band '+entry.result.overall_band.toFixed(1):'Có nhận xét · Chưa đủ dữ liệu ước tính band';
   item.append(node('p',caption+' · '+band),node('p',entry.question),open,backup,remove);
   return item;
  }));
 }catch{el('history-status').textContent='Không mở được lịch sử bản thu trên thiết bị.';}
}
async function saveAttempt(entry){
 try{
  await historyRequest('readwrite',store=>store.put(entry));
  await refreshHistory();
 }catch{el('history-status').textContent='Không lưu được bản thu. Bạn vẫn có thể tải audio xuống.';}
}
function showClip(entry){
 clearClip();attempt=entry;clip=entry.audio;
 recordingUrl=URL.createObjectURL(clip);
 el('audio').src=recordingUrl;el('audio').hidden=false;
 el('download').href=recordingUrl;el('download').download='khangflash-speaking.'+extension(clip);el('download').hidden=false;
 el('status').textContent='Bạn có thể nghe lại, tải xuống hoặc chấm bản thu.';
 buttons();
}
function selectClip(audio){
 const entry={id:crypto.randomUUID(),createdAt:Date.now(),part:deck[0],topic:deck[1],index,question:deck[index+2],audio};
 showClip(entry);
 saveAttempt(entry);
}
let deck,index=0,clock,timerEnd=0,phase,recorder,recordingUrl,requesting=false;
function node(tag,text){const item=document.createElement(tag);item.textContent=text;return item;}
function list(){
 const part=el('part').value, query=el('search').value.trim().toLowerCase();
 const visible=decks.filter(d=>(part==='all'||String(d[0])===part)&&d[1].toLowerCase().includes(query));
 el('count').textContent=visible.length?visible.length+' chủ đề':'Không tìm thấy chủ đề phù hợp.';
 el('decks').replaceChildren(...visible.map(d=>{
  const card=node('article','');card.className='speaking-deck';
  const button=node('button','Luyện chủ đề');button.type='button';
  button.setAttribute('aria-label','Luyện chủ đề '+d[1]);
  button.onclick=()=>{if(!busy())openQuestion(d,0);};
  card.append(node('small','PART '+d[0]),node('h3',d[1]),node('p',d[0]===2?'1 phút chuẩn bị · 2 phút nói':'3 câu hỏi luyện nói'),button);
  return card;
 }));
}
function busy(){return requesting||!!recorder;}
function buttons(){
 el('record').disabled=busy()||!!grading;
 el('file').disabled=busy()||!!grading;
 el('stop').disabled=recorder?.state!=='recording';
 el('hear-question').disabled=busy()||!window.speechSynthesis||typeof SpeechSynthesisUtterance!=='function';
 el('prev').disabled=busy()||index===0;
 el('next').disabled=busy()||deck[0]===2||index===deck.length-3;
 el('grade').disabled=busy()||!clip||!!grading;
 el('engine').disabled=!!grading;
}
function clearClip(){
 clearFeedback();
 el('grade').textContent=gradeLabel();
 grading?.abort();grading=null;clip=null;attempt=null;
 el('grade').disabled=true;
 el('grade-status').textContent='';
 el('result').replaceChildren();
 el('result').hidden=true;
 el('result').setAttribute('aria-busy','false');
 if(recordingUrl)URL.revokeObjectURL(recordingUrl);
 recordingUrl=null;
 el('audio').removeAttribute('src');el('audio').hidden=true;
 el('download').removeAttribute('href');el('download').hidden=true;
}
function showTime(s){
 el('clock').textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}
function resetTimer(){
 clearInterval(clock);clock=null;phase=deck[0]===2?'prepare':'practice';timerEnd=0;
 el('clock-label').textContent=phase==='prepare'?'Chuẩn bị':'Thời gian luyện';
 showTime(phase==='prepare'?60:0);
 el('timer').textContent='Bắt đầu tính giờ';
}
function begin(seconds,label){
 clearInterval(clock);timerEnd=Date.now()+seconds*1000;el('clock-label').textContent=label;showTime(seconds);
 el('timer').textContent='Đặt lại đồng hồ';
 clock=setInterval(()=>{
  const remaining=Math.max(0,Math.ceil((timerEnd-Date.now())/1000));showTime(remaining);
  if(remaining)return;
  clearInterval(clock);clock=null;
  if(phase==='prepare'){
   phase='speak';el('status').textContent='Hết thời gian chuẩn bị. Bạn có thể thu âm khi bắt đầu nói.';
   begin(120,'Trả lời');
  } else {
   timerEnd=0;el('status').textContent='Đã hết thời gian luyện.';el('timer').textContent='Đặt lại đồng hồ';
  }
 },250);
}
const tips={
 1:'Trả lời trực tiếp, rồi thêm lý do hoặc ví dụ ngắn từ trải nghiệm của bạn.',
 2:'Dùng phút chuẩn bị để ghi vài từ khóa. Kể theo trình tự và giải thích vì sao trải nghiệm đó đáng nhớ.',
 3:'Nêu quan điểm, giải thích lý do rồi dùng một ví dụ hoặc xem xét một góc nhìn khác.'
};
function savedQuestion(entry){
 const item=decks.find(item=>item[0]===entry.part&&item[1]===entry.topic&&item[entry.index+2]===entry.question);
 if(!item)return false;
 openQuestion(item,entry.index);
 showClip(entry);
 if(entry.result)renderResult(entry.result);
 return true;
}
function updateTopicProgress(){
 if(!deck)return;
 const entries=savedAttempts.filter(entry=>entry.part===deck[0]&&entry.topic===deck[1]);
 const recorded=new Set(entries.map(entry=>entry.index)).size;
 const graded=new Set(entries.filter(entry=>entry.result).map(entry=>entry.index)).size;
 el('topic-progress').textContent=recorded+'/'+questionCount(deck)+' câu đã thu · '+graded+' câu đã chấm';
 el('topic-summary').disabled=!recorded;
 if(el('session').hidden)return;
 el('session-list').replaceChildren(...Array.from({length:questionCount(deck)},(_,number)=>{
  const entry=entries.find(entry=>entry.index===number&&entry.result)||entries.find(entry=>entry.index===number);
  const row=node('li','');
  const result=entry?.result;
  const label=result
   ? Number.isFinite(result.overall_band)?'Band '+result.overall_band.toFixed(1):'Có nhận xét'
   : entry?'Đã thu · Chưa chấm':'Chưa thu';
  const question=node('strong',deck[number+2]);
  question.lang='en';
  row.append(question,node('span',label));
  if(entry){
   const open=node('button',result?'Mở kết quả':'Mở bản thu');
   open.type='button';
   open.onclick=()=>{if(!busy())savedQuestion(entry);};
   row.append(open);
  }
  return row;
 }));
}
function hearQuestion(){
 if(!deck||busy()||!window.speechSynthesis||typeof SpeechSynthesisUtterance!=='function')return;
 window.speechSynthesis.cancel();
 const utterance=new SpeechSynthesisUtterance(deck[index+2]);
 utterance.lang='en-GB';
 window.speechSynthesis.speak(utterance);
}
el('hear-question').disabled=!window.speechSynthesis||typeof SpeechSynthesisUtterance!=='function';
el('autoplay').disabled=el('hear-question').disabled;
el('hear-question').onclick=hearQuestion;
el('topic-summary').onclick=()=>{
 const session=el('session');
 session.hidden=!session.hidden;
 el('topic-summary').setAttribute('aria-expanded',String(!session.hidden));
 if(!session.hidden){
  updateTopicProgress();
  el('session-title').focus();
 }
};

const deckKey = item => item[0]+'-'+item[1].toLowerCase().replaceAll(' ','-');
const questionCount = item => item[0]===2 ? 1 : item.length-2;
function showView(item, number=0, updateURL=true, focus=true){
 if(busy())return;
 window.speechSynthesis?.cancel();
 if(item){
  deck=item;index=number;question();
  if(updateURL&&el('autoplay').checked)hearQuestion();
 }else if(deck){
  clearClip();resetTimer();deck=null;
 }
 el('library').hidden=!!item;
 el('practice').hidden=!item;
 if(updateURL){
  const url=new URL(location.href);
  if(item){
   url.searchParams.set('topic',deckKey(item));
   url.searchParams.set('question',String(number+1));
  }else{
   url.searchParams.delete('topic');
   url.searchParams.delete('question');
  }
  url.hash='';
  if(url.href!==location.href)history.pushState(null,'',url);
 }
 if(focus){
  const panel=item?el('practice'):document.getElementById('library-title');
  if(!item)panel.tabIndex=-1;
  panel.focus({preventScroll:true});
  panel.scrollIntoView({block:'start'});
 }
}
function openQuestion(item,number,focus=true){showView(item,number,true,focus);}
function readView(){
 const params=new URLSearchParams(location.search);
 const item=decks.find(entry=>deckKey(entry)===params.get('topic'));
 const number=Number(params.get('question'));
 const position=item&&Number.isInteger(number)&&number>0&&number<=questionCount(item)?number-1:0;
 // A result link changes only the fragment and must keep the current recording.
 if(item===deck&&(!item||position===index))return;
 showView(item,position,false,false);
}
for(const id of ['back','library-link']){
 el(id).onclick=event=>{event.preventDefault();showView(null);};
}
window.addEventListener('popstate',readView);

function question(){
 clearClip();resetTimer();
 el('session').hidden=true;
 el('topic-summary').setAttribute('aria-expanded','false');
 el('position').textContent='PART '+deck[0]+(deck[0]===2?' · CUE CARD':' · CÂU '+(index+1)+' / '+(deck.length-2));
 el('topic').textContent=deck[1];el('question').textContent=deck[index+2];
 el('guide').textContent=tips[deck[0]];
 updateTopicProgress();
 el('cues').replaceChildren(...(deck[0]===2?deck[3].map(c=>node('li',c)):[]));
 const questionNav=el('question-nav');
 const count=questionCount(deck);
 questionNav.hidden=count===1;
 questionNav.replaceChildren(...Array.from({length:count},(_,number)=>{
  const button=node('button','Câu '+(number+1));
  button.type='button';
  if(number===index)button.setAttribute('aria-current','true');
  button.onclick=()=>{if(number!==index&&!busy()){
   openQuestion(deck,number,false);
   questionNav.children[number].focus();
  }};
  return button;
 }));
 el('status').textContent='';
 el('mic-status').textContent='';
 buttons();
}
const canRecord=!!navigator.mediaDevices?.getUserMedia&&typeof MediaRecorder==='function';
function micError(error){
 const message={
  NotAllowedError:'Micro đang bị chặn. Bấm biểu tượng bên trái thanh địa chỉ và cho phép Micro cho khangflash.vercel.app, rồi bấm Thu âm lại.',
  NotFoundError:'Windows chưa nhận thấy micro. Chọn thiết bị đầu vào trong Cài đặt âm thanh rồi thử lại.',
  NotReadableError:'Trình duyệt không mở được micro. Kiểm tra quyền micro trong Windows và đóng ứng dụng đang giữ micro.',
  AbortError:'Micro bị ngắt khi đang mở. Kiểm tra thiết bị rồi thử lại.',
  NotSupportedError:'Trình duyệt không hỗ trợ định dạng ghi âm. Thử Chrome hoặc dùng file âm thanh.'
 };
 return message[error?.name]||'Chưa thu được âm thanh. Kiểm tra quyền micro hoặc dùng file âm thanh.';
}
el('record').onclick=async()=>{
 if(busy()||grading)return;
 if(!canRecord){
  el('mic-status').textContent='Trình duyệt chưa hỗ trợ thu âm trên trang. Mở bằng Chrome hoặc dùng file âm thanh.';
  return;
 }
 el('mic-status').textContent='Đang mở micro. Chọn Cho phép nếu trình duyệt hỏi quyền.';
 window.speechSynthesis?.cancel();
 requesting=true;buttons();let stream;
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:true});
  const mimeType=['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(type=>MediaRecorder.isTypeSupported?.(type));
  const capture=mimeType?new MediaRecorder(stream,{mimeType}):new MediaRecorder(stream);
  const parts=[];
  const startedAt=Date.now();
  let recordingClock;
  function updateRecordingTime(){
   const seconds=Math.floor((Date.now()-startedAt)/1000);
   el('record').textContent='Đang thu · '+String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  }
  capture.ondataavailable=event=>{if(event.data.size)parts.push(event.data);};
  let captureError;
  capture.onerror=event=>{
   captureError=event.error;
   el('mic-status').textContent=micError(captureError);
  };
  capture.onstop=()=>{
   clearInterval(recordingClock);
   el('record').textContent='Thu âm';
   stream.getTracks().forEach(track=>track.stop());recorder=null;
   if(parts.length&&!captureError){
    const type=capture.mimeType||parts[0].type;
    selectClip(new Blob(parts,{type}));
    el('mic-status').textContent='Đã thu xong. Bạn có thể nghe lại trước khi chấm.';
   }else el('mic-status').textContent=captureError?micError(captureError):'Micro chưa ghi được dữ liệu. Hãy thử thu lại.';
   buttons();
  };
  capture.start();recorder=capture;
  updateRecordingTime();
  recordingClock=setInterval(updateRecordingTime,250);
  el('mic-status').textContent='Đang thu âm. Bấm Dừng thu khi bạn trả lời xong.';
 }catch(error){
  stream?.getTracks().forEach(track=>track.stop());
  el('mic-status').textContent=micError(error);
 }finally{requesting=false;buttons();}
};
el('file').onchange=()=>{
 const file=el('file').files[0];
 el('file').value='';
 if(!file||busy())return;
 const type=fileTypes[file.name.split('.').pop().toLowerCase()];
 if(!type||!file.size||file.size>audioLimit){
  el('status').textContent='Chọn file WAV, MP3 hoặc WebM có dữ liệu và không vượt 3 MB.';
  return;
 }
 selectClip(file.slice(0,file.size,type));
};
el('stop').onclick=()=>{if(recorder?.state==='recording'){recorder.stop();el('stop').disabled=true;}};
el('timer').onclick=()=>{
 if(timerEnd||el('timer').textContent==='Đặt lại đồng hồ'){resetTimer();return;}
 begin(deck[0]===2?60:45,deck[0]===2?'Chuẩn bị':'Thời gian luyện');
};
el('prev').onclick=()=>{if(index&&!busy())openQuestion(deck,index-1);};
el('next').onclick=()=>{if(deck[0]!==2&&index<deck.length-3&&!busy())openQuestion(deck,index+1);};
el('part').onchange=list;el('search').oninput=list;
window.addEventListener('pagehide',()=>{if(recorder?.state==='recording')recorder.stop();feedbackSession?.controller.abort();});
list();
refreshHistory();
readView();

function encodeAudio(blob){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result).split(',')[1]);
  reader.onerror=()=>reject(Error('Chưa đọc được bản thu.'));
  reader.readAsDataURL(blob);
 });
}
function measureRecording(audio){
 const frameSize=Math.max(1,Math.round(audio.sampleRate*0.02));
 const frameMs=1000*frameSize/audio.sampleRate;
 const levels=new Float32Array(Math.ceil(audio.length/frameSize));
 let hasSound=false;
 for(let channel=0;channel<audio.numberOfChannels;channel++){
  const samples=audio.getChannelData(channel);
  for(let frame=0;frame<levels.length;frame++){
   const start=frame*frameSize,end=Math.min(start+frameSize,samples.length);
   let energy=0;
   for(let sample=start;sample<end;sample++){
    const value=samples[sample];
    if(Math.abs(value)>0.0001)hasSound=true;
    energy+=value*value;
   }
   levels[frame]=Math.max(levels[frame],Math.sqrt(energy/(end-start)));
  }
 }
 const sorted=levels.slice().sort();
 const threshold=Math.max(0.0001,sorted[Math.floor(sorted.length*0.95)]*0.04);
 const active=level=>level>threshold;
 const first=levels.findIndex(active),last=levels.findLastIndex(active);
 let pauseCount=0,maxPauseMs=0,quietFrames=0;
 for(let frame=first+1;first>=0&&frame<=last;frame++){
  if(!active(levels[frame])){
   quietFrames++;
   continue;
  }
  const quietMs=quietFrames*frameMs;
  if(quietMs>=500){
   pauseCount++;
   maxPauseMs=Math.max(maxPauseMs,quietMs);
  }
  quietFrames=0;
 }
 return {silent:!hasSound,durationSec:audio.duration,
  ...(first>=0?{pauseCount,maxPauseMs:Math.round(maxPauseMs)}:{})};
}

async function inspectRecording(blob,measure=false){
 const Context=window.AudioContext||window.webkitAudioContext;
 if(!Context)return null;
 let decoder;
 try{
  decoder=new Context();
  const audio=await decoder.decodeAudioData(await blob.arrayBuffer());
  if(measure&&audio.duration>0&&audio.duration<=900)return measureRecording(audio);
  for(let channel=0;channel<audio.numberOfChannels;channel++){
   if(audio.getChannelData(channel).some(sample=>Math.abs(sample)>0.0001))return {silent:false};
  }
  return {silent:true};
 }catch{
  return null;
 }finally{
  if(decoder)await decoder.close().catch(()=>{});
 }
}
async function isSilent(blob){
 return (await inspectRecording(blob))?.silent===true;
}
const criteria={
 fluency_coherence:'Trôi chảy và mạch lạc',
 lexical_resource:'Từ vựng',
 grammatical_range_accuracy:'Ngữ pháp',
 pronunciation:'Phát âm'
};
el('grade').onclick=async()=>{
 if(!clip||grading||busy())return;
 if(clip.size>audioLimit){
  el('grade-status').textContent='Bản thu vượt 3 MB. Hãy thu một đoạn ngắn hơn.';
  return;
 }
 const request=new AbortController(), selected=clip, entry=attempt;
 const question=[entry.question,...Array.from(el('cues').children,item=>item.textContent)].join(' ');
 grading=request;buttons();clearFeedback();el('result').replaceChildren();
 el('grade').textContent=gradeLabel();
 el('result').hidden=true;
 el('result').setAttribute('aria-busy','true');
 el('grade-status').textContent=pcMode?'Đang chuẩn bị chấm trên PC…':'Đang nghe bản thu và đối chiếu bốn tiêu chí…';
 try{
  const recording=await inspectRecording(selected,!pcMode);
  if(request.signal.aborted)return;
  if(recording?.silent)throw Error('Bản thu không có âm thanh. Hãy kiểm tra micro hoặc chọn một file khác.');
  const audioBase64=await encodeAudio(selected);
  if(request.signal.aborted)return;
  const value=await speakingRequest({action:'evaluate',audioBase64,mimeType:selected.type,part:entry.part,question,
   durationSec:recording?.durationSec,pauseCount:recording?.pauseCount,maxPauseMs:recording?.maxPauseMs},request.signal);
  if(grading!==request)return;
  renderResult(value);
  const heading=document.getElementById('sp-results-title');
  heading.focus({preventScroll:true});
  heading.scrollIntoView({block:'start'});
  entry.result=value;
  await saveAttempt(entry);
 }catch(error){
  if(grading===request){
   el('grade-status').textContent=error.message;
   el('grade').textContent='Thử chấm lại';
  }
 }finally{
  if(grading===request){grading=null;el('result').setAttribute('aria-busy','false');buttons();}
 }
};

const relevanceLabels={on_topic:'Đúng trọng tâm',partially_off_topic:'Trả lời một phần',off_topic:'Lạc đề'};

async function speakingJson(url,options){
 const response=await fetch(url,options);
 const result=await response.json().catch(()=>null);
 if(!response.ok||!result){
  const error=Error(result?.error||'Không nhận được kết quả. Bạn có thể thử lại.');
  error.httpStatus=response.status;
  throw error;
 }
 return result;
}

function pcError(error){
 return error instanceof TypeError||error.name==='TimeoutError'
  ? 'Không kết nối được PC. Cho phép Mạng cục bộ trong cài đặt của trang KhangFlash. Nếu vẫn lỗi, thử Chrome hoặc chạy lại bộ kết nối.'
  : error.message;
}

function pcOptions(signal,headers={}){
 return {
  signal,headers:localStudio?headers:{...headers,'X-KhangFlash-Token':pcToken},
  ...(localStudio?{}:{targetAddressSpace:'loopback',credentials:'omit'})
 };
}

async function localAssessment(payload,signal){
 if(!localStudio&&!pcToken)throw Error('Chạy bộ kết nối KhangFlash một lần để ghép PC với trang này.');
 const endpoint=(localStudio?'':pcBridge)+'/api/speaking-local/jobs';
 const stages={
  starting:'Đang kiểm tra Ollama…',
  transcribing:'Whisper đang chép lời…',
  grading:'Qwen đang nhận xét…'
 };
 const {id}=await speakingJson(endpoint,{
  ...pcOptions(signal,{'Content-Type':'application/json'}),method:'POST',body:JSON.stringify(payload)
 });
 if(typeof id!=='string'||!/^[-_a-zA-Z0-9]{24}$/.test(id))throw Error('Không nhận được mã lượt chấm.');
 while(!signal.aborted){
  const job=await speakingJson(endpoint+'/'+id,pcOptions(signal));
  if(job.status==='done')return job.result;
  if(job.status==='error')throw Error(job.error);
  const message=stages[job.status];
  if(message&&el('grade-status').textContent!==message)el('grade-status').textContent=message;
  await new Promise(resolve=>setTimeout(resolve,700));
 }
 throw signal.reason;
}

async function speakingRequest(payload,signal){
 if(localStudio||(pcMode&&payload.action==='evaluate')){
  try{return await localAssessment(payload,signal);}
  catch(error){
   if(signal.aborted)throw error;
   throw Error(pcError(error));
  }
 }
 return speakingJson('/api/ielts-speaking',{
  method:'POST',headers:{'Content-Type':'application/json'},signal,body:JSON.stringify(payload)
 });
}

function clearFeedback(){
 feedbackSession?.controller.abort();
 feedbackSession=null;
 el('coach').hidden=true;
 el('coach').open=false;
 el('chat-history').replaceChildren();
 el('chat-message').value='';
 el('chat-status').textContent='';
 el('chat-send').disabled=false;
}

const correctionSeverity={major:'Ưu tiên sửa',moderate:'Nên sửa',minor:'Diễn đạt tự nhiên hơn'};

function correctionCard(correction,signal,localResult){
 const card=node('article','');
 card.className='sp-correction';
 const categories={grammar:'Ngữ pháp',vocabulary:'Từ vựng',pronunciation:'Phát âm',fluency:'Trôi chảy',coherence:'Mạch lạc'};
 const labels=node('small',[correctionSeverity[correction.severity],categories[correction.category]].filter(Boolean).join(' · '));
 const title=node('h4',correction.issue||'Câu cần luyện');
 const comparison=node('div','');
 comparison.className='sp-comparison';
 comparison.append(englishExample('Bạn đã nói',correction.spoken),englishExample('Cách nói gợi ý',correction.upgrade));
 card.append(labels,title,comparison);
 if(correction.explanation_vi)card.append(node('p',correction.explanation_vi));
 if(localResult)return card;
 const toggle=node('button','Nói lại câu này');toggle.type='button';
 const controls=node('div','');controls.className='sp-retry-controls';controls.hidden=true;
 const status=node('p','');status.setAttribute('role','status');
 const input=node('input','');input.type='file';input.accept='.wav,.mp3,.webm';input.setAttribute('aria-label','Chọn audio luyện lại');
 const record=node('button','Thu âm câu này');record.type='button';record.disabled=!canRecord;
 const send=node('button','Chấm lại bằng AI');send.type='button';send.disabled=true;
 let retryAudio=null;
 function readyAudio(audio){
  retryAudio=audio;send.disabled=!audio.size;
  status.textContent=audio.size?'Bản thu đã sẵn sàng. Bấm Chấm lại bằng AI để gửi tới Gemini.':'Bản thu không có dữ liệu.';
 }
 send.onclick=()=>{if(retryAudio)submitAudio(retryAudio);};
 const stop=node('button','Dừng thu câu này');stop.type='button';stop.disabled=true;
 let capture=null;
 async function submitAudio(audio){
  input.disabled=true;record.disabled=true;send.disabled=true;
  status.textContent='Đang chấm câu luyện lại…';
  try{
   if(!audio.size||audio.size>audioLimit)throw Error('Chọn bản thu có dữ liệu và không vượt 3 MB.');
   if(await isSilent(audio))throw Error('Bản thu không có âm thanh.');
   const audioBase64=await encodeAudio(audio);
   if(signal.aborted)return;
   const verdict=await speakingRequest({action:'retry_drill',audioBase64,mimeType:audio.type,
    originalSpoken:correction.spoken,issue:correction.issue,targetUpgrade:correction.upgrade},signal);
   status.textContent=(verdict.passed?'Đạt':'Chưa đạt')+' · '+verdict.score_10+'/10. '+verdict.feedback_vi;
   if(verdict.heard)status.append(node('br',''),node('span','Lần đầu: '+correction.spoken),node('br',''),node('span','Lần nói lại: '+verdict.heard));
   if(verdict.next_tip_vi)status.append(node('span',' '+verdict.next_tip_vi));
  }catch(error){if(!signal.aborted)status.textContent=error.message;}
  finally{input.disabled=false;record.disabled=!canRecord;send.disabled=!retryAudio?.size;}
 }
 input.onchange=()=>{
  const file=input.files[0];input.value='';
  if(!file)return;
  const format=fileTypes[file.name.split('.').pop().toLowerCase()];
  if(!format){status.textContent='Chọn file WAV, MP3 hoặc WebM.';return;}
  readyAudio(file.slice(0,file.size,format));
 };
 record.onclick=async()=>{
  let stream;
  input.disabled=true;record.disabled=true;send.disabled=true;
  try{
   stream=await navigator.mediaDevices.getUserMedia({audio:true});
   const release=()=>stream.getTracks().forEach(track=>track.stop());
   if(signal.aborted){release();return;}
   const chunks=[];
   capture=new MediaRecorder(stream);
   const abort=()=>{if(capture?.state==='recording')capture.stop();release();};
   signal.addEventListener('abort',abort,{once:true});
   capture.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
   capture.onstop=()=>{
    const type=capture.mimeType||chunks[0]?.type;
    release();signal.removeEventListener('abort',abort);capture=null;stop.disabled=true;
    if(!signal.aborted){
     readyAudio(new Blob(chunks,{type}));
     input.disabled=false;record.disabled=!canRecord;
    }
   };
   capture.start();stop.disabled=false;status.textContent='Đang thu câu luyện lại…';
  }catch{
   stream?.getTracks().forEach(track=>track.stop());
   if(!signal.aborted){
    status.textContent='Chưa mở được mic. Bạn có thể chọn file audio.';
    record.disabled=false;input.disabled=false;send.disabled=!retryAudio?.size;
   }
  }
 };
 stop.onclick=()=>{if(capture?.state==='recording'){stop.disabled=true;capture.stop();}};
 toggle.setAttribute('aria-expanded','false');
 toggle.onclick=()=>{
  controls.hidden=!controls.hidden;
  toggle.setAttribute('aria-expanded',String(!controls.hidden));
 };
 controls.append(record,stop,input,send,status);
 card.append(toggle,controls);
 return card;
}

el('chat-form').onsubmit=async event=>{
 event.preventDefault();
 const session=feedbackSession, input=el('chat-message'), button=el('chat-send');
 const message=input.value.trim();
 if(!session||!message||button.disabled)return;
 button.disabled=true;el('chat-status').textContent='Giám khảo đang trả lời…';
 try{
  const {reply}=await speakingRequest({action:'chat',message,question:session.question,
   evaluation:session.evaluation,chatHistory:session.history.slice(-8)},session.controller.signal);
  if(feedbackSession!==session)return;
  session.history.push({role:'user',text:message},{role:'assistant',text:reply});
  const replyNode=node('p','Giám khảo: '+reply);replyNode.style.whiteSpace='pre-wrap';
  el('chat-history').append(node('p','Bạn: '+message),replyNode);
  if(input.value.trim()===message)input.value='';
  el('chat-status').textContent='';
 }catch(error){
  if(feedbackSession===session)el('chat-status').textContent=error.message;
 }finally{
  if(feedbackSession===session)button.disabled=false;
 }
};

function renderEvidence(id,evidence,signal){
 const paragraph=node('p','Dẫn chứng: '+evidence);
 if(id!=='fluency_coherence'&&id!=='pronunciation')return paragraph;
 const timestamp=evidence.match(/^\s*(\d{1,2}):([0-5]\d)\s*[·–—-]\s*(\S.*)$/u);
 if(!timestamp)return paragraph;
 const seconds=Number(timestamp[1])*60+Number(timestamp[2]);
 const audio=el('audio');
 const button=node('button','Nghe lại từ '+timestamp[1]+':'+timestamp[2]);
 button.type='button';
 function canSeek(){
  if(audio.error)return false;
  if(Number.isFinite(audio.duration))return seconds<audio.duration;
  for(let i=0;i<audio.seekable.length;i++){
   if(audio.seekable.start(i)<=seconds&&seconds<audio.seekable.end(i))return true;
  }
  return false;
 }
 const update=()=>{
  paragraph.textContent='Dẫn chứng: '+timestamp[3];
  if(canSeek())paragraph.append(' ',button);
 };
 button.addEventListener('click',async()=>{
  if(signal.aborted||!canSeek())return;
  try{
   audio.currentTime=seconds;
   await audio.play();
  }catch{
   if(!signal.aborted)el('grade-status').textContent='Chưa phát được đoạn này. Bạn có thể mở trình phát để nghe lại.';
  }
 },{signal});
 for(const event of ['loadedmetadata','durationchange','progress','error']){
  audio.addEventListener(event,update,{signal});
 }
 update();
 return paragraph;
}

function annotatedTranscript(transcript, anchors){
 const paragraph=node('p','');
 paragraph.className='sp-transcript-text';
 paragraph.lang='en';
 const lower=transcript.toLowerCase();
 const ranges=anchors.map(({quote,target})=>{
  const start=lower.indexOf(quote.toLowerCase());
  return {start,end:start+quote.length,target};
 }).filter(({start})=>start>=0).sort((a,b)=>a.start-b.start||b.end-a.end);
 let cursor=0;
 for(const {start,end,target} of ranges){
  if(start<cursor)continue;
  paragraph.append(transcript.slice(cursor,start));
  const link=node('a',transcript.slice(start,end));
  link.href='#'+target;
  link.className='speaking-transcript-anchor';
  paragraph.append(link);
  cursor=end;
 }
 paragraph.append(transcript.slice(cursor));
 return paragraph;
}

function panel(id,title){
 const section=node('section','');
 section.id=id;
 section.className='sp-panel';
 const heading=node('h3',title);
 heading.id=id+'-title';
 section.setAttribute('aria-labelledby',heading.id);
 section.append(heading);
 return section;
}

function englishExample(label,text){
 const block=node('div','');
 const body=node('p',text||'');
 body.lang='en';
 block.append(node('h4',label),body);
 return block;
}

function renderResult(value){
 clearFeedback();
 const question=[attempt.question,...Array.from(el('cues').children,item=>item.textContent)].join(' ');
 feedbackSession={question,evaluation:value,history:[],controller:new AbortController()};
 const localResult=localStudio||value.source==='local';
 el('coach').hidden=localResult;

 const summary=panel('sp-results','Kết quả câu trả lời');
 summary.classList.add('sp-summary');
 const heading=summary.firstElementChild;
 heading.tabIndex=-1;
 const hasBand=Number.isFinite(value.overall_band);
 const band=node('div','');
 band.className='sp-band';
 band.append(node('span','Band luyện tập ước tính'),node('strong',hasBand?value.overall_band.toFixed(1):(value.source==='local'?'Chưa chấm':'Chưa đủ dữ liệu')));
 summary.append(band);
 if(relevanceLabels[value.relevance]){
  summary.append(node('p',relevanceLabels[value.relevance]+(value.relevance_reason?' · '+value.relevance_reason:'')));
 }
 if(value.assessment_note)summary.append(node('p',value.assessment_note));
 if(value.relevance==='off_topic'&&hasBand){
  summary.append(node('p','Quy tắc luyện tập KhangFlash giới hạn bài lạc đề ở band 4.5.'));
 }
 const metrics=value.speech_metrics||{};
 const metricValues=[
  ['Số từ',metrics.word_count],
  ['Từ/phút',metrics.words_per_minute ?? metrics.wpm],
  ['Từ đệm',metrics.filler_count],
  ['Khoảng ngắt ≥ 0,5 giây',metrics.estimated_pause_count]
 ].filter(([,count])=>Number.isFinite(count));
 if(metricValues.length){
  const row=node('dl','');
  row.className='sp-metrics';
  for(const [label,count] of metricValues){
   const cell=node('div','');
   cell.append(node('dt',label),node('dd',String(count)));
   row.append(cell);
  }
  summary.append(row);
 }

 const breakdown=panel('sp-criteria','Nhận xét theo tiêu chí');
 const scoreGrid=node('div','');
 scoreGrid.className='sp-criteria-grid';
 const anchors=[];
 for(const [id,label] of Object.entries(criteria)){
  const score=value.scores?.[id];
  if(!score)continue;
  const card=node('article','');
  card.className='sp-criterion';
  card.id='sp-criterion-'+id;
  const points=node('strong',Number.isFinite(score.band)?score.band.toFixed(1):'Chưa đủ căn cứ');
  points.className='sp-score';
  card.append(node('h4',label),points,node('p',score.feedback));
  if(typeof score.evidence==='string'&&score.evidence){
   const evidence=renderEvidence(id,score.evidence,feedbackSession.controller.signal);
   evidence.className='sp-evidence';
   card.append(evidence);
   if(id==='lexical_resource'||id==='grammatical_range_accuracy'){
    anchors.push({quote:score.evidence,target:card.id});
   }
  }
  scoreGrid.append(card);
 }
 breakdown.append(scoreGrid);

 const transcript=panel('sp-transcript','Bản chép lời');
 if(value.relevance_evidence){
  const drift=node('p','Đoạn lệch trọng tâm: “'+value.relevance_evidence+'”');
  drift.id='speaking-relevance-evidence';
  anchors.unshift({quote:value.relevance_evidence,target:drift.id});
  summary.append(drift);
 }
 const corrections=Array.isArray(value.corrections)?value.corrections.filter(item=>item?.upgrade):[];
 const review=corrections.length?panel('sp-review','Ưu tiên sửa và luyện lại'):null;
 for(const [number,item] of corrections.entries()){
  const card=correctionCard(item,feedbackSession.controller.signal,localResult);
  card.id='speaking-correction-'+number;
  if(item.spoken)anchors.unshift({quote:item.spoken,target:card.id});
  review.append(card);
 }
 transcript.append(annotatedTranscript(value.transcript||'',anchors));

 const models=[
  ['Quay lại đúng trọng tâm',value.refocus_opener],
  ['Sửa tối thiểu',value.minimal_rewrite],
  ['Diễn đạt tự nhiên hơn',value.paraphrase,value.paraphrase_note_vi],
  ['Câu mẫu phát triển ý',value.model_answer],
  ['Câu hỏi luyện tiếp',value.examiner_followup]
 ].filter(([,text])=>typeof text==='string'&&text.trim());
 const examples=models.length?panel('sp-models','Luyện nói lại'):null;
 for(const [label,text,detail] of models){
  const example=englishExample(label,text);
  if(detail)example.append(node('p',detail));
  examples.append(example);
 }

 const sections=[breakdown,transcript,review,examples].filter(Boolean);
 const navigation=node('nav','');
 navigation.className='sp-result-nav';
 navigation.setAttribute('aria-label','Nội dung kết quả');
 for(const section of sections){
  const link=node('a',section.firstElementChild.textContent);
  link.href='#'+section.id;
  navigation.append(link);
 }
 el('result').replaceChildren(summary,navigation,...sections);
 el('result').hidden=false;
 el('grade-status').textContent='Đã chấm xong.';
}
