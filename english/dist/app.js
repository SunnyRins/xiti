'use strict';
const app=$('#app');
const pageSize=10;
function pageItems(items){return items.slice((page-1)*pageSize,page*pageSize)}
function notInCart(p){return !state.cart.includes(p.id)}
function focusResults(){
 const summary=$('.resultSummary');
 summary.focus({preventScroll:true});
 summary.scrollIntoView({block:'start'});
}
function entries(items,kind='builder'){
 const total=items.length,pages=Math.max(1,Math.ceil(total/pageSize));page=Math.min(Math.max(1,page),pages);
 const visible=pageItems(items);
 const count=visible.filter(notInCart).length;
 const summary='符合条件 '+total+' 篇'+(pages>1?' · 第 '+page+' / '+pages+' 页':'');
 const reset=kind!=='favorites'&&Object.values(filters).some(Boolean)?button('resetFilters','清空筛选','ghost'):'';
 const batch=kind==='builder'&&visible.length?button('addPage',count?'加入本页剩余 '+count+' 篇':'本页已全部加入','',!count):'';
 const rows=visible.map(p=>{const inCart=state.cart.includes(p.id),used=state.used[p.id];
  return '<div class="entry '+(kind==='builder'&&inCart?'active':'')+'">'+(kind==='builder'?'<input type="checkbox" aria-label="选入 '+esc(label(p))+'" data-add="'+esc(p.id)+'" '+(inCart?'checked':'')+'>':'')+
  '<div class="entryText"><div class="meta"><span class="pill">'+esc(label(p))+'</span><span>'+p.blanks.length+' 空</span>'+(used?'<span class="used">已选过</span>':'')+'</div><h3>'+esc(p.title)+'</h3><div class="meta">'+topicList(p).slice(0,4).map(t=>'<span class="tag">'+esc(t)+'</span>').join('')+'</div></div><div>'+button('peek:'+p.id,'预览','ghost')+button('do:'+p.id,'练习','ghost')+'</div></div>'});
 return '<div class="spread resultSummary" tabindex="-1"><small role="status">'+summary+'</small><div class="row">'+reset+batch+'</div></div>'+
 (rows.join('')||'<div class="empty">'+(kind==='favorites'?'暂时没有收藏的篇目。':'当前没有符合条件的篇目。')+'</div>')+
 (pages>1?'<div class="pager">'+button('prevPage','上一页','',page===1)+'<small>'+page+' / '+pages+'</small>'+button('nextPage','下一页','',page===pages)+'</div>':'')
}
let cartOpen=false;
function cartToggle(count){
 return '<button type="button" class="cartToggle" aria-expanded="'+cartOpen+'" aria-controls="cartBody">'+
   '<strong>我的组卷</strong><span>'+count+'</span><b>'+(cartOpen?'收起':'展开')+'</b></button>';
}
document.addEventListener('click',event=>{
 const toggle=event.target.closest('.cartToggle');
 if(!toggle)return;
 cartOpen=!cartOpen;
 toggle.setAttribute('aria-expanded',String(cartOpen));
 toggle.querySelector('b').textContent=cartOpen?'收起':'展开';
 // An expanded cart leaves its sticky position and returns to the top of the list.
 if(cartOpen && toggle.getBoundingClientRect().top<0){
   toggle.closest('aside').scrollIntoView({block:'start'});
 }
});
function basket(){const ids=state.cart.filter(hasPassage),sum=ids.reduce((a,id)=>a+byId.get(id).blanks.length,0),left=getItems().filter(p=>!state.used[p.id]&&!ids.includes(p.id)).length;
 return '<aside class="panel side cartPanel">'+cartToggle(ids.length+' 篇 · '+sum+' 空')+'<div id="cartBody"><div class="spread"><h2>我的组卷</h2><span class="pill">'+ids.length+' 篇 · '+sum+' 空</span></div><label class="label" for="sheetTitle">试卷名称</label><input class="wide" maxlength="70" id="sheetTitle" value="'+esc(state.title)+'"><div class="well"><div class="spread"><b>随机选篇</b><small>可抽 '+left+' 篇</small></div><div class="actions"><input type="number" min="1" max="'+Math.max(1,left)+'" id="randomNum" class="randomNum" aria-label="随机篇数" value="'+Math.min(state.count||3,Math.max(1,left))+'">'+button('randomAdd','随机加入','',!left)+'</div><p class="historyNote">从当前筛选范围抽取，自动排除已选过的篇目。</p></div>'+
 (ids.length?'<div class="basket">'+ids.map((id,i)=>'<div><span>'+(i+1)+'. '+esc(label(byId.get(id)))+'</span>'+button('drop:'+id,'移出','ghost')+'</div>').join('')+'</div>':'<p class="muted">勾选题库中的篇目，或按数量随机加入。</p>')+
 '<div class="actions">'+button('make','生成试卷','primary',!ids.length)+button('clearCart','清空本卷','',!ids.length)+'</div><p class="historyNote">移出或清空本卷后仍保留选用记录。</p></div></aside>'}
