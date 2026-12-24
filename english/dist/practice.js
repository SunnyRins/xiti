'use strict';
let showKey=false,visibleHint=false,selectedGap=null,setupIds=[],setupName='',reviewTab=0;
const reasons=['读不清句意','判断不出考点','句子成分分析困难','时态或语态混淆','词形或拼写失误','时间不够'];
function blankValueData(p){return state.drafts[p.id]||{values:{}}}
function evalAnswers(p,values){
 const grades={};for(const b of p.blanks){const response=normalize(values?.[b.n]);grades[b.n]=!!response&&b.answers.some(a=>normalize(a)===response)}
 return grades;
}
function counts(grades){const a=Object.values(grades);return [a.filter(Boolean).length,a.length]}
function activeSession(){return state.sessions.find(s=>!s.finished)}
function currentSession(){return state.sessions.find(s=>s.id===sessionId)}
function formatTime(ms){let seconds=Math.max(0,Math.ceil(ms/1000));return Math.floor(seconds/60).toString().padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')}
function practiceIndex(){
 return '<section class="panel separate"><div class="head"><h2>专项练习</h2><div class="actions">'+button('firstPractice','按筛选练习')+button('randomPractice','随机练未选篇目','primary')+'</div></div>'+filterUI()+'<div id="results">'+entries(getItems(),'practice')+'</div></section>';
}
function activeBlank(p){return p.blanks.find(b=>String(b.n)===String(selectedGap))||p.blanks[0]}
function chooseBlank(p){const b=activeBlank(p);return select('focusGap',p.blanks.map(x=>[String(x.n),'第 '+x.n+' 空']),String(b.n),'选择要提问或看提示的空')}
function createAttempt(p,values,mode,session,at){
 return {id:uuid(),pid:p.id,at,grades:evalAnswers(p,values),mode,session};
}
function submitPractice(){
 const p=byId.get(focusId),snapshot=blankValueData(p);if(snapshot.attempt)return;
 closeDialog();
 change(s=>{const d=s.drafts[p.id]??={values:{}};if(d.attempt)return;const a=createAttempt(p,d.values,'单篇练习',null,Date.now());s.attempts.push(a);d.attempt=a.id});showKey=true;render();
}
function practiceView(){
 const p=byId.get(focusId),d=blankValueData(p),a=state.attempts.find(x=>x.id===d.attempt);
 const topics=topicList(p),target=activeBlank(p),ids=getItems().map(x=>x.id),i=ids.indexOf(p.id),note=state.blocks[p.id]||'';
 return '<section class="panel separate"><div class="head"><div><small>'+esc(label(p))+' · '+p.blanks.length+' 空</small><h2>'+esc(p.title)+'</h2></div><div class="row">'+button('star:'+p.id,state.favorites[p.id]?'已收藏':'收藏')+button('quizOne:'+p.id,'在线测验')+button('timeOne','单篇限时')+'</div></div><div class="section"><div class="meta">'+topics.map(t=>'<span class="tag">'+esc(t)+'</span>').join('')+'</div><p class="muted">直接在原文空格内作答。</p>'+passage(p,a?'result':'write',d.values,a?.grades||{})+
 '<div class="actions">'+(a?'<b>答对 '+counts(a.grades).join(' / ')+' 空</b>'+button('retry','重新练习'):button('submit','提交本篇','primary'))+button('toggleKey',showKey?'收起解析':'查看答案解析')+button('printOne','打印学生卷')+'</div>'+
 (showKey?'<div class="well"><h3>参考答案与解析</h3>'+answers(p)+'</div>':'')+'</div><div class="practiceTools"><div class="row">'+chooseBlank(p)+button('hint','思路提示')+button('ask','AI 提问词')+safeSource(p.source)+'</div>'+
 (visibleHint?'<div class="well"><b>第 '+target.n+' 空 · '+esc(target.topic)+'</b><p>先读完整句子，找主干和连接词，再看空格前后需要什么成分。</p></div>':'')+
 '<details><summary>标记我的卡点'+(note?' · '+esc(note):'')+'</summary>'+select('blockReason',[['','选择或清除卡点'],...reasons.map(s=>[s,s])],note,'卡点原因')+'</details><div class="spread actions">'+button('priorDrill','上一篇','',i<=0)+button('randomPractice','随机练未选篇目')+button('nextDrill','下一篇','',i<0||i>=ids.length-1)+'</div></div></section>';
}
function openDrill(id){showKey=false;visibleHint=false;selectedGap=null;navigate('do/'+id)}
function setupTimer(ids,title,wholePaper=false){
 if(activeSession()){navigate('session/'+activeSession().id);return}
 setupIds=ids.slice();setupName=title;const minutes=ids.length*10;
 showDialog('<h2>'+ (wholePaper?'整卷限时训练':'单篇限时训练')+'</h2><p>'+esc(title)+'</p><label class="label" for="timeMins">限时（分钟）</label><input type="number" min="1" max="600" value="'+Math.min(minutes,600)+'" id="timeMins"><p class="historyNote">直接在原空填写。切换篇目或刷新后仍会计时，到时自动收卷。</p><div class="actions">'+button('begin','开始计时','primary')+'</div>');
}
function beginTimer(){
 const field=$('#timeMins');field.setCustomValidity('');const mins=Number(field.value);if(!Number.isSafeInteger(mins)||mins<1||mins>600){field.setCustomValidity('请输入 1 到 600 之间的整数分钟。');field.reportValidity();return}
 const id=change(s=>{const live=s.sessions.find(x=>!x.finished);if(live)return live.id;const now=Date.now(),id=uuid();s.sessions.push({id,title:setupName,ids:setupIds,started:now,deadline:now+mins*60000,current:0,values:{}});return id});navigate('session/'+id)
}
function endSession(id){
 const run=state.sessions.find(x=>x.id===id);
 if(!run||run.finished)return;
 change(s=>{
   const now=Date.now();
   run.expired=!!run.deadline&&now>=run.deadline;
   run.finished=run.expired?run.deadline:Math.max(now,run.started);
   for(const pid of run.ids){
     if(!s.attempts.some(a=>a.session===id&&a.pid===pid))
       s.attempts.push(createAttempt(byId.get(pid),run.values[pid]||{},run.quiz?'在线测验':'限时训练',id,run.finished));
   }
 });
 if($('#dialog').open)closeDialog();
 render();
 if(view==='session'&&sessionId===id)window.scrollTo(0,0);
}
function quizClock(s){
 const ms=s.deadline?s.deadline-Date.now():Date.now()-s.started;
 return formatTime(s.deadline?ms:Math.floor(ms/1000)*1000);
}
function tick(){
 const s=activeSession();if(!s)return;
 if(s.deadline&&Date.now()>=s.deadline){endSession(s.id);return}
 const clock=$('#clock');if(clock&&s.id===sessionId)clock.textContent=quizClock(s);
}
function quizProgress(s){
 let total=0,filled=0,missing=null;
 const labels=[];
 // Visit the current passage first, then wrap to the start of the paper.
 for(let offset=0;offset<s.ids.length;offset++){
   const index=(s.current+offset)%s.ids.length;
   const pid=s.ids[index],p=byId.get(pid);
   const values=s.values[pid]||{};
   let completed=0;
   for(const blank of p.blanks){
     if(values[blank.n]?.trim())completed++;
     else missing??={index,n:blank.n};
   }
   total+=p.blanks.length;filled+=completed;
   labels[index]=[String(index),'第 '+(index+1)+' 篇 · '+completed+'/'+p.blanks.length+' 空 · '+label(p)];
 }
 return {total,filled,missing,labels};
}
function switchPassage(index,gap){
 const s=currentSession();
 if(!s||s.finished||!s.ids[index])return;
 if(s.deadline&&Date.now()>=s.deadline){endSession(s.id);return}
 closeDialog();
 if(index!==s.current){
   change(()=>{s.current=index});
   render();
 }
 const target=gap==null?$('#sessionPassage'):$('.testPaper [data-gap="'+gap+'"]');
 target.focus({preventScroll:true});
 target.scrollIntoView({block:gap==null?'start':'center'});
}
function syncQuizProgress(s){
 const progress=quizProgress(s);
 $('#filled').textContent=progress.filled;
 $('#quizProgress').value=progress.filled;
 $('#sessionPassage').options[s.current].textContent=progress.labels[s.current][1];
 $('.testPaper [data-act="findUnanswered"]').disabled=!progress.missing;
}
function sessionView(){
 const s=currentSession();
 if(s.finished)return quizResults(s);
 const i=s.current,p=byId.get(s.ids[i]),v=s.values[p.id]||{},progress=quizProgress(s);
 return '<section class="panel separate testPaper"><div class="head quizLive"><div><small>'+(s.deadline?'限时测验':'在线测验')+'</small><h2>'+esc(s.title)+'</h2></div><b class="timer">'+(s.deadline?'剩余':'用时')+' <span id="clock">'+quizClock(s)+'</span></b></div>'+
 '<div class="section"><div class="spread">'+select('sessionPassage',progress.labels,String(i),'切换篇目')+
 '<div class="row"><small>已填写 <span id="filled">'+progress.filled+'</span> / '+progress.total+' 空</small>'+button('findUnanswered','定位未答','',!progress.missing)+'</div></div>'+
 '<progress id="quizProgress" aria-label="作答进度" max="'+progress.total+'" value="'+progress.filled+'"></progress><h3>'+esc(p.title)+'</h3>'+passage(p,'write',v)+
 '<div class="actions">'+(s.ids.length>1?button('runBack','上一篇','',i===0)+button('runNext','下一篇','',i===s.ids.length-1):'')+button('finish','交卷对答案','primary')+'</div></div></section>';
}
function summaryView(){
 const all=state.attempts,topics=new Map(),miss=new Map();let right=0,total=0;
 for(const a of all){const p=byId.get(a.pid);if(!p)continue;for(const b of p.blanks){const g=a.grades[b.n];if(typeof g!=='boolean')continue;total++;right+=Number(g);const row=topics.get(b.topic)||{n:0,ok:0};row.n++;row.ok+=Number(g);topics.set(b.topic,row);if(!g)miss.set(b.topic,p.id)}}
 const weak=[...topics].filter(([t,v])=>v.n>v.ok).sort(([,a],[,b])=>(a.ok/a.n)-(b.ok/b.n)||b.n-a.n);
 const blocks=Object.entries(state.blocks).filter(([id,x])=>x&&byId.has(id));
 const help=Object.entries(state.help).filter(([id,x])=>byId.has(id)&&Object.keys(x).length);
 return '<section class="panel section separate"><div class="spread"><h2>学习记录</h2><small>保存在当前浏览器</small></div><div class="statgrid">'+[[new Set(all.map(a=>a.pid)).size,'已练篇目'],[total?Math.round(100*right/total)+'%':'—','逐空正确率'],[total,'已判作答空数'],[state.papers.length,'已生成试卷']].map(([v,k])=>'<div><b>'+v+'</b><span>'+k+'</span></div>').join('')+'</div><h3>薄弱考点</h3>'+
 (weak.length?'<div class="tablewrap"><table><tr><th>考点</th><th>正确 / 作答</th><th>复习</th></tr>'+weak.map(([t,v])=>'<tr><td>'+esc(t)+'</td><td>'+v.ok+' / '+v.n+(v.n<3?' · 样本较少':'')+'</td><td>'+button('do:'+miss.get(t),'回看原篇','ghost')+'</td></tr>').join('')+'</table></div>':'<p class="muted">'+(all.length?'已记录的作答中暂未出现错空。':'提交练习后，按每一空对应的语法考点汇总。')+'</p>')+
 '<h3>我的卡点与提示记录</h3>'+(blocks.length||help.length?blocks.map(([id,x])=>'<div class="listrow spread"><span>'+esc(x)+' · '+esc(label(byId.get(id)))+'</span>'+button('do:'+id,'复练')+'</div>').join('')+help.map(([id,x])=>'<div class="listrow spread"><span>'+esc(label(byId.get(id)))+' · 第 '+Object.keys(x).map(esc).join('、')+' 空曾查看提示或提问</span>'+button('do:'+id,'回看')+'</div>').join(''):'<p class="muted">单篇练习中可标记卡点或按空提问。</p>')+
 '<h3>在线测验与限时训练</h3>'+(state.sessions.length?state.sessions.slice().reverse().map(s=>'<div class="listrow spread"><div>'+esc(s.title)+'<br><small>'+ (s.finished?'正确率 '+quizReport(s).accuracy+' · 用时 '+formatTime(s.finished-s.started):'进行中')+'</small></div>'+button('openRun:'+s.id,s.finished?'查看报告':'继续')+'</div>').join(''):'<p class="muted">交卷后可查看用时、正确率和分析报告。</p>')+
 '<h3>已生成的试卷</h3>'+(state.papers.length?state.papers.slice().reverse().map(s=>'<div class="listrow spread"><div>'+esc(s.title)+'<br><small>'+s.ids.length+' 篇 · '+new Date(s.at).toLocaleDateString('zh-CN')+'</small></div>'+button('openPaper:'+s.id,'打开试卷')+'</div>').join(''):'<p class="muted">组卷后可在这里再次打印题卷或答案卷。</p>')+'</section>';
}
function practiceAction(cmd,arg){
 const p=byId.get(focusId),s=currentSession();
 switch(cmd){
 case 'firstPractice':{const item=getItems()[0];if(item)openDrill(item.id);else notice('当前筛选范围没有篇目。');break}
 case 'randomPractice':{const avail=getItems().filter(x=>!state.used[x.id]&&!state.randomSeen.includes(x.id));if(!avail.length){notice('该范围内已没有可随机抽取的新篇目，可以手动选择。');break}const item=sample(avail,1)[0];change(s=>s.randomSeen.push(item.id));openDrill(item.id);break}
 case 'nextDrill':case 'priorDrill':{const list=getItems(),i=list.findIndex(x=>x.id===focusId),a=list[i+(cmd==='nextDrill'?1:-1)];if(a)openDrill(a.id);break}
 case 'submit':{const missing=p.blanks.filter(b=>!blankValueData(p).values[b.n]?.trim()).length;if(missing)showDialog('<h2>提交本篇？</h2><p>还有 '+missing+' 个空未填写，提交后按未答计入本次结果。</p><div class="actions">'+button('close','继续作答')+button('confirmSubmit','确认提交','primary')+'</div>');else submitPractice();break}
 case 'confirmSubmit':submitPractice();break;
 case 'retry':change(s=>{s.drafts[p.id]={values:{}}});showKey=false;visibleHint=false;render();break;
 case 'toggleKey':showKey=!showKey;render();break;
 case 'hint':{visibleHint=!visibleHint;const n=activeBlank(p).n;if(visibleHint)change(s=>{s.help[p.id]??={};s.help[p.id][n]=true});render();break}
 case 'ask':ask(p,activeBlank(p).n);break;
 case 'printOne':printSheet({title:'高考英语语法填空单篇练习',ids:[p.id]},false);break;
 case 'timeOne':setupTimer([p.id],label(p)+' · 单篇限时');break;
 case 'timeSheet':{const sheet=lookupSheet(paperId);setupTimer(sheet.ids,sheet.title,true);break}
 case 'begin':beginTimer();break;case 'resume':if(activeSession())navigate('session/'+activeSession().id);break;
 case 'runBack':case 'runNext':switchPassage(s.current+(cmd==='runNext'?1:-1));break;
 case 'findUnanswered':{
   const {missing}=quizProgress(s);
   if(missing)switchPassage(missing.index,missing.n);
   break
 }
 case 'finish':{
   const {total,filled,missing}=quizProgress(s);
   showDialog('<h2>确认交卷？</h2><p>已填 '+filled+' / '+total+' 空。'+(missing?'还有 '+(total-filled)+' 空未答，将计入总空数。':'全部填完，可以核对答案了。')+
     '</p><div class="actions">'+(missing?button('findUnanswered','定位未答'):'')+button('close','继续作答')+button('finishNow','交卷并复盘','primary')+'</div>');
   break
 }
 case 'finishNow':endSession(sessionId);break;
 case 'openRun':navigate('session/'+arg);break;case 'toSummary':navigate('summary');break;
 default:return false;
 }return true;
}
document.addEventListener('input',e=>{const t=e.target,n=t.dataset.gap;if(['askText','askReason'].includes(t.id))refreshAsk();if(!n)return;
 if(view==='drill'){const p=byId.get(focusId);change(s=>{const d=s.drafts[p.id]??={values:{}};if(!d.attempt)d.values[n]=t.value})}
 if(view==='session'){const run=currentSession();if(!run||run.finished)return;if(run.deadline&&Date.now()>=run.deadline){endSession(run.id);return}
 change(s=>{const r=s.sessions.find(x=>x.id===sessionId);if(r.finished||(r.deadline&&Date.now()>=r.deadline))return;const id=r.ids[r.current];r.values[id]??={};r.values[id][n]=t.value});
 syncQuizProgress(currentSession())}
});
document.addEventListener('change',e=>{const t=e.target;if(['askMode','askTarget'].includes(t.id))refreshAsk();if(t.id==='promptPassage')promptPassageId=t.value;if(t.id==='focusGap'){selectedGap=t.value;visibleHint=false;render()}if(t.id==='blockReason'){change(s=>{if(t.value)s.blocks[focusId]=t.value;else delete s.blocks[focusId]});render()}if(t.id==='sessionPassage')switchPassage(+t.value)});
