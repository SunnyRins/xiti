const challenges = ['读不懂题意','想不到切入点','概念或公式不清','条件转化困难','运算出错','证明写不完整','时间不够'];
let answerIndex={}, supplemental={}, paperAnswerIndex={}, answerPages={}, examPages={}, sourceRefs=new Map(), paperCache=new Map(), pendingPapers=new Set(), paperErrors=new Set();
let exam=null, orderCache=null, detailsOpen=false, sessionMode='guide';
function initLearning(){
  state.events??=[]; state.blocks??={}; state.exams??=[]; state.pref??={};
  if(!state.migrated){
    for(const [id,record] of Object.entries(state.done)){
      if(typeof record.ok==='boolean')state.events.push({id,ok:record.ok,kind:'auto',at:0});
    }
    state.migrated=true; persist();
  }
}
function keyFor(q){
  if(!q)return null;
  if(q.ans)return {answer:q.ans[0],mode:q.opts.length?'single':'text',source:'习题簿核对原卷并编写解析'};
  return supplemental[q.id]||answerIndex[q.id]||null;
}
function autoChoice(k){return k&&['single','multi'].includes(k.mode)&&/^[A-D]+$/.test(letters(k.answer||''))}
function letters(s){return String(s).normalize('NFKC').toUpperCase().replace(/[\s、，,，;；$]/g,'').split('').sort().join('')}
function recordEvent(id,kind,ok=null,extra={}){state.events.push({id,kind,ok,at:Date.now(),...extra});persist()}
function newSeed(){return crypto.getRandomValues(new Uint32Array(1))[0]||1}
function mix(items,seed){
  const copy=items.slice();
  for(let i=copy.length-1;i>0;i--){seed=(Math.imul(1664525,seed)+1013904223)>>>0;const j=Math.floor(seed/4294967296*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]]}
  return copy;
}
function baseList(){if(scope==='methods')return qb.filter(q=>routesFor(q).length);if(scope==='guided')return bank;if(scope==='answers')return qb.filter(q=>keyFor(q));return scope==='original'?qb.filter(localQ):qb}
function orderedList(){
  const ids=starMode?Object.keys(state.stars):null;
  const key=JSON.stringify([scope,filterMode,value,starMode,ids,state.pref.random,state.pref.seed]);
  if(orderCache?.key===key)return orderCache.items;
  let items=starMode?ids.map(id=>map.get(id)).filter(Boolean):baseList().filter(q=>!value||q[filterMode]===value);
  if(state.pref.random)items=mix(items,state.pref.seed||1);
  orderCache={key,items};return items;
}
function rememberFilters(){Object.assign(state.pref,{scope,filterMode,value});persist()}
function setOrder(random,again=false){
  const change=state.pref.random!==random||again;state.pref.random=random;
  if(random&&change)state.pref.seed=newSeed();
  if(change)activeId=null;orderCache=null;rememberFilters();render();
}
function orderControls(){return '<div class="order-controls"><span class="field">出题顺序</span><div class="switch">'+b('sequence','顺序练习',!state.pref.random?'on':'')+b('shuffle','随机练习',state.pref.random?'on':'')+'</div>'+(state.pref.random?b('reshuffle','重新洗牌','textbtn'):'')+'</div>'}
function mathText(str){
  const text=String(str||'');const pieces=text.split(/(\$\$[\s\S]+?\$\$|\$[^$]+?\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/g);
  return pieces.map((p,i)=>{if(!(i%2)||!window.katex)return esc(p).replace(/\n/g,'<br>');
    const big=p.startsWith('$$')||p.startsWith('\\['),latex=p.startsWith('$')?p.slice(big?2:1,big?-2:-1):p.slice(2,-2);
    return katex.renderToString(latex,{displayMode:big,throwOnError:false,trust:false,strict:'ignore',output:'htmlAndMathml'});
  }).join('');
}
function fetchPaper(pi){
  if(paperCache.has(pi)||pendingPapers.has(pi)||paperErrors.has(pi)||!paperAnswerIndex[pi])return;
  pendingPapers.add(pi);readMathJSON('paper-answers/'+pi+'.json').then(d=>{paperCache.set(pi,d)}).catch(()=>paperErrors.add(pi)).finally(()=>{pendingPapers.delete(pi);if(view==='reader'||view==='result'||view==='exam'||view==='single'||view==='practice'&&(showExp||state.done[activeId]||state.methods[activeId]?.review))render()});
}
function entryFor(pi,n){return paperCache.get(pi)?.items?.find(x=>String(x.n)===String(n))}
function citeKey(k){
  if(!k)return '';
  const u=k.url&&/^https?:\/\//.test(k.url)?'<a target="_blank" rel="noopener" href="'+esc(k.url)+'">'+esc(k.source||'答案来源')+'</a>':esc(k.source||'参考答案');
  return '<small class="provenance">'+u+'</small>';
}
function fullKey(q){
  const k=keyFor(q);if(!k)return null;
  const index=q.ref&&answerIndex[q.id], book=q.ref&&paperCache.get(q.ref.pi);
  const d=index&&book?.items[index.detailIndex];
  if(!d)return k;
  if(supplemental[q.id]){
    const different=autoChoice(k)&&letters(d.answer)!==letters(k.answer);
    return {...k,solution:different?'':d.solution};
  }
  return {...k,...d,source:book.source,url:book.url};
}
function answerPanel(q){
  let done=state.done[q.id],show=showExp||done&&!answerClosed;
  let head=showHint&&q.hint?'<div class="box"><b>思路提示</b><p>'+esc(q.hint)+'</p></div>':'';
  if(!show)return head;
  let k=fullKey(q),pi=q.ref?.pi;
  if(!q.ans&&answerIndex[q.id]&&pi!==undefined)fetchPaper(pi);
  let detail=k?.solution||'',v=k?.answer||'';
  const grade=done?.assessed==='manual'?'自评结果':typeof done?.ok==='boolean'?'判题结果':'';
  const result=grade?'<p><b>'+grade+' · '+(done.ok?'正确':'需要复练')+'</b></p>':'';
  return head+'<div class="box answerbox">'+result+'<b>参考答案</b>'+
    (v?'<div class="answertext">'+mathText(v)+'</div>':'')+
    (q.steps?q.steps.map((s,i)=>'<p><strong>'+(i+1)+'. </strong>'+esc(s)+'</p>').join(''):detail?'<details open><summary>解题过程</summary><div>'+mathText(detail)+'</div></details>':'')+
    (Number.isInteger(k?.page)&&pi!==undefined?b('answerpage:'+k.page,'查看原卷答案页'):'')+
    (!v&&!detail&&!Number.isInteger(k?.page)?'<p>'+(!k?'此题暂缺已核对的参考答案。':paperErrors.has(pi)?'答案暂未载入。':pendingPapers.has(pi)?'正在载入本卷答案…':'请查看原卷答案。')+'</p>':'')+(!k&&pi!==undefined&&paperAnswerIndex[pi]?b('openBook','按原卷题号查答案'):'')+
    (paperErrors.has(pi)?b('refetch:'+pi,'重新加载答案'):'')+citeKey(k)+(k&&(!autoChoice(k)&&!q.opts?.length)&&!done?.assessed&&typeof done?.ok!=='boolean'?'<div class="dialogActions">'+b('selfyes','对照后做对了')+b('selfno','仍需复练')+'</div>':'')+'</div>';
}
function rawInput(q){const k=keyFor(q),done=state.done[q.id],draft=state.draft[q.id]||'';
  return displayCrop(q)+(autoChoice(k)?'<div class="field">'+(k.mode==='multi'?'多选题 · 选全后提交':'单选题')+'</div><div class="options rawOptions">'+[...'ABCD'].map(c=>b('pick:'+c,c,'option '+(draft.includes(c)?'selected':''),!!done&&!done.manual)).join('')+'</div>':'<label class="field" for="draft">我的答案与思路</label><textarea id="draft" rows="2" placeholder="先写下答案，再核对原卷解析。">'+esc(draft)+'</textarea>');}
function actionFor(q){
  const k=keyFor(q),done=state.done[q.id];
  if(q.ans||autoChoice(k)){
    if(done&&!done.manual)return b('retry','重新作答');
    return b('submit',icon('check')+'提交答案','primary',!state.draft[q.id]?.trim());
  }
  if(k)return b('exp',(showExp||done&&!answerClosed)?'收起答案':'核对参考答案','primary');
  return b('record',done?'已练习':'记录本题练习','primary',!!done);
}
function grade(q){
  let answer=state.draft[q.id]||'',k=keyFor(q);if(!answer.trim()||!k)return;
  if(!q.ans&&!autoChoice(k))return;
  const matches=q.ans?q.ans.some(v=>clean(v)===clean(answer)):letters(answer)===letters(k.answer);
  if(!matches&&q.ans&&!q.opts.length){showExp=true;state.done[q.id]={review:true};persist();render();return}
  state.done[q.id]={ok:matches,assessed:'auto'};recordEvent(q.id,'auto',matches);showExp=true;render();
}
function blockControls(q){return '<details class="blockControls" '+(state.blocks[q.id]?'open':'')+'><summary>标记我的卡点'+(state.blocks[q.id]?' · '+esc(state.blocks[q.id]):'')+'</summary>'+sel('block',[['','选择卡点'],...challenges.map(s=>[s,s])],state.blocks[q.id]||'','卡点类型')+'</details>'}
function selfGrade(q,ok){state.done[q.id]={ok,assessed:'manual'};recordEvent(q.id,'self',ok);showExp=true;render()}
function responsePrompt(){
  if(sessionMode==='method')return methodPrompt();
  let q=askContext?.q,topic=q?'\n所属知识点：'+q.chapter+' / '+q.topic:'';
  let block=q&&state.blocks[q.id]?'\n我标记的卡点：'+state.blocks[q.id]:'';
  return '你是我的高中数学老师，请按中国高考的知识范围，用中文指导我。\n\n【题目与我的尝试】\n'+window.askBase+topic+block+
  '\n我的疑问：'+($('#doubt').value.trim()||'我暂时找不到切入点。')+
  '\n\n【我希望怎样学习】\n1. 先读题：核对条件、设问和图形；若文字识别遗漏公式或条件，请告诉我需要补哪部分题图。'+
  '\n2. 讲底层原理：指出决定解法的定义、定理和适用条件，说明它为什么成立，以及题目中哪个条件触发了它。'+
  '\n3. 给出背景与观察角度：说明本题在高中知识体系中的位置；如果适合，从代数、几何或图象角度解释为什么会想到这一步。'+
  '\n4. 结合我的尝试定位第一处卡点，给一个能检验我是否理解的变式问题。\n'+
  (sessionMode==='full'?'5. 给出完整推导和最终答案，再独立验算并指出易错处。':'5. 先只问我一个引导问题，等我回答后再推进；当我明确索要答案时，再给完整推导与核对。');
}
function refreshPrompt(){if($('#promptPreview'))$('#promptPreview').value=responsePrompt()}
function downloadPrompt(){
  const blob=new Blob(['\uFEFF',responsePrompt()],{type:'text/plain;charset=utf-8'}),u=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=u;a.download='高考数学提问-'+($('#askSource').textContent||'真题').replace(/[^\w\u3400-\u9fff-]/g,'').slice(0,50)+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);
}
function chapterReport(events){
  const rows=new Map();
  for(const e of events){if(typeof e.ok!=='boolean')continue;const c=map.get(e.id).chapter,r=rows.get(c)||{n:0,ok:0,ids:new Set()};r.n++;r.ok+=Number(e.ok);r.ids.add(e.id);rows.set(c,r)}
  if(!rows.size)return '';
  return '<h3>按章节看表现</h3><div class="tableScroll"><table><thead><tr><th>章节</th><th>已练题数</th><th>正确 / 已核对</th><th>正确率</th></tr></thead><tbody>'+[...rows].sort(([,a],[,b])=>a.ok/a.n-b.ok/b.n).map(([name,r])=>'<tr><td>'+esc(name)+'</td><td>'+r.ids.size+'</td><td>'+r.ok+' / '+r.n+'</td><td>'+Math.round(100*r.ok/r.n)+'%</td></tr>').join('')+'</tbody></table></div>';
}
function summary(){
  const events=state.events.filter(e=>map.has(e.id)),graded=state.events.filter(e=>typeof e.ok==='boolean'),topics=new Map(),blocks=new Map();
  for(const e of events){let q=map.get(e.id),t=q.topic;if(!topics.has(t))topics.set(t,{t,ids:new Set(),graded:0,wrong:0,help:new Set(),miss:null});const row=topics.get(t);row.ids.add(e.id);if(typeof e.ok==='boolean'){row.graded++;if(!e.ok){row.wrong++;row.miss=e.id}}if(['hint','ask'].includes(e.kind))row.help.add(e.id)}
  for(const [id,v] of Object.entries(state.blocks)){if(map.has(id)){if(!blocks.has(v))blocks.set(v,[]);blocks.get(v).push(id)}}
  const ranked=[...topics.values()].filter(d=>d.wrong||d.help.size).sort((a,b)=>b.wrong-a.wrong||b.help.size-a.help.size);
  const examHistory=state.exams.filter(e=>e.finished).slice().reverse();
  let correct=graded.filter(e=>e.ok).length,auto=graded.filter(e=>e.kind==='auto').length;
  return '<section class="panel listPanel"><div class="listhead"><h2>'+icon('grid')+'刷题总结</h2><small>保存在当前浏览器</small></div><div class="reportMetrics">'+[[new Set(graded.map(e=>e.id)).size,'已核对题目'],[graded.length?Math.round(correct/graded.length*100)+'%':'—','已核对作答正确率'],[Object.keys(state.blocks).length,'已标记卡点的题'],[examHistory.length,'次整卷训练']].map(([n,l])=>'<div><b>'+n+'</b><span>'+l+'</span></div>').join('')+'</div><p class="muted">正确率计入历次已判作答，含自动判题 '+auto+' 次、对照答案自评 '+(graded.length-auto)+' 次。重做会新增一次记录。</p><h3>优先复习的知识点</h3>'+
  (ranked.length?ranked.slice(0,12).map(d=>'<div class="paperRow"><div><b>'+esc(d.t)+'</b><small>'+d.wrong+' 次需复练 / '+d.graded+' 次已核对作答 · '+d.help.size+' 题使用提示或提问'+(d.graded<3?' · 样本较少':'')+'</small><p>'+(!d.wrong?'关掉提示，独立写出第一步，再核对思路。':d.wrong===1?'先重做这道题，再用同知识点的另一题检验。':'先重做最近一次出错的题，写出使用定理所需的条件。')+'</p></div>'+b('reviewq:'+(d.miss||[...d.help][0]),'回到原题')+'</div>').join(''):'<p class="muted">提交答案、看提示或记录卡点后，这里会列出有依据的复习方向。</p>')+
  chapterReport(events)+'<h3>我卡在哪一步</h3>'+(blocks.size?[...blocks].sort((a,b)=>b[1].length-a[1].length).map(([s,ids])=>'<div class="paperRow"><div><b>'+esc(s)+'</b><small>'+ids.length+' 道题 · '+esc(map.get(ids.at(-1)).topic)+'</small></div>'+b('reviewq:'+ids.at(-1),'回看例题')+'</div>').join(''):'<p class="muted">在单题或整卷复盘中标记具体卡点后，这里会按原因归类。</p>')+
  '<h3>整卷训练记录</h3>'+(examHistory.length?examHistory.map(e=>'<div class="paperRow"><div><b>'+esc(fileTitle(archive[e.pi].path))+'</b><small>'+new Date(e.started).toLocaleDateString('zh-CN')+' · 用时 '+duration(e.finished-e.started)+'</small></div>'+b('result:'+e.id,'查看复盘')+'</div>').join(''):'<p class="muted">交卷后可回看用时、答题情况与逐题核对结果。</p>')+'</section>';
}