function builder(){return '<div class="layout"><section class="panel"><div class="head"><h2>语法填空题库</h2><small>按整篇选取</small></div>'+filterUI()+'<div id="results">'+entries(getItems())+'</div></section>'+basket()+'</div>'}
function paperView(){const s=lookupSheet(paperId);if(!s)return '<div class="panel section separate">找不到这份试卷。</div>';
 return '<section class="panel section separate"><div class="spread"><h2 class="sheetTitle">'+esc(s.title)+'</h2>'+button('newSheet','另组一卷')+'</div>'+worksheetMeta(s.at)+'<p class="muted">'+s.ids.length+' 篇 · '+s.ids.reduce((n,id)=>n+byId.get(id).blanks.length,0)+' 空</p><div class="actions">'+button('printQ','打印学生卷','primary')+button('printA','打印答案卷')+button('quizPaper','在线测验')+button('timeSheet','整卷限时训练')+'</div><div class="actions">'+button('seeQuestions','查看题卷',sheetPart==='questions'?'primary':'')+button('seeAnswers','查看答案',sheetPart==='answers'?'primary':'')+'</div>'+s.ids.map((id,i)=>{const p=byId.get(id);return '<div class="listrow"><h3>第 '+(i+1)+' 篇　'+esc(label(p))+'</h3>'+(sheetPart==='answers'?answers(p):passage(p,'read'))+'</div>'}).join('')+'</section>'}
