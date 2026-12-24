const defaultSheetFilters={year:'',chapter:'',topic:'',pool:'keys',used:'',query:''};
const sheetFilters={...defaultSheetFilters};
const sheetPageSize=12;
let sheetPage=1,sheetRandomCount=5,sheetPart='questions',sheetPreview='',sheetMessage='',printBusy=false;
const sheetLoads=new Map();
function sheetId(){return globalThis.crypto?.randomUUID?.()||'p'+Date.now().toString(36)+Math.random().toString(36).slice(2)}
function sheetYear(q){return String(q.year||q.source?.split('/')[1]||'')}
function noteSheet(text){sheetMessage=text;const el=document.getElementById('sheetMessage');if(el)el.textContent=text}
// Only cache immutable bank data. Favorites and prior use can change in another tab.
let sheetOptionsIndex;
const sheetText = new WeakMap();
function getSheetOptions(){
 if(sheetOptionsIndex)return sheetOptionsIndex;
 const years=new Set(),topicsByChapter=new Map([['',new Set()]]);
 for(const q of qb){
   const year=sheetYear(q);
   if(year)years.add(year);
   if(!topicsByChapter.has(q.chapter))topicsByChapter.set(q.chapter,new Set());
   if(q.topic){
     topicsByChapter.get('').add(q.topic);
     topicsByChapter.get(q.chapter).add(q.topic);
   }
 }
 sheetOptionsIndex={years:[...years].sort().reverse(),chapters:[...topicsByChapter.keys()].filter(Boolean).sort(),topicsByChapter};
 return sheetOptionsIndex;
}
function sheetPool(){
 const f=sheetFilters,terms=searchTerms(f.query);
 return qb.filter(q=>{
   if((f.year&&sheetYear(q)!==f.year)||(f.chapter&&q.chapter!==f.chapter)||(f.topic&&q.topic!==f.topic))return false;
   if(f.used&&(f.used==='old')!==!!state.sheetUsed[q.id])return false;
   if((f.pool==='favorites'&&!state.stars[q.id])||(f.pool==='keys'&&!keyFor(q)))return false;
   if(!terms.length)return true;
   if(!sheetText.has(q))sheetText.set(q,searchText([source(q),q.topic,q.chapter,q.stem].join(' ')));
   const text=sheetText.get(q);
   return terms.every(term=>text.includes(term));
 });
}
function unusedQuestions(rows){
 const cart=new Set(state.sheetCart);
 return rows.filter(q=>!state.sheetUsed[q.id]&&!cart.has(q.id));
}
function sheetPageRows(rows){
 const start=(sheetPage-1)*sheetPageSize;
 return rows.slice(start,start+sheetPageSize);
}
function originalProblem(q){
 if(localQ(q))return displayCrop(q);
 return '<p class="sheetStem">'+mathText(q.stem)+'</p>'+(q.opts?.length?'<div class="sheetOptions">'+q.opts.map((v,i)=>'<div><b>'+String.fromCharCode(65+i)+'.</b> '+mathText(v)+'</div>').join('')+'</div>':'');
}
function sheetOptions(id,label,values,selected){
 const opts=[['','全部'+label],...values.map(v=>[v,v])];return sel(id,opts,selected,label);
}
function mathBuilder(){
 const {years:yrs,chapters:ch,topicsByChapter}=getSheetOptions();
 const topics=[...topicsByChapter.get(sheetFilters.chapter)].sort();
 const rows=sheetPool();
 return '<section class="panel listPanel sheetHeader"><div class="listhead"><h2>'+icon('pen')+'选题组卷</h2>'+b('sheetReset','重置筛选','textbtn')+'</div><div class="sheetFilters">'+
 '<input type="search" id="sheetQuery" aria-label="搜索题目，多个关键词用空格分隔" placeholder="搜题干、卷名或考点，如 2025 复数" value="'+esc(sheetFilters.query)+'">'+
 sheetOptions('sheetYear','年份',yrs,sheetFilters.year)+sheetOptions('sheetChapter','章节',ch,sheetFilters.chapter)+sheetOptions('sheetTopic','知识点',topics,sheetFilters.topic)+
 sel('sheetPool',[['keys','有答案或解析'],['all','全部题目'],['favorites','我的收藏']],sheetFilters.pool,'题源范围')+
 sel('sheetUsed',[['','全部选用状态'],['new','仅未选过'],['old','仅已选过']],sheetFilters.used,'选用状态')+'</div></section>'+
 '<div class="layout sheetLayout"><section class="panel listPanel" id="sheetRows">'+sheetRows(rows)+'</section><aside class="panel side cartPanel" id="sheetCart">'+sheetBasket(rows)+'</aside></div>'+sheetHistory();
}
function sheetRows(rows){
 const pages=Math.max(1,Math.ceil(rows.length/sheetPageSize));
 sheetPage=Math.max(1,Math.min(pages,sheetPage));
 const pageRows=sheetPageRows(rows),cart=new Set(state.sheetCart);
 const count=pageRows.filter(q=>!cart.has(q.id)).length;
 const header='<div class="listhead"><h2 id="sheetListTitle" tabindex="-1">题目列表</h2>'+
   '<small role="status">共 '+rows.length+' 题 · 本卷已选 '+cart.size+' 题</small>'+
   (rows.length?b('sheetAddPage',count?'加入本页剩余 '+count+' 题':'本页已全选','',!count):'')+'</div>';
 if(!rows.length)return header+'<div class="empty">没有符合条件的题目。'+b('sheetReset','重置筛选','textbtn')+'</div>';
 return header+pageRows.map(q=>{
   const inputId='sheet-pick-'+esc(q.id);
   return '<div class="sheetRow"><div class="sheetPick"><input type="checkbox" id="'+inputId+'" data-sheet-id="'+esc(q.id)+'" aria-label="选入 '+esc(source(q))+'" '+(cart.has(q.id)?'checked':'')+'>'+
     '<label for="'+inputId+'"><b>'+esc(source(q))+'</b><span>'+esc(q.chapter)+' · '+esc(q.topic)+(state.sheetUsed[q.id]?' <span class="usedMark">已选过</span>':'')+(keyFor(q)?'':' · 暂缺答案')+'</span></label>'+
     b('sheetPeek:'+q.id,sheetPreview===q.id?'收起':'预览')+'</div>'+
     (sheetPreview===q.id?'<div class="sheetSample">'+originalProblem(q)+'</div>':'')+'</div>';
 }).join('')+
 '<form class="sheetActions" id="sheetPager"><button type="button" data-act="sheetBack" '+(sheetPage<=1?'disabled':'')+'>上一页</button>'+
 '<input type="number" aria-label="跳转页码" id="sheetPageNumber" min="1" max="'+pages+'" required value="'+sheetPage+'"><small>/ '+pages+' 页</small>'+
 '<button type="submit">跳转</button><button type="button" data-act="sheetForward" '+(sheetPage>=pages?'disabled':'')+'>下一页</button></form>';
}
function showSheetPage(pageNumber){
 sheetPage=pageNumber;sheetPreview='';
 document.getElementById('sheetRows').innerHTML=sheetRows(sheetPool());
 const title=document.getElementById('sheetListTitle');
 title.focus({preventScroll:true});
 title.scrollIntoView({block:'start'});
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='sheetPager')return;
 e.preventDefault();
 showSheetPage(document.getElementById('sheetPageNumber').valueAsNumber);
});
function paperSizeField(id,value) {
 return '<label class="field" for="'+id+'">纸张规格</label>'+sel(id,[['A4','A4 纵向 · 210 × 297 mm'],['A3','A3 纵向 · 297 × 420 mm']],worksheetSize(value),'纸张规格');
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
function sheetBasket(rows){
 const ids=state.sheetCart,remaining=unusedQuestions(rows).length;
 return cartToggle(ids.length+' 题')+'<div id="cartBody"><h2>我的组卷 · '+ids.length+' 题</h2><label class="field" for="worksheetTitle">试卷名称</label><input id="worksheetTitle" maxlength="80" value="'+esc(state.sheetTitle??'高考数学专项练习')+'">'+paperSizeField('sheetSize',state.pref.sheetSize)+'<label class="field" for="sheetCount">随机题数 · 可抽 '+remaining+' 题</label><div class="sheetActions"><input id="sheetCount" type="number" min="1" max="'+Math.max(1,remaining)+'" value="'+Math.min(sheetRandomCount,Math.max(remaining,1))+'">'+b('sheetRandom','随机加入','',!remaining)+'</div><small>随机只抽当前范围内从未选过的题。</small>'+
 '<ol class="sheetBasketList">'+ids.map(id=>{const q=map.get(id);return q?'<li><span>'+esc(source(q))+'</span>'+b('sheetToggle:'+id,'移出','textbtn')+'</li>':''}).join('')+'</ol>'+
 '<div class="sheetActions">'+b('makeWorksheet','生成试卷','primary',!ids.length)+b('sheetClear','清空本卷','',!ids.length)+'</div><p id="sheetMessage" role="status">'+esc(sheetMessage)+'</p></div>';
}
function sheetHistory(){return '<section class="panel listPanel"><div class="listhead"><h2>已生成的试卷</h2><small>'+state.worksheets.length+' 份</small></div>'+
 (state.worksheets.length?state.worksheets.slice().reverse().map(s=>'<div class="paperRow"><div><b>'+esc(s.title)+'</b><small>'+s.ids.length+' 题 · '+worksheetSize(s.size)+'</small>'+worksheetMeta(s.at)+'</div>'+b('openWorksheet:'+esc(s.id),'打开试卷')+'</div>').join(''):'<p class="muted">生成的试卷会保存在这里，可以再次打印。</p>')+'</section>'+sheetDownloadHistory()}
function sheetDownloadHistory(){
 const records=state.sheetDownloads||[];
 return '<section class="panel listPanel"><div class="listhead"><h2>试卷下载记录</h2><small>'+records.length+' 次</small></div><p class="muted">记录每次 HTML 试卷下载的时间、纸张及版本。可在「数据管理」导出备份。</p>'+
 (records.length?records.slice().reverse().map(d=>'<div class="paperRow"><div><b>'+esc(d.filename)+'</b><small>'+esc(new Date(d.at).toLocaleString('zh-CN',{hour12:false}))+' · '+d.size+' · '+(d.answer?'答案卷':'学生卷')+'</small></div>'+b('redownloadWorksheet:'+d.id,'再次下载')+'</div>').join(''):'<p class="muted">下载第一份学生卷或答案卷后，可在这里再次下载。</p>')+'</section>';
}
function currentWorksheet(){const id=location.hash.slice('#worksheet/'.length);return state.worksheets.find(s=>s.id===id)}
function loadSheetAnswers(sheet){
 const indices=[...new Set(sheet.ids.map(id=>map.get(id)).filter(q=>q?.ref&&!q.ans&&answerIndex[q.id]).map(q=>q.ref.pi))];
 return Promise.all(indices.map(pi=>{
   if(paperCache.has(pi))return;
   if(!sheetLoads.has(pi))sheetLoads.set(pi,readMathJSON('paper-answers/'+pi+'.json').then(d=>{paperCache.set(pi,d)}).finally(()=>sheetLoads.delete(pi)));
   return sheetLoads.get(pi);
 }));
}
function printableAnswer(q){
 const k=fullKey(q),steps=q.steps?.map((s,i)=>'<p>'+(i+1)+'. '+mathText(s)+'</p>').join('')||'';
 if(!k)return '<p class="muted">本题暂无已核对的参考答案。</p>';
 return (k.answer?'<p><b>答案　</b>'+mathText(k.answer)+'</p>':'')+steps+(k.solution?'<div class="sheetSolution">'+mathText(k.solution)+'</div>':'');
}
function worksheetArticle(sheet,answer){
 return '<article class="mathSheet"><h1>'+esc(sheet.title)+'</h1><div class="sheetEdition">'+(answer?'参考答案与解析':'学生练习卷')+' · 共 '+sheet.ids.length+' 题 · '+worksheetSize(sheet.size)+' 纵向</div>'+worksheetMeta(sheet.at)+sheet.ids.map((id,i)=>{
   const q=map.get(id);if(!q)return '';
   return '<section class="sheetProblem"><h3>第 '+(i+1)+' 题</h3><p class="sheetSource">'+esc(source(q))+'</p>'+(answer?printableAnswer(q):originalProblem(q))+'</section>';
 }).join('')+'</article>';
}
function mathWorksheet(){
 const sheet=currentWorksheet();if(!sheet)return '<div class="panel listPanel"><h2>当前浏览器中没有这份试卷。</h2>'+b('sheetHome','返回选题组卷')+'</div>';
 setWorksheetPrintSize(sheet.size);
 return '<section class="panel listPanel"><div class="sheetActions">'+b('sheetHome','返回组卷')+b('sheetNew','另组一卷')+b('sheetQuestions','查看题卷',sheetPart==='questions'?'primary':'')+b('sheetKeys','查看答案',sheetPart==='answers'?'primary':'')+'</div><div class="sheetOutput"><div>'+paperSizeField('worksheetSize',sheet.size)+'</div><div class="sheetActions">'+b('sheetSaveQ','下载学生卷 HTML','primary')+b('sheetSaveA','下载答案卷 HTML')+b('sheetPrintQ','打印学生卷 / PDF')+b('sheetPrintA','打印答案卷 / PDF')+'</div></div><p class="muted">HTML 文件包含题图与公式，双击即可离线阅读。在打印窗口可选择「另存为 PDF」。</p><p id="sheetMessage" role="status">'+esc(sheetMessage)+'</p>'+worksheetArticle(sheet,sheetPart==='answers')+'</section>';
}
async function showSheetKeys(sheet){
 noteSheet('正在读取解析…');
 try{await loadSheetAnswers(sheet);if(view==='worksheet'&&currentWorksheet()?.id===sheet.id){sheetPart='answers';sheetMessage='';render()}}
 catch{noteSheet('解析未能完整读取，请再次点击「查看答案」重试。')}
}
async function printMathSheet(sheet,answer){
 if(printBusy)return;printBusy=true;const root=document.getElementById('mathPrint');noteSheet('正在准备打印…');
 try{
   if(answer)await loadSheetAnswers(sheet);
   if(view!=='worksheet'||currentWorksheet()?.id!==sheet.id)return;
   root.innerHTML=worksheetArticle(sheet,answer);
   document.body.classList.add('printingMath');
   setWorksheetPrintSize(sheet.size);
   await hydratePaperImages(root);
   await Promise.all([...root.querySelectorAll('img')].map(img=>img.decode?img.decode():new Promise((ok,no)=>{if(img.complete)return img.naturalWidth?ok():no();img.onload=ok;img.onerror=no})));
   if(document.fonts)await document.fonts.ready;
   if(view!=='worksheet'||currentWorksheet()?.id!==sheet.id){document.body.classList.remove('printingMath');return}
   noteSheet('');window.print();
 }catch{document.body.classList.remove('printingMath');noteSheet('有题图或解析未读取成功，请重新打印。')}
 finally{printBusy=false}
}
window.addEventListener('beforeprint',()=>{if(!document.body.classList.contains('printingMath')&&view==='worksheet'&&currentWorksheet()){
 document.getElementById('mathPrint').innerHTML=worksheetArticle(currentWorksheet(),sheetPart==='answers');document.body.classList.add('printingMath');
}});
window.addEventListener('afterprint',()=>{document.body.classList.remove('printingMath');document.getElementById('mathPrint').replaceChildren()});
function markSheetQuestion(id){
 if(!map.has(id))return;
 if(state.sheetCart.includes(id)){state.sheetCart=state.sheetCart.filter(k=>k!==id);sheetMessage='已移出当前试卷。'}
 else{sheetMessage=state.sheetUsed[id]?'这道题曾经选过，已按你的选择加入本卷。':'已加入本卷。';state.sheetCart.push(id);state.sheetUsed[id]=Date.now()}
 persist();render();
}
function mathSheetClick(cmd,id){
 switch(cmd){
 case 'sheetToggle':markSheetQuestion(id);break;
 case 'sheetReset':
   Object.assign(sheetFilters,defaultSheetFilters);sheetPage=1;sheetPreview='';sheetMessage='';
   render();document.getElementById('sheetQuery').focus();break;
 case 'sheetPeek':
   sheetPreview=sheetPreview===id?'':id;
   document.getElementById('sheetRows').innerHTML=sheetRows(sheetPool());
   document.querySelector('[data-act="sheetPeek:'+id+'"]')?.focus({preventScroll:true});break;
 case 'sheetBack':case 'sheetForward':showSheetPage(sheetPage+(cmd==='sheetBack'?-1:1));break;
 case 'sheetAddPage':{
   const chosen=new Set(state.sheetCart);
   const add=sheetPageRows(sheetPool()).filter(q=>!chosen.has(q.id));
   for(const q of add){state.sheetCart.push(q.id);state.sheetUsed[q.id]=Date.now()}
   sheetMessage='已加入本页的 '+add.length+' 道题。';persist();render();
   document.getElementById('sheetListTitle').focus({preventScroll:true});break}

 case 'sheetRandom':{
   const n=Number(document.getElementById('sheetCount').value),pool=unusedQuestions(sheetPool());
   if(!Number.isSafeInteger(n)||n<1||n>pool.length){noteSheet('请输入 1 至 '+pool.length+' 之间的整数。');break}
   const picked=mix(pool,newSeed()).slice(0,n);for(const q of picked){state.sheetCart.push(q.id);state.sheetUsed[q.id]=Date.now()}
   sheetRandomCount=n;sheetMessage='加入了 '+n+' 道此前未选过的题。';persist();render();break}
 case 'sheetClear':state.sheetCart=[];sheetMessage='本卷已清空，选用记录已保留。';persist();render();break;
 case 'makeWorksheet':{if(!state.sheetCart.length)break;
   const sheet={id:sheetId(),at:Date.now(),size:worksheetSize(state.pref.sheetSize),title:state.sheetTitle?.trim()||'高考数学专项练习',ids:[...state.sheetCart]};
   state.worksheets.push(sheet);persist();sheetPart='questions';sheetMessage='';navigate('worksheet/'+sheet.id);break}
 case 'openWorksheet':sheetPart='questions';sheetMessage='';navigate('worksheet/'+id);break;
 case 'sheetNew':state.sheetCart=[];persist();
 case 'sheetHome':sheetMessage='';navigate('builder');break;
 case 'sheetQuestions':sheetPart='questions';sheetMessage='';render();break;
 case 'sheetKeys':showSheetKeys(currentWorksheet());break;
 case 'sheetSaveQ':case 'sheetSaveA':downloadWorksheet(currentWorksheet(),cmd==='sheetSaveA');break;
 case 'redownloadWorksheet':{
   const item=state.sheetDownloads?.find(d=>d.id===id),sheet=item&&state.worksheets.find(s=>s.id===item.sheetId);
   if(sheet)downloadWorksheet(sheet,item.answer,item.size);
   break}
 case 'sheetPrintQ':case 'sheetPrintA':printMathSheet(currentWorksheet(),cmd==='sheetPrintA');break;
 default:return false;
 }
 return true;
}
document.addEventListener('input',e=>{
 if(e.target.id==='worksheetTitle'){state.sheetTitle=e.target.value;persist()}
 if(e.target.id==='sheetCount'&&e.target.validity.valid&&e.target.value)sheetRandomCount=e.target.valueAsNumber;
});
function onSheetSearch(e){
 if(e.target.id==='sheetQuery'&&!e.isComposing&&e.target.value!==sheetFilters.query){
   sheetFilters.query=e.target.value;sheetPage=1;sheetPreview='';noteSheet('');
   const rows=sheetPool();
   document.getElementById('sheetRows').innerHTML=sheetRows(rows);
   const remaining=unusedQuestions(rows).length;
   const count=document.getElementById('sheetCount');
   const label=document.querySelector('label[for="sheetCount"]');
   const random=document.querySelector('[data-act="sheetRandom"]');
   if(count){count.max=Math.max(1,remaining);count.value=Math.min(sheetRandomCount,Number(count.max))}
   if(label)label.textContent='随机题数 · 可抽 '+remaining+' 题';
   if(random)random.disabled=!remaining;
 }
}
document.addEventListener('input',onSheetSearch);
document.addEventListener('compositionend',onSheetSearch);
const sheetFilterFields={sheetYear:'year',sheetChapter:'chapter',sheetTopic:'topic',sheetPool:'pool',sheetUsed:'used'};
document.addEventListener('change',e=>{
 if(e.target.id==='sheetSize'){state.pref.sheetSize=worksheetSize(e.target.value);persist();return}
 if(e.target.id==='worksheetSize'){const sheet=currentWorksheet();if(sheet){sheet.size=worksheetSize(e.target.value);persist();render()}return}
 const id=e.target.dataset.sheetId;
 if(id){
   markSheetQuestion(id);
   const next=document.getElementById(e.target.id)||document.getElementById('sheetListTitle');
   next?.focus({preventScroll:true});return;
 }
 const k=sheetFilterFields[e.target.id];if(!k)return;sheetFilters[k]=e.target.value;if(k==='chapter')sheetFilters.topic='';sheetPage=1;sheetPreview='';sheetMessage='';render();
 document.getElementById(e.target.id).focus({preventScroll:true});
});
