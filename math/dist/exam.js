let examSetupPi=0,visibleResult='',resultN='',referenceN='';
function duration(ms){const seconds=Math.max(0,Math.floor(ms/1000));return [Math.floor(seconds/60),seconds%60].map(x=>String(x).padStart(2,'0')).join(':')}
function liveExam(){return state.exams?.find(e=>!e.finished)}
function currentResult(){return state.exams.find(e=>String(e.id)===visibleResult)}
function timedLink(pi){return b('setup:'+pi,'限时训练','primary')}
function examStrip(){const e=liveExam();return e?'<div class="examStrip"><span>限时训练进行中 · '+esc(fileTitle(archive[e.pi].path))+'</span>'+b('resume','继续答卷')+'</div>':''}
function setupExam(pi){
  if(liveExam()){navigate('exam');return}
  examSetupPi=pi;fetchPaper(pi);$('#examTitle').textContent=fileTitle(archive[pi].path);$('#minutes').value=120;$('#minutes').setCustomValidity('');$('#setupExam').showModal();
}
function startExam(){
  let input=$('#minutes'),minutes=Number(input.value);if(!Number.isInteger(minutes)||minutes<1||minutes>300){input.setCustomValidity('请输入 1 至 300 的整数分钟。');input.reportValidity();return}input.setCustomValidity('');
  if(!liveExam()){
    const time=Date.now(),pi=examSetupPi;
    state.exams.push({id:String(time),pi,started:time,deadline:time+minutes*60000,minutes,page:0,zoom:false,answers:{},marks:{},extra:[],selected:null});
    persist();
  }
  $('#setupExam').close();navigate('exam');
}
function examRows(e){
  const p=archive[e.pi];
  const claimed=new Set(),book=paperCache.get(e.pi);
  const rows=p.items.map((item,i)=>{
    const q=map.get('r'+e.pi+'-'+i),detail=answerIndex['r'+e.pi+'-'+i]?.detailIndex;
    if(Number.isInteger(detail))claimed.add(detail);
    return {key:'i'+i,label:'第 '+item.n+' 题',q,n:item.n,detail};
  });
  for(const n of e.extra)rows.push({key:'x'+n,label:'第 '+n+' 题',n});
  if(book)book.items.forEach((item,j)=>{
    if(claimed.has(j)||rows.some(r=>r.n===item.n&&r.detail===undefined))return;
    rows.push({key:'b'+j,label:'第 '+(item.label||item.n)+' 题'+(item.module?' · '+item.module:''),n:item.n,detail:j});
  });
  return rows;
}
function gradeExam(e){
  for(const row of examRows(e)){
    const response=e.answers[row.key]?.trim();if(!response||e.marks[row.key])continue;
    const k=row.q?keyFor(row.q):paperCache.get(e.pi)?.items[row.detail];let correct;
    if(autoChoice(k)&&/^[A-D]+$/i.test(clean(response)))correct=letters(response)===letters(k.answer);
    else if(row.q?.ans&&!row.q.opts?.length&&row.q.ans.some(a=>clean(a)===clean(response)))correct=true;
    if(typeof correct!=='boolean')continue;
    e.marks[row.key]={ok:correct,kind:'auto'};
    state.events.push({id:row.q?.id||'paper'+e.pi+'-'+row.key,kind:'auto',at:e.finished,ok:correct,exam:e.id});
  }
}
function finishExam(e,expired){
  if(!e||e.finished)return;
  e.finished=Math.min(Date.now(),e.deadline);e.expired=expired||Date.now()>=e.deadline;gradeExam(e);persist();
  if($('#finishExam').open)$('#finishExam').close();
  if(view==='exam'){visibleResult=e.id;navigate('result-'+e.id)}else render();
}
function tickExam(){
  const e=liveExam();if(!e)return;
  if(Date.now()>=e.deadline){finishExam(e,true);return}
  const counter=$('#remaining');if(counter)counter.textContent=duration(e.deadline-Date.now());
}
function examView(){
  const e=liveExam();if(!e)return '<section class="panel listPanel"><h2>原卷限时训练</h2><p>选择一份原卷，即可开始计时。</p>'+b('papers','选择试卷','primary')+'</section>';
  const p=archive[e.pi],rows=examRows(e);fetchPaper(e.pi);
  const rule=examPages[e.pi],last=rule?.lastQuestionPage??p.pages.length-1;
  e.page=Math.max(0,Math.min(last,e.page));if(!e.selected&&rows.length)e.selected=rows[0].key;
  const cutoff=rule?.bottom&&e.page===last?rule.bottom:1;
  const [w,h]=p.sizes[e.page];
  const sheet='<div class="gallery"><div class="examImage '+(e.zoom?'big':'')+'" style="aspect-ratio:'+w+'/'+(h*cutoff)+'"><img class="archiveImg" '+paperImageAttrs(p.pages[e.page])+' alt="原卷第 '+(e.page+1)+' 页"></div></div>';
  const row=rows.find(r=>r.key===e.selected),answered=Object.values(e.answers).filter(v=>v.trim()).length;
  return '<section class="panel listPanel"><div class="listhead"><h2>'+esc(fileTitle(p.path))+'</h2><div class="clock">剩余 <b id="remaining">'+duration(e.deadline-Date.now())+'</b></div></div><p class="muted">本次限时 '+e.minutes+' 分钟 · 答案自动保存 · 到时自动交卷</p><div class="examLayout"><div><div class="archiveControls">'+sel('examPage',p.pages.slice(0,last+1).map((_,i)=>[String(i),'第 '+(i+1)+' 页']),String(e.page),'试卷页码')+b('examPrev','上一页','',e.page===0)+b('examNext','下一页','',e.page>=last)+b('examZoom',e.zoom?'适应宽度':'放大原卷')+'</div>'+sheet+'</div><div class="examSheet"><h3>我的答题卡</h3><small>已填写 <span id="answeredCount">'+answered+'</span> 题</small>'+
  (rows.length?'<label class="field" for="examItem">选择题号</label>'+sel('examItem',rows.map(x=>[x.key,x.label+(e.answers[x.key]?.trim()?' · 已填':'')]),e.selected,'选择作答题号'):'<p>本卷可手动添加题号，按卷面顺序填答。</p>')+
  (row?'<label class="field" for="examAnswer">'+esc(row.label)+' · 我的作答</label><textarea id="examAnswer" rows="5" placeholder="选择题填选项字母，解答题可记录关键步骤。">'+esc(e.answers[row.key]||'')+'</textarea>':'')+
  '<div class="archiveControls">'+b('addRow','补充题号')+b('confirmFinish','交卷','primary')+'</div></div></div></section>';
}
function addNumber(){
  const e=liveExam(),field=$('#newNumber');if(!e)return;
  const n=+field.value;if(!Number.isInteger(n)||n<1||n>300){field.setCustomValidity('请输入 1 至 300 的整数题号。');field.reportValidity();return}field.setCustomValidity('');
  const found=examRows(e).find(row=>String(row.n)===String(n));
  if(found)e.selected=found.key;else{e.extra.push(n);e.selected='x'+n}
  persist();$('#extraRow').close();render();$('#examAnswer')?.focus();
}
function paperReference(pi,examId=''){
  const p=paperCache.get(pi);
  if(!p){fetchPaper(pi);return paperErrors.has(pi)?b('refetch:'+pi,'重新加载答案'):'<p>正在加载原卷答案…</p>'}
  if(!p.items?.length)return '<p>暂无可核对的答案。</p>';
  const index=Math.min(+referenceN||0,p.items.length-1),item=p.items[index];
  return '<div class="box"><h3>全卷参考答案</h3>'+sel('refNumber',p.items.map((x,i)=>[String(i),'第 '+(x.label||x.n)+' 题'+(x.module?' · '+x.module:'')]),String(index),'选择答案题号')+
    '<div class="answertext">'+mathText(item.answer||'详见下方解答。')+'</div>'+(item.solution?'<details><summary>查看解题过程</summary>'+mathText(item.solution)+'</details>':'')+citeKey(p)+'</div>';
}
function resultView(){
  const e=currentResult();if(!e)return summary();const p=archive[e.pi],rows=examRows(e);if(paperCache.has(e.pi)){gradeExam(e);persist()}const filled=rows.filter(r=>e.answers[r.key]?.trim()),marks=Object.values(e.marks);
  const at=rows.findIndex(r=>r.key===resultN),row=rows[at<0?0:at];let detail='';
  if(row){
    if(paperAnswerIndex[e.pi])fetchPaper(e.pi);
    let entry=row.q?fullKey(row.q):(paperCache.get(e.pi)?.items[row.detail]||entryFor(e.pi,row.n)),mark=e.marks[row.key],my=e.answers[row.key]||'';
    detail='<div class="box"><h3>逐题复盘</h3>'+sel('resultItem',rows.map(r=>[r.key,r.label+(e.marks[r.key]?(e.marks[r.key].ok?' · 正确':' · 需复练'):e.answers[r.key]?' · 待核对':' · 未作答')]),row.key,'复盘题号')+'<p><b>我的答案</b>　'+esc(my||'未作答')+'</p><div><b>参考答案</b>　'+(entry?mathText(entry.answer||(pendingPapers.has(e.pi)?'正在加载…':'见解答')):'暂缺已核对答案')+'</div>'+
      ((entry?.solution||row.q?.steps)?'<details><summary>解题过程</summary>'+mathText(entry?.solution||row.q.steps.join('\n'))+'</details>':'')+citeKey(entry)+
      (my&&entry&&!mark?'<div class="archiveControls">'+b('examYes:'+row.key,'自评正确')+b('examNo:'+row.key,'自评需复练')+'</div>':'')+
      (row.q?'<p>'+b('reviewq:'+row.q.id,'单题复练')+'</p><label class="field" for="resultBlock">这题卡在哪里？</label>'+sel('resultBlock',[['','选择或清除卡点'],...challenges.map(s=>[s,s])],state.blocks[row.q.id]||'','复盘卡点'):'')+'</div>';
  }
  return '<section class="panel listPanel"><div class="listhead"><h2>整卷复盘</h2>'+b('stats','刷题总结')+'</div><p>'+esc(fileTitle(p.path))+' · '+(e.expired?'到时自动交卷':'已交卷')+'</p><div class="reportMetrics">'+[[duration(e.finished-e.started),'总用时'],[filled.length,'已作答'],[marks.filter(m=>m.ok).length,'已核对正确'],[filled.length-marks.length,'待核对']].map(([v,k])=>'<div><b>'+v+'</b><span>'+k+'</span></div>').join('')+'</div>'+detail+(paperAnswerIndex[e.pi]?paperReference(e.pi):'')+'</section>';
}
