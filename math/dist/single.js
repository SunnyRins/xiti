let timedSetupQuestion='',sessionId='';
function currentSingle(){return state.singleSessions.find(s=>s.id===sessionId)}
function runningSingle(){return state.singleSessions.find(s=>!s.finished)}
function setupSingle(q){
  const running=runningSingle();if(running){navigate('single-'+running.id);return}
  timedSetupQuestion=q.id;$('#singleTitle').textContent=source(q);
  $('#singleMethod').value=methodMode()?'method':'standard';
  $('#singleMinutes').value=state.pref.singleMinutes??5;$('#singleSeconds').value=state.pref.singleSeconds??0;
  $('#singleSeconds').setCustomValidity('');$('#singleSetupDialog').showModal();
}
function beginSingle(){
  const min=$('#singleMinutes'),sec=$('#singleSeconds');sec.setCustomValidity('');
  if(!min.reportValidity()||!sec.reportValidity())return;
  const total=Number(min.value)*60+Number(sec.value);
  if(!Number.isInteger(total)||total<=0){sec.setCustomValidity('请设置至少 1 秒。');sec.reportValidity();return}
  let s=runningSingle();if(!s){
    const time=Date.now();s={id:sheetId(),qid:timedSetupQuestion,mode:$('#singleMethod').value,started:time,deadline:time+total*1000,text:'',review:false};
    state.pref.singleMinutes=+min.value;state.pref.singleSeconds=+sec.value;state.singleSessions.push(s);persist();
  }
  $('#singleSetupDialog').close();navigate('single-'+s.id);
}
function singleStrip(){
  const s=runningSingle();if(!s||view==='single'&&sessionId===s.id)return '';
  return '<div class="examStrip"><span>单题计时中 · '+esc(source(map.get(s.qid)))+'</span>'+b('singleResume','继续单题训练')+'</div>';
}
function choiceKeys(q){
  if(q.opts?.length)return ['A','B','C','D'].slice(0,q.opts.length);
  const key=keyFor(q);return autoChoice(key)?['A','B','C','D'].concat(key.answer.includes('E')?['E']:[]):[];
}
function setSingleGrade(s,q,ok,kind){
  if(typeof s.ok==='boolean')return;
  s.ok=ok;s.gradeKind=kind;recordEvent(q.id,kind,ok,{single:s.id});
}
function finishSingle(s){
  if(!s||s.finished)return;
  const q=map.get(s.qid);s.finished=Math.min(s.deadline,Date.now());s.expired=Date.now()>=s.deadline;
  if(s.mode==='method'){
    s.result=assessMethod(q,s.text);logMethod(q,s.result.status,'timed');
  }else if(s.text.trim()){
    const k=keyFor(q);
    if(autoChoice(k))setSingleGrade(s,q,letters(s.text)===letters(k.answer),'auto');
    else if(q.ans?.some(a=>clean(a)===clean(s.text)))setSingleGrade(s,q,true,'auto');
  }
  persist();render();
}
function singleTick(){
  const s=runningSingle();if(!s)return;
  if(Date.now()>=s.deadline){finishSingle(s);return}
  const clock=$('#singleClock');if(clock&&s.id===sessionId)clock.textContent=duration(Math.ceil((s.deadline-Date.now())/1000)*1000);
}
function singleHistory(){
  const rows=state.singleSessions.filter(s=>s.finished).slice().reverse();
  if(!rows.length)return '';
  return '<section class="panel listPanel"><h2>单题限时记录</h2>'+rows.slice(0,20).map(s=>'<div class="paperRow"><div><b>'+esc(source(map.get(s.qid)))+'</b><small>'+(s.mode==='method'?'教师模式':'标准作答')+' · 用时 '+duration(s.finished-s.started)+' · '+(s.expired?'到时收卷':'主动交卷')+'</small></div>'+b('singleResult:'+s.id,'查看记录')+'</div>').join('')+'</section>';
}
function singleView(){
  const s=currentSingle();if(!s)return '<section class="panel listPanel">未找到该次训练记录。</section>';
  const q=map.get(s.qid),k=keyFor(q);let body='';
  if(!s.finished){
    const keys=choiceKeys(q);
    body=s.mode==='method'?methodTextArea(s.text,'singleInput'):keys.length?'<div class="field">'+(k?.mode==='multi'?'选择所有正确选项':'选择答案')+'</div><div class="options rawOptions">'+keys.map(c=>b('singlePick:'+c,c,'option '+(s.text.includes(c)?'selected':''))).join('')+'</div>':'<label class="field" for="singleInput">我的作答</label><textarea id="singleInput" rows="4" placeholder="写下答案或推导。">'+esc(s.text)+'</textarea>';
    body+='<div class="dialogActions">'+b('singleFinish','提交本题','primary')+'</div>';
  }else{
    const manual=s.mode==='method';
    body='<div class="box"><b>'+ (s.expired?'时间到，已收卷':'已交卷')+'</b> · 用时 '+duration(s.finished-s.started)+'<p><b>'+(manual?'我的方法':'我的作答')+'</b></p><p class="preline">'+esc(s.text||'未作答')+'</p></div>';
    if(manual){
      body+=methodFeedback(s.result)+b('singleReview',s.review?'收起参考解法':'对照参考解法')+methodReview(q,s,'singleMethod')+b('singleAsk','AI 评阅方法')+(s.text.trim()?b('externalReview','导入 AI 评语','textbtn'):'');
    }else{
      if(q.ref&&answerIndex[archiveId(q)])fetchPaper(q.ref.pi);
      const entry=fullKey(q),explanation=q.steps?.join('\n')||entry?.solution;
      body+='<div class="box"><b>'+(typeof s.ok==='boolean'?(s.ok?'正确':'需复练')+(s.gradeKind==='self'?' · 对照自评':' · 自动判题'):'核对参考答案')+'</b><p>'+mathText(entry?.answer||(explanation?'详见下方解析':pendingPapers.has(q.ref?.pi)?'正在载入…':'可查阅同卷答案册。'))+'</p>'+(explanation?'<details><summary>解题过程</summary>'+mathText(explanation)+'</details>':'')+citeKey(entry)+
       (!entry&&q.ref?b('openBook','查原卷答案册'):'')+
       (s.text.trim()&&entry&&typeof s.ok!=='boolean'?'<div class="dialogActions">'+b('singleYes','对照后正确')+b('singleNo','仍需复练')+'</div>':'')+'</div>';
    }
    body+='<div class="dialogActions">'+b('singleAgain','再练一次','primary')+b('stats','查看刷题总结')+'</div>';
  }
  return '<section class="panel listPanel"><div class="listhead"><h2>'+icon('pen')+'单题限时训练</h2>'+(s.finished?'':'<span class="clock">剩余 <b id="singleClock">'+duration(Math.ceil(Math.max(0,s.deadline-Date.now())/1000)*1000)+'</b></span>')+'</div><p class="tags">'+esc(source(q))+' · '+(s.mode==='method'?'教师模式':'标准作答')+' · 限时 '+duration(s.deadline-s.started)+'</p>'+questionFace(q)+body+'</section>';
}
function featureClick(cmd,arg,q){
  if(view==='single'){
    const s=currentSingle();if(s&&!s.finished&&Date.now()>=s.deadline){finishSingle(s);return true}
    if(s)q=map.get(s.qid);
  }
  switch(cmd){
    case 'standardMode':case 'methodMode':state.pref.methodMode=cmd==='methodMode';persist();render();break;
    case 'methodCheck':checkMethod(q);break;
    case 'methodReview':{
      const m=state.methods[q.id]??={text:''};m.review=!m.review;persist();render();break}
    case 'methodYes':case 'methodNo':case 'singleMethodYes':case 'singleMethodNo':{
      const m=view==='single'?currentSingle():state.methods[q.id];
      if(!m||!m.text.trim())return true;
      const status=cmd.endsWith('Yes')?'selfPass':'selfRetry';
      m.result={status};logMethod(q,status,'self');persist();render();break}
    case 'singleSetup':setupSingle(q);break;
    case 'singleResult':navigate('single-'+arg);break;
    case 'singleResume':{let s=runningSingle();if(s)navigate('single-'+s.id);break}
    case 'singlePick':{let s=currentSingle();if(!s||s.finished)break;let k=keyFor(q);s.text=k?.mode==='multi'?(s.text.includes(arg)?s.text.replace(arg,''):letters(s.text+arg)):arg;persist();render();break}
    case 'singleFinish':{
      const s=currentSingle(),input=$('#singleInput');
      if(s&&!s.finished&&Date.now()<s.deadline&&input)s.text=input.value;
      finishSingle(s);break;}
    case 'singleAgain':setupSingle(q);$('#singleMethod').value=currentSingle().mode;break;
    case 'singleReview':{const s=currentSingle();s.review=!s.review;persist();render();break}
    case 'externalReview':openExternalReview();break;
    case 'singleAsk':openQuestionPrompt(q,false,false,currentSingle().text);break;
    case 'singleYes':case 'singleNo':setSingleGrade(currentSingle(),q,cmd==='singleYes','self');persist();render();break;
    case 'openBook':if(view==='single'){paperIndex=q.ref.pi;page=q.ref.item.page;detailsOpen=true;referenceN='';navigate('paper-'+paperIndex);break}return false;
    default:return false;
  }
  return true;
}
function methodStats(){
  const rows=state.events.filter(e=>e.kind==='method');
  if(!rows.length)return '';
  const n=v=>rows.filter(e=>e.methodStatus===v).length;
  return '<section class="panel listPanel"><h2>方法步骤训练</h2><div class="reportMetrics">'+[[n('pass'),'自动 PASS'],[n('incomplete'),'步骤待补充'],[n('review'),'提交时待复核'],[n('selfPass'),'对照自评 PASS'],[n('aiPass'),'外部 AI 复核 PASS']].map(([n,k])=>'<div><b>'+n+'</b><span>'+k+'</span></div>').join('')+'</div><small>按方法评阅记录统计，独立于答案正确率。</small></section>';
}
document.addEventListener('DOMContentLoaded',()=>{
 $('#applyReview').onclick=applyExternalReview;$('#beginSingle').onclick=beginSingle;$('#singleSeconds').oninput=e=>e.target.setCustomValidity('');$('#singleMinutes').oninput=()=>$('#singleSeconds').setCustomValidity('');
 app.addEventListener('input',e=>{
   if(e.target.id==='methodDraft'){
     const m=state.methods[activeId]??={};m.text=e.target.value;m.result=null;m.review=false;persist();app.querySelector('.methodFeedback')?.remove();
     const btn=app.querySelector('[data-act="methodCheck"]');if(btn)btn.disabled=!m.text.trim();
   }else if(e.target.id==='singleInput'){
     const s=currentSingle();if(!s||s.finished)return;if(Date.now()>=s.deadline){finishSingle(s);return}s.text=e.target.value;persist();
   }
 });
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&qb.length)singleTick()});
});
