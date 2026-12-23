'use strict';

const quizHints = {
  '非谓语动词':'先找句子的谓语，再看逻辑主语与动作的主被动关系，最后判断是否表示目的、先后或进行。',
  '时态与语态':'圈出时间线索，核对主语与动作的关系，再检查助动词和主谓一致。',
  '名词':'看限定词、数词和谓语，判断可数性、单复数及是否需要所有格。',
  '介词':'核对空前动词或形容词的搭配，再看空后的名词与前文是什么关系。',
  '代词':'找准指代对象，再判断空格作主语、宾语、定语，还是需要反身代词。',
  '冠词':'先判断名词是否可数、是否特指。泛指单数时再按读音选 a 或 an。',
  '连词':'划出连接的两部分，判断它们是并列、转折、因果还是选择关系。',
  '定语从句':'找先行词，把它放回从句，检查缺的是主语、宾语、定语还是状语。',
  '名词性从句':'判断整个从句在主句中的成分，再检查从句内部是否缺少成分或疑问含义。',
  '状语从句':'分清主句和从句，根据两者的时间、条件或让步关系选择引导词。',
  '比较等级':'寻找 than、范围短语和程度修饰语，再判断原级、比较级或最高级。',
  '副词':'找出修饰对象。修饰动词、形容词或整句时，重点检查副词形式。',
  '形容词':'先看空后是否有名词、空前是否为系动词，再核对词义和词形。',
  '词性转换':'先判断空格需要哪类词，再补前后缀，最后检查数和比较等级。',
  '数词':'注意数量和顺序的区别，再检查序数词及相关固定表达。',
  '虚拟语气':'区分假设和事实的时间，分别核对条件从句和主句的动词形式。',
  '情态动词':'结合语境区分推测、义务和能力，并检查后面的动词形式。'
};
function quizAdvice(topic){
  if(quizHints[topic])return quizHints[topic];
  if(/介词|搭配/.test(topic))return '把空格前后的词连起来读，核对完整搭配和介词所表达的关系。';
  if(/动词|语态/.test(topic))return quizHints['时态与语态'];
  if(/比较/.test(topic))return quizHints['比较等级'];
  if(/形容词/.test(topic))return '先确定被修饰的词，再判断该用形容词还是副词。';
  return '标出主句和从句的谓语，补全句子主干，再判断空格承担的成分。';
}
function quizTime(at){
  return new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(at));
}
function quizFresh(){
  return bank.filter(p=>!state.used[p.id]&&!state.randomSeen.includes(p.id));
}
function quizIndex(){
  const available=quizFresh().length;
  const history=state.sessions.slice().reverse().map(s=>{
    const badge=s.finished?quizReport(s).accuracy+' · '+formatTime(s.finished-s.started):'进行中';
    return '<div class="listrow spread"><div><b>'+esc(s.title)+'</b><br><small>'+quizTime(s.started)+' · '+s.ids.length+' 篇 · '+badge+'</small></div>'+button('openRun:'+s.id,s.finished?'查看报告':'继续测验')+'</div>';
  }).join('');
  const sources=[['random','随机抽取未选篇目'],['one','指定一篇真题'],['cart','当前组卷（'+state.cart.length+' 篇）']];
  if(state.papers.length)sources.push(['paper','已生成的试卷']);
  const startMode=state.cart.length?'cart':available?'random':'one';
  return '<section class="panel section separate quizSetup"><h2>在线测验</h2>'+
    '<p class="muted">在原文空格内作答，交卷后核对答案、分析错题并导出报告。</p>'+
    '<div class="quizFields"><label>测验范围'+select('quizSource',sources,startMode,'测验范围')+'</label>'+
    '<div id="quizSelection">'+quizSelection(startMode)+'</div>'+
    '<label>计时方式'+select('quizTimer',[['up','正计时'],['down','限时倒计时']],'up','计时方式')+'</label>'+
    '<label id="quizLimits" hidden>限时（分钟）<input id="quizMinutes" type="number" min="1" max="600" value="10"></label></div>'+
    '<p id="quizInfo" class="muted"></p><div class="actions">'+button('quizStart','开始测验','primary')+button('quizBuilder','手动选篇')+'</div>'+
    '<p class="historyNote">自动保存作答，离开页面后继续计时。未答空计入总空数。</p></section>'+
    '<section class="panel section separate"><h2>测验与限时训练记录</h2>'+(history||'<p class="muted">交卷后可在这里重新打开报告。</p>')+'</section>';
}
function quizSelection(mode){
  if(mode==='one')return '<label>选择篇目'+select('quizPick',bank.map(p=>[p.id,label(p)+' · '+p.title+(state.used[p.id]?'（已选过）':'')]),bank[0].id,'选择篇目')+'</label>';
  if(mode==='paper')return '<label>选择试卷'+select('quizPick',state.papers.slice().reverse().map(p=>[p.id,p.title+' · '+p.ids.length+' 篇 · '+quizTime(p.at)]),state.papers.at(-1)?.id,'选择试卷')+'</label>';
  if(mode==='cart')return '<div class="quizCart">'+(state.cart.map(id=>esc(label(byId.get(id)))).join('、')||'请先在「选题组卷」中勾选篇目。')+'</div>';
  return '<label>抽取篇数（可抽 '+quizFresh().length+' 篇）<input id="quizCount" type="number" min="1" max="'+quizFresh().length+'" value="1"></label>';
}
function quizSelected(){
  const mode=$('#quizSource').value;
  if(mode==='cart')return state.cart.slice();
  if(mode==='one')return [$('#quizPick').value];
  if(mode==='paper')return lookupSheet($('#quizPick').value)?.ids.slice()||[];
  return [];
}
function updateQuizSetup(){
  if(!$('#quizSource'))return;
  const random=$('#quizSource').value==='random',ids=quizSelected();
  const n=random?Number($('#quizCount').value):ids.length;
  const valid=Number.isInteger(n)&&n>0&&(!random||n<=quizFresh().length);
  const timed=$('#quizTimer').value==='down';
  $('#quizLimits').hidden=!timed;
  if(!$('#quizMinutes').dataset.manual)$('#quizMinutes').value=valid?Math.min(n*10,600):10;
  $('#quizInfo').textContent=valid?(random?'自动跳过已选过和已随机练过的篇目。':n+' 篇，共 '+ids.reduce((sum,id)=>sum+byId.get(id).blanks.length,0)+' 空。'):(random?'请在可抽范围内填写正整数。':'当前没有可用篇目。');
  $('[data-act="quizStart"]').disabled=!valid;
}
function launchQuiz(ids,title,minutes=0){
  if(activeSession()){navigate('session/'+activeSession().id);return}
  if(!ids.length||!ids.every(hasPassage))return;
  const started=Date.now(),id=uuid();
  change(s=>{
    s.sessions.push({id,title,ids:ids.slice(),started,deadline:minutes?started+minutes*60000:0,current:0,values:{},quiz:true});
    for(const pid of ids)s.used[pid]??=started;
  });
  navigate('session/'+id);
}
function startQuiz(){
  const mode=$('#quizSource').value;
  let ids=quizSelected();
  if(mode==='random'){
    const available=quizFresh(),n=Number($('#quizCount').value);
    if(!Number.isSafeInteger(n)||n<1||n>available.length){updateQuizSetup();return}
    ids=sample(available,n).map(p=>p.id);
  }
  const timed=$('#quizTimer').value==='down',field=$('#quizMinutes');
  if(timed&&(!field.value||!field.reportValidity())){field.focus();return}
  const title=mode==='paper'?lookupSheet($('#quizPick').value).title:mode==='cart'?state.title.trim()||'自选语法填空':ids.length===1?label(byId.get(ids[0])):'语法填空 · 随机 '+ids.length+' 篇';
  launchQuiz(ids,title,timed?Number(field.value):0);
}
function quizContext(p,n){
  const token='{{'+n+'}}';
  const paragraph=p.paragraphs.find(s=>s.includes(token))||'';
  const sentence=paragraph.split(/(?<=[.!?])\s+(?=[A-Z“"‘])/).find(s=>s.includes(token))||paragraph;
  return sentence.replace(/\{\{(\d+)\}\}/g,(_,i)=>String(n)===i?'【'+i+'】______':'('+i+') ____');
}
function quizReport(s){
  const topics=new Map(),rows=[];
  let correct=0,empty=0;
  const attempts=new Map(state.attempts.filter(a=>a.session===s.id).map(a=>[a.pid,a]));
  const parts=s.ids.map((pid,index)=>{
    const p=byId.get(pid),values=s.values[pid]||{},grades=attempts.get(pid)?.grades||evalAnswers(p,values);
    const items=p.blanks.map(b=>{
      const response=(values[b.n]||'').trim(),ok=!!grades[b.n];
      const item={pid,index,n:b.n,topic:b.topic,response,answer:b.answers.join(' / '),ok,context:quizContext(p,b.n),explanation:b.explanation};
      const stats=topics.get(b.topic)||{name:b.topic,wrong:0,empty:0,total:0};
      stats.total++;
      if(ok)correct++;
      else if(!response){empty++;stats.empty++}
      else stats.wrong++;
      topics.set(b.topic,stats);rows.push(item);return item;
    });
    return {p,index,items,correct:items.filter(x=>x.ok).length};
  });
  const total=rows.length,wrong=total-correct-empty;
  const weak=[...topics.values()].filter(t=>t.wrong).sort((a,b)=>b.wrong-a.wrong||a.total-b.total);
  return {s,parts,rows,total,correct,empty,wrong,weak,accuracy:Number((correct/total*100).toFixed(1))+'%',duration:formatTime(s.finished-s.started)};
}
function quizStats(r){
  return [['正确率',r.accuracy],['总用时',r.duration],['答对',r.correct+' / '+r.total],['答错',r.wrong],['未答',r.empty]];
}
function quizSummary(r){
  if(!r.wrong)return r.empty?'已作答的空全部正确。先补做 '+r.empty+' 个未答空，再判断要复习的考点。':'全部答对。可以换一篇真题，检查同一考点能否迁移。';
  return r.weak.slice(0,3).map(t=>'<div class="quizAdvice"><b>'+esc(t.name)+' · 错 '+t.wrong+' / 已答 '+(t.total-t.empty)+'</b><p>'+esc(quizAdvice(t.name))+'</p></div>').join('');
}
function quizMistake(item){
  return '<section class="quizMistake"><div class="spread"><h4>第 '+(item.index+1)+' 篇 · 第 '+item.n+' 空　'+esc(item.topic)+'</h4><span class="quizBadge">'+(item.response?'答错':'未答')+'</span></div>'+
    '<p class="originalSentence" lang="en">'+esc(item.context)+'</p><p>你的答案　<strong class="incorrect">'+esc(item.response||'未答')+'</strong>　参考答案　<strong class="correctText">'+esc(item.answer)+'</strong></p>'+
    '<p>'+esc(item.explanation)+'</p></section>';
}
function quizResults(s){
  const r=quizReport(s);
  return '<section class="panel section separate quizResults"><div class="spread"><div><small>测验报告 · '+quizTime(s.finished)+'（北京时间）'+(s.expired?' · 到时收卷':'')+'</small><h2>'+esc(s.title)+'</h2></div>'+
    '<div class="actions">'+button('quizPDF','导出 PDF','primary')+button('quizAgain','再测一次')+button('quizHome','返回测验')+'</div></div>'+
    '<div class="quizStats">'+quizStats(r).map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+'</div>'+
    '<p class="historyNote">正确率按全部 '+r.total+' 空计算，未答空单列。计时包含离开页面的时间。</p>'+
    '<h3>本次失分分析</h3><div class="quizAdviceList">'+quizSummary(r)+'</div>'+
    '<h3>逐空对答案</h3>'+r.parts.map(({p,index,items,correct})=>'<details class="quizPart" '+(index===0?'open':'')+'><summary>第 '+(index+1)+' 篇 · '+esc(label(p))+'　'+correct+' / '+items.length+'</summary>'+
    '<table><thead><tr><th>题号</th><th>你的答案</th><th>参考答案</th><th>结果</th></tr></thead><tbody>'+items.map(item=>'<tr><td>'+item.n+'</td><td>'+esc(item.response||'—')+'</td><td>'+esc(item.answer)+'</td><td class="'+(item.ok?'correctText':'incorrect')+'">'+(item.ok?'正确':item.response?'答错':'未答')+'</td></tr>').join('')+'</tbody></table>'+
    '<details><summary>回看原文与全部解析</summary>'+passage(p,'result',s.values[p.id]||{},Object.fromEntries(items.map(x=>[x.n,x.ok])))+answers(p)+'</details></details>').join('')+
    '<h3>错题分析 · '+(r.wrong+r.empty)+' 空</h3>'+(r.rows.filter(x=>!x.ok).map(quizMistake).join('')||'<p class="muted">本次没有错题或未答空。</p>')+
    '<div class="actions">'+button('quizHome','返回在线测验')+button('toSummary','查看学习记录')+'</div></section>';
}
function quizAction(cmd,arg){
  switch(cmd){
    case 'quizBuilder':navigate('builder');break;
    case 'quizStart':startQuiz();break;
    case 'quizPaper':{const s=lookupSheet(paperId);launchQuiz(s.ids,s.title);break}
    case 'quizOne':launchQuiz([arg],label(byId.get(arg)));break;
    case 'quizHome':navigate('quiz');break;
    case 'quizAgain':{const s=currentSession();launchQuiz(s.ids,s.title,s.deadline?(s.deadline-s.started)/60000:0);break}
    case 'quizPDF':downloadQuizReport(currentSession());break;
    default:return false;
  }
  return true;
}
document.addEventListener('change',e=>{
  if(e.target.id==='quizSource')$('#quizSelection').innerHTML=quizSelection(e.target.value);
  if(['quizSource','quizPick','quizTimer'].includes(e.target.id))updateQuizSetup();
});
document.addEventListener('input',e=>{
  if(e.target.id==='quizMinutes')e.target.dataset.manual='1';
  if(e.target.id==='quizCount')updateQuizSetup();
});
