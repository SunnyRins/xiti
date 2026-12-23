function studyClick(cmd,arg,q){
  const e=liveExam();
  if(view==='exam'&&e&&Date.now()>=e.deadline){finishExam(e,true);return true}
  switch(cmd){
    case 'sequence':setOrder(false);break;
    case 'shuffle':setOrder(true);break;
    case 'reshuffle':setOrder(true,true);break;
    case 'selfyes':case 'selfno':selfGrade(q,cmd==='selfyes');break;
    case 'pick':{
      const v=state.draft[q.id]||'';
      state.draft[q.id]=keyFor(q).mode==='multi'?(v.includes(arg)?v.replace(arg,''):letters(v+arg)):arg;
      persist();render();break}
    case 'refetch':paperErrors.delete(+arg);fetchPaper(+arg);render();break;
    case 'openBook':paperIndex=q.ref.pi;page=q.ref.item.page;detailsOpen=true;referenceN='';navigate('paper-'+paperIndex);break;
    case 'answerpage':paperIndex=q.ref.pi;page=+arg;detailsOpen=false;navigate('paper-'+paperIndex);break;
    case 'reviewq':navigate('q-'+arg);break;
    case 'setup':setupExam(+arg);break;
    case 'resume':navigate('exam');break;
    case 'stats':navigate('stats');break;
    case 'result':resultN='';referenceN='';navigate('result-'+arg);break;
    case 'paperKeys':detailsOpen=!detailsOpen;referenceN='';render();break;
    case 'examPrev':case 'examNext':e.page+=cmd==='examNext'?1:-1;persist();render();break;
    case 'examZoom':e.zoom=!e.zoom;persist();render();break;
    case 'confirmFinish':$('#finishInfo').textContent='已填写 '+Object.values(e.answers).filter(v=>v.trim()).length+' 题，交卷后可以查看答案并复盘。';$('#finishExam').showModal();break;
    case 'addRow':$('#newNumber').value='';$('#newNumber').setCustomValidity('');$('#extraRow').showModal();break;
    case 'examYes':case 'examNo':{
      const exam=currentResult(),row=examRows(exam).find(r=>r.key===arg);
      if(row&&exam.answers[arg]?.trim()&&!exam.marks[arg]){const ok=cmd==='examYes';exam.marks[arg]={ok,kind:'self'};recordEvent(row.q?.id||'paper'+exam.pi+'-'+row.key,'self',ok,{exam:exam.id});persist();render()}break}
    default:return false;
  }
  return true;
}
document.addEventListener('DOMContentLoaded',()=>{
 $('#downloadPrompt').onclick=downloadPrompt;$('#doubt').oninput=refreshPrompt;
 $('#promptMode').onchange=e=>{sessionMode=e.target.value;refreshPrompt()};
 $('#startExam').onclick=startExam;$('#finishNow').onclick=()=>finishExam(liveExam(),false);$('#addNumber').onclick=addNumber;
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)tickExam()});
 app.addEventListener('input',e=>{
  if(e.target.id!=='examAnswer')return;
  const exam=liveExam();if(!exam)return;if(Date.now()>=exam.deadline){finishExam(exam,true);return}
  exam.answers[exam.selected]=e.target.value;persist();$('#answeredCount').textContent=Object.values(exam.answers).filter(t=>t.trim()).length;
 });
 app.addEventListener('change',e=>{
  const v=e.target.value;
  switch(e.target.id){
   case 'block':case 'resultBlock':{
    const exam=currentResult(),id=e.target.id==='block'?activeId:examRows(exam).find(r=>r.key===(resultN||examRows(exam)[0]?.key))?.q?.id;
    if(id){if(v)state.blocks[id]=v;else delete state.blocks[id];persist()}break}
   case 'examItem':case 'examPage':{
    const exam=liveExam();if(!exam)return;if(Date.now()>=exam.deadline){finishExam(exam,true);return}
    if(e.target.id==='examPage')exam.page=+v;
    else{exam.selected=v;const row=examRows(exam).find(r=>r.key===v);if(row?.q?.ref)exam.page=row.q.ref.item.page}
    persist();break}
   case 'resultItem':resultN=v;break;
   case 'refNumber':referenceN=v;break;
   default:return;
  }
  render();
 });
});
