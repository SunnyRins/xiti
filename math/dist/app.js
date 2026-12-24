const $=s=>document.querySelector(s), app=$('#app');
const icons={brand:'M3 5c4-1 6 0 9 2 3-2 5-3 9-2v13c-4-1-6 0-9 2-3-2-5-3-9-2z M12 7v13',desk:'M3 4h18v14H3z M8 21h8 M12 18v3',papers:'M5 4h12v16H5z M9 1h11v15 M8 9h6 M8 13h6',star:'m12 3 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3L12 17.4l-5.6 2.9 1.1-6.3L3 9.6l6.2-.9z',book:'M3 5c4-1 6 0 9 2 3-2 5-3 9-2v13c-4-1-6 0-9 2-3-2-5-3-9-2z M12 7v13',filter:'M3 6h18 M3 12h18 M3 18h18 M7 3v6 M16 9v6 M9 15v6',grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',ask:'M21 11a8 8 0 0 1-8 8H8l-5 3 1-6a8 8 0 1 1 17-5z M8 11h.1 M12 11h.1 M16 11h.1',bulb:'M9 18h6 M10 21h4 M8 14a6 6 0 1 1 8 0l-1 2H9z',check:'m4 12 5 5L20 6',pen:'m4 17-1 4 4-1L20 7l-3-3z'};
function icon(k){return '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
function draw(){const c=$('#art'),g=c.getContext('2d');if(!g)return;g.clearRect(0,0,c.width,c.height);let project=(u,v)=>{let r=1.58+.65*Math.cos(v),x=r*Math.cos(u),y=r*Math.sin(u),z=.65*Math.sin(v),a=x*.94-y*.34,b=(x*.34+y*.94)*.46-z*.89;return [455+(a*.94+b*.34)*124,238+(-a*.34+b*.94)*124]};
function line(pts,col,w=1.5,dash=[]){g.beginPath();g.strokeStyle=col;g.lineWidth=w;g.setLineDash(dash);pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()}
line([[105,385],[817,130]],'#a0cdb366',1.4,[7,9]);line([[300,61],[648,415]],'#a0cdb355',1.3,[7,9]);let mesh=[];for(let i=0;i<56;i++)for(let j=0;j<20;j++){let u=i*Math.PI/28,v=j*Math.PI/10,s=(1.58+.65*Math.cos(v))*Math.sin(u)*.84+.65*Math.sin(v)*.48;mesh.push({s,i,j,points:[[u,v],[u+Math.PI/28,v],[u+Math.PI/28,v+Math.PI/10],[u,v+Math.PI/10]].map(p=>project(...p))})}mesh.sort((a,b)=>a.s-b.s);for(const m of mesh){g.beginPath();m.points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle='#194f45';g.fill();g.strokeStyle=m.j===4?'#f6b77d':'#99d6aa';g.lineWidth=m.j===4?1.8:1.05;g.stroke()}g.fillStyle='#b6d8bd';g.font='italic 21px Georgia';g.fillText('x',819,132);g.fillText('y',650,424)}draw();
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function mathDefaults(){return {stars:{},done:{},draft:{},events:[],blocks:{},exams:[],pref:{},methods:{},singleSessions:[],worksheets:[],sheetUsed:{},sheetCart:[]}}
let state=mathDefaults();
const studyRecords=createStudyRecords('xiti-room-v1','数学',mathDefaults,(saved,refresh=true)=>{state=saved;if(refresh&&qb.length){orderCache=null;route()}});
function validStudyBackup(s){
  const sheetOK=w=>w&&typeof w.id==='string'&&typeof w.title==='string'&&Number.isFinite(w.at)&&Array.isArray(w.ids)&&w.ids.every(id=>map.has(id));
  const downloadsOK=s.sheetDownloads===undefined || Array.isArray(s.sheetDownloads)&&s.sheetDownloads.every(d=>d&&typeof d.id==='string'&&s.worksheets.some(w=>w.id===d.sheetId)&&Number.isFinite(d.at)&&['A3','A4'].includes(d.size)&&typeof d.answer==='boolean'&&typeof d.filename==='string');
  return downloadsOK&&s.sheetCart.every(id=>map.has(id))&&s.worksheets.every(sheetOK)&&s.exams.every(e=>e&&archive[e.pi]&&Number.isFinite(e.deadline)&&Array.isArray(e.extra)&&e.extra.every(Number.isInteger)&&e.answers&&e.marks)&&s.singleSessions.every(t=>t&&map.has(t.qid)&&typeof t.text==='string'&&Number.isFinite(t.deadline))&&s.events.every(e=>e&&typeof e.id==='string');
}
function persist(){studyRecords.save(state)}
function metrics(){$('#numDone').textContent=new Set([...Object.keys(state.done),...(state.events||[]).filter(e=>typeof e.ok==='boolean').map(e=>e.id)]).size;$('#numStar').textContent=Object.keys(state.stars).length}
let bank=[],archive=[],qb=[],map=new Map(),paperByPath=new Map(),view='practice',filterMode=state.pref?.filterMode||'topic',value=state.pref?.value||'',scope=state.pref?.scope||'answers',search='',year='',limit=20,page=0,paperIndex=0,zoom=false,showHint=false,showExp=false,answerClosed=false,activeId=state.last,starMode=false;
function fileTitle(path){return path.split('/').pop().replace(/\.pdf$/i,'')}
function source(q){return q.paperLabel||((q.year==='2024'?'2024 北京卷':q.year==='2025'?'2025 全国Ⅰ卷':'2023 新高考Ⅰ卷')+' · 第 '+q.num+' 题')}
function localQ(q){return !!q?.ref && !q.ans}
function chosen(){return map.get(activeId)}
function activeList(){return orderedList()}
function handleSelect(id){activeId=id;state.last=id;showHint=false;showExp=false;answerClosed=false;persist()}
function b(id,label,cls='',disabled=false){return '<button data-act="'+esc(id)+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+label+'</button>'}
function sel(id,options,selected,label,cls=''){return '<select id="'+esc(id)+'" class="'+cls+'" aria-label="'+label+'">'+options.map(([v,n])=>'<option value="'+esc(v)+'" '+(v===selected?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select>'}
function pageHeader(title,k,right=''){return '<div class="sectionhead"><h2><span class="symbol">'+icon(k)+'</span>'+title+'</h2><span class="counter">'+right+'</span></div>'}
function filter(){let base=baseList(),stats=new Map();base.forEach(q=>{const v=q[filterMode];if(v)stats.set(v,(stats.get(v)||0)+1)});return '<div class="panel side filter"><h2>'+icon('filter')+'选题设置</h2><div class="filters"><div class="switch">'+b('topic','按知识点',filterMode==='topic'?'on':'')+b('chapter','按章节',filterMode==='chapter'?'on':'')+'</div><label class="field" for="filterVal">'+(filterMode==='chapter'?'选择章节':'选择知识点')+'</label>'+sel('filterVal',[['','全部'+(filterMode==='chapter'?'章节':'知识点')],...[...stats].sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,k+'（'+v+'）'])],value,'选择范围')+'<label class="field" for="scope">练习题库</label>'+sel('scope',[['answers','有参考答案的真题'],['methods','教师模式 · 可自动评步骤'],['guided','精讲真题 · 含分步解析'],['original','整库原题 · 按原卷练习'],['all','全部题目']],scope,'练习题库','scope')+'</div>'+orderControls()+'</div>'}
function displayCrop(q){let p=archive[q.ref.pi],item=q.ref.item;return (item.parts||[item]).map(part=>{let dims=p.sizes[part.page],[x,y,w,h]=part.box,src=p.pages[part.page];return '<div class="clip" style="aspect-ratio:'+w*dims[0]+'/'+h*dims[1]+'"><img alt="原卷第 '+q.num+' 题" '+paperImageAttrs(src)+' style="width:'+100/w+'%;left:'+(-100*x/w)+'%;top:'+(-100*y/h)+'%"></div>'}).join('')}
function answerRow(q){if(localQ(q))return rawInput(q);let picked=state.draft[q.id],done=state.done[q.id];return '<p class="qs">'+esc(q.stem)+'</p>'+(q.opts.length?'<div class="options">'+q.opts.map((s,i)=>{let k='ABCD'[i],cls='option '+(picked===k?'selected ':'')+(done&&q.ans.includes(k)?'correct':done&&picked===k?'wrong':'');return b('opt'+k,'<span class="letter">'+k+'</span>'+esc(s),cls,!!done)}).join('')+'</div>':'<label for="draft" class="field">填写答案</label><input class="fillanswer" id="draft" placeholder="输入你的答案" value="'+esc(picked||'')+'" '+(done?'disabled':'')+'>')}
function explanation(q){return answerPanel(q)}
function exerciseBody(q){
  const done=state.done[q.id], teacher=methodMode();
  const draft=state.methods[q.id]?.text||'';
  const controls=teacher?b('methodCheck','评阅方法','primary',!draft.trim()):actionFor(q);
  const tools=b('sheetToggle:'+q.id,state.sheetCart.includes(q.id)?'移出组卷':'加入组卷')+b('star',icon('star')+(state.stars[q.id]?'已收藏':'收藏'),state.stars[q.id]?'marked':'')+b('ask',icon('ask')+'AI 提问词');
  const hint=q.hint&&!teacher?b('hint',icon('bulb')+(showHint?'收起提示':'思路提示'),'textbtn'):'';
  const answers=teacher?b('methodReview',state.methods[q.id]?.review?'收起参考解法':'对照参考解法','textbtn'):
    (q.ans||autoChoice(keyFor(q))||!keyFor(q)?b('exp',(showExp||done&&!answerClosed)?'收起答案':'查看答案','textbtn'):'');
  return '<div class="qbody"><div class="tags"><span class="pill">'+(localQ(q)?'原卷题':q.opts.length?'单选题':'填空题')+'</span><span>'+esc(source(q))+'</span></div>'+modeBar(q)+
    (teacher?methodBody(q):answerRow(q))+'<div class="qactions">'+controls+'<div class="tools">'+tools+'</div></div>'+
    (teacher?methodPanel(q):answerPanel(q))+'<div class="qactions">'+hint+answers+(q.ref?b('paper','查看原卷','textbtn'):'')+'</div>'+blockControls(q)+'</div>';
}
function practice(){
  const list=activeList();
  if(list.length&&!list.some(q=>q.id===activeId))handleSelect(list[0].id);
  const q=list.length?chosen():null,i=list.indexOf(q),start=Math.floor(Math.max(i,0)/36)*36;
  const nav='<div class="qbottom">'+b('prev','上一题','',i===0)+b('next','下一题','',i===list.length-1)+'</div>';
  const grid=list.slice(start,start+36).map((v,j)=>b('go:'+v.id,String(start+j+1),'num '+(v.id===activeId?'current ':'')+(state.done[v.id]?'done':''))).join('');
  return '<div class="layout"><div class="panel">'+pageHeader(starMode?'收藏复练':'真题练习','pen',q?(i+1)+' / '+list.length:'0 题')+
    (q?exerciseBody(q)+nav:'<div class="empty">当前范围没有题目。</div>')+'</div><aside class="right">'+(starMode?'<div class="panel side">'+b('allSaved','返回收藏列表')+orderControls()+'</div>':filter())+
    '<div class="panel side"><h2>'+icon('grid')+'答题卡</h2><div class="gridnums">'+grid+'</div>'+(list.length>36?'<div class="archiveControls">'+b('jumpBack','前一组','',start===0)+b('jumpForward','后一组','',start+36>=list.length)+'</div>':'')+'</div></aside></div>';
}
function searchText(text){return text.normalize('NFKC').toLowerCase()}
function searchTerms(query){return searchText(query).trim().split(/\s+/).filter(Boolean)}
function paperRows(){
 const terms=searchTerms(search);
 const list=archive.map((p,i)=>({p,i})).filter(({p})=>{
   if(year&&p.path.split('/')[1]!==year)return false;
   const path=searchText(p.path);
   return terms.every(term=>path.includes(term));
 }).reverse();
 return '<p class="muted" role="status">共 '+list.length+' 份试卷</p>'+list.slice(0,limit).map(({p,i})=>'<div class="paperRow"><span class="symbol">'+icon('papers')+'</span><div><b>'+esc(fileTitle(p.path))+'</b><small>'+esc(p.path.split('/')[0])+' · '+p.pages.length+' 页</small></div>'+b('open:'+i,'打开原卷')+timedLink(i)+'</div>').join('')+(list.length>limit?b('more','加载更多试卷'):'')+(list.length?'':'<p>没有找到对应试卷，可更换年份或关键词。</p>')}
function papers(){let years=[...new Set(archive.map(p=>p.path.split('/')[1]))].sort().reverse();return '<section class="panel listPanel"><div class="listhead"><h2>'+icon('papers')+'历年试卷</h2>'+b('resetPapers','重置筛选','textbtn')+'</div><div class="searchrow"><input type="search" id="search" aria-label="搜索试卷，多个关键词用空格分隔" placeholder="年份、卷种或地区，如 2025 北京" value="'+esc(search)+'">'+sel('year',[['','全部年份'],...years.map(v=>[v,v+' 年'])],year,'年份')+'</div><div id="rows">'+paperRows()+'</div></section>'}
function reader(){let p=archive[paperIndex];if(!p)return papers();return '<section class="panel listPanel"><div class="listhead"><h2>'+esc(fileTitle(p.path))+'</h2>'+b('papers','返回目录')+'</div><div class="archiveControls">'+sel('page',p.pages.map((_,i)=>[String(i),'第 '+(i+1)+' 页']),String(page),'选择页码')+b('pagePrev','上一页','',!page)+b('pageNext','下一页','',page>=p.pages.length-1)+b('zoom',zoom?'适应宽度':'放大阅读')+(p.items.length?sel('inPaper',[['','按题号练习'],...p.items.map((v,j)=>[String(j),'第 '+v.n+' 题'])],'','按题号练习'):'')+b('pageAsk','就本页提问')+timedLink(paperIndex)+(paperAnswerIndex[paperIndex]?b('paperKeys',detailsOpen?'收起答案':'全卷答案'):'')+'</div>'+(detailsOpen?paperReference(paperIndex):'')+'<div class="gallery"><img class="archiveImg '+(zoom?'zoom':'')+'" '+paperImageAttrs(p.pages[page])+' alt="原卷第 '+(page+1)+' 页"></div>'+'</section>'}
function saved(){let rows=Object.keys(state.stars).reverse().map(id=>map.get(id)).filter(Boolean);return '<section class="panel listPanel"><div class="listhead"><h2>'+icon('star')+'我的收藏</h2><small>'+rows.length+' 题 · 保存在当前浏览器</small></div>'+(!rows.length?'<div class="empty">做题时点「收藏」，就能在这里重新练习。<p>'+b('practice','去练习','primary')+'</p></div>':rows.map(q=>'<div class="paperRow"><div><b>'+esc(source(q))+'</b><small>'+esc(q.topic)+' · '+esc((q.stem||'原卷题目').slice(0,42))+'</small></div>'+b('fav:'+q.id,'复练')+b('remove:'+q.id,'取消收藏')+'</div>').join(''))+'</section>'}
function render(){
 if(view!=='worksheet')document.getElementById('worksheetPageRule')?.remove();
 metrics();
 const nav=view==='single'?'practice':view==='worksheet'?'builder':starMode&&view==='practice'?'saved':['reader','exam'].includes(view)?'papers':view==='result'?'stats':view;
 document.body.dataset.view=view;
 document.querySelectorAll('nav a').forEach(a=>{
   const active=a.dataset.nav===nav;
   a.classList.toggle('active',active);
   if(active)a.setAttribute('aria-current','page');
   else a.removeAttribute('aria-current');
 });
 const content={builder:mathBuilder,worksheet:mathWorksheet,single:singleView,reader,papers,saved,stats:()=>summary()+methodStats()+singleHistory(),exam:examView,result:resultView,practice};
 app.innerHTML=(view==='exam'?'':examStrip())+singleStrip()+(content[view]||practice)();
}
function navigate(v){if(location.hash!=='#'+v)history.pushState(null,'','#'+v);route()}
function route(){let h=location.hash.slice(1),m=h.match(/^paper-(\d+)$/);if(h==='builder'||h.startsWith('worksheet/')){view=h==='builder'?'builder':'worksheet';starMode=false}else if(h.startsWith('single-')){sessionId=h.slice(7);view='single';starMode=false}else if(h==='exam'){view='exam';starMode=false;if(!liveExam()&&state.exams.length){visibleResult=state.exams.at(-1).id;view='result'}}else if(h.startsWith('result-')){view='result';starMode=false;visibleResult=h.slice(7)}else if(m&&archive[+m[1]]){if(paperIndex!==+m[1])page=0;paperIndex=+m[1];view='reader'}else if(h.startsWith('q-')&&map.has(h.slice(2))){view='practice';starMode=false;value='';scope=keyFor(map.get(h.slice(2)))?'answers':'original';handleSelect(map.get(h.slice(2)).id)}else if(h==='review'){view='practice';starMode=true}else{if(h==='practice'){scope=state.pref.scope||'answers';value=state.pref.value||'';filterMode=state.pref.filterMode||'topic'}view=['papers','saved','stats'].includes(h)?h:'practice';starMode=false}render()}
function clean(v){return v.normalize('NFKC').replace(/\s/g,'').replace(/−/g,'-').replace(/，/g,',')}
function openAsk(solution=false,fromPage=false){return openQuestionPrompt(chosen(),fromPage,solution)}
function originUrl(path){return 'https://github.com/deekur/gaokaomath/blob/main/'+path.split('/').map(encodeURIComponent).join('/')}
$('#saveImage').onclick=async()=>{try{let {p,parts}=window.askImage;let segments=await Promise.all(parts.map(async part=>{let im=new Image();im.src=window.mathOffline?await mathOffline.read(p.pages[part.page]):p.pages[part.page];await im.decode();let [x,y,w,h]=part.box;return [im,x*im.width,y*im.height,w*im.width,h*im.height]}));let c=document.createElement('canvas');c.width=Math.ceil(Math.max(...segments.map(s=>s[3])));c.height=Math.ceil(segments.reduce((v,s)=>v+s[4],0));let g=c.getContext('2d'),top=0;g.fillStyle='white';g.fillRect(0,0,c.width,c.height);for(const [im,x,y,w,h] of segments){g.drawImage(im,x,y,w,h,0,top,w,h);top+=h}c.toBlob(blob=>{if(!blob)return;let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='高考数学原题.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)});$('#copyStatus').textContent='题图已准备下载，可附到 ChatGPT 对话中。'}catch{$('#copyStatus').textContent='题图暂时无法保存，可截图后提问。'}};
function promptText(){return responsePrompt()}
$('#closeDialog').onclick=()=>$('#ask').close();$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(promptText());$('#copyStatus').textContent='提问已复制。'}catch{$('#promptPreview').closest('details').open=true;refreshPrompt();$('#promptPreview').select();$('#copyStatus').textContent='请长按复制已选中的文字。'}};$('#send').onclick=launchPrompt;
function onPaperSearch(e){
 if(e.target.id!=='search'||e.isComposing||e.target.value===search)return;
 search=e.target.value;limit=20;$('#rows').innerHTML=paperRows();
}
app.addEventListener('compositionend',onPaperSearch);
app.addEventListener('input',onPaperSearch);
app.addEventListener('input',e=>{if(e.target.id==='draft'){state.draft[activeId]=e.target.value;persist();const submit=$('[data-act="submit"]');if(submit)submit.disabled=!e.target.value.trim()}});
app.addEventListener('change',e=>{let v=e.target.value;switch(e.target.id){case'filterVal':value=v;activeId=null;rememberFilters();break;case'scope':scope=v;if(v==='methods')state.pref.methodMode=true;value='';activeId=null;rememberFilters();break;case'year':year=v;limit=20;$('#rows').innerHTML=paperRows();return;case'page':page=+v;break;case'inPaper':if(v!=='')navigate('q-r'+paperIndex+'-'+v);return;default:return}render()});
app.addEventListener('click',e=>{let el=e.target.closest('[data-act]');if(!el)return;let a=el.dataset.act,[cmd,arg]=a.split(':'),q=chosen();if(mathSheetClick(cmd,arg)||featureClick(cmd,arg,q)||studyClick(cmd,arg,q))return;if(a.startsWith('opt')){state.draft[activeId]=a.slice(3);persist();render();return}switch(cmd){case'star':if(state.stars[activeId])delete state.stars[activeId];else state.stars[activeId]=true;break;case'remove':delete state.stars[arg];break;case'submit':grade(q);return;case'record':state.done[activeId]={manual:true};break;case'retry':delete state.done[activeId];delete state.draft[activeId];showExp=false;break;case'hint':showHint=!showHint;if(showHint)recordEvent(q.id,'hint');break;case'exp':{const was=showExp||!!state.done[q.id]&&!answerClosed;showExp=!was;answerClosed=was;break}case'ask':case'askSolution':recordEvent(q.id,'ask');openAsk(cmd==='askSolution');return;case'pageAsk':openAsk(false,true);return;case'chapter':case'topic':filterMode=cmd;value='';rememberFilters();break;case'prev':case'next':case'jumpBack':case'jumpForward':{let list=activeList(),i=list.indexOf(q),idx=cmd==='next'?i+1:cmd==='prev'?i-1:cmd==='jumpBack'?Math.floor(i/36)*36-36:Math.floor(i/36)*36+36;handleSelect(list[idx].id);break}case'go':handleSelect(arg);break;case'fav':handleSelect(arg);navigate('review');return;case'allSaved':navigate('saved');return;case'practice':case'papers':navigate(cmd);return;case'resetPapers':search=year='';limit=20;render();$('#search').focus();return;case'open':paperIndex=+arg;page=0;zoom=false;detailsOpen=false;referenceN='';navigate('paper-'+arg);return;case'paper':paperIndex=q.ref.pi;page=q.ref.item.page;zoom=false;navigate('paper-'+paperIndex);return;case'pagePrev':page--;break;case'pageNext':page++;break;case'zoom':zoom=!zoom;break;case'more':limit+=30;break;default:return}persist();render()});
async function start(){try{state=await studyRecords.init();filterMode=state.pref.filterMode||'topic';value=state.pref.value||'';scope=state.pref.scope||'answers';activeId=state.last;initLearning();initTraining();[bank,archive,answerIndex,supplemental,paperAnswerIndex,answerPages,examPages,rubrics,familyRubrics]=await Promise.all(['bank.json','archive.json','answers.json','recent-answers.json','paper-answer-index.json','answer-pages.json','exam-pages.json','method-rubrics.json','method-families.json'].map(f=>readMathJSON(f)));qb=[...bank];archive.forEach((p,pi)=>{paperByPath.set(p.path,pi);p.items.forEach((item,j)=>{let match=bank.find(q=>q.source===p.path&&q.num===item.n);if(match){match.ref={pi,item,index:j};map.set('r'+pi+'-'+j,match);return}qb.push({id:'r'+pi+'-'+j,ref:{pi,item,index:j},chapter:item.chapter||'待分类',topic:item.topic||'待分类',source:p.path,paperLabel:fileTitle(p.path)+' · 第 '+item.n+' 题',num:item.n,stem:item.text||''})})});qb=[...bank,...qb.filter(localQ).sort((a,b)=>b.source.split('/')[1].localeCompare(a.source.split('/')[1]))];qb.forEach(q=>map.set(q.id,q));$('#paperCount').textContent=archive.length;route();tickExam();singleTick();setInterval(()=>{tickExam();singleTick()},500);window.addEventListener('hashchange',route)}catch(err){app.innerHTML='<div class="box">题库暂时未能载入。<button onclick="location.reload()">重新载入</button></div>';console.error(err)}}start();