function addIDs(list){change(s=>{for(const id of list){if(!s.cart.includes(id))s.cart.push(id);s.used[id]??=Date.now()}})}
function toggleAdd(id,add){if(add){const prior=!!state.used[id];addIDs([id]);if(prior)notice('这篇曾经选过，已按你的选择加入本卷。')}else change(s=>s.cart=s.cart.filter(x=>x!==id));render()}
function makeSheet(){if(!state.cart.length)return;const id=uuid();change(s=>{s.papers.push({id,title:s.title.trim()||'高考英语语法填空专项练习',ids:[...s.cart],at:Date.now()})});sheetPart='questions';navigate('paper/'+id)}
function peek(id){const p=byId.get(id);showDialog('<h2>篇目预览</h2><div class="meta">'+esc(label(p))+' · '+p.blanks.length+' 空 '+(state.used[id]?' · 已选过':'')+'</div>'+passage(p,'read')+'<div class="actions">'+button('star:'+id,state.favorites[id]?'取消收藏':'收藏本篇')+button('quizOne:'+id,'在线测验','primary')+button('do:'+id,'单篇练习')+button('askFromPreview:'+id,'生成提示词')+safeSource(p.source)+'</div>')}
function render(){
 const testing=view==='session'&&!currentSession()?.finished;
 document.body.classList.toggle('isQuiz',view==='quiz'||view==='session');
 document.body.classList.toggle('isTakingQuiz',testing);
 const mainNav={paper:'builder',drill:'practice',session:'quiz'}[view]||view;
 document.body.dataset.view=view;
 document.querySelectorAll('nav a').forEach(a=>{
   const active=a.getAttribute('href')==='#'+mainNav;
   a.classList.toggle('active',active);
   if(active)a.setAttribute('aria-current','page');
   else a.removeAttribute('aria-current');
 });
 $('#metrics').innerHTML=[[bank.length,'篇真题'],[bank.reduce((n,p)=>n+p.blanks.length,0),'个原空'],[Object.keys(state.used).length,'篇已选']].map(([v,n])=>'<span><b>'+v+'</b>'+n+'</span>').join('');
 app.innerHTML=(activeSession()&&view!=='session'?'<div class="well spread"><b>有一份测验正在计时</b>'+button('resume','继续作答')+'</div>':'')+
  ({builder,quiz:quizIndex,prompts:promptIndex,practice:practiceIndex,drill:practiceView,session:sessionView,paper:paperView,summary:summaryView,favorites:()=>'<section class="panel separate"><div class="head"><h2>我的收藏</h2></div>'+entries(bank.filter(p=>state.favorites[p.id]),'favorites')+'</section>'}[view]||builder)();
 if(view==='quiz'){
   updateQuizSetup();
   if(activeSession())$('.quizSetup').hidden=true;
 }
}
function route(){
 const [h,id]=location.hash.slice(1).split('/');view='builder';
 if(h==='paper'&&lookupSheet(id)){paperId=id;view='paper'}
 else if(h==='do'&&byId.has(id)){focusId=id;view='drill';}
 else if(h==='session'&&state.sessions.some(s=>s.id===id)){sessionId=id;view='session'}
 else if(['practice','favorites','summary','builder','prompts','quiz'].includes(h))view=h;
 render();
}
function onAction(act){
 const [cmd,arg]=act.split(':');if(quizAction(cmd,arg)||promptAction(cmd,arg)||practiceAction(cmd,arg))return;
 switch(cmd){
 case 'prevPage':case 'nextPage':page+=cmd==='nextPage'?1:-1;render();focusResults();break;
 case 'resetFilters':
   for(const key of Object.keys(filters))filters[key]='';
   page=1;render();$('#query').focus();break;
 case 'addPage':{
   const ids=pageItems(getItems()).filter(notInCart).map(p=>p.id);
   if(!ids.length)break;
   addIDs(ids);render();$('.resultSummary').focus({preventScroll:true});
   notice('本页已加入 '+ids.length+' 篇，共选 '+state.cart.length+' 篇。');break
 }
 case 'peek':peek(arg);break;case 'do':openDrill(arg);break;
 case 'star':{change(s=>{if(s.favorites[arg])delete s.favorites[arg];else s.favorites[arg]=true});const dialog=$('#dialog').open;if(dialog)peek(arg);render();break}
 case 'drop':toggleAdd(arg,false);break;
 case 'clearCart':if(state.cart.length)showDialog('<h2>清空当前选篇？</h2><p class="muted">已选提示和已生成的试卷仍可查看。</p><div class="actions">'+button('confirmClear','清空本卷','primary')+button('close','返回')+'</div>');break;
 case 'confirmClear':change(s=>s.cart=[]);closeDialog();render();break;
 case 'randomAdd':{const n=+$('#randomNum').value;let message='';change(s=>{const available=getItems().filter(p=>!s.used[p.id]&&!s.cart.includes(p.id));if(!Number.isSafeInteger(n)||n<1||n>available.length){message='请填写 1 至 '+available.length+' 之间的篇数。';return}for(const p of sample(available,n)){s.cart.push(p.id);s.used[p.id]=Date.now()}s.count=n;message='已加入 '+n+' 篇此前未选过的真题。'});render();notice(message);break}
 case 'make':makeSheet();break;
 case 'newSheet':change(s=>{s.cart=[]});page=1;navigate('builder');break;
 case 'printQ':case 'printA':printSheet(lookupSheet(paperId),cmd==='printA');break;
 case 'seeQuestions':case 'seeAnswers':sheetPart=cmd==='seeAnswers'?'answers':'questions';render();break;
 case 'openPaper':sheetPart='questions';navigate('paper/'+arg);break;
 case 'close':closeDialog();break;
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled)onAction(b.dataset.act)});
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.dataset.add){
   const index=Array.from(app.querySelectorAll('[data-add]')).indexOf(t);
   toggleAdd(t.dataset.add,t.checked);
   // “仅未选过” removes the checked row. Keep the next row at the same keyboard position.
   const boxes=app.querySelectorAll('[data-add]');
   (boxes[Math.min(index,boxes.length-1)]||$('.resultSummary')).focus();
   return;
 }
 if(t.id!=='query'&&Object.hasOwn(filters,t.id)){
   filters[t.id]=t.value;
   if(t.id==='chapter')filters.topic='';
   page=1;render();document.getElementById(t.id).focus({preventScroll:true});
 }
});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='sheetTitle')change(s=>s.title=t.value);if(t.id==='query'){filters.query=t.value;page=1;const res=$('#results');if(res)res.innerHTML=entries(getItems(),view);if(view==='builder')$('.side').outerHTML=basket()}});
async function loadPassages(){
 const embedded=document.getElementById('offlinePassages');
 if(embedded)return JSON.parse(embedded.textContent);
 const response=await fetch('passages.json');
 if(!response.ok)throw Error(response.status);
 return response.json();
}
async function start(){
 try{bank=(await loadPassages()).sort((a,b)=>Number(b.year)-Number(a.year)||label(a).localeCompare(label(b),'zh-CN'));byId=new Map(bank.map(p=>[p.id,p]));state=await studyRecords.init();route();tick();setInterval(tick,500);window.addEventListener('hashchange',()=>{page=1;route()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()})}
 catch(e){app.innerHTML='<section class="well">题库暂时未能载入。 <button onclick="location.reload()">重新载入</button></section>';console.error(e)}
}
$('#closeDialog').onclick=closeDialog;start();
