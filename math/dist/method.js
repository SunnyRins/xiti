let rubrics={},familyRubrics={};
const compiledPatterns=new Map(),texBooks=new Map();
let askGeneration=0,askContext=null;
function initTraining(){state.methods??={};state.singleSessions??=[]}
function methodMode(){return state.pref.methodMode===true}
function archiveId(q){return q?.ref?'r'+q.ref.pi+'-'+q.ref.index:null}
function routesFor(q){
  const raw=archiveId(q);
  return rubrics[q.id]||rubrics[raw]||familyRubrics[raw]||[];
}
function questionFace(q){
  if(localQ(q))return displayCrop(q);
  return '<p class="qs">'+esc(q.stem)+'</p>'+(q.opts.length?'<div class="printedOpts">'+q.opts.map((v,i)=>'<span><b>'+'ABCD'[i]+'</b> '+esc(v)+'</span>').join('')+'</div>':'');
}
function modeBar(q){
  return '<div class="trainingBar"><div class="switch" role="group" aria-label="作答方式">'+b('standardMode','标准作答',methodMode()?'':'on')+b('methodMode','教师模式',methodMode()?'on':'')+'</div>'+b('singleSetup','单题限时')+'</div>';
}
function methodTextArea(text,id='methodDraft'){
  return '<label class="field" for="'+id+'">我的方法步骤</label><textarea maxlength="4000" id="'+id+'" rows="3" placeholder="每行写一步：用什么方法，求哪个量或推出什么关系。可以省略计算。">'+esc(text||'')+'</textarea>';
}
function methodTitle(q){return routesFor(q).length?'支持自动判步骤':'参考解法对照评阅'}
function methodBody(q){
  let m=state.methods[q.id]||{};
  return questionFace(q)+'<div class="methodLead"><b>只写解题路线</b><small>'+methodTitle(q)+'</small></div>'+methodTextArea(m.text);
}
function normalizeMethod(str){
  return str.normalize('NFKC').toLowerCase().replace(/\\(?:left|right)/g,'').replace(/\\(sin|cos|tan|sqrt|frac|omega|alpha|beta|pi)/g,'$1').replace(/[−–]/g,'-').replace(/(?:×|·)/g,'*').replace(/÷/g,'/').replace(/[\s，,、：:。；;‘’“”$]/g,'');
}
function patternTest(pattern,s){
  if(!compiledPatterns.has(pattern))compiledPatterns.set(pattern,new RegExp(pattern,'iu'));
  return compiledPatterns.get(pattern).test(s);
}
function assessMethod(q,text){
  const routes=routesFor(q);
  if(!text.trim())return {status:'blank'};
  if(!routes.length)return {status:'review'};
  const pieces=text.split(/[\n;；。→⇒]+|然后|接着|再用|再由/).map(normalizeMethod).filter(Boolean);
  if(pieces.some(s=>/不用|不能用|无需用|不适用|不成立|不是用|不确定|用错|不知|不懂|不会|不需要用/.test(s)))return {status:'review'};
  let closest=null;
  for(const route of routes){
    const hits=route.map(step=>pieces.some(s=>step.match.some(p=>patternTest(p,s))));
    if(hits.every(Boolean)){
      const unverified=pieces.some(part=>/(定理|公式|取舍|求导|平方|垂直|平行|推出)/.test(part)&&!route.some(step=>step.match.some(p=>patternTest(p,part))));
      if(!unverified)return {status:'pass',steps:route.map(s=>s.label)};
      return {status:'review'};
    }
    let missing=route.filter((_,i)=>!hits[i]).map(s=>s.label);
    if(!closest||route.length-missing.length>closest.hits)closest={hits:route.length-missing.length,missing};
  }
  return {status:'incomplete',missing:closest?.missing||[]};
}
function methodFeedback(result){
  if(!result)return '';
  let body;
  switch(result.status){
    case 'pass':body='<b>PASS · 方法步骤通过</b><p>'+result.steps.map(esc).join(' → ')+'</p>';break;
    case 'incomplete':body='<b>步骤待补充</b><p>对照已收录的一条解法，还需说明：'+result.missing.map(esc).join('；')+'。</p><small>采用其他路线时，可以对照解析复核。</small>';break;
    case 'blank':body='<b>未写方法</b>';break;
    case 'aiPass':case 'aiRetry':case 'aiReview':body='<b>'+({aiPass:'PASS',aiRetry:'需完善',aiReview:'待复核'}[result.status])+' · 外部 AI 评阅</b><p>'+esc(result.reason)+'</p>';break;
    case 'selfPass':body='<b>PASS · 已对照解析自评</b>';break;
    case 'selfRetry':body='<b>自评需复练</b>';break;
    default:body='<b>待复核</b><p>请对照参考解法，检查条件、方法和所求量是否逐步对应。也可以导出方法评阅提示词，请 AI 检查另一种解法。</p>';
  }
  return '<div class="box methodFeedback">'+body+'</div>';
}
function methodReview(q,record,where){
  if(!record?.review)return '';
  const k=fullKey(q);
  if(q.ref&&answerIndex[archiveId(q)])fetchPaper(q.ref.pi);
  let explanation=q.steps?.join('\n')||k?.solution||'';
  return '<div class="box"><b>参考解法</b><p>'+mathText(explanation||(pendingPapers.has(q.ref?.pi)?'正在读取…':k?.answer||'本题可按原卷题号查阅答案册。'))+'</p>'+
    ((!explanation&&q.ref&&paperAnswerIndex[q.ref.pi])?b('openBook','查原卷答案册'):'')+
    (((explanation||k?.answer)&&record.text?.trim()&&!['selfPass','selfRetry','pass'].includes(record.result?.status))?'<div class="dialogActions">'+b(where+'Yes','步骤完整 · 自评通过')+b(where+'No','步骤仍需补充')+'</div>':'')+'</div>';
}
function methodPanel(q){
  const record=state.methods[q.id];
  return methodFeedback(record?.result)+methodReview(q,record,'method')+(record?.result&&record.text?.trim()?b('externalReview','导入 AI 评语','textbtn'):'');
}
function logMethod(q,status,how){
  recordEvent(q.id,'method',null,{methodStatus:status,judgedBy:how});
}
function checkMethod(q){
  const m=state.methods[q.id];if(!m?.text?.trim())return;
  let result=assessMethod(q,m.text);m.result=result;m.review=result.status==='review';
  if(m.judgedText!==m.text){m.judgedText=m.text;logMethod(q,result.status,'rules')}
  persist();render();
}
function sourceDetailIndex(q){return answerIndex[archiveId(q)]?.detailIndex}
async function questionTex(q){
  const idx=sourceDetailIndex(q);if(!Number.isInteger(idx))return null;
  const pi=q.ref.pi;if(!texBooks.has(pi)){
    const req=readMathJSON('prompt-tex/'+pi+'.json',typeof AbortSignal.timeout==='function'?{signal:AbortSignal.timeout(10000)}:{}).catch(()=>{texBooks.delete(pi);return null});
    texBooks.set(pi,req);
  }
  const book=await texBooks.get(pi);return book?.[idx]||null;
}
async function pagePromptTex(pi,pageNo){
  const paper=archive[pi],onPage=paper.items.map((item,index)=>({item,index})).filter(({item})=>(item.parts||[item]).some(part=>part.page===pageNo));
  if(!onPage.length)return null;
  const items=await Promise.all(onPage.map(async({item,index})=>{
    const q=map.get('r'+pi+'-'+index);const src=q&&await questionTex(q);
    return {n:item.n,src};
  }));
  const matched=items.filter(x=>x.src?.text);if(!matched.length)return null;
  const missing=items.filter(x=>!x.src?.text).map(x=>x.n);
  return {text:'以下为本页可关联题号的完整题干（含跨页部分）。\n'+matched.map(x=>'【第 '+x.n+' 题】\n'+x.src.text).join('\n\n')+(missing.length?'\n请在原图补充第 '+missing.join('、')+' 题。':''),needsImage:missing.length>0||matched.some(x=>x.src.needsImage)};
}
function promptButtons(disabled){for(const id of ['copy','downloadPrompt','send'])$('#'+id).disabled=disabled}
async function openQuestionPrompt(q,fromPage=false,solution=false,recordOverride=null){
  const token=++askGeneration,pi=fromPage?paperIndex:q.ref?.pi,p=archive[pi];
  const method=!fromPage&&(recordOverride!==null||methodMode());
  const text=fromPage?'':recordOverride??(method?state.methods[q.id]?.text:state.draft[q.id]);
  const title=fromPage?fileTitle(p.path)+' · 第 '+(page+1)+' 页':source(q);
  askContext={q:fromPage?null:q,method,source:title,methodText:text||''};
  window.askImage=fromPage?{p,parts:[{page,box:[0,0,1,1]}]}:q.ref?{p,parts:q.ref.item.parts||[q.ref.item]}:null;
  $('#askSource').textContent=title;$('#doubt').value=solution?'请给出完整解析。':method?'请评阅我的方法步骤。':'';
  sessionMode=method?'method':solution?'full':'guide';$('#promptMode').value=sessionMode;
  $('#saveImage').hidden=!window.askImage;$('#copyStatus').textContent='正在准备题干…';$('#promptPreview').value='';
  window.askBase=title;promptButtons(true);$('#ask').showModal();
  let tex;try{tex=fromPage?await pagePromptTex(pi,page):await questionTex(q)}finally{if(token===askGeneration)promptButtons(false)}
  if(token!==askGeneration||!$('#ask').open)return;
  const fallback=fromPage?'请结合所附原卷页面阅读本题。':q.stem+(q.opts?.length?'\n'+q.opts.map((s,i)=>'ABCD'[i]+'. '+s).join('\n'):'');
  const needsImage=tex?tex.needsImage:(fromPage||localQ(q));
  window.askBase=title+'\n'+(tex?.text||fallback)+(needsImage?'\n本题含图或排版信息，请结合随附题图核对。':'')+'\n原卷：'+originUrl(fromPage?p.path:q.source)+(text?'\n'+(method?'我的方法步骤：':'我的作答：')+text:'');
  $('#copyStatus').textContent=tex?(needsImage?'已载入题干公式与选项。请同时附上标出的题图。':'已载入题干源码与选项，可以直接复制提示词。'):fromPage?'整页面按原卷图片导出。':'已载入可用题干，可按需保存原图。';
  refreshPrompt();
}
function methodPrompt(){
  const tag=askContext?.q&&askContext.methodText?reviewTag(askContext.q,askContext.methodText):'';
  return '请作为中国高中数学老师，评阅下面的解题路线。\n\n'+window.askBase+'\n我的疑问：'+($('#doubt').value.trim()||'请评阅我的方法。')+
  '\n核对所有小问。允许简写、省略算术和等价的替代解法；逐步检查所用定理的条件、操作对象、所求量与推导顺序，检查多解或选根条件。步骤足以推出答案时给 PASS。只列定理名、对象弄错、关键步骤缺失或有矛盾时指出第一处具体问题。先给结论和理由，再解释相应原理和思考角度。题面缺图且无法确定时请要求补图。'+
  (tag?'\n最后另起一行输出 JSON，verdict 请填 PASS、REVISE 或 REVIEW（资料不足），reason 用一句话写明判定依据。格式为 '+JSON.stringify({tag,verdict:'判定',reason:'依据'}):'');
}
async function launchPrompt(){
  const s=responsePrompt(),url='https://chatgpt.com/?q='+encodeURIComponent(s);
  if(url.length<7200){window.open(url,'_blank','noopener');return}
  try{await navigator.clipboard.writeText(s);$('#copyStatus').textContent='长提示词已完整复制。打开 ChatGPT 后粘贴即可。';}
  catch{$('#promptPreview').closest('details').open=true;refreshPrompt();$('#promptPreview').select();$('#copyStatus').textContent='提示词较长，可复制选中的全文，或导出 TXT。';return}
  const a=document.createElement('a');a.href='https://chatgpt.com/';a.target='_blank';a.rel='noopener';a.textContent='打开 ChatGPT 并粘贴';$('#copyStatus').append(' ',a);
}

