const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
function boot(saved=new Map(),deviceVoices=[]){
 const {window,document}=parseHTML('<html><body></body></html>');
 const events={};const create=document.createElement.bind(document);
 document.createElement=function(tag){const e=create(tag);if(tag==='dialog'){e.showModal=()=>{e.open=true};e.close=()=>{e.open=false};}return e};
 const w={document,console,URL,Map,Set,Promise,Date,Math,JSON,Object,Array,String,Number,Error,RegExp,Proxy,CustomEvent:window.CustomEvent,localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},setTimeout:()=>0,clearTimeout(){},speechSynthesis:{getVoices:()=>deviceVoices,cancel(){},pause(){},resume(){},addEventListener:(n,fn)=>events[n]=fn},addEventListener(){},dispatchEvent(){}};w.window=w;
 vm.runInNewContext(fs.readFileSync(__dirname+'/../voice.js','utf8'),w);w.KVoice.settings();
 const choose=value=>{const select=document.getElementById('kf-voice-settings-local');Object.defineProperty(select,'value',{value,configurable:true});select.dispatchEvent(new window.Event('change',{bubbles:true}));};
 return{w,document,saved,choose,events};
}
test('four Microsoft voices are available with no voices installed on the device',()=>{
 const b=boot();
 const options=()=>Array.from(b.document.querySelectorAll('#kf-voice-settings-local option')).map(opt=>opt.value);
 const expected=['microsoft-sonia','microsoft-ryan','microsoft-christopher','microsoft-guy'];
 assert.deepEqual(options().sort(),expected.sort());
 b.choose('microsoft-christopher');
 assert.equal(b.w.KVoice.accent(),'en-US');
 b.events.voiceschanged();
 assert.deepEqual(options().sort(),expected.sort());
 const next=boot(b.saved);
 assert.match(next.document.getElementById('voice-preview-status').textContent,/Christopher/);
 next.choose('microsoft-ryan');
 assert.equal(next.w.KVoice.accent(),'en-GB');
 assert.match(boot(next.saved).document.getElementById('voice-preview-status').textContent,/Ryan/);
});

test('voice speed is saved for each Microsoft voice independently',()=>{
 const b=boot();
 b.choose('microsoft-ryan');
 Object.defineProperty(b.document.getElementById('voice-preset'),'value',{value:'neutral',writable:true});
 const rate=b.document.getElementById('voice-rate');
 rate.value='0.87';
 rate.dispatchEvent(new (parseHTML('<html></html>').window.Event)('change',{bubbles:true}));
 const next=boot(b.saved);
 assert.equal(next.document.getElementById('voice-rate').value,'0.87');
 assert.equal(next.document.getElementById('voice-pitch').disabled,false);
 next.choose('microsoft-sonia');
 assert.equal(next.document.getElementById('voice-rate').value,'1');
});

test('device voices are listed alongside the Microsoft choices',()=>{
 const device={name:'Device English',voiceURI:'example-device',lang:'en-US'};
 const b=boot(new Map(),[device]);
 const option=Array.from(b.document.querySelectorAll('#kf-voice-settings-local option')).find(opt=>opt.textContent.includes(device.name));
 assert.ok(option);
 b.choose(option.value);
 assert.equal(b.w.KVoice.accent(),'en-US');
 assert.match(b.document.getElementById('voice-preview-status').textContent,/Device English/);
});
