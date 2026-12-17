'use strict';
window.FullPlan=(()=>{
 const VERSION='coverage-flex-v2',FILTER_VERSION='ielts-fast-v10',plus=(s,n)=>new Date(Date.parse(s+'T00:00:00Z')+n*86400000).toISOString().slice(0,10),distance=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);
 const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let catalog=null,knowledge=new Map(),loading=null,busy=false,current=null,notice=null;
 const writingKey=id=>'checkpoint:writing:'+id,coverageKey=id=>'checkpoint:coverage-writing:'+id;
 function writingDone(l,get,c=catalog){
  if(l.kind==='task2'){const p=get('checkpoint:task2:'+l.id);if(p?.version!==c.task2ProgressVersion)return false;const checks=['task','thesis','mechanism','reference'];const quiz=p.results?.some(r=>r.id==='practice-complete')&&checks.every(id=>p.results.some(r=>r.id===id&&r.ok===true&&Number.isInteger(r.choice)&&r.choice>=0&&r.choice<3));const essay=p.questions?.[1];const legacy=p.results?.some(r=>r.id==='self-review'&&r.reviewed===true)&&typeof essay?.draft==='string'&&essay.draft.trim().split(/\s+/).length>=250&&essay.checks?.length===4&&essay.checks.every(x=>x===true);return !!(quiz||legacy);}
  const p=get(writingKey(l.id)),valid=p?.version===c?.writingVersion,results=valid?new Set((p.results||[]).filter(r=>Number.isInteger(r.index)&&r.index>=0&&r.index<l.count&&r.reviewed).map(r=>r.index)):new Set();return results.size>=l.count||(results.size>0&&get(coverageKey(l.id))?.questions?.[0]?.read===true);
 }
 async function load(force=false){if(force){loading=null;knowledge=new Map();}return loading||(loading=Promise.all([fetch('/study-catalog.json?v=292').then(r=>{if(!r.ok)throw Error('Chưa tải được danh mục học.');return r.json();}),fetch('/api/knowledge',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Chưa tải được tiến độ đọc.');return r.json();}),KPractice.refresh()]).then(([c,k])=>{catalog=c;knowledge=new Map(k.entries.map(x=>[x.id,x.value]));return c;}).catch(err=>{loading=null;throw err;}));}
 function noticeHtml(){return notice?`<p id="full-plan-feedback" role="${notice.error?'alert':'status'}" class="fp-plan-feedback">${e(notice.text)}</p>`:'';}
 function syncBuildButtons(){document.querySelectorAll('[data-full-plan-build]').forEach(b=>{b.disabled=busy;});}
 function announce(text,error=false){notice={text,error};const host=document.getElementById('hub-content');if(!host)return;let node=host.querySelector('#full-plan-feedback');if(!node){node=document.createElement('p');node.id='full-plan-feedback';node.className='fp-plan-feedback';host.insertBefore(node,host.firstChild);}node.setAttribute('role',error?'alert':'status');node.textContent=text;syncBuildButtons();}
 function allocationChanges(previous,next){
  const keys=d=>['cards','reading','writing'].flatMap(kind=>(d?.[kind]||[]).map(id=>[kind+':'+id,d.date]));
  const oldAssignments=new Map((previous.days||[]).flatMap(keys));let moved=0,overdue=0;
  for(const [id,date]of next.days.flatMap(keys)){const before=oldAssignments.get(id);if(before&&before!==date){moved++;if(before<next.start)overdue++;}}
  const signature=d=>JSON.stringify(['cards','reading','writing'].map(k=>[...(d?.[k]||[])].sort()).concat([d?.listening||0,d?.news||0]));
  const priorDays=new Map((previous.days||[]).map(d=>[d.date,d]));const changedDays=next.days.filter(d=>signature(d)!==signature(priorDays.get(d.date))).length;
  return{moved,overdue,changedDays};
 }
 function allocationMessage(previous,next){const change=allocationChanges(previous,next);const dates=`Từ ${next.start} đến ${next.curriculum.finish}. Ngày thi ${next.exam} giữ nguyên.`;
  if(!change.changedDays)return 'Đã kiểm tra tiến độ mới nhất. Không có nội dung cần đổi ngày; lịch hiện tại đã khớp. '+dates;
  return `Đã phân bổ lại: ${change.moved} thẻ/bài đổi ngày${change.overdue?`, gồm ${change.overdue} mục từ các ngày bỏ dở`:''}; ${change.changedDays} ngày trong lịch còn lại thay đổi nội dung. ${dates}`;
 }
 function cardCost(c){return c.studyKind==='grammar'?(c.label==='Điền giới từ'?5:12):2+Math.max(0,(c.variants?.length||1)-1)*.3;}
 // Preserve input order and balance estimated minutes, with a lighter seventh day.
 function distribute(items,days,cost,add,from=0,to=days.length,reviewBalance=true){let total=items.reduce((n,x)=>n+cost(x),0),used=0,index=from;const capacities=days.slice(from,to).map((d,i)=>(reviewBalance?((from+i+1)%7===0?.75:1)*Math.max(.2,1-Math.max(0,d.reviewMinutes-35)/360):1)),capacity=capacities.reduce((a,b)=>a+b,0);let boundary=(capacities[0]||1)/capacity*total;
  for(const item of items){if(index<to-1&&used+cost(item)/2>boundary){index++;boundary+=capacities[index-from]/capacity*total;}add(days[index],item,cost(item));used+=cost(item);}
 }
 const ACADEMIC_LABEL_RX=/academic|học thuật/i;
 const ACADEMIC_TERM_RX=/\b(sovereign|bilateral|multilateral|tariff|macroeconomic|monetary|fiscal|liquidity|bondholder|shareholder|equity|dividend|arbitrage|prudential|jurisdiction|statutory|fiduciary|collateral|insolvency|bankruptcy|subpoena|indictment|litigation|plaintiff|defendant|moratorium|securitization|amortization|underwriting|actuarial|epidemiological|pathogen|carcinogenic|cardiovascular|neurological|geopolitical|hegemony|referendum|bipartisan|filibuster|bureaucratic|technocratic|oligopoly|monopoly|cartel|subsidiary|conglomerate|procurement|consortium|depreciation|revaluation|devaluation|stagflation|deflation|hyperinflation)\b/i;
 const LATINATE_SUFFIX_RX=/\b\w+(?:ization|isation|ification|ological|ocratic|metry|graphy|escence|itious|acious|aneous|ential|uarial|atory)\b/ig;
 const NEWS_ENTITY_RX=/(?:^|[\s\-\(\/\'\"])(?:January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|China|Chinese|America|American|US|U\.S\.|UK|U\.K\.|Britain|British|Europe|European|EU|Japan|Japanese|Korea|Korean|Vietnam|Vietnamese|Hanoi|Saigon|Ho Chi Minh|Thailand|Thai|Philippines|Philippine|Indonesia|Indonesian|Malaysia|Malaysian|Singapore|Singaporean|India|Indian|Russia|Russian|Ukraine|Ukrainian|Israel|Israeli|Gaza|Iran|Iranian|France|French|Germany|German|Italy|Italian|Spain|Spanish|Canada|Canadian|Australia|Australian|Brazil|Brazilian|Mexico|Mexican|Taiwan|Taiwanese|Hong Kong|Beijing|Shanghai|Tokyo|Seoul|London|Paris|Washington|New York|California|Texas|London|Brussels|Moscow|Sydney|Melbourne|ASEAN|NATO|UN|WHO|IMF|WTO|OECD|Fed|ECB|OPEC|FBI|CIA|NASA|FIFA|UEFA|NBA|NFL|Olympics|Covid|COVID|SARS|Brexit|Trump|Biden|Putin|Xi|Musk)\b/;
 const BRAND_PROPER_RX=/\b(?:Apple|Google|Meta|Amazon|Microsoft|Nvidia|Tesla|Samsung|Huawei|TikTok|YouTube|Facebook|Instagram|Netflix|Spotify|Uber|Grab|Airbnb|Boeing|Airbus|Toyota|Honda|Ford|VinFast|Vingroup|Vietjet|FPT|Shopee|Lazada|Alibaba|Tencent|ByteDance|OpenAI|ChatGPT|SpaceX|Starbucks|McDonald|Nike|Adidas|Disney|Sony|Nintendo|Intel|AMD|TSMC|Goldman|JPMorgan|BlackRock|Visa|Mastercard|PayPal|Bitcoin|Ethereum)\b/;
 const STOPWORDS_SET=new Set(['a','an','the','to','of','in','on','at','for','with','by','from','into','onto','about','over','under','through','between','among','against','during','without','before','after','above','below','up','down','out','off','as','than','and','or','but','nor','so','yet','be','is','are','was','were','been','being','have','has','had','do','does','did','make','take','get','give','go','come','put','set','keep','let','one','ones','someone','something','somebody','oneself','your','their','his','her','its','our','my','this','that','these','those','it','them','him']);
 const RESCUED_CURATED_IDS=new Set(["gdn400-0002", "gdn400-0207", "gdn400-0307", "gdn400-0368", "gdn400-0458", "gdn400-0887", "gdn400-0916", "vcx-1e4da8cc403fdf63d1", "vcx-3707260a1460848ce2", "vcx-3870cfd6737934d65d", "vcx-468055131602b79dba", "vcx-6abfca729d02f4b240", "vcx-6bb4f9b014d89c8562", "vcx-78eb6b239788f9ef26", "vcx-80e98566551d734952", "vcx-826aea9e1310bad297", "vcx-8757a486f459d99122", "vcx-940fb69c286e6aee61", "vcx-954cb5b8ac772e5dda", "vcx-ab248c0e293d3e5452", "vcx-b2e5a91010a8c0749e", "vcx-ca721a0e6b3d09b029", "vcx-d576442d22be05a75a", "vne1000-0023", "vne1000-0162", "vne1000-0522", "vne1000-0736", "vne1000-1841", "vne300-0201", "vne300-0557", "vne400-0039", "vne400-0111", "vne400-0700", "vne400-0705", "vne400-0799", "vne400-0859", "vne500-0006", "vne500-0141", "vne500-0159", "vne500-0181", "vne500-0385", "vne500-0412", "vne500-0472", "vne500-0909", "vne500-1307", "vne500-1349", "vne500-1419", "vne500-1422", "vne500-1448", "vne700-0515", "vne700-0528", "vne700-0783", "vne700-0792", "vne700-0799", "vnew10-0222", "vnew10-1618", "vnew10-1994", "vnew11-1125", "vnew11-1179", "vnew11-1730", "vnew11-1737", "vnew12-1113", "vnew13-0103", "vnew13-0456", "vnew13-1082", "vnew13-1427", "vnew13-2234", "vnew14-0287", "vnew14-0592", "vnew14-0925", "vnew14-1307", "vnew14-2554", "vnew15-0668", "vnew15-1680", "vnew15-1949", "vnew15-2248", "vnew15-2343", "vnew16-0174", "vnew16-0743", "vnew16-0747", "vnew16-1176", "vnew16-1382", "vnew16-1721", "vnew17-0207", "vnew17-1771", "vnew17-2671", "vnew18-0567", "vnew18-1158", "vnew19-1617", "vnew19-1632", "vnew19-2268", "vnew19-2468", "vnew20-0551", "vnew6-0046", "vnew6-0245", "vnew6-0977", "vnew6-1364", "vnew6-1374", "vnew6-1446", "vnew7-0142", "vnew7-0934", "vnew7-1473", "vnew8-1364", "vnew8-1492", "vnew9-0480", "vnew9-0689", "vnew9-1406"]);
 const SAFE_UPPER_SET=new Set(['I','AI','IT','EV','TV','HR','PR','VR','AR','PC','ID','OK','PhD','IELTS']);
 const IELTS_CORE_VERB_RX=/^(?:curb|tackle|address|mitigate|alleviate|exacerbate|aggravate|bolster|foster|boost|undermine|erode|overhaul|streamline|revamp|reshape|redefine|bridge|narrow|widen|close|spark|trigger|fuel|drive|spur|curtail|halt|stem|reverse|accelerate|hinder|hamper|impede|stifle|deter|discourage|incentivize|encourage|promote|prioritize|safeguard|preserve|protect|sustain|maintain|restore|revive|revitalize|embrace|adopt|implement|enforce|tighten|loosen|ease|lift|impose|levy|allocate|divert|channel|harness|leverage|capitalize|navigate|grapple|cope|deal|contend|confront|combat|counter|offset|compensate|outweigh|surpass|exceed|underscore|highlight|reflect|mirror|signal|herald|pave|lay|strike|take|play|pose|raise|gain|lose|keep|fall|stand|pay|bring|carry|come|cut|draw|give|hold|make|put|run|set|turn|break|build|create|generate|yield|exert|wield|inflict|suffer|endure|undergo|witness|experience|face|meet|fulfill|satisfy|reconcile|balance|weigh|assess|evaluate|scrutinize|scrutinise|monitor|regulate|oversee|ensure|guarantee|secure|enhance|strengthen|reinforce|deepen|broaden|expand|extend|amplify|magnify|intensify|escalate|diminish|reduce|minimize|minimise|maximize|maximise|optimize|optimise|eliminate|eradicate|abolish|ban|prohibit|restrict|limit|cap|slash|trim|shrink|swell|surge|soar|plunge|plummet|stagnate|thrive|flourish|prosper|falter|crumble|collapse|deteriorate|degrade|deplete|exhaust|drain|strain|stretch|overwhelm|burden|cripple|paralyze|disrupt|destabilize|jeopardize|endanger|threaten|compromise|tarnish|damage|harm|hurt|impair|weaken|dilute|corrode|distort|skew|bias|manipulate|exploit|abuse|misuse|neglect|overlook|ignore|dismiss|disregard|reject|resist|oppose|challenge|question|contest|dispute|condemn|criticize|criticise|denounce|praise|applaud|commend|endorse|back|support|champion|advocate|push|press|urge|compel|force|prompt|persuade|convince|enable|empower|equip|prepare|adapt|adjust|tailor|customize|align|integrate|embed|incorporate|merge|blend|combine|connect|link|tie|associate|attribute|ascribe|trace|stem|derive|emerge|arise|originate|result|lead|contribute|translate|culminate|persist|prevail|dominate|pervade|permeate|penetrate|infiltrate|spread|proliferate|multiply|accumulate|mount|pile|snowball|ripple|spill|trickle|shift|pivot|transition|evolve|transform|convert|switch|gravitate|lean|tilt|swing|fluctuate|stabilize|normalize|standardize|modernize|digitize|automate|outsource|centralize|decentralize)\b/i;
 const IELTS_ADJ_PREP_RX=/\b(?:prone|susceptible|vulnerable|immune|resistant|sensitive|blind|indifferent|hostile|averse|open|receptive|conducive|detrimental|harmful|beneficial|vital|crucial|essential|critical|key|central|pivotal|instrumental|integral|indispensable|tantamount|akin|comparable|equivalent|superior|inferior|preferable|adjacent|subject|liable|accountable|responsible|answerable|bound|committed|dedicated|devoted|geared|tailored|suited|adept|skilled|proficient|fluent|versed|familiar|acquainted|aligned|consistent|compatible|incompatible|inconsistent|at odds|rife|fraught|laden|steeped|rooted|grounded|obsessed|preoccupied|disillusioned|dissatisfied|discontent|fed up|weary|wary|skeptical|sceptical|cautious|mindful|conscious|aware|oblivious|ignorant|devoid|bereft|short|scarce|abundant|rich|poor|heavy|light|dependent|reliant|contingent|conditional|based|built|founded|centered|centred|focused|focussed|hinged|intent|bent|keen|eager|reluctant|hesitant|unwilling|unable|capable|incapable|worthy|unworthy|deserving|indicative|reflective|representative|symbolic|symptomatic|emblematic|reminiscent|characteristic|typical|unique|peculiar|specific|exclusive|common|universal|inherent|intrinsic|extrinsic|external|internal)\s+(?:to|with|for|of|in|on|at|by|about|from)\b/i;
 const IELTS_DISCOURSE_PREP_RX=/^(?:in the wake of|in the face of|in the midst of|in the aftermath of|in the absence of|in the presence of|in the context of|in the realm of|in the field of|in the era of|in the age of|in the name of|in the interest of|in favor of|in favour of|in lieu of|in spite of|in light of|in terms of|in response to|in contrast to|in addition to|in pursuit of|in search of|in need of|in danger of|in risk of|at the expense of|at the cost of|at the heart of|at the core of|at the forefront of|at the mercy of|at the hands of|at odds with|on the verge of|on the brink of|on the basis of|on the grounds of|on the back of|on the rise|on the decline|for the sake of|by means of|by virtue of|with respect to|with regard to|with a view to|as a result of|as a consequence of|as a means of|as opposed to|coupled with|combined with|alongside|amid|amidst|regardless of|irrespective of|prior to|subsequent to|contrary to|owing to|due to|thanks to|apart from|aside from|far from|free from|short of|out of|beyond the|within the|across the|throughout the)\b/i;
 const IELTS_NOUN_PREP_RX=/\b(?:lack|shortage|scarcity|dearth|abundance|surplus|influx|outflow|wave|surge|spike|drop|decline|fall|rise|growth|boom|shift|transition|move|push|drive|demand|appetite|thirst|quest|pursuit|search|struggle|battle|fight|clash|conflict|tension|friction|divide|gap|disparity|inequality|imbalance|mismatch|disconnect|trade-off|balance|blend|mix|fusion|combination|interplay|synergy|link|connection|correlation|relationship|reliance|dependence|addiction|exposure|vulnerability|susceptibility|resistance|immunity|resilience|access|barrier|obstacle|hurdle|impediment|bottleneck|constraint|limitation|drawback|downside|pitfall|risk|threat|danger|hazard|menace|challenge|dilemma|paradox|irony|burden|toll|strain|pressure|stress|impact|effect|influence|consequence|ramification|repercussion|implication|fallout|aftermath|legacy|benefit|advantage|merit|upside|reward|payoff|incentive|catalyst|driver|engine|pillar|cornerstone|backbone|bedrock|foundation|hallmark|benchmark|milestone|turning point|tipping point|watershed|sense|feeling|perception|awareness|understanding|appreciation|recognition|acceptance|tolerance|empathy|solidarity|trust|faith|confidence|skepticism|scepticism|distrust|cynicism|apathy|fatigue|burnout|anxiety|fear|concern|worry|outcry|backlash|pushback|criticism|scrutiny|debate|controversy|consensus|support|backing|commitment|dedication|willingness|reluctance|ability|capacity|capability|potential|prospect|opportunity|chance|likelihood|probability|rate|pace|scale|scope|extent|degree|level|standard|quality|cost|price|value)\s+(?:of|for|to|in|on|with|between|among|against|toward|towards|over|about|from)\b/i;
 const IELTS_DOMAIN_RXS=[
  /\b(?:health|medical|mental|stress|burnout|well-?being|diet|nutrition|obesity|disease|illness|hospital|clinic|patient|therapy|sleep|fatigue|sanitation|hygiene|longevity|aging|ageing|elderly|fitness|addiction)\b/i,
  /\b(?:workplace|worker|employee|employer|career|job|labor|labour|wage|salary|income|poverty|wealth|economic|economy|market|business|corporate|company|startup|industry|consumer|spending|inflation|tax|budget|funding|investment|financial|affordability|cost|price|productivity|automation|remote|commute|freelance|unemployment|retire|pension)\b/i,
  /\b(?:education|school|student|teacher|university|college|academic|curriculum|learning|literacy|skill|training|tuition|scholarship|child|children|youth|teen|adolescent|parent|parenting|family|generation|peer|mentor|graduation|exam|degree)\b/i,
  /\b(?:environment|climate|carbon|emission|pollution|waste|plastic|recycling|renewable|solar|energy|green|sustainable|sustainability|ecosystem|wildlife|forest|water|drought|flood|urban|city|cities|housing|transport|traffic|congestion|infrastructure|rural|commuter|neighborhood|neighbourhood|public space|transit)\b/i,
  /\b(?:digital|online|internet|social media|algorithm|data|privacy|cyber|ai|artificial intelligence|tech|technology|screen|smartphone|platform|content|news|journalism|misinformation|disinformation|advertising|marketing|influencer|streaming|virtual|surveillance|automation|robot)\b/i,
  /\b(?:government|policy|regulation|law|legal|legislation|public|civic|citizen|community|social|society|inequality|equity|justice|crime|safety|security|welfare|healthcare|subsidy|reform|governance|institution|institutional|accountability|transparency|corruption|rights|freedom|democracy|global|international|migration|immigrant|diversity|inclusion|gender|minority|charity|volunteer)\b/i,
  /\b(?:culture|cultural|tradition|traditional|heritage|identity|language|bilingual|tourism|tourist|travel|hospitality|art|music|film|literature|museum|festival|cuisine|food|lifestyle|leisure|hobby|sport|sports|relationship|marriage|spousal|friendship|loneliness|isolation|happiness|satisfaction|work-life|balance|consumerism|materialism)\b/i
 ];
 const IELTS_IDIOM_SET_RX=/\b(?:second nature|comfort zone|silver lining|double-edged sword|vicious cycle|virtuous cycle|domino effect|ripple effect|snowball effect|tip of the iceberg|wake-up call|game-?changer|turning point|breaking point|blind spot|gray area|grey area|fine line|common ground|middle ground|level playing field|uphill battle|steep learning curve|rat race|daily grind|burn the midnight oil|make ends meet|cut corners|go the extra mile|think outside the box|step out of|take for granted|in the long run|in the short run|at the end of the day|first and foremost|pros and cons|ups and downs|ins and outs|trial and error|hit and miss|give and take|peace of mind|quality of life|standard of living|cost of living|sense of belonging|sense of purpose|sense of community|sense of identity|sense of security|sense of achievement|work-life balance|peer pressure|social mobility|generation gap|digital divide|brain drain|glass ceiling|safety net|red tape|status quo|rule of thumb|food for thought|breath of fresh air|blessing in disguise|mixed blessing|catch-22|trade-off)\b/i;
 const IELTS_ADV_MOD_RX=/\b(?:increasingly|heavily|widely|deeply|sharply|steadily|rapidly|gradually|severely|dramatically|significantly|substantially|disproportionately|fundamentally|inherently|intrinsically|mutually|socially|economically|financially|environmentally|culturally|emotionally|mentally|physically|digitally|globally|locally|publicly|privately|legally|ethically|morally|actively|passively|readily|easily|barely|merely|solely|largely|mostly|mainly|chiefly|primarily|predominantly|overwhelmingly|excessively|overly|unduly|unfairly|unevenly|poorly|badly|highly|strongly|firmly|strictly|tightly|closely|broadly|fully|wholly|entirely|completely|totally|utterly|virtually|practically|arguably|seemingly|apparently|ostensibly|allegedly|reportedly|potentially|possibly|inevitably|ultimately|eventually|consistently|constantly|continually|persistently|chronically|routinely|regularly|frequently|rarely|seldom)\b/i;
 const IELTS_VERSATILE_ADJ_RX=/\b(?:long-term|short-term|far-reaching|deep-rooted|deep-seated|well-established|widespread|growing|mounting|rising|escalating|pressing|urgent|acute|chronic|persistent|pervasive|ubiquitous|unprecedented|unparalleled|unintended|unforeseen|inevitable|irreversible|unsustainable|sustainable|viable|feasible|practical|pragmatic|cost-effective|affordable|accessible|inclusive|equitable|fair|unfair|biased|transparent|accountable|reliable|credible|trustworthy|authentic|genuine|meaningful|tangible|measurable|lasting|durable|enduring|temporary|fleeting|fragile|precarious|volatile|turbulent|stagnant|sluggish|robust|resilient|thriving|vibrant|dynamic|innovative|cutting-edge|outdated|obsolete|inadequate|insufficient|deficient|flawed|broken|dysfunctional|counterproductive|detrimental|harmful|adverse|negative|positive|beneficial|constructive|destructive|disruptive|transformative|pivotal|crucial|vital|essential|critical|indispensable|paramount|overriding|compelling|persuasive|convincing|controversial|contentious|divisive|polarizing|polarized|sensitive|delicate|complex|nuanced|multifaceted|intricate|daunting|formidable|overwhelming|grueling|demanding|time-consuming|labor-intensive|high-stakes|double-edged|eye-opening|thought-provoking|much-needed|long-overdue|hard-won|well-intentioned|short-sighted|myopic|narrow-minded|open-minded|forward-looking|proactive|reactive|preventive|preventative|systemic|structural|institutional|societal|generational|cultural|universal|global|mainstream|grassroots|everyday|day-to-day|real-world|hands-on|first-hand|face-to-face|one-on-one|person-to-person|word-of-mouth)\b/i;
 const isNewsCard=x=>/^(vne|gdn)/i.test(String(x?.id||''))||(Array.isArray(x?.variants)&&x.variants.some(v=>/^(vnexpress|guardian)/i.test(String(v?.source||''))));
 const isVcxCard=x=>/^vcx-/i.test(String(x?.id||''));
 function isExcludedNewsEntity(x){
  if(x?.studyKind==='grammar')return false;
  const term=String(x?.term||'').trim(),news=isNewsCard(x);
  if(NEWS_ENTITY_RX.test(term)){
   if(!news&&/^(?:[a-z\s\-]+)?(?:English|GDP|NGO|CEO|SME)(?:[a-z\s\-]+)?$/.test(term))return false;
   return true;
  }
  if(BRAND_PROPER_RX.test(term))return true;
  if(news){
   const ws=term.split(/\s+/);
   for(let i=1;i<ws.length;i++){
    const clean=ws[i].replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g,'');
    if(clean.length>=2&&clean[0]>='A'&&clean[0]<='Z'&&!SAFE_UPPER_SET.has(clean))return true;
   }
  }
  return false;
 }
 function contentWordCount(term){return String(term||'').split(/\s+/).map(w=>w.replace(/[^a-zA-Z-]/g,'').toLowerCase()).filter(w=>w.length>=2&&!STOPWORDS_SET.has(w)).length;}
 function avgWordLen(term){const ws=String(term||'').split(/\s+/).map(w=>w.replace(/[^a-zA-Z]/g,'')).filter(Boolean);return ws.length?ws.reduce((s,w)=>s+w.length,0)/ws.length:0;}
 function isPhrasalCard(x){
  const lbl=String(x?.label||'').toLowerCase(),cat=String(x?.learningCategory||'').toLowerCase();
  const topics=(x?.topics||[]).map(t=>String(t||'').toLowerCase());
  return lbl.includes('phrasal')||cat.includes('phrasal')||topics.some(t=>t==='phrasal'||t.includes('phrasal'));
 }
 function isReusableCoreFrame(term){
  return IELTS_CORE_VERB_RX.test(term)||IELTS_ADJ_PREP_RX.test(term)||IELTS_DISCOURSE_PREP_RX.test(term)||IELTS_NOUN_PREP_RX.test(term);
 }
 function isMultiTopicTransferable(x,term){
  if(Array.isArray(x?.topics)&&x.topics.length>=2)return true;
  let hits=0;
  for(const rx of IELTS_DOMAIN_RXS){if(rx.test(term)){hits++;if(hits>=2)return true;}}
  return false;
 }
 const NEAR_DUPLICATE_HIDDEN_IDS=new Set(["006bd8ea268164","0179b0c6b3d3ad","0289f4f5e3445c","04cfa542f8846e","09280d3ac615bf","09980caec432d1","0c4034bc490552","0d28af945c6af0","0f1a7c5670c93c","0fad31663907d6","0fb78124927350","11053482e8edf2","15771cbc90dda5","162e563024cf6e","18450393ab1a28","1a3e5b7b032f8f","1a46833143f775","1af488b39610aa","1c37a56c1ca5df","1eaed1509b9296","21e4d595eb38ee","236d3880116462","259e7e105e1019","25bd410ea68912","271bdf960694a1","27a76386dd3488","2a6b53ff9185de","2c02e980b85098","2ebfb8e5d4522f","2f9ed5190abb01","3033795df0e195","3092a5a03d6ebc","321b5b3f00c53c","33125d8a2e814b","33bcd964ad3737","3474084b092f39","386ef6054626c7","38aa039736f34b","392f722094c9dc","3d2f6ac68e950e","3f1d1a78250cfe","41cbe7725648b1","43632a9320f97d","43b02adf8e87ec","4498ffd79b93fe","451cd5044c8649","45ec8b11b392ba","45f8697151994a","466e51e8ac00a2","48c7766743bc53","4b29b319034c8d","4c12f5fa5002ec","4d1c59a3dfbef6","4dfa5e3371037e","4ea1afabfb7696","4f5ea509ae4c2c","521bbcc266c4e2","52994d5ab83677","53463729d8212e","53d7778550461f","546391eb67b847","55089175e58261","555b65bcb7ac4f","57816cdf20dd31","58d49752996367","5a8222ad5d3218","5a8b1cb3577f4f","5c5a8e4af1f723","5f7be40a081fa6","5ff4c354c64240","602a077533bd2e","60d8428910b4b1","62d225cd28740e","633023d93a6ead","64ac755231ba6d","65686364058e4b","6736805b469771","6979e481ba976b","6b09e21e946811","6bc86ab1da17d4","6c438281f1d959","711ece9879c748","724b276a9db48f","746660f58ffb26","74840710dc8c31","75ad1fb6ca5e09","790cb153313f46","7a800274160517","7c118c846e47cf","81f4a8ddc6ed3a","82a9d5b544e259","8461922ec74cf6","86e97362688143","86f8484d06c009","87774245defed8","8a7bfee018df5f","8c82d11a489b2e","9393773dd75152","93af8d994c4916","94dc0f86e855b8","9839f023352450","9bb92b2533bacb","9c8629eee9d5d9","9d8674f439c75d","9fe807d7489496","a1bc37bdf7a134","a1df4e2176ffda","a1f1555c3125fe","a475abff9695ce","a547659ebc73b6","a93ac1ccd011d7","aa10afccec8bbf","ab58fdd0cc5fc8","ab85ee95ed300f","abfbffd61c0b16","acb18a67647cce","affcc85b11f54e","b093a91be19ec7","b134e8306c95ef","b16c1ef7715605","b20a6cf2d43dbf","b3ac96fd27be1b","b40452dee91439","b45e38e137eb49","b48b605218c9a9","b496e5542a5b7f","b4e20ed6dbb648","b4ee89d85f525a","b6aa9612c46d4f","b77bf0f7786770","b90cd524fa542c","b9472b0024ee8d","b9bd7b37be5c79","ba58af0e86f5da","bd293736d0c68f","bf4d2ca695f2de","c06b2f6e1a73f5","c07f539de281a3","ca10aed4a42cc1","cdbe7fc10f71aa","cf7e3049f20997","d0733730324962","d1783d6acd47f4","d499d6ff5a45aa","d6a69c0eaf54f4","d74344a89e46ea","d785ad2a9ce485","d9628c300b1e7c","dc25e811a30dd8","dee4bf95498ab9","dfa4819bd4fd3c","e04e5374ac758e","e10877c63ccd44","e193382cad7c62","e25c46da1517b9","e2872ce1b28568","e3c0612ef1264d","e3d86f6bfd5e8e","e42d14abfe6619","e438659864eb8a","e5862dfc8313db","e65872dd650e67","e77aea19cd4e22","eb3c9f3e0ea33d","eb8575fc2b5fbf","ec301a3721bace","ec8fcef0a4863a","efd3c05fde4eb8","f0c8ede32c1e70","f14a2c9cfd1df4","f1defa6fc2e29c","f2fa752b42ef7c","f311bdec7497af","f7d51e884763a1","f7de387a8a719a","f879c0cb118a1b","f8ab3523a9d4a9","f9469b7f8a50fe","fb53efeafbb83b","fe3f129f14c07c","ff261111_23718edbdcdca1c5","ff261111_3635b4c6d347b414","ff261111_45e285133b891bc3","ff261111_56a9867df18679b3","ff261111_591b56c8853fa151","ff261111_6fbcb066e52b6e34","ff261111_7f95f92cf381810c","ff261111_8e4f748e19c6c14f","gdn400-0013","gdn400-0022","gdn400-0136","gdn400-0208","gdn400-0220","gdn400-0257","gdn400-0271","gdn400-0316","gdn400-0339","gdn400-0373","gdn400-0386","gdn400-0458","gdn400-0523","gdn400-0603","gdn400-0694","gdn400-0708","gdn400-0781","gdn400-0793","gdn400-0868","gdn400-0877","vcx-06d981d85e4f932b20","vcx-2142246e7514ea7bdf","vcx-255e4b9fc8a4a5fc08","vcx-2f54f1db558e023cbb","vcx-33f7e8ded991d3e33b","vcx-432d77b327fe496d1a","vcx-458b054ae9f824617e","vcx-46e9de6375e615a494","vcx-543726e4a5f4580e00","vcx-551dcf406d4a883f4f","vcx-6441c223de528922c6","vcx-6792ac1b76a255fc45","vcx-6d84696ab69e05241f","vcx-6d8ad32e96e7ca8ddf","vcx-704d251bb9ae112b9c","vcx-716a0a8602c85b69b2","vcx-821d6cdbdfab36c8a7","vcx-85e59aa1b7e75d3e9a","vcx-889b9cdea5e7992dac","vcx-92ca7a73cec32b1a8b","vcx-96e303388f2fcf4bf7","vcx-a84c5e75dc9dd221cf","vcx-b21d6d71156f7cee4b","vcx-b24ab9d3b27e39b76a","vcx-ca5f3592a3b7e6f4ae","vcx-cf242cced127a986c8","vcx-e0c6e468ce9fa397ab","vcx-e2fd1869ea5755b533","vcx-ee12bebb578520487d","vne1000-0006","vne1000-0009","vne1000-0053","vne1000-0061","vne1000-0081","vne1000-0087","vne1000-0088","vne1000-0128","vne1000-0236","vne1000-0243","vne1000-0263","vne1000-0280","vne1000-0321","vne1000-0339","vne1000-0404","vne1000-0409","vne1000-0415","vne1000-0417","vne1000-0425","vne1000-0447","vne1000-0472","vne1000-0474","vne1000-0476","vne1000-0477","vne1000-0478","vne1000-0482","vne1000-0484","vne1000-0490","vne1000-0556","vne1000-0607","vne1000-0720","vne1000-0780","vne1000-0910","vne1000-1066","vne1000-1078","vne1000-1081","vne1000-1124","vne1000-1178","vne1000-1205","vne1000-1237","vne1000-1402","vne1000-1404","vne1000-1406","vne1000-1414","vne1000-1584","vne1000-1624","vne1000-1642","vne1000-1643","vne1000-1646","vne1000-1650","vne1000-1652","vne1000-1654","vne1000-1695","vne1000-1702","vne1000-1878","vne1000-1879","vne1000-1881","vne1000-1882","vne1000-1899","vne1000-1941","vne1000-2044","vne1000-2045","vne1000-2075","vne1000-2105","vne1000-2106","vne1000-2124","vne1000-2127","vne1000-2130","vne1000-2134","vne1000-2190","vne1000-2218","vne1000-2265","vne1000-2277","vne1000-2369","vne1000-2373","vne1000-2379","vne1000-2387","vne1000-2389","vne1000-2390","vne1000-2391","vne300-0003","vne300-0065","vne300-0136","vne300-0138","vne300-0168","vne300-0178","vne300-0240","vne300-0359","vne300-0369","vne300-0370","vne300-0515","vne300-0558","vne300-0559","vne300-0605","vne300-0752","vne300-0781","vne300-0871","vne300-0910","vne300-0930","vne300-0933","vne400-0003","vne400-0017","vne400-0024","vne400-0040","vne400-0045","vne400-0076","vne400-0077","vne400-0081","vne400-0093","vne400-0158","vne400-0185","vne400-0195","vne400-0232","vne400-0276","vne400-0368","vne400-0391","vne400-0458","vne400-0461","vne400-0466","vne400-0478","vne400-0480","vne400-0491","vne400-0515","vne400-0524","vne400-0599","vne400-0673","vne400-0698","vne400-0741","vne400-0744","vne400-0745","vne400-0844","vne400-0893","vne400-0953","vne400-0954","vne500-0006","vne500-0029","vne500-0055","vne500-0115","vne500-0124","vne500-0203","vne500-0205","vne500-0292","vne500-0461","vne500-0474","vne500-0642","vne500-0645","vne500-0647","vne500-0700","vne500-0715","vne500-0743","vne500-0941","vne500-0946","vne500-1016","vne500-1090","vne500-1098","vne500-1208","vne500-1240","vne500-1242","vne500-1306","vne500-1339","vne500-1434","vne500-1493","vne700-0037","vne700-0116","vne700-0145","vne700-0188","vne700-0189","vne700-0191","vne700-0231","vne700-0253","vne700-0272","vne700-0382","vne700-0391","vne700-0399","vne700-0416","vne700-0432","vne700-0458","vne700-0518","vne700-0533","vne700-0568","vne700-0622","vne700-0623","vne700-0634","vne700-0763","vne700-0812","vne700-0833","vne700-0843","vne700-0904","vne700-0937","vne700-0943","vne700-0971","vne700-0997","vne700-1001","vne700-1010","vne700-1070","vne700-1081","vne700-1108","vne700-1171","vne700-1173","vne700-1180","vne700-1188","vne700-1197","vne700-1275","vne700-1333","vne700-1398","vne700-1442","vne700-1466","vnew10-0029","vnew10-0173","vnew10-0241","vnew10-0251","vnew10-0253","vnew10-0268","vnew10-0289","vnew10-0358","vnew10-0359","vnew10-0374","vnew10-0381","vnew10-0394","vnew10-0415","vnew10-0454","vnew10-0486","vnew10-0503","vnew10-0524","vnew10-0525","vnew10-0553","vnew10-0723","vnew10-0800","vnew10-0829","vnew10-0881","vnew10-0885","vnew10-0887","vnew10-0919","vnew10-0926","vnew10-1004","vnew10-1007","vnew10-1015","vnew10-1018","vnew10-1047","vnew10-1063","vnew10-1081","vnew10-1163","vnew10-1177","vnew10-1192","vnew10-1221","vnew10-1226","vnew10-1273","vnew10-1309","vnew10-1354","vnew10-1382","vnew10-1425","vnew10-1441","vnew10-1547","vnew10-1575","vnew10-1588","vnew10-1596","vnew10-1607","vnew10-1618","vnew10-1624","vnew10-1639","vnew10-1654","vnew10-1678","vnew10-1680","vnew10-1686","vnew10-1699","vnew10-1700","vnew10-1704","vnew10-1784","vnew10-1796","vnew10-1852","vnew10-1858","vnew10-1882","vnew10-1985","vnew10-1987","vnew11-0158","vnew11-0190","vnew11-0206","vnew11-0291","vnew11-0367","vnew11-0369","vnew11-0383","vnew11-0396","vnew11-0406","vnew11-0413","vnew11-0454","vnew11-0476","vnew11-0519","vnew11-0520","vnew11-0542","vnew11-0547","vnew11-0581","vnew11-0597","vnew11-0600","vnew11-0612","vnew11-0637","vnew11-0654","vnew11-0684","vnew11-0697","vnew11-0708","vnew11-0732","vnew11-0748","vnew11-0756","vnew11-0802","vnew11-0858","vnew11-0899","vnew11-0923","vnew11-0964","vnew11-0979","vnew11-1010","vnew11-1022","vnew11-1029","vnew11-1062","vnew11-1063","vnew11-1146","vnew11-1150","vnew11-1177","vnew11-1186","vnew11-1187","vnew11-1203","vnew11-1214","vnew11-1221","vnew11-1321","vnew11-1582","vnew11-1583","vnew11-1601","vnew11-1618","vnew11-1669","vnew11-1677","vnew11-1709","vnew11-1719","vnew11-1726","vnew11-1772","vnew11-1869","vnew11-1884","vnew11-1893","vnew11-1907","vnew11-1925","vnew11-1998","vnew11-2019","vnew12-0003","vnew12-0053","vnew12-0064","vnew12-0091","vnew12-0096","vnew12-0099","vnew12-0119","vnew12-0121","vnew12-0162","vnew12-0199","vnew12-0208","vnew12-0214","vnew12-0251","vnew12-0255","vnew12-0267","vnew12-0277","vnew12-0279","vnew12-0293","vnew12-0303","vnew12-0307","vnew12-0338","vnew12-0348","vnew12-0355","vnew12-0359","vnew12-0375","vnew12-0386","vnew12-0419","vnew12-0426","vnew12-0459","vnew12-0476","vnew12-0486","vnew12-0491","vnew12-0503","vnew12-0504","vnew12-0510","vnew12-0557","vnew12-0563","vnew12-0568","vnew12-0574","vnew12-0575","vnew12-0580","vnew12-0584","vnew12-0591","vnew12-0613","vnew12-0633","vnew12-0652","vnew12-0660","vnew12-0672","vnew12-0771","vnew12-0807","vnew12-0810","vnew12-0814","vnew12-0817","vnew12-0833","vnew12-0889","vnew12-0902","vnew12-0947","vnew12-0986","vnew12-1011","vnew12-1017","vnew12-1060","vnew12-1110","vnew12-1111","vnew12-1155","vnew12-1201","vnew12-1215","vnew12-1316","vnew12-1371","vnew12-1377","vnew12-1380","vnew12-1419","vnew12-1425","vnew12-1437","vnew12-1574","vnew12-1596","vnew12-1612","vnew12-1670","vnew12-1672","vnew12-1689","vnew12-1730","vnew12-1745","vnew12-1849","vnew12-1854","vnew12-1868","vnew12-1888","vnew12-1898","vnew12-1929","vnew12-1944","vnew12-1960","vnew13-0068","vnew13-0079","vnew13-0122","vnew13-0178","vnew13-0200","vnew13-0297","vnew13-0309","vnew13-0340","vnew13-0352","vnew13-0407","vnew13-0455","vnew13-0462","vnew13-0497","vnew13-0538","vnew13-0598","vnew13-0702","vnew13-0774","vnew13-0793","vnew13-0869","vnew13-0887","vnew13-0888","vnew13-0891","vnew13-0905","vnew13-0919","vnew13-0938","vnew13-0962","vnew13-0969","vnew13-1002","vnew13-1003","vnew13-1022","vnew13-1169","vnew13-1171","vnew13-1207","vnew13-1216","vnew13-1247","vnew13-1316","vnew13-1514","vnew13-1548","vnew13-1552","vnew13-1616","vnew13-1718","vnew13-1742","vnew13-1874","vnew13-2017","vnew13-2062","vnew13-2071","vnew13-2121","vnew13-2128","vnew13-2151","vnew13-2171","vnew13-2381","vnew13-2399","vnew13-2471","vnew13-2484","vnew13-2517","vnew13-2523","vnew13-2535","vnew13-2578","vnew13-2587","vnew13-2620","vnew14-0028","vnew14-0039","vnew14-0054","vnew14-0220","vnew14-0394","vnew14-0403","vnew14-0442","vnew14-0457","vnew14-0472","vnew14-0484","vnew14-0536","vnew14-0606","vnew14-0671","vnew14-0678","vnew14-0705","vnew14-0725","vnew14-0749","vnew14-0753","vnew14-0783","vnew14-0809","vnew14-0815","vnew14-0823","vnew14-0866","vnew14-0955","vnew14-1033","vnew14-1040","vnew14-1057","vnew14-1205","vnew14-1246","vnew14-1281","vnew14-1314","vnew14-1562","vnew14-1642","vnew14-1664","vnew14-1697","vnew14-1708","vnew14-1818","vnew14-1988","vnew14-2040","vnew14-2134","vnew14-2201","vnew14-2324","vnew14-2327","vnew14-2363","vnew14-2378","vnew14-2451","vnew15-0084","vnew15-0276","vnew15-0280","vnew15-0366","vnew15-0386","vnew15-0387","vnew15-0591","vnew15-0630","vnew15-0719","vnew15-0778","vnew15-0856","vnew15-0905","vnew15-0996","vnew15-1013","vnew15-1059","vnew15-1074","vnew15-1139","vnew15-1146","vnew15-1194","vnew15-1212","vnew15-1235","vnew15-1265","vnew15-1298","vnew15-1398","vnew15-1435","vnew15-1557","vnew15-1570","vnew15-1574","vnew15-1603","vnew15-1640","vnew15-1671","vnew15-1762","vnew15-1840","vnew15-1873","vnew15-1941","vnew15-2018","vnew15-2083","vnew15-2094","vnew15-2208","vnew15-2243","vnew15-2297","vnew15-2419","vnew15-2427","vnew15-2519","vnew16-0012","vnew16-0027","vnew16-0046","vnew16-0048","vnew16-0087","vnew16-0224","vnew16-0276","vnew16-0325","vnew16-0683","vnew16-0752","vnew16-0767","vnew16-0852","vnew16-0976","vnew16-1136","vnew16-1173","vnew16-1206","vnew16-1211","vnew16-1259","vnew16-1300","vnew16-1309","vnew16-1370","vnew16-1467","vnew16-1507","vnew16-1564","vnew16-1624","vnew16-1629","vnew16-1691","vnew16-1856","vnew16-1862","vnew16-1877","vnew16-1906","vnew16-1951","vnew16-1986","vnew16-2021","vnew16-2027","vnew16-2171","vnew16-2176","vnew16-2181","vnew16-2351","vnew16-2360","vnew16-2363","vnew16-2375","vnew16-2381","vnew16-2631","vnew16-2835","vnew16-2871","vnew16-2905","vnew16-2947","vnew16-2989","vnew16-3005","vnew16-3026","vnew16-3139","vnew16-3219","vnew16-3227","vnew16-3237","vnew16-3239","vnew16-3358","vnew17-0025","vnew17-0105","vnew17-0231","vnew17-0261","vnew17-0276","vnew17-0312","vnew17-0380","vnew17-0435","vnew17-0460","vnew17-0528","vnew17-0633","vnew17-0645","vnew17-0675","vnew17-0693","vnew17-0780","vnew17-0812","vnew17-0818","vnew17-0834","vnew17-0966","vnew17-1134","vnew17-1197","vnew17-1203","vnew17-1242","vnew17-1257","vnew17-1276","vnew17-1309","vnew17-1389","vnew17-1454","vnew17-1588","vnew17-1619","vnew17-1714","vnew17-1717","vnew17-1801","vnew17-1849","vnew17-1885","vnew17-1944","vnew17-1959","vnew17-1984","vnew17-2016","vnew17-2031","vnew17-2109","vnew17-2124","vnew17-2166","vnew17-2169","vnew17-2190","vnew17-2220","vnew17-2239","vnew17-2349","vnew17-2411","vnew17-2426","vnew17-2459","vnew17-2511","vnew17-2546","vnew17-2574","vnew17-2636","vnew17-2668","vnew17-2722","vnew17-2755","vnew17-2756","vnew17-2827","vnew17-2868","vnew17-2955","vnew17-3072","vnew17-3112","vnew17-3156","vnew17-3273","vnew17-3291","vnew17-3342","vnew17-3354","vnew17-3428","vnew17-3437","vnew17-3520","vnew17-3537","vnew17-3545","vnew17-3571","vnew18-0103","vnew18-0105","vnew18-0198","vnew18-0216","vnew18-0219","vnew18-0297","vnew18-0381","vnew18-0468","vnew18-0473","vnew18-0528","vnew18-0569","vnew18-0594","vnew18-0600","vnew18-0693","vnew18-0709","vnew18-0850","vnew18-0894","vnew18-0973","vnew18-1090","vnew18-1102","vnew18-1200","vnew18-1224","vnew18-1284","vnew18-1299","vnew18-1307","vnew18-1317","vnew18-1318","vnew18-1323","vnew18-1444","vnew18-1572","vnew18-1647","vnew18-1788","vnew18-1971","vnew18-1983","vnew18-2025","vnew18-2034","vnew18-2043","vnew18-2113","vnew18-2163","vnew18-2229","vnew18-2265","vnew18-2295","vnew18-2301","vnew18-2325","vnew18-2328","vnew18-2362","vnew18-2395","vnew18-2424","vnew18-2478","vnew18-2527","vnew18-2548","vnew18-2608","vnew18-2610","vnew18-2613","vnew18-2621","vnew18-2662","vnew18-2676","vnew18-2692","vnew18-2703","vnew18-2755","vnew18-2772","vnew18-2787","vnew18-2819","vnew18-2820","vnew18-2822","vnew18-2948","vnew18-2969","vnew18-2975","vnew18-3155","vnew18-3200","vnew18-3242","vnew18-3257","vnew18-3321","vnew18-3404","vnew18-3460","vnew18-3553","vnew18-3565","vnew19-0006","vnew19-0037","vnew19-0042","vnew19-0046","vnew19-0060","vnew19-0070","vnew19-0096","vnew19-0123","vnew19-0198","vnew19-0339","vnew19-0375","vnew19-0381","vnew19-0387","vnew19-0412","vnew19-0414","vnew19-0432","vnew19-0469","vnew19-0489","vnew19-0609","vnew19-0652","vnew19-0675","vnew19-0720","vnew19-0727","vnew19-0963","vnew19-1074","vnew19-1104","vnew19-1180","vnew19-1233","vnew19-1248","vnew19-1290","vnew19-1313","vnew19-1348","vnew19-1410","vnew19-1422","vnew19-1713","vnew19-1825","vnew19-1848","vnew19-1908","vnew19-1945","vnew19-1951","vnew19-2197","vnew19-2224","vnew19-2242","vnew19-2262","vnew19-2334","vnew19-2379","vnew19-2389","vnew19-2484","vnew19-2566","vnew19-2661","vnew19-2720","vnew19-2728","vnew19-2868","vnew19-2952","vnew19-2956","vnew19-2973","vnew19-3073","vnew19-3118","vnew19-3122","vnew19-3136","vnew19-3144","vnew19-3149","vnew19-3181","vnew19-3187","vnew19-3190","vnew19-3211","vnew19-3495","vnew20-0030","vnew20-0091","vnew20-0123","vnew20-0151","vnew20-0198","vnew20-0247","vnew20-0372","vnew20-0432","vnew20-0441","vnew20-0447","vnew20-0727","vnew20-0751","vnew20-0788","vnew20-0816","vnew20-0893","vnew20-0933","vnew20-0936","vnew20-0938","vnew20-0939","vnew20-1017","vnew20-1059","vnew20-1069","vnew20-1088","vnew20-1099","vnew20-1332","vnew20-1551","vnew20-1561","vnew20-1688","vnew20-2249","vnew20-2302","vnew20-2303","vnew20-2361","vnew20-2362","vnew20-2363","vnew20-2528","vnew20-2541","vnew20-2542","vnew20-2543","vnew20-2544","vnew20-2547","vnew20-2548","vnew20-2550","vnew20-2551","vnew20-2553","vnew20-2555","vnew20-2629","vnew20-2855","vnew20-2859","vnew20-3006","vnew20-3016","vnew20-3022","vnew20-3029","vnew20-3058","vnew20-3068","vnew20-3081","vnew20-3104","vnew20-3111","vnew20-3122","vnew20-3168","vnew20-3180","vnew20-3349","vnew20-3370","vnew20-3371","vnew20-3385","vnew20-3417","vnew20-3443","vnew20-3450","vnew20-3472","vnew20-3542","vnew20-3754","vnew20-3755","vnew20-3756","vnew20-3757","vnew20-3759","vnew20-3877","vnew20-3899","vnew20-3962","vnew20-3976","vnew20-4020","vnew20-4115","vnew20-4133","vnew20-4149","vnew20-4332","vnew20-4370","vnew20-4371","vnew20-4384","vnew20-4404","vnew20-4407","vnew20-4434","vnew20-4435","vnew6-0001","vnew6-0012","vnew6-0013","vnew6-0065","vnew6-0066","vnew6-0075","vnew6-0080","vnew6-0103","vnew6-0116","vnew6-0125","vnew6-0141","vnew6-0151","vnew6-0194","vnew6-0244","vnew6-0298","vnew6-0304","vnew6-0314","vnew6-0320","vnew6-0410","vnew6-0439","vnew6-0468","vnew6-0483","vnew6-0490","vnew6-0498","vnew6-0525","vnew6-0535","vnew6-0582","vnew6-0591","vnew6-0618","vnew6-0631","vnew6-0635","vnew6-0653","vnew6-0671","vnew6-0682","vnew6-0709","vnew6-0729","vnew6-0741","vnew6-0744","vnew6-0747","vnew6-0773","vnew6-0801","vnew6-0802","vnew6-0888","vnew6-0891","vnew6-0959","vnew6-0966","vnew6-0981","vnew6-0984","vnew6-0988","vnew6-1003","vnew6-1010","vnew6-1024","vnew6-1034","vnew6-1047","vnew6-1061","vnew6-1064","vnew6-1066","vnew6-1069","vnew6-1101","vnew6-1111","vnew6-1112","vnew6-1143","vnew6-1145","vnew6-1148","vnew6-1163","vnew6-1181","vnew6-1233","vnew6-1239","vnew6-1244","vnew6-1246","vnew6-1259","vnew6-1280","vnew6-1309","vnew6-1312","vnew6-1355","vnew6-1378","vnew6-1409","vnew6-1410","vnew6-1441","vnew6-1451","vnew6-1452","vnew6-1457","vnew6-1461","vnew6-1464","vnew6-1472","vnew6-1481","vnew6-1502","vnew6-1509","vnew6-1539","vnew6-1548","vnew7-0026","vnew7-0079","vnew7-0106","vnew7-0110","vnew7-0114","vnew7-0148","vnew7-0169","vnew7-0204","vnew7-0206","vnew7-0271","vnew7-0461","vnew7-0479","vnew7-0566","vnew7-0683","vnew7-0698","vnew7-0702","vnew7-0821","vnew7-0885","vnew7-0886","vnew7-0896","vnew7-0927","vnew7-1010","vnew7-1043","vnew7-1076","vnew7-1080","vnew7-1221","vnew7-1255","vnew7-1264","vnew7-1281","vnew7-1287","vnew7-1293","vnew7-1337","vnew7-1402","vnew7-1414","vnew7-1476","vnew7-1512","vnew8-0117","vnew8-0161","vnew8-0177","vnew8-0215","vnew8-0289","vnew8-0317","vnew8-0344","vnew8-0359","vnew8-0366","vnew8-0368","vnew8-0444","vnew8-0595","vnew8-0618","vnew8-0627","vnew8-0631","vnew8-0636","vnew8-0655","vnew8-0775","vnew8-0815","vnew8-1072","vnew8-1192","vnew8-1235","vnew8-1240","vnew8-1249","vnew8-1258","vnew8-1261","vnew8-1293","vnew8-1417","vnew8-1421","vnew8-1432","vnew8-1644","vnew8-1663","vnew8-1678","vnew8-1705","vnew8-1713","vnew8-1722","vnew8-1729","vnew9-0016","vnew9-0033","vnew9-0036","vnew9-0056","vnew9-0098","vnew9-0099","vnew9-0117","vnew9-0136","vnew9-0177","vnew9-0255","vnew9-0328","vnew9-0383","vnew9-0399","vnew9-0426","vnew9-0449","vnew9-0498","vnew9-0574","vnew9-0619","vnew9-0631","vnew9-0638","vnew9-0640","vnew9-0660","vnew9-0662","vnew9-0681","vnew9-0692","vnew9-0735","vnew9-0743","vnew9-0777","vnew9-0790","vnew9-0967","vnew9-0974","vnew9-0987","vnew9-1001","vnew9-1024","vnew9-1026","vnew9-1032","vnew9-1101","vnew9-1121","vnew9-1161","vnew9-1234","vnew9-1291","vnew9-1337","vnew9-1404","vnew9-1423","vnew9-1450","vnew9-1465","vnew9-1466","vnew9-1508","vnew9-1531","vnew9-1644","vnew9-1648","vnew9-1676","vnew9-1707","vnew9-1709","vnew9-1720","vnew9-1725","vnew9-1798","vnew9-1816","vnew9-1834","vnew9-1853","vnew9-1864","vnew9-1914","vnew9-1922","vnew9-1928","vnew9-1947","vnew9-1949","vnew9-2028","vnew9-2062","vnew9-2065","vnew9-2068"]);
 /* NICHE_LONG_FILTER_START */
 const NICHE_LONG_TAIL_RX=/\b(maestro|baton|artisanal|bespoke|vernacular|photoaging|wafer|hyperscale|blood-brain|stray-management|sobriety|filtration|riverbeds?|enclosures?|livestock|excise|spousal|gastronomy|culinary|statutes?|stipends?|meritocratic|propaganda|hangouts?|checkpoints?|pumping|curricula|cruise|promoters?|folk theater|archaic|nuanced flavor|diaspora|audible equipment|high-fibre|torrential showers|microplastics?|cardioprotective|hepatoprotective|hepatic|metabolic|amino acids|swampland|fervor|mothballed|stubble|streetscape|slaughter|semiconductor|photovoltaic|aquaculture|hydroponic|cryptocurrency|blockchain|metaverse|telemedicine|immunotherapy|oncology|cardiology|dermatology|pediatric|orthopedic|gynecology|pathology|radiology|anesthesia|forensic|ballistic|artillery|infantry|maritime|nautical|fuselage|tarmac|locomotive|tramway|viaduct|culvert|embankment|seawall|breakwater|dredging|siltation|salinization|watershed|estuary|mangrove|permafrost|tundra|archipelago|atoll|fjord|caldera|magma|tectonic|seismic|epicenter|aftershock|tillage|threshing|smelting|petrochemical|metallurgical|couture|catwalk|atelier|patisserie|bistro|sommelier|barista|mixologist|condiment|marinade|distillation|brewery|winery|vineyard|orchard|apiary|poultry|swine|bovine|equine|canine|feline|avian|reptilian|amphibian|horticultural|foliage|mycelium|fungal|microbial|chromosomal|endocrine|synaptic|psychotropic|analgesic|antifungal|extradition|gerrymandering|filibustering|arraignment|acquittal|embezzlement|extortion|racketeering|espionage|sabotage|insurgency|mercenary|armistice|reparations|mercantilist|keynesian|monetarist|receivership|foreclosure|subprime|hedging|cartelization|nearshoring|containerization|surcharge|crowdfunding|remittance|neobank|insurtech|proptech|edtech|agritech|biotech|cleantech|deeptech|medtech|regtech|lidar|sonar|orbital|exoplanet|astrophysics|ransomware|phishing|spyware|doomscrolling|vlogger|podcaster|cosplay|cinematography|choreography|orchestration|philharmonic|cabaret|vaudeville|burlesque|avant-garde|baroque|rococo|neoclassical|brutalist|victorian|edwardian|antebellum|paleolithic|neolithic|paleontological|ethnographic|sociolinguistic|philological|epistemological|ontological|phenomenological|deontological|epicurean|hedonistic|ascetic|monastic|ecclesiastical|liturgical|theological|sectarian|heretical|blasphemous|sacrilegious|esoteric|occult|shamanic|animistic|totemic|elegiac|pastoral|satirical|parodic|macabre|cyberpunk|steampunk)\b/i;
 function isNicheLongNewsCard(term,words,cw,awl,isPhrasal,isIdiom){
  if(isPhrasal)return words>=5;
  if(isIdiom)return words>=7;
  if(words>=5&&cw>=4)return true;
  if(words>=4&&cw>=4&&(awl>=7.0||term.includes('-')))return true;
  if(words>=4&&cw>=3&&awl>=8.6)return true;
  if(words>=4&&NICHE_LONG_TAIL_RX.test(term))return true;
  return false;
 }
 /* NICHE_LONG_FILTER_END */
 function classifyVocabTier(x){
  if(x?.vocabularyMixHidden)return 0;
  if(x?.dupHidden||NEAR_DUPLICATE_HIDDEN_IDS.has(x?.id))return 0;
  if(x?.curatedRewrite===true)return 2;
  if(x?.sourceTopics?.['climb-writing']?.includes('climb-writing'))return 2;
  if(RESCUED_CURATED_IDS.has(x?.id))return 2;
  if(isExcludedNewsEntity(x))return 0;
  const lbl=String(x?.label||''),cat=String(x?.learningCategory||''),term=String(x?.term||'').trim();
  const ll=(lbl+' '+cat).toLowerCase(),news=isNewsCard(x),vcx=isVcxCard(x),cw=contentWordCount(term),awl=avgWordLen(term);
  const words=term.split(/\s+/).filter(Boolean).length;
  const isJargon=ACADEMIC_TERM_RX.test(term),latCnt=(term.match(LATINATE_SUFFIX_RX)||[]).length;
  const isAcadLbl=ACADEMIC_LABEL_RX.test(lbl)||ACADEMIC_LABEL_RX.test(cat);
  const isPhrasal=isPhrasalCard(x),isIdiom=ll.includes('idiom');
  if((news||vcx)&&isNicheLongNewsCard(term,words,cw,awl,isPhrasal,isIdiom))return 0;
  if(isPhrasal){if(news&&cw>=4)return 3;return 1;}
  if(!news&&!vcx&&!isJargon&&latCnt===0){if(isAcadLbl&&awl>7.6)return 3;return 2;}
  if(isIdiom&&latCnt===0&&cw<=4)return 2;
  if(!news&&!vcx)return 3;
  if(words<3)return 3;
  if(cw<=2&&!term.includes('-')&&awl<7.5&&latCnt===0&&!isJargon)return 3;
  if(isReusableCoreFrame(term))return 3;
  if(isMultiTopicTransferable(x,term))return 3;
  if(IELTS_IDIOM_SET_RX.test(term))return 3;
  if(IELTS_ADV_MOD_RX.test(term))return 3;
  if(IELTS_VERSATILE_ADJ_RX.test(term))return 4;
  return 0;
 }
 function isDictionaryOnlyCard(x){
  if(x?.studyKind==='grammar')return false;
  return classifyVocabTier(x)===0;
 }
 const mixedVocabularyArrays = new WeakMap();
 const COMMON_IDIOMS = 'make ends meet|under the weather|on the right track|see eye to eye|red tape|a drop in the ocean|wear and tear|break the bank|miss the boat|tighten your belt|behind bars|under the radar|behind closed doors|caught red-handed|the lion\'s share|a blessing in disguise|once in a blue moon|on the same page|break the ice|a rule of thumb|the tip of the iceberg|a piece of cake|the elephant in the room|out of the blue|in hot water|spill the beans|get the ball rolling|the best of both worlds|a silver lining|over the moon'.split('|');
 const COMMON_PHRASAL = new Set('bring about|phase out|phase in|roll out|scale up|crack down on|step up|carry out|point out|set out|build on|draw on|rule out|account for|resort to|factor in|spell out|lay out|back up|sum up|single out|look into|break down|put forward|set aside|cut back on|die out|wipe out|wear down|take on|hand over|opt for|bring up|weigh up|narrow down|come up with|work out|build up|fall behind|catch up with|keep up with|bounce back|look forward to|give up|pick up|put off|put on|take off|take up|get up|get along|get back|get out|get over|get through|come back|come across|come out|come in|come along|come over|go out|go on|go back|go ahead|go through|go over|go up|go down|grow up|show up|turn up|turn out|turn down|turn on|turn off|run out|run into|run across|run away|run over|look for|look at|look up|look after|look out|look around|find out|figure out|make up|make out|hold on|hold back|hang on|hang out|let down|help out|drop off|drop out|check in|check out|fill in|fill out|set up|clean up|cut down|cut off|break up|break out|bring in|take out|take back|take over|do away with|put up with|stand out|stand up|sit down|shut down|slow down|speed up|move on|move in|move out|give in|give away|give out|pay back|deal with|get away with|come down with|walk away|pass away|pass out|wake up|dress up|wear out|wind down|wrap up|wash up|throw away|talk over|think over|leave out|send out|sign up|switch off|switch on|end up|sort out|open up|try out|start out|start over|pull over|pull out|pull through|put down|set off|take apart|turn around|turn back|turn into|write down|read out|cross out|call back|call off|call for|add up|ask for|get rid of|settle down|use up|freak out|calm down|stick to|stick with|follow up|carry on|get by|get in|give back|hand in|keep on|knock out|knock down|log in|log out|mix up|pack up|pick out|plug in|point to|put back|put away|reach out|speak up|step down|straighten out|top up|wait for|watch out|work on|work through|tie up|ring up|ring back|come round|fall out|fall apart|fall back on|live on|eat out|count on|rely on|depend on'.split('|'));
 const COMMON_PHRASAL_HEADS = new Set([...COMMON_PHRASAL].map(term=>term.split(' ')[0]));
 function applyVocabularyMix(data){
  const cards=data?.cards;
  if(!Array.isArray(cards)||mixedVocabularyArrays.get(cards)===cards.length)return data;
  mixedVocabularyArrays.set(cards,cards.length);
  const normalize=value=>String(value||'').normalize('NFC').toLowerCase().replace(/[’‘]/g,"'").replace(/[^\p{L}\p{N}']+/gu,' ').trim();
  const idiomRanks=new Map(COMMON_IDIOMS.map((term,i)=>[term,i]));
  const phrasal=[],idioms=[],other=[];
  for(const card of cards){
   if(card.vocabularyMixHidden)delete card.vocabularyMixHidden;
   if(card.studyKind==='grammar'||isDictionaryOnlyCard(card))continue;
   if(isPhrasalCard(card))phrasal.push(card);
   else if(/idiom/i.test(card.label+' '+card.learningCategory))idioms.push(card);
   else other.push(card);
  }
  const activeTerms=new Set();
  const phrasalHeads=new Map();
  for(const card of phrasal){
   const term=normalize(card.term),head=term.split(' ',1)[0];
   if(!phrasalHeads.has(head))phrasalHeads.set(head,new Set());
   phrasalHeads.get(head).add(term);
  }
  function recordCoverage(term,definition){
   const normalized=normalize(term),matches=phrasalHeads.get(normalized.split(' ',1)[0]);
   if(!matches)return;
   let key;
   for(const candidate of matches){
    if(normalized!==candidate&&!normalized.startsWith(candidate+' '))continue;
    key??=normalize(definition);
    if(key)activeTerms.add(candidate+'\0'+key);
   }
  }
  for(const card of other){
   recordCoverage(card.term,card.definition);
   for(const pair of card.variants?.[0]?.collocations||[]){
    if(Array.isArray(pair))recordCoverage(pair[0],pair[1]);
   }
  }
  const score=card=>{
   const term=normalize(card.term),words=term.split(' ');
   const core=COMMON_PHRASAL.has(words.slice(0,3).join(' '))||COMMON_PHRASAL.has(words.slice(0,2).join(' '));
   const common=COMMON_PHRASAL.has(term)?110:core?84:COMMON_PHRASAL_HEADS.has(words[0])?20:0;
   return common+(card.curatedEditorial?7:0)-Math.max(0,words.length-2)*12-words.reduce((n,word)=>n+2*Math.max(0,word.length-8),0);
  };
  const tie=(a,b)=>String(a.term).localeCompare(String(b.term),'en')||String(a.id).localeCompare(String(b.id),'en');
  const phrasalScores=new Map(phrasal.map(card=>[card,score(card)]));
  const idiomScores=new Map(idioms.map(card=>[card,idiomRanks.get(normalize(card.term))??Infinity]));
  phrasal.sort((a,b)=>phrasalScores.get(b)-phrasalScores.get(a)||tie(a,b));
  idioms.sort((a,b)=>idiomScores.get(a)-idiomScores.get(b)||tie(a,b));
  const selectUnique=(group,existing=new Set())=>group.filter(card=>{
   const key=normalize(card.term)+'\0'+normalize(card.definition);
   if(existing.has(key))return false;
   existing.add(key);
   return true;
  });
  const usablePhrasal=selectUnique(phrasal,activeTerms);
  const usableIdioms=selectUnique(idioms);
  let total=other.length+usablePhrasal.length+usableIdioms.length;
  let pLimit,iLimit;
  while(true){
   pLimit=Math.min(usablePhrasal.length,Math.floor(total*15/1000));
   iLimit=Math.min(usableIdioms.length,Math.floor(total/1000));
   const next=other.length+pLimit+iLimit;
   if(next===total)break;
   total=next;
  }
  const kept=new Set([...usablePhrasal.slice(0,pLimit),...usableIdioms.slice(0,iLimit)]);
  for(const card of [...phrasal,...idioms])if(!kept.has(card))card.vocabularyMixHidden=true;
  return data;
 }
 function getCardKind(x){
  const ll=String(x?.label||'').toLowerCase(),cat=String(x?.learningCategory||'').toLowerCase();
  if(isPhrasalCard(x))return 'phrasal';
  if(ll.includes('idiom'))return 'idiom';
  if(ll.includes('giới từ'))return 'prep';
  if(ll.includes('verb collocation')||cat.includes('verb collocation'))return 'verbColloc';
  if(ll.includes('topic collocation'))return 'topicColloc';
  if(ll.includes('writing'))return 'writing';
  if(ll.includes('collocation')||cat.includes('collocation'))return 'ieltsColloc';
  if(ll.includes('speaking')||cat.includes('speaking'))return 'speaking';
  return 'core';
 }
 function interleaveVocab(items,numDays,tierMap=null){
  if(!items.length||numDays<1)return items;
  const PRIORITY_TOPICS=['phrasal','speaking-unit','speaking-','education','giáo dục','work','công việc','technology','công nghệ','health','sức khỏe','y tế','environment','môi trường','society','xã hội','culture','văn hóa','travel','du lịch','lifestyle','đời sống','family','gia đình','media','truyền thông','economy','kinh tế'];
  const getPriorityIdx=(topic)=>{const tNorm=String(topic||'').trim().toLowerCase();if(!tNorm||tNorm==='general')return -1;return PRIORITY_TOPICS.findIndex(p=>tNorm===p||tNorm.includes(p));};
  const spreadByTopic=(arr)=>{
   const byTopic=new Map();
   for(const x of arr){const t=(x.topics&&x.topics[0])||'general';if(!byTopic.has(t))byTopic.set(t,[]);byTopic.get(t).push(x);}
   const topics=[...byTopic.keys()].sort((a,b)=>{const ia=getPriorityIdx(a),ib=getPriorityIdx(b);return(ia!==-1?ia:9999)-(ib!==-1?ib:9999);});
   const queues=topics.map(t=>byTopic.get(t)),out=[];let round=0;
   while(queues.some(q=>round<q.length)){for(const q of queues)if(round<q.length)out.push(q[round]);round++;}
   return out;
  };
  const spreadBucket=(arr)=>{
   if(arr.length<=2)return arr;
   const byKind=new Map();
   for(const x of arr){const k=getCardKind(x);if(!byKind.has(k))byKind.set(k,[]);byKind.get(k).push(x);}
   const pools=[...byKind.entries()].map(([kind,list])=>({kind,items:spreadByTopic(list),idx:0,len:list.length}));
   const out=[];let lastKind=null;
   while(out.length<arr.length){
    let best=null,bestScore=Infinity,fallback=null,fallbackScore=Infinity;
    for(const p of pools){
     if(p.idx>=p.len)continue;
     const score=(p.idx+0.5)/p.len;
     if(score<fallbackScore){fallbackScore=score;fallback=p;}
     if(p.kind!==lastKind&&score<bestScore){bestScore=score;best=p;}
    }
    const chosen=best||fallback;
    out.push(chosen.items[chosen.idx++]);
    lastKind=chosen.kind;
   }
   return out;
  };
  const tiers={1:[],2:[],3:[],4:[]};
  for(const x of items){const t=tierMap&&tierMap.has(x.id)?tierMap.get(x.id):classifyVocabTier(x);if(t>0)tiers[t].push(x);}
  const t1Core=tiers[1].filter(x=>!isNewsCard(x)||String(x?.term||'').trim().split(/\s+/).length<=3);
  const t1Context=tiers[1].filter(x=>isNewsCard(x)&&String(x?.term||'').trim().split(/\s+/).length>3);
  const pvQueue=[...spreadByTopic(t1Core),...spreadByTopic(t1Context)];
  const coreQueue=spreadBucket(tiers[2]);
  const frontMixed=[];let pi=0,ci=0;
  while(pi<pvQueue.length&&ci<coreQueue.length){
   frontMixed.push(pvQueue[pi++]);
   for(let k=0;k<3&&ci<coreQueue.length;k++)frontMixed.push(coreQueue[ci++]);
  }
  while(pi<pvQueue.length)frontMixed.push(pvQueue[pi++]);
  while(ci<coreQueue.length)frontMixed.push(coreQueue[ci++]);
  return [...frontMixed,...spreadBucket(tiers[3]),...spreadBucket(tiers[4].filter(x=>!isNewsCard(x))),...spreadBucket(tiers[4].filter(x=>isNewsCard(x)))];
 }
 function build(data,state,old,c= catalog,read=knowledge,get=k=>KPractice.get(k),options={}){
  applyVocabularyMix(data);
  if(!c)throw Error('Danh mục chưa tải xong.');const duration=distance(state.today,old.exam);if(duration<1)throw Error('Deadline đã qua; cần chọn lại thời hạn.');const horizon=options.contentDays??Math.min(duration,old.curriculum?.finish?distance(state.today,old.curriculum.finish)+1:76);if(!Number.isInteger(horizon)||horizon<1||horizon>duration)throw Error('Đã qua ngày hoàn tất nội dung; các ngày còn lại dành cho tổng ôn.');
  const canonical=id=>window.KStore?.canonical?.(id)||id,seen=new Set(state.cards.map(x=>canonical(x.card_id))),unique=new Set(),tierMap=new Map();const remaining=data.cards.filter(x=>{const cid=canonical(x.id);if(seen.has(cid)||unique.has(cid))return false;if(x.studyKind!=='grammar'){const t=classifyVocabTier(x);tierMap.set(x.id,t);if(t<=0)return false;}unique.add(cid);return true;});
  const initialReview=Math.max(35,Math.ceil(dueStudyCards(data,state).reduce((n,card)=>n+(card.studyKind==='grammar'?4:.5),0)));
  const days=Array.from({length:duration},(_,i)=>({day:i+1,date:plus(state.today,i),week:Math.floor(i/7)+1,cards:[],references:[],topics:[],variants:0,reading:[],writing:[],reviewMinutes:i===0?initialReview:35,minutes:i===0?initialReview:35,listening:i<horizon?20:30,news:i<horizon&&i%7<3?10:0,reviewOnly:i>=horizon})),active=days.slice(0,horizon);
 const vocabOrdered=interleaveVocab(remaining.filter(x=>x.studyKind!=='grammar'),active.length,tierMap);
 const gramOrdered=remaining.filter(x=>x.studyKind==='grammar');
 for(const list of [vocabOrdered,gramOrdered])distribute(list,active,()=>1,(d,x,m)=>{d.cards.push(canonical(x.id));d.variants+=x.variants.length;d.minutes+=cardCost(x);},0,active.length,false);
  const articles=c.reading.filter(a=>!read.get(a.id)?.read),buckets=new Map();for(const a of articles){if(!buckets.has(a.topic))buckets.set(a.topic,[]);buckets.get(a.topic).push(a);}const ordered=[];while([...buckets.values()].some(b=>b.length))for(const b of buckets.values())if(b.length)ordered.push(b.shift());
  const readingDay=new Map();distribute(ordered,active,a=>a.minutes,(d,a,m)=>{d.reading.push(a.id);d.minutes+=m;readingDay.set(a.id,d);});
  // Existing full completion is respected; a representative exercise never marks all Writing questions complete.
  const pending=c.writing.filter(l=>!writingDone(l,get,c)),task2=pending.filter(l=>l.kind==='task2'),taskTopics=new Map();
  for(const l of task2){if(!taskTopics.has(l.topic))taskTopics.set(l.topic,[]);taskTopics.get(l.topic).push(l);}const orderedTask2=[];
  while([...taskTopics.values()].some(a=>a.length))for(const a of taskTopics.values())if(a.length)orderedTask2.push(a.shift());
  // Keep Task 2 counts even from the first content day; legacy writing balances around their real cost.
  distribute(orderedTask2,active,()=>1,(d,l)=>{d.writing.push(l.id);d.minutes+=l.modelMinutes+l.practiceMinutes;},0,active.length,false);
  for(const l of pending.filter(l=>l.kind!=='task2')){const matched=readingDay.get(l.articleId),start=l.step>=5?Math.min(21,horizon-1):l.step===4?Math.min(14,horizon-1):0;let d=matched;if(!d){const available=active.slice(start);d=available.reduce((best,x)=>x.minutes/((x.day%7===0)?.75:1)<best.minutes/((best.day%7===0)?.75:1)?x:best,available[0]);}d.writing.push(l.id);d.minutes+=l.modelMinutes+l.practiceMinutes;}
  for(const d of days){d.reviewOnly=!d.cards.length&&!d.reading.length&&!d.writing.length;d.minutes=Math.ceil(d.minutes+d.listening+d.news);}
  return{custom:true,climbWritingVersion:3,interleavedV2:true,learningUpgrade:'20261013',vocabFilterVersion:FILTER_VERSION,band:old.band,duration,learningDays:horizon,reserve:duration-horizon,start:state.today,end:plus(old.exam,-1),exam:old.exam,total:remaining.length,variants:remaining.reduce((n,c)=>n+c.variants.length,0),days,curriculum:{version:VERSION,finish:plus(state.today,horizon-1),mode:'all-models-representative-writing',readingTotal:articles.length,writingTotal:pending.length,catalogReading:c.reading.length,catalogWriting:c.writing.length,...(c.task2Version?{task2Version:c.task2Version,task2Total:task2.length,catalogTask2:c.task2Count}:{}),catalogQuestions:c.writing.reduce((n,l)=>n+l.count,0),initialCards:remaining.length,created:state.today}};
 }
 // Saved plans created before the deck was available receive a stable additive projection.
 function withClimbWriting(plan,data,state){
  if(!plan?.days?.length||plan.climbWritingVersion===5)return plan;
  const assigned=new Set(plan.days.flatMap(day=>day.cards.map(id=>studyCardKey(data,id))));
  for(const card of state?.cards||[])assigned.add(studyCardKey(data,card.card_id));
  const byDay=new Map();
  const available=plan.days.filter(day=>day.date>=(state?.today||plan.start)&&day.date<plan.exam&&!day.reviewOnly&&(!plan.curriculum?.finish||day.date<=plan.curriculum.finish));
  if(!available.length)return plan;
  const additions=[];
  for(const card of data.cards){
   const eligible=card.curatedEditorial===true||card.sourceTopics?.['curated-writing']||
    (card.curatedRewrite===true&&(plan.climbWritingVersion||0)<2)||
    (!plan.climbWritingVersion&&card.sourceTopics?.['climb-writing']?.includes('climb-writing'));
   const id=studyCardKey(data,card.id);
   if(!eligible||assigned.has(id)||isDictionaryOnlyCard(card))continue;
   assigned.add(id);
   additions.push(card);
  }
  if(!additions.length)return plan;
  additions.forEach((card,i)=>{
   const day=available[i%available.length].day;
   if(!byDay.has(day))byDay.set(day,[]);
   byDay.get(day).push(card);
  });
  const byId=new Map(data.cards.map(card=>[studyCardKey(data,card.id),card]));
  const countVariants=cards=>cards.reduce((n,c)=>n+(c?.variants?.length||0),0);
  const days=plan.days.map(day=>{
   const extra=byDay.get(day.day);
   const variants=Number.isFinite(day.variants)?day.variants:countVariants(day.cards.map(id=>byId.get(studyCardKey(data,id))));
   if(!extra)return variants===day.variants?day:{...day,variants};
   const ids=extra.map(c=>studyCardKey(data,c.id));
   return {...day,cards:[...day.cards,...ids],
    originalCards:day.originalCards||day.cards,
    variants:variants+countVariants(extra),
    ...(Number.isFinite(day.minutes)?{minutes:Math.ceil(day.minutes+extra.reduce((n,c)=>n+cardCost(c),0))}:{})};
  });
  return {...plan,climbWritingVersion:5,days,total:days.reduce((n,d)=>n+d.cards.length,0),
   variants:days.reduce((n,d)=>n+(d.variants||0),0),
   ...(plan.curriculum?{curriculum:{...plan.curriculum,initialCards:days.reduce((n,d)=>n+d.cards.length,0)}}:{})};
 }
 function resize(data,state,old,band,duration){if(!Number.isInteger(duration)||duration<1||duration>730)throw Error('Chọn từ 1 đến 730 ngày.');const exam=plus(state.today,duration),same=old?.curriculum&&old.exam===exam,defaultReserve=duration>=30?14:duration>=14?3:0,reserve=Math.min(duration-1,old?.curriculum&&Number.isInteger(old.reserve)?old.reserve:defaultReserve),contentDays=same?Math.max(1,Math.min(duration,distance(state.today,old.curriculum.finish)+1)):duration-reserve;return build(data,state,{...old,band,exam},catalog,knowledge,k=>KPractice.get(k),{contentDays});}
 const exerciseUrl=l=>l.kind==='task2'?'/writing?view=task2&task2='+encodeURIComponent(l.id):'/writing?'+new URLSearchParams({step:String(l.step),lesson:l.id,q:String(l.representative+1)}),modelsUrl=l=>l.kind==='task2'?exerciseUrl(l):'/writing?'+new URLSearchParams({step:String(l.step),lesson:l.id,view:'models'});
 function studyCardKey(data,id){
  return window.KStore?.canonical?.(data.cardAliases?.[id] || id) || data.cardAliases?.[id] || id;
 }
 function studyCardIndex(data){
  const byKey = new Map();
  for (const card of data.cards) {
   const key = studyCardKey(data,card.id);
   if (key === card.id || !byKey.has(key)) byKey.set(key,card);
  }
  return byKey;
 }
 function resolveDayCards(data,ids,byKey=studyCardIndex(data)){
  const selected = new Map();
  for (const id of ids) {
   const key = studyCardKey(data,id);
   const card = byKey.get(key);
   if (card && !selected.has(key) && !isDictionaryOnlyCard(card)) selected.set(key,card);
  }
  return [...selected.values()];
 }
 function dueStudyCards(data,state){
  const ids=new Set(state.cards.filter(row=>row.due<=state.today).map(row=>row.card_id));
  return data.cards.filter(card=>ids.delete(card.id)&&!isDictionaryOnlyCard(card));
 }
 function learnedStudyCards(data,state){
  return new Set(state.cards.map(row=>studyCardKey(data,row.card_id)));
 }
 function progress(d,state){const map=new Map(catalog.writing.map(l=>[l.id,l]));return{reading:d.reading.filter(id=>knowledge.get(id)?.read).length,writing:d.writing.filter(id=>map.has(id)&&writingDone(map.get(id),k=>KPractice.get(k))).length,listening:!!KPractice.get('saved:curriculum-listening:'+d.date)?.saved,news:!d.news||!!KPractice.get('saved:curriculum-news:'+d.date)?.saved};}
 function done(d,state,data,dayCards=resolveDayCards(data,d.cards),seen=learnedStudyCards(data,state)){
  const p=progress(d,state),manual=manualCompletions()[d.date]||{};
  const cardsDone=dayCards.every(card=>seen.has(studyCardKey(data,card.id))||manual[manualSlots[card.studyKind==='grammar'?'grammar':'vocab']]);
  return cardsDone&&(p.reading===d.reading.length||manual[manualSlots.reading])
   &&(p.writing===d.writing.length||manual[manualSlots.writing])
   &&(p.listening||manual[manualSlots.listening])&&(p.news||manual[manualSlots.news]);
 }
 function readingList(d){const map=new Map(catalog.reading.map(a=>[a.id,a]));return d.reading.map(id=>{const a=map.get(id);return a?`<p>${knowledge.get(id)?.read?'✓ ':''}<a href="knowledge.html#${encodeURIComponent(id)}">${e(a.title)}</a> · đọc Anh–Việt, tự tóm tắt và làm kiểm tra hiểu bài</p>`:'';}).join('');}
 function writingList(d){const map=new Map(catalog.writing.map(l=>[l.id,l]));return d.writing.map(id=>{const l=map.get(id);return l?.kind==='task2'?`<p class="fp-task2-lesson">${writingDone(l,k=>KPractice.get(k))?'✓ ':''}<strong>IELTS Task 2 · ${e(l.title)}</strong><br><small>Dàn ý → phân tích → 4 câu tự kiểm tra · khoảng ${l.modelMinutes+l.practiceMinutes} phút</small><br><a href="${e(modelsUrl(l))}">Học và làm bài tập</a> · <a href="/writing?step=5&amp;lesson=${e('t2-translate-'+l.id)}">Luyện dịch cả bài</a></p>`:l?`<p>${writingDone(l,k=>KPractice.get(k))?'✓ ':''}<strong>Bước ${l.step} · ${e(l.title)}</strong><br><a href="${e(modelsUrl(l))}">Đọc đủ ${l.count} mẫu</a> · <a href="${e(exerciseUrl(l))}">Tự viết phần đại diện</a></p>`:'';}).join('');}
 function savedWordCounts(data,state){const states=[...knowledge.values()].flatMap(value=>value.words||[]);return{total:states.length,due:states.filter(w=>(w.due||state.today)<=state.today).length,unavailable:false};}
 function tasks(d,data,state,dayCards=resolveDayCards(data,d.cards)){
  const p=progress(d,state),writingMap=new Map(catalog.writing.map(l=>[l.id,l])),seen=learnedStudyCards(data,state);
  const vocab=dayCards.filter(c=>c.studyKind!=='grammar').map(c=>studyCardKey(data,c.id));
  const grammar=dayCards.filter(c=>c.studyKind==='grammar').map(c=>studyCardKey(data,c.id));
  const due=dueStudyCards(data,state),dueVocab=due.some(card=>card.studyKind!=='grammar'),pendingRead=d.reading.find(id=>!knowledge.get(id)?.read),pendingWriting=d.writing.map(id=>writingMap.get(id)).find(l=>l?.kind==='task2'&&!writingDone(l,k=>KPractice.get(k)))||d.writing.map(id=>writingMap.get(id)).find(l=>l&&!writingDone(l,k=>KPractice.get(k)));
  const savedWords=savedWordCounts(data,state);const reviewHref=dueVocab?'flashcard.html?status=due&mode=learn':due.length?'grammar.html?status=due':'due.html';const article=pendingRead||d.reading[0],writing=pendingWriting||writingMap.get(d.writing[0]),modelsRead=writing&&KPractice.get(coverageKey(writing.id))?.questions?.[0]?.read;
  const manual=manualCompletions()[d.date]||{};
  return[{id:'review',name:'Ôn đến hạn',count:due.length+' thẻ cần ôn',note:'Ôn trước để giữ kiến thức đã học.',href:reviewHref,done:!due.length,cta:'Ôn ngay'},
   {id:'vocab',name:'Flashcard',count:vocab.filter(id=>seen.has(id)).length+'/'+vocab.length+' từ hôm nay',note:'Nhớ nghĩa, đối chiếu ví dụ, tự đặt câu.',href:'flashcard.html?day='+d.day+'&mode=learn',done:vocab.every(id=>seen.has(id)),cta:'Học từ vựng'},
   {id:'grammar',name:'Ngữ pháp',count:grammar.filter(id=>seen.has(id)).length+'/'+grammar.length+' mục hôm nay',note:'Đọc quy tắc rồi làm 5 câu luyện tập.',href:'grammar.html?day='+d.day,done:grammar.every(id=>seen.has(id)),cta:'Học ngữ pháp'},
   {id:'saved-words',name:'Ôn từ đã lưu',count:savedWords.due+' từ đến hạn',note:savedWords.total+' cụm đã lưu từ bài đọc. Nhớ: giãn 1–3–7–14 ngày. Quên: ôn ngày mai.',href:'knowledge.html?tab=words&filter=due&source=knowledge',done:!savedWords.unavailable&&!savedWords.due,cta:'Ôn ngay'},
   {id:'reading',name:'Reading · Khám phá',count:p.reading+'/'+d.reading.length+' bài đã đọc',note:'Đọc, tự tóm tắt và kiểm tra hiểu bài.',href:article?'knowledge.html#'+encodeURIComponent(article):'knowledge.html',done:p.reading===d.reading.length,cta:'Đọc bài tiếp theo'},
   {id:'writing',name:'Writing',count:p.writing+'/'+d.writing.length+' bài đã bao quát',note:d.writing.some(id=>writingMap.get(id)?.kind==='task2')?`${d.writing.filter(id=>writingMap.get(id)?.kind==='task2'&&writingDone(writingMap.get(id),k=>KPractice.get(k))).length}/${d.writing.filter(id=>writingMap.get(id)?.kind==='task2').length} bài IELTS Task 2 · Học phân tích và làm 4 câu tự kiểm tra. Luyện dịch có tiến độ riêng.`:'Đọc đủ mẫu, tự viết phần đại diện.',href:writing?(modelsRead?exerciseUrl(writing):modelsUrl(writing)):'writing.html',done:p.writing===d.writing.length,cta:writing?.kind==='task2'?'Học IELTS Task 2':modelsRead?'Tự viết ngay':'Mở bài Writing'},
   {id:'listening',name:'Listening',count:d.listening+' phút nghe chủ động',note:'Nghe, ghi ý chính, đối chiếu transcript.',href:'podcasts.html',done:p.listening,cta:'Nghe ngay'},
   ...(d.news?[{id:'news',name:'Đọc báo',count:d.news+' phút đọc & tóm tắt',note:'Tìm ý chính, bằng chứng và kiểm tra nguồn.',href:'news.html',done:p.news,cta:'Đọc báo ngay'}]:[])].map(task=>manual[manualSlots[task.id]]?{...task,done:true}:task);
 }
 const manualSlots={review:0,vocab:1,grammar:2,'saved-words':3,reading:4,writing:5,listening:6,news:7};
 const manualKey='kf_fp_manual_done_v1';
 function manualCompletions(){
  try{return JSON.parse(localStorage.getItem(manualKey))||{};}catch{return {};}
 }
 function hasRecordedReview(state,date){
  return [state.learningActivity,state.activity].some(rows=>rows?.some(row=>row.date===date&&row.count>0))
   || Boolean(manualCompletions()[date]?.[manualSlots.review]);
 }
 function continuationDays(plan,state){
  const end=plan.days.at(-1)?.date;
  if(!end||state.today<=end)return [];
  const activity=new Set([...(state.learningActivity||[]),...(state.activity||[])]
   .filter(row=>row.count>0).map(row=>row.date));
  const manual=manualCompletions();
  return Array.from({length:distance(end,state.today)+6},(_,i)=>{
   const date=plus(end,i+1);
   return {date,reviewed:activity.has(date)||Boolean(manual[date]?.[manualSlots.review])};
  });
 }
 function maintenanceToday(plan,data,state,expanded){
  const compact=document.body.dataset.page==='dashboard';
  const reviewed=hasRecordedReview(state, state.today);
  const due=dueStudyCards(data,state);
  const grammar=due.filter(card=>card.studyKind==='grammar').length;
  const reviewHref=due.length>grammar?'flashcard.html?status=due&mode=learn':grammar?'grammar.html?status=due':'due.html';
  const words=savedWordCounts(data,state);
  const items=[
   {id:'review',name:'Ôn đến hạn',count:due.length+' thẻ cần ôn',done:!due.length,href:reviewHref,cta:'Ôn ngay'},
   {id:'saved-words',name:'Ôn từ đã lưu',count:words.due+' từ đến hạn',done:!words.due,href:'knowledge.html?tab=words&filter=due&source=knowledge',cta:'Mở sổ từ'}
  ];
  const tag=compact?'details':'section';
  const completed=items.filter(t=>t.done).length;
  return `<${tag} id="curriculum-today" data-study-date="${e(state.today)}" class="fp-today ${compact?'fp-compact':''}" ${compact&&expanded?'open':''}>
   ${compact?'<summary class="fp-summary"><span class="fp-summary-copy"><strong>Học hôm nay</strong><span>Ôn duy trì · '+e(state.today)+'</span></span></summary>':''}
   <div class="fp-expanded"><header class="fp-hero"><div><p class="fp-eyebrow">HÔM NAY · ${e(state.today.split('-').reverse().join('/'))}</p><h1>Ôn duy trì</h1>
   <p class="fp-subtitle">Kế hoạch đã kết thúc ngày ${e(plan.days.at(-1).date.split('-').reverse().join('/'))}. Bài cũ còn thiếu nằm trong Học bù.</p>
   <div class="fp-badges"><span data-fp-completed>${completed}/${items.length} phần đã xong</span><span>${reviewed?'Đã ghi nhận lượt ôn hôm nay':'Chưa ghi nhận lượt ôn hôm nay'}</span></div></div>
   <div class="fp-hero-action"><a class="fp-start" href="${e(reviewHref)}">Ôn hôm nay</a><button type="button" class="hub-button ghost" data-open-plan>Đặt thời hạn mới</button>${compact?'<a class="fp-schedule-link" href="schedule.html">Xem toàn bộ lịch học →</a>':''}</div></header>
   <div class="fp-grid">${items.map(t=>`<article class="fp-card ${t.done?'is-done':''}" data-today-task="${t.id}"><div class="fp-card-top"><span class="fp-state">${t.done?'✓ Đã xong':'Cần hoàn thành'}</span></div><h2>${e(t.name)}</h2><p class="fp-count">${e(t.count)}</p><a class="fp-task-link" href="${e(t.href)}">${e(t.cta)} ↗</a></article>`).join('')}</div></div></${tag}>`;
 }
 function maintenanceWeeks(days,today){
  let html='';
  for(let i=0;i<days.length;i+=7){
   const week=days.slice(i,i+7);
   html+=`<details class="plan-week" ${week.some(d=>d.date===today)?'open':''}><summary>Ôn duy trì · ${e(week[0].date)} — ${e(week.at(-1).date)}</summary>${week.map(d=>{
    const status=d.date>today?'Sắp tới':d.reviewed?'Đã ghi nhận lượt ôn':'Chưa ghi nhận lượt ôn';
    return `<article class="plan-task" data-review-date="${e(d.date)}"><div><strong>${d.date===today?'Hôm nay':'Ôn duy trì'}</strong><p>${e(d.date)}</p></div><div><h3>${status}</h3>${d.date<=today?'<a href="due.html">Mở thẻ đến hạn hiện tại</a>':''}</div></article>`;
   }).join('')}</details>`;
  }
  return html;
 }
 function todayHtml(plan,data,state,expanded=false){
  if(state.today>plan.days.at(-1)?.date)return maintenanceToday(plan,data,state,expanded);
  const d=plan.days[Math.max(0,Math.min(plan.days.length-1,distance(plan.start,state.today)))],list=tasks(d,data,state),next=list.find(t=>!t.done),completed=list.filter(t=>t.done).length,date=state.today.split('-').reverse().join('/'),minutes=Math.floor(d.minutes/60)+' giờ '+d.minutes%60+' phút';
  const mark=(kind,label)=>{const saved=KPractice.get('saved:curriculum-'+kind+':'+d.date)?.saved;return `<button class="fp-check" data-curriculum-check="${kind}" data-date="${d.date}" aria-pressed="${!!saved}">${saved?'✓ Đã '+label:'Đánh dấu đã '+label}</button>`;};
  const compact=document.body.dataset.page==='dashboard',byKey=studyCardIndex(data);
  let vocabTotal=0,grammarTotal=0;
  for(const day of plan.days){
   for(const card of resolveDayCards(data,day.cards,byKey)){
    if(card.studyKind==='grammar')grammarTotal++;
    else vocabTotal++;
   }
  }
  const coverage=`<p class="fp-coverage">Phân bổ cả lịch: <strong>${vocabTotal.toLocaleString('vi-VN')} từ vựng mới + ${grammarTotal} thẻ ngữ pháp</strong> trong ${plan.learningDays} ngày nội dung. Các số trên thẻ là chỉ tiêu riêng hôm nay; thẻ đến hạn được ôn thêm, không tính là từ mới. ${d.reviewMinutes>35?'Hôm nay có nhiều thẻ đến hạn nên thời gian tổng có thể cao hơn các ngày sau.':''}</p>`;
  return `<${compact?'details':'section'} id="curriculum-today" data-study-date="${e(state.today)}" class="fp-today ${compact?'fp-compact':''}" ${compact&&expanded?'open':''} aria-labelledby="${compact?'fp-summary-title':'fp-title'}">${compact?`<summary class="fp-summary"><span class="fp-summary-icon" aria-hidden="true">▤</span><span class="fp-summary-copy"><strong id="fp-summary-title">Học hôm nay</strong><span>Ngày ${d.day} · <span data-fp-completed>${completed}/${list.length} phần đã xong</span> · ${e(list.find(t=>t.id==='vocab')?.count)}</span></span><span class="fp-summary-action">Mở bài học <span aria-hidden="true">⌄</span></span></summary>`:''}<div class="fp-expanded"><header class="fp-hero"><div><p class="fp-eyebrow">HÔM NAY · ${e(date)} <span>Ngày ${d.day}/${plan.days.length}</span></p><h1 id="fp-title">Học hôm nay.</h1><p class="fp-subtitle">Mở bài và bắt đầu ngay. Tiến độ từng phần được giữ theo tài khoản.</p><div class="fp-badges"><span><span data-fp-completed>${completed}/${list.length} phần đã xong</span></span><span>${e(minutes)} dự kiến</span><span>Deadline ${e(plan.exam.split('-').reverse().join('/'))}</span></div></div><div class="fp-hero-action"><a class="fp-start" data-return-task="${e(next?.id||'review')}" href="${e(next?.href||'due.html')}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>${next?'Bắt đầu học':'Ôn lại hôm nay'}</a><small>${next?'Bắt đầu bằng '+e(next.name):'Bạn đã hoàn thành các phần hôm nay.'}</small>${document.body.dataset.page==='dashboard'?'<a class="fp-schedule-link" href="schedule.html">Xem toàn bộ lịch học →</a>':''}</div></header>${coverage}<div class="fp-grid">${list.map((t,i)=>`<article class="fp-card ${t.done?'is-done':''}" data-today-task="${t.id}"><div class="fp-card-top"><span class="fp-index">${String(i+1).padStart(2,'0')}</span><span class="fp-state">${t.done?'✓ Đã xong':'Cần hoàn thành'}</span></div>${t.id==='saved-words'?'<p class="fp-origin">KHÁM PHÁ KIẾN THỨC</p>':''}<h2>${e(t.name)}</h2><p class="fp-count">${e(t.count)}</p><p class="fp-note">${e(t.note)}</p><a class="fp-task-link" href="${e(t.href)}">${t.done?'Xem lại':e(t.cta)} <span aria-hidden="true">↗</span></a>${t.id==='listening'?mark('listening','nghe & tự kiểm tra'):t.id==='news'?mark('news','đọc báo'):''}</article>`).join('')}</div><div class="fp-resources"><section class="fp-resource"><header><h2>Bài đọc hôm nay</h2><span>${d.reading.length} bài</span></header><div class="fp-resource-list">${readingList(d)||'<p>Hôm nay ưu tiên ôn các bài đã đọc và chữa lỗi đọc hiểu.</p>'}</div></section><section class="fp-resource"><header><h2>Writing hôm nay</h2><span>${d.writing.length} bài</span></header><div class="fp-resource-list">${writingList(d)||'<p>Ôn bài đã làm, viết bấm giờ và đối chiếu phần cần sửa.</p>'}</div></section></div></div></${compact?'details':'section'}>`;
 }
 let mountTicket=0;
 let autoUpgrading29k=false;
 function maybeAutoUpgrade29k(plan,data,state){
  const localPlan=window.KFLocalPlan;
  if(autoUpgrading29k||state?.guest||!state?.accountKey||!localPlan?.migrateVocabPlan)return false;
  if(!plan?.curriculum||plan.vocabFilterVersion===FILTER_VERSION||localPlan.get()!==plan)return false;
  if(!data?.cards||data.cards.length<10000||!state.today||plan.exam<=state.today)return false;
  if(plan.curriculum.finish<state.today)return false;

  autoUpgrading29k=true;
  void (async()=>{
   try{
    if(!catalog)await load(false);
    const latest=await KStore.refresh();
    if(latest.guest||latest.accountKey!==state.accountKey||latest.today!==state.today)return;
    if(localPlan.get()!==plan)return;

    const nextPlan=build(data,latest,plan);
    const saved=await localPlan.migrateVocabPlan(state.accountKey,plan,nextPlan);
    if(!saved)return;

    const active=KStore.get();
    if(active.guest||active.accountKey!==state.accountKey||localPlan.get()!==saved)return;
    if(current?.plan===plan){
     current={plan:saved,data,state:active};
     refreshSurface();
    }
   }catch(err){
    console.warn('[KhangFlash] Auto-upgrade 29k skipped:',err);
   }finally{
    autoUpgrading29k=false;
   }
  })();
  return true;
 }
 function mountToday(plan,data,state){applyVocabularyMix(data);maybeAutoUpgrade29k(plan,data,state);if(!plan?.curriculum)return;const root=document.getElementById('hub-content');if(!root)return;const ticket=++mountTicket,expanded=!!root.querySelector('#curriculum-today[open]');root.querySelector('#curriculum-today')?.remove();root.querySelector('#today-loading')?.remove();const show=()=>{if(ticket!==mountTicket||!root.isConnected)return;current={plan,data,state};root.insertAdjacentHTML('afterbegin',todayHtml(withClimbWriting(plan,data,state),data,state,expanded));window.fitOverview?.();};if(catalog){show();return;}root.insertAdjacentHTML('afterbegin','<p id="today-loading" role="status">Đang tải bài học hôm nay…</p>');load().then(()=>{if(ticket!==mountTicket)return;root.querySelector('#today-loading')?.remove();show();}).catch(()=>{if(ticket!==mountTicket)return;const p=root.querySelector('#today-loading');if(p)p.innerHTML='Chưa tải được bài học hôm nay. <button class="hub-button" data-today-retry>Thử lại</button>';});}
 function refreshSurface(){if(!current)return;if(document.body.dataset.page==='dashboard')mountToday(current.plan,current.data,current.state);else render(current.plan,current.data,current.state);}

 function dayActions(d,plan,data,state,dayCards,finished){if(d.date>state.today||finished)return '';const next=tasks(d,data,state,dayCards).find(t=>!['review','saved-words'].includes(t.id)&&!t.done);return `<div class="fp-day-actions"><div class="fp-day-action-buttons">${plan.exam<=state.today?'<button class="hub-button" data-open-plan>Đặt thời hạn mới</button>':`<button class="hub-button fp-day-redistribute" data-full-plan-build ${busy?'disabled':''} aria-label="Phân bổ lại phần chưa hoàn thành · Ngày ${d.day}">↻ Phân bổ lại phần chưa hoàn thành</button>`}<a class="hub-button ghost fp-day-resume" href="${e(next?.href||'due.html')}" aria-label="Tiếp tục ôn · Ngày ${d.day}">Tiếp tục ôn →</a></div><small>${plan.exam>state.today?'Phân bổ lại: chia phần chưa hoàn thành đến hạn cũ. ':''}Tiếp tục ôn: mở phần còn thiếu của ngày ${d.day}${next?' · '+e(next.name):''}.</small><p class="fp-day-action-message" role="status"></p></div>`;}
 function dayHtml(d,plan,data,state,dayCards,seen,finished){const p=progress(d,state),learned=dayCards.filter(card=>seen.has(studyCardKey(data,card.id))).length;return `<article class="plan-task" id="plan-day-${d.day}"><div><strong>Ngày ${d.day}</strong><p>${e(d.date)}</p></div><div><h3>${finished?'✓ Đã hoàn thành':d.reviewOnly?'Tổng ôn & kiểm tra':'Đọc → vận dụng → tự kiểm tra'}</h3><p>${d.minutes} phút dự kiến, gồm ${d.reviewMinutes} phút dự trù ôn; nếu ôn thực tế lâu hơn, cần cộng thêm.</p><p>${learned}/${dayCards.length} thẻ mới · ${p.reading}/${d.reading.length} bài Khám phá · ${p.writing}/${d.writing.length} bài Writing bao quát</p>${dayActions(d,plan,data,state,dayCards,finished)}<p><a href="flashcard.html?day=${d.day}">Flashcard ngày này</a> · <a href="grammar.html?day=${d.day}">Ngữ pháp ngày này</a> · <a href="due.html">Ôn đến hạn</a> · <a href="knowledge.html?tab=words&filter=due&source=knowledge">Ôn từ đã lưu</a> · <a href="history.html?tab=errors">Chữa lỗi</a></p><details><summary>Reading · ${d.reading.length} bài</summary>${readingList(d)||'<p>Ôn bài đã đọc, giải thích lại ý chính và kiểm tra phần sai.</p>'}</details><details><summary>Writing · ${d.writing.length} bài · Task 2 và luyện dịch</summary>${writingList(d)||'<p>Viết bấm giờ, đối chiếu lập luận, ngữ pháp và sửa các bài đã làm.</p>'}</details><p><a href="podcasts.html">Listening · ${d.listening} phút</a>: nghe lần đầu không nhìn transcript, ghi ý chính; nghe lại đối chiếu và nhại 2–3 phút.</p><button class="hub-button ghost" data-curriculum-check="listening" data-date="${d.date}" aria-pressed="${p.listening}">${p.listening?'✓ Đã nghe và tự kiểm tra':'Đánh dấu đã nghe và tự kiểm tra'}</button>${d.news?`<p><a href="news.html">Đọc báo · ${d.news} phút</a>: một bài, nêu ý chính, bằng chứng và kiểm tra nguồn.</p><button class="hub-button ghost" data-curriculum-check="news" data-date="${d.date}" aria-pressed="${p.news}">${p.news?'✓ Đã đọc báo':'Đánh dấu đã đọc báo'}</button>`:''}<p>Ngữ pháp: học quy tắc và hoàn thành 5 câu của bài. Dùng game ôn thẻ sai; cuối phiên tự nói 2 phút bằng cụm đã học. Cuối tuần ưu tiên chữa lỗi.</p></div></article>`;}
 function render(plan,data,state){applyVocabularyMix(data);maybeAutoUpgrade29k(plan,data,state);plan=withClimbWriting(plan,data,state);current={plan,data,state};if(plan.curriculum&&typeof activeSchedule!=='undefined')activeSchedule={plan,library:data,stats:state};if(!plan.curriculum){const host=document.querySelector('.plan-overview');if(host&&!document.getElementById('full-plan-offer'))host.insertAdjacentHTML('afterend',`<section class="plan-week" id="full-plan-offer"><h2>Bao quát toàn bộ trong 76 ngày</h2><p>Giữ deadline hiện tại; phân bổ toàn bộ flashcard chưa học, Khám phá và mọi bài Writing. Đọc đủ mẫu + tự viết đại diện; Listening và đọc báo có nhiệm vụ từng ngày.</p><button class="hub-button" data-full-plan-build ${busy?'disabled':''}>Sắp xếp toàn bộ trong 76 ngày</button><p id="full-plan-message" role="status"></p></section>`);return false;}
  const host=document.getElementById('hub-content');if(!catalog){host.innerHTML='<p role="status">Đang tải lịch bao quát và tiến độ…</p>';load().then(()=>render(plan,data,state)).catch(err=>{host.innerHTML='<p role="alert">'+e(err.message)+'</p><button class="hub-button" data-full-plan-retry>Thử tải lại</button>';});return true;}
  const active=plan.days[Math.max(0,Math.min(plan.days.length-1,distance(plan.start,state.today)))],total=plan.days.reduce((n,d)=>n+d.minutes,0),covered=plan.days.filter(d=>d.date<=plan.curriculum.finish),average=Math.ceil(covered.reduce((n,d)=>n+d.minutes,0)/covered.length),budget=KPractice.get('preferences')?.minutes||150;
  const byKey=studyCardIndex(data),seen=learnedStudyCards(data,state);
  const dayCards=new Map(plan.days.map(d=>[d,resolveDayCards(data,d.cards,byKey)]));
  const finished=new Set(plan.days.filter(d=>done(d,state,data,dayCards.get(d),seen)));
  const overdue=plan.days.filter(d=>d.date<state.today&&!finished.has(d));
  const maintenance=continuationDays(plan,state);
  const missedReviews=maintenance.filter(d=>d.date<state.today&&!d.reviewed);
  const reviewNote=missedReviews.length?`<p>${missedReviews.length} ngày ôn duy trì chưa ghi nhận lượt ôn. Thẻ còn đến hạn được gom vào <a href="due.html">Ôn đến hạn</a>.</p><ul>${missedReviews.map(d=>'<li>'+e(d.date)+'</li>').join('')}</ul>`:'';
  host.innerHTML=`${noticeHtml()}${todayHtml(plan,data,state)}<details class="fp-plan-info"><summary>Thông tin kế hoạch · Hoàn tất nội dung ${e(plan.curriculum.finish)}</summary><div class="plan-overview"><section class="plan-focus"><small>DEADLINE GIỮ NGUYÊN · ${e(plan.exam)}</small><h1>Bao quát toàn bộ.<br>${plan.learningDays} ngày nội dung.</h1><p>Hoàn tất phân bổ nội dung vào ${e(plan.curriculum.finish)} · ${plan.reserve} ngày còn lại đến deadline dành cho tổng ôn.</p><p>${plan.curriculum.initialCards} thẻ chưa học · ${plan.curriculum.readingTotal} bài Khám phá · ${plan.curriculum.writingTotal} bài Writing cần bao quát khi lập lịch${plan.curriculum.task2Version?`, gồm ${plan.curriculum.task2Total} bài IELTS Task 2`:""}.</p><p>Phạm vi thư viện: ${plan.curriculum.catalogReading} bài Khám phá, ${plan.curriculum.catalogWriting} bài Writing / ${plan.curriculum.catalogQuestions} câu/phần luyện. Task 2: học dàn ý, phân tích và hoàn thành 4 câu tự kiểm tra; luyện dịch cả bài có tiến độ riêng. Writing cũ: đọc đủ mẫu, tự viết ít nhất một phần đại diện mỗi bài; không coi là đã tự viết tất cả câu.</p>${plan.exam>state.today?`<button class="hub-button" data-full-plan-build ${busy?'disabled':''}>Sắp xếp lại ưu tiên Speaking & Writing</button> `:''}<button class="hub-button ghost" type="button" data-open-plan>Đổi band & thời hạn</button><p id="full-plan-message" role="status"></p></section><section class="plan-today"><small>HÔM NAY · ${e(state.today)}</small><h2>Khoảng ${Math.floor(average/60)} giờ ${average%60} phút/ngày</h2><p>Ước tính theo độ dài bài, đọc song ngữ, viết và đối chiếu; cần đo lại theo tốc độ thực tế. ${average>budget?'Cao hơn thời gian '+budget+' phút/ngày đang đặt. Lịch vẫn giữ đủ nội dung, không tự cắt bớt.':''}</p><p>${state.cards.filter(p=>p.due<=state.today).length} thẻ đang đến hạn. ${maintenance.length?'Hôm nay học theo lịch ôn duy trì.':`Ngày hôm nay: ${active.cards.length} thẻ · ${active.reading.length} bài đọc · ${active.writing.length} bài Writing.`} ${overdue.length} ngày trước còn nhiệm vụ chưa hoàn thành.</p><p>Ôn đến hạn và chữa lỗi trước, chia Reading/Writing thành nhiều phiên. Nếu quá tải, tăng thời gian hoặc điều chỉnh phạm vi; dồn bài không bảo đảm ghi nhớ.</p><p><a class="hub-button" href="due.html">Ôn đến hạn</a> <a class="hub-button ghost" href="history.html?tab=errors">Chữa lỗi</a></p></section></div><p>Đọc bài Khám phá cùng bài Writing tương ứng trong ngày để dùng lại nội dung. Nguồn báo/podcast cập nhật liên tục: lịch giao lượt luyện hằng ngày, không tính mọi tin/tập tương lai vào danh mục cố định. Tiến độ thẻ và ngày ôn cũ được giữ nguyên.</p></details>${overdue.length||missedReviews.length?'<details class="plan-week" id="fp-catch-up"><summary>Học bù'+(overdue.length?' · '+overdue.length+' ngày còn bài':'')+(missedReviews.length?' · '+missedReviews.length+' ngày chưa ghi nhận ôn':'')+'</summary>'+(overdue.length?'<p>'+overdue.length+' ngày còn bài trong kế hoạch. Chọn Tiếp tục ôn để mở phần còn thiếu.</p>':'')+overdue.map(d=>'<section class="fp-overdue-day"><div class="fp-overdue-label"><strong>Ngày '+d.day+'</strong><span>'+e(d.date)+'</span></div>'+dayActions(d,plan,data,state)+'</section>').join('')+reviewNote+'</details>':''}${Array.from({length:Math.ceil(plan.duration/7)},(_,i)=>{const week=plan.days.slice(i*7,(i+1)*7);return`<details class="plan-week" ><summary>Tuần ${i+1} · ${week[0].date} — ${week.at(-1).date}</summary>${week.map(d=>dayHtml(d,plan,data,state,dayCards.get(d),seen,finished.has(d))).join('')}</details>`;}).join('')}${maintenanceWeeks(maintenance,state.today)}`;return true;
 }
 async function ensureTask2(data,state,old){
  if(state.guest||!old?.curriculum||old.exam<=state.today)return old;
  await load();
  const needsTask2=Boolean(catalog.task2Version&&old.curriculum.task2Version!==catalog.task2Version);
  if(!needsTask2||old.vocabFilterVersion!==FILTER_VERSION)return old;
  if(old.curriculum.finish<state.today)return old;
  const latest=await KStore.refresh();if(latest.guest)throw Error('Đăng nhập để cập nhật lịch học.');
  const plan=build(data,latest,old);
  try{window.__KF_SAVE_LEARNING_PLAN__?.(plan);}catch{}
  const r=await fetch('/api/learning-plan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan,intent:'integrate-task2',expected_exam:old.exam})}),out=await r.json();
  if(!r.ok)throw Error(out.error||'Chưa cập nhật được lịch học.');
  const saved=out.plan||plan;KPlan.accept(saved);return saved;
 }
 async function apply(button){
  if(busy||!current)return;const {plan:previous,data}=current;busy=true;const origLabel=button?button.textContent:'';if(button){button.disabled=true;button.textContent='Đang phân bổ lại…';}announce('Đang tải tiến độ mới nhất và phân bổ lại phần chưa hoàn thành…');
  let activeData=data;const withTimeout=(p,ms)=>Promise.race([Promise.resolve(p),new Promise((_,rej)=>setTimeout(()=>rej(Error('timeout')),ms))]);try{if(!catalog)await withTimeout(load(false),8000);const state=KStore.get()||current.state;if(state&&state.guest)throw Error('Đăng nhập để lưu lịch.');const plan=build(activeData,state,previous);
  try{window.__KF_SAVE_LEARNING_PLAN__?.(plan);}catch{}KPlan.accept(plan);window.studyPlan=plan;current={plan,data:activeData};notice={text:allocationMessage(previous,plan),error:false};render(plan,activeData,state);(document.getElementById('hub-content')||document.getElementById('full-plan-feedback'))?.scrollIntoView?.({behavior:'smooth',block:'start'});}catch(err){const msg='Chưa thay đổi lịch. '+(err&&err.message?err.message:String(err));announce(msg,true);if(button&&button.isConnected){const wrap=button.closest('.fp-actions,.fp-focus,.plan-week')||button.parentElement;if(wrap){let b=wrap.querySelector('.fp-inline-alert');if(!b){b=document.createElement('div');b.className='fp-inline-alert';b.setAttribute('role','alert');b.style.cssText='margin-top:8px;padding:10px 12px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-weight:600;font-size:14px;';(button.closest('.fp-day-action-buttons')||button).insertAdjacentElement('afterend',b);}b.textContent=msg;}}document.getElementById('full-plan-feedback')?.scrollIntoView?.({block:'nearest'});}finally{if(button&&button.isConnected){button.disabled=false;if(origLabel)button.textContent=origLabel;}busy=false;syncBuildButtons();}
 }
 document.addEventListener('click',async event=>{if(event.target.closest('[data-today-retry]')){loading=null;refreshSurface();return;}const buildButton=event.target.closest('[data-full-plan-build]');if(buildButton){await apply(buildButton);return;}if(event.target.closest('[data-full-plan-retry]')){loading=null;refreshSurface();return;}const b=event.target.closest('[data-curriculum-check]');if(!b||b.disabled)return;b.disabled=true;try{const key='saved:curriculum-'+b.dataset.curriculumCheck+':'+b.dataset.date;await KPractice.value(key,{saved:!KPractice.get(key)?.saved});refreshSurface();}catch{b.textContent='Chưa lưu được · thử lại';}finally{b.disabled=false;}});
     
 function rebalancePlan(plan,data){
  if(!plan||!Array.isArray(plan.days)||!data?.cards?.length||plan.interleavedV2)return plan;
  const canonical=id=>window.KStore?.canonical?.(id)||id;
  const byId=new Map(data.cards.map(c=>[canonical(c.id),c]));
  const activeDays=plan.days.filter(d=>!d.reviewOnly&&Array.isArray(d.cards)&&d.cards.length);
  if(!activeDays.length)return plan;
  const allVocab=[],allGram=[],daySizes=activeDays.map(d=>d.cards.length);
  for(const d of activeDays){
   for(const rawId of d.cards){
    const id=canonical(rawId),c=byId.get(id);
    if(c&&c.studyKind==='grammar')allGram.push(id);
    else if(c)allVocab.push(c); else allGram.push(id);
   }
  }
  if(!allVocab.length)return plan;
  const byType={idiom:[],colloc:[],core:[]};
  for(const x of allVocab){
   const lbl=String(x.label||'').toLowerCase(),cat=String(x.learningCategory||'').toLowerCase();
   if(lbl.includes('idiom'))byType.idiom.push(x);
   else if(lbl.includes('collocation')||cat.includes('collocation'))byType.colloc.push(x);
   else byType.core.push(x);
  }
  const spread=arr=>{
   const b=new Map();
   for(const x of arr){const t=(x.topics&&x.topics[0])||'general';if(!b.has(t))b.set(t,[]);b.get(t).push(x);}
   const qs=[...b.values()],out=[];let idx=0;
   while(qs.some(q=>q.length)){const q=qs[idx%qs.length];if(q.length)out.push(q.shift());idx++;}
   return out;
  };
  const numDays=activeDays.length,buckets=Array.from({length:numDays},()=>[]);
  const deal=arr=>{for(let i=0;i<arr.length;i++)buckets[Math.floor(i*numDays/arr.length)].push(arr[i]);};
  deal(spread(byType.core));deal(spread(byType.colloc));deal(spread(byType.idiom));
  const gramBuckets=Array.from({length:numDays},()=>[]);
  for(let i=0;i<allGram.length;i++)gramBuckets[Math.floor(i*numDays/allGram.length)].push(allGram[i]);
  for(let di=0;di<numDays;di++){
   const dayArr=buckets[di],dIdiom=[],dCol=[],dCore=[];
   for(const x of dayArr){
    const lbl=String(x.label||'').toLowerCase(),cat=String(x.learningCategory||'').toLowerCase();
    if(lbl.includes('idiom'))dIdiom.push(x);
    else if(lbl.includes('collocation')||cat.includes('collocation'))dCol.push(x);
    else dCore.push(x);
   }
   const total=dayArr.length,idStep=dIdiom.length?Math.max(1,Math.floor(total/dIdiom.length)):total+1;
   let ci=0,ki=0,ii=0;const out=[];
   for(let s=0;s<total;s++){
    if(ii<dIdiom.length&&(s%idStep===Math.floor(idStep/2)||(ci>=dCore.length&&ki>=dCol.length)))out.push(canonical(dIdiom[ii++].id));
    else if(s%2===0&&ci<dCore.length)out.push(canonical(dCore[ci++].id));
    else if(ki<dCol.length)out.push(canonical(dCol[ki++].id));
    else if(ci<dCore.length)out.push(canonical(dCore[ci++].id));
    else if(ii<dIdiom.length)out.push(canonical(dIdiom[ii++].id));
   }
   activeDays[di].cards=[...out,...gramBuckets[di]];
  }
  plan.interleavedV2=true; plan.total=plan.days.reduce((n,d)=>n+(Array.isArray(d.cards)?d.cards.length:0),0);
  return plan;
 }
  window.__KF_RAW_RESIZE__ = resize;
 return{load,build,resize,rebalancePlan,ensureTask2,render,mountToday,todayHtml,tasks,studyCardKey,resolveDayCards,dueStudyCards,withClimbWriting,savedWordCounts,writingDone,coverageKey,exerciseUrl,modelsUrl,orderVocab:interleaveVocab,classifyVocabTier,isExcludedNewsEntity,isDictionaryOnlyCard,applyVocabularyMix,version:VERSION};
})();