function reviewTag(q,text){
  let hash=2166136261;
  for(const c of q.id+'\n'+text.trim()){hash=Math.imul(hash^c.codePointAt(0),16777619)}
  return q.id+'-'+(hash>>>0).toString(16);
}
function reviewContext(){
  if(view==='single'){const m=currentSingle();return m&&{q:map.get(m.qid),m}}
  const q=chosen();return q&&{q,m:state.methods[q.id]};
}
function openExternalReview(){
  const c=reviewContext();if(!c?.m?.text.trim())return;
  $('#reviewJson').value='';$('#reviewMessage').textContent='粘贴 AI 按提示词返回的评语 JSON。';$('#externalReview').showModal();
}
function applyExternalReview(){
  const c=reviewContext(),s=$('#reviewJson').value.trim(),out=$('#reviewMessage');if(!c?.m?.text.trim())return;
  try{
    const start=s.indexOf('{'),end=s.lastIndexOf('}'),obj=JSON.parse(s.slice(start,end+1));
    if(obj.tag!==reviewTag(c.q,c.m.text))throw Error('这份评语与当前题目或作答版本不匹配，请重新导出评阅提示词。');
    if(!['PASS','REVISE','REVIEW'].includes(obj.verdict)||typeof obj.reason!=='string'||!obj.reason.trim())throw Error('评语需要包含 verdict 和具体的 reason。');
    const status={PASS:'aiPass',REVISE:'aiRetry',REVIEW:'aiReview'}[obj.verdict],reason=obj.reason.slice(0,3000);
    if(c.m.result?.status!==status||c.m.result?.reason!==reason){c.m.result={status,reason};logMethod(c.q,status,'external')}
    $('#externalReview').close();persist();render();
  }catch(e){out.textContent=e instanceof SyntaxError?'没有读到完整 JSON，请粘贴 AI 返回的评语。':e.message}
}
