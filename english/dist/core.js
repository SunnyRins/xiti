'use strict';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='xiti-english-v1';
let bank=[],byId=new Map(),state,view='builder',focusId='',paperId='',sessionId='',sheetPart='questions',page=1,toastId;
let filters={query:'',year:'',chapter:'',topic:'',status:''},shufflePractice=false;
function englishDefaults(){return {used:{},cart:[],title:'高考英语语法填空专项练习',favorites:{},drafts:{},papers:[],sessions:[],attempts:[],blocks:{},help:{},randomSeen:[]}}
const studyRecords=createStudyRecords(KEY,'英语',englishDefaults,(saved,refresh=true)=>{state=saved;if(refresh&&bank.length){route();tick()}});
function validStudyBackup(s){
 const validIDs=ids=>Array.isArray(ids)&&ids.every(id=>byId.has(id));
 return validIDs(s.cart)&&validIDs(s.randomSeen)&&s.papers.every(p=>p&&typeof p.title==='string'&&typeof p.id==='string'&&Number.isFinite(p.at)&&validIDs(p.ids))&&s.sessions.every(r=>r&&typeof r.id==='string'&&Number.isFinite(r.deadline)&&r.deadline>=0&&Number.isFinite(r.started)&&validIDs(r.ids)&&r.ids.length&&Number.isInteger(r.current)&&r.current>=0&&r.current<r.ids.length&&r.values)&&s.attempts.every(a=>a&&byId.has(a.pid)&&a.grades)&&Object.values(s.drafts).every(d=>d&&d.values);
}
function change(fn){const result=fn(state);studyRecords.save(state);return result}
function notice(text){const t=$('#toast');t.textContent=text;t.classList.add('on');clearTimeout(toastId);toastId=setTimeout(()=>t.classList.remove('on'),3200)}
function button(act,label,cls='',disabled=false){return '<button type="button" data-act="'+esc(act)+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>'}
function select(name,arr,val,label){return '<select id="'+name+'" aria-label="'+esc(label)+'">'+arr.map(([k,s])=>'<option value="'+esc(k)+'" '+(String(k)===String(val)?'selected':'')+'>'+esc(s)+'</option>').join('')+'</select>'}
function uuid(){return globalThis.crypto?.randomUUID?.()||('id'+Date.now().toString(36)+Math.random().toString(36).slice(2))}
function sample(rows,n){let copy=rows.slice();for(let i=0;i<n;i++){const j=i+Math.floor(Math.random()*(copy.length-i));[copy[j],copy[i]]=[copy[i],copy[j]]}return copy.slice(0,n)}
function normalize(s){return String(s||'').normalize('NFKC').replace(/[‘’]/g,"'").replace(/[‐‑–]/g,'-').replace(/\s+/g,' ').trim().toLowerCase()}
function chapter(t){
 if(/非谓语|不定式|动名词|分词/.test(t))return '非谓语动词';
 if(/时态|语态|一致|谓语|情态|虚拟|动词/.test(t))return '谓语动词';
 if(/从句|连词|连接|关系|句式|强调|倒装|并列/.test(t))return '复合句与句式';
 if(/词性|词形|派生|构词|名词|副词|形容词|比较|最高|数词/.test(t))return '词形与词类';
 if(/介词|冠词|代词|限定词|固定|搭配/.test(t))return '虚词与搭配';
 return '综合语法';
}
function topicList(p){return [...new Set(p.blanks.map(b=>b.topic||'综合语法'))]}
function label(p){const s=String(p.paper);return s.includes(String(p.year))?s:p.year+' '+s}
function filtered(p){const topics=topicList(p);return (!filters.year||String(p.year)===filters.year)&&(!filters.chapter||topics.some(t=>chapter(t)===filters.chapter))&&(!filters.topic||topics.includes(filters.topic))&&(!filters.status||(filters.status==='unused'?!state.used[p.id]:!!state.used[p.id]))&&(!filters.query||(label(p)+' '+p.title+' '+p.paragraphs.join(' ')).toLowerCase().includes(filters.query.trim().toLowerCase()))}
function getItems(){return bank.filter(filtered)}
function filterUI(){const topics=[...new Set(bank.flatMap(topicList))].sort(),years=[...new Set(bank.map(p=>p.year))].sort((a,b)=>b-a),chs=[...new Set(topics.map(chapter))];return '<div class="filters"><div class="row"><input class="search" type="search" id="query" value="'+esc(filters.query)+'" aria-label="搜索篇目" placeholder="搜索年份、卷别或英文关键词">'+select('year',[['','全部年份'],...years.map(s=>[s,s+' 年'])],filters.year,'年份')+select('chapter',[['','全部章节'],...chs.map(s=>[s,s])],filters.chapter,'语法章节')+select('topic',[['','全部考点'],...topics.filter(t=>!filters.chapter||chapter(t)===filters.chapter).map(s=>[s,s])],filters.topic,'语法考点')+select('status',[['','全部选用状态'],['unused','仅未选过'],['used','仅已选过']],filters.status,'选用状态')+'</div></div>'}
function blankText(p){return p.paragraphs.join('\n\n').replace(/\{\{(\d+)\}\}/g,(_,n)=>'('+n+') __________')}
function passage(p,mode,values={},grades={}){
 const paras=p.paragraphs.map(s=>{
  if(/^[ABC]$/.test(s.trim()))return '<p class="sectionLetter">'+esc(s.trim())+'</p>';
  const html=esc(s).replace(/\{\{(\d+)\}\}/g,(_,n)=>{
   const num='<sup class="gapNo">'+n+'</sup>';
   if(mode==='read'||mode==='print')return '<span class="printGap">'+num+'<span class="line"></span></span>';
   const k=grades[n];return num+'<input aria-label="第 '+n+' 空" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="100" class="gap '+(k===true?'correct':k===false?'wrong':'')+'" data-gap="'+n+'" value="'+esc(values[n]||'')+'" '+(mode==='result'?'readonly':'')+'>';
  });return '<p>'+html.replace(/\n/g,'<br>')+'</p>'
 });return '<div class="passage" lang="en">'+paras.join('')+'</div>';
}
function answers(p,verbose=true){
 const headings=new Map();let section='';
 for(const paragraph of p.paragraphs){
   if(/^[ABC]$/.test(paragraph.trim())){section=paragraph.trim();continue}
   const match=paragraph.match(/\{\{(\d+)\}\}/);
   if(section&&match){headings.set(Number(match[1]),section);section=''}
 }
 return p.blanks.map(b=>(headings.has(+b.n)?'<p class="answerSectionLetter">'+headings.get(+b.n)+'</p>':'')+'<div class="ansrow"><b>'+esc(b.n)+'. '+b.answers.map(esc).join(' / ')+'</b>'+(verbose?' <span class="tag">'+esc(b.topic)+'</span><p>'+esc(b.explanation||'')+'</p>':'')+'</div>').join('');
}
function safeSource(url){return /^https:\/\//.test(url||'')?'<a target="_blank" rel="noopener" href="'+esc(url)+'">查看题源</a>':''}
function showDialog(html){$('#dialogBody').innerHTML=html;const d=$('#dialog');if(!d.open)d.showModal()}
function closeDialog(){if($('#dialog').open)$('#dialog').close()}
function navigate(hash){closeDialog();if(location.hash!=='#'+hash)history.pushState(null,'','#'+hash);route();window.scrollTo({top:0,behavior:'instant'})}
function hasPassage(id){return byId.has(id)}
function draftSheet(){return {title:state.title||'高考英语语法填空专项练习',ids:state.cart.filter(hasPassage)}}
function lookupSheet(id){return state.papers.find(p=>p.id===id)}
function printContent(sheet,keys){
 const included=sheet.ids.map(id=>byId.get(id)).filter(Boolean);
 return '<article class="printDoc">'+included.map((p,i)=>'<section class="'+(i?'sectionBreak':'')+'">'+(i?'':'<h1>'+esc(sheet.title)+'</h1>'+worksheetMeta(sheet.at))+'<div class="printmeta"><b>'+(keys?'参考答案与解析':'学生练习卷')+'</b><span>第 '+(i+1)+' 篇 / 共 '+included.length+' 篇</span></div><h2>'+esc(label(p))+'</h2>'+(keys?answers(p,true):'<p>阅读下面短文，在空白处填入适当的内容或括号内单词的正确形式。</p>'+passage(p,'print'))+'</section>').join('')+'</article>';
}
let printSelection=null;
function printSheet(sheet,keys){if(sheet&&!sheet.at&&!sheet.id)sheet={...sheet,at:Date.now()};if(!sheet?.ids.length){notice('请先选入至少一篇。');return}printSelection={sheet,keys};$('#printRoot').innerHTML=printContent(sheet,keys);window.print()}
window.addEventListener('beforeprint',()=>{if(printSelection)return;
 if(view==='session'&&currentSession()?.finished){
   const root=$('#printRoot');
   root.innerHTML=quizResults(currentSession());
   root.querySelectorAll('details.quizPart').forEach(part=>part.open=true);
   root.querySelectorAll('.actions, .quizPart details').forEach(el=>el.remove());
   return;
 }
 const sheet=view==='paper'?lookupSheet(paperId):view==='drill'&&byId.has(focusId)?{title:'语法填空单篇练习',ids:[focusId]}:draftSheet();$('#printRoot').innerHTML=sheet?.ids.length?printContent(sheet.id?sheet:{...sheet,at:Date.now()},false):'<p>请先选择要打印的篇目。</p>'});
window.addEventListener('afterprint',()=>{printSelection=null;$('#printRoot').innerHTML=''});
