/* The original browser key is also a synchronous mirror for immediate tab closure. */
function createStudyRecords(key, subject, defaults, onRestore) {
  const dbName = 'xiti-study-records-v2';
  const badge = document.getElementById('recordStatus');
  const statusText = document.getElementById('recordMessage');
  const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const copy = value => JSON.parse(JSON.stringify(value));
  badge.disabled=true;
  let db, channel, localOK = false, durable = false, pending = 0, base = {}, sequence = 0;
  let current = defaults(), lastWrite = 0;

  function describe() {
    const message = pending && !localOK ? '正在保存…' : localOK || durable ? '已保存到此浏览器' : '仅在本页，建议立即备份';
    badge.textContent = message + ' · 数据管理';
    badge.classList.toggle('storageWarning', !localOK && !durable);
    statusText.textContent = message + (lastWrite ? ' · 最近写入 '+new Date(lastWrite).toLocaleTimeString('zh-CN') : '');
  }
  function readLocal() {
    try {
      const text=localStorage.getItem(key);
      if (!text) return null;
      const data=JSON.parse(text);
      return isObject(data) ? data : null;
    } catch { return null; }
  }
  function mirror(data) {
    try { localStorage.setItem(key, JSON.stringify(data)); localOK=true; }
    catch { localOK=false; }
  }
  // Merge independent edits in other tabs, including appended attempts and new papers.
  function reconcile(before, after, remote) {
    if (JSON.stringify(before)===JSON.stringify(after)) return remote;
    if (isObject(before) && isObject(after) && isObject(remote)) {
      const out={...remote};
      for (const k of Object.keys(before)) if (!Object.hasOwn(after,k)) delete out[k];
      for (const k of Object.keys(after)) {
        if(!Object.hasOwn(before,k)) out[k]=isObject(after[k])&&isObject(remote[k])?reconcile({},after[k],remote[k]):after[k];
        else if(JSON.stringify(before[k])!==JSON.stringify(after[k])) out[k]=reconcile(before[k],after[k],remote[k]);
      }
      return out;
    }
    if(Array.isArray(before) && Array.isArray(after) && Array.isArray(remote) && after.length>before.length &&
       before.every((item,i)=>JSON.stringify(item)===JSON.stringify(after[i]))){
      const out=remote.slice();
      for(const item of after.slice(before.length)){
        if (typeof item==='string' && out.includes(item)) continue;
        if (isObject(item)&&item.id&&out.some(row=>JSON.stringify(row)===JSON.stringify(item))) continue;
        out.push(item);
      }
      return out;
    }
    return after;
  }
  function adopt(data,notify) {
    current=Object.assign(defaults(),data);
    base=copy(current);
    lastWrite=Number(current._savedAt)||0;
    if(notify) onRestore(current);
    describe();
  }
  function openDatabase() {
    return new Promise(resolve=>{
      let req;try{req=indexedDB.open(dbName,1);}catch{return resolve(null);}
      const timeout=setTimeout(()=>resolve(null),2200);
      req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('records'))req.result.createObjectStore('records')};
      req.onsuccess=()=>{clearTimeout(timeout);resolve(req.result)};
      req.onerror=req.onblocked=()=>{clearTimeout(timeout);resolve(null)};
    });
  }
  async function diskRead() {
    if(!db)return null;
    return new Promise(resolve=>{
      try{const req=db.transaction('records').objectStore('records').get(key);
        req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>resolve(null);
      }catch{resolve(null)}
    });
  }
  function save(data, replace=false) {
    const before=base, external=readLocal();
    const snapshot=copy(data);
    if(!replace && (localOK||durable) && JSON.stringify({...snapshot,_savedAt:0})===JSON.stringify({...before,_savedAt:0})) return Promise.resolve(true);
    let next=(!replace && external && Number(external._savedAt)>Number(before._savedAt||0))?
      reconcile(before,snapshot,external):snapshot;
    next._savedAt=Math.max(Date.now(),Number(next._savedAt||0)+1,Number(external?._savedAt||0)+1);
    const ticket=++sequence;
    const merged=next!==snapshot;
    mirror(next);lastWrite=next._savedAt;base=copy(next);current=next;
    if(merged)onRestore(next,false);
    if(!db){describe();return Promise.resolve(localOK);}
    pending++;describe();
    return new Promise(resolve=>{
      let tx,committed;
      const done=ok=>{pending--;durable=ok;
        if(ok && ticket===sequence && committed && JSON.stringify(committed)!==JSON.stringify(next)){
          mirror(committed);adopt(committed,true);
        }
        if(ok){try{channel?.postMessage({key,at:committed._savedAt})}catch{}}
        describe();resolve(ok||localOK);
      };
      try{
        tx=db.transaction('records','readwrite');const store=tx.objectStore('records'),req=store.get(key);
        req.onsuccess=()=>{
          const old=req.result;
          committed=(!replace&&old&&Number(old._savedAt)>Number(before._savedAt||0))?reconcile(before,next,old):next;
          committed._savedAt=Math.max(next._savedAt,Number(old?._savedAt||0)+1);
          store.put(committed,key);
        };
        tx.oncomplete=()=>done(true);tx.onabort=()=>done(false);
      }catch{done(false)}
    });
  }
  async function init() {
    db=await openDatabase();
    const local=readLocal(),disk=await diskRead();
    const best=disk&&(!local||Number(disk._savedAt||0)>Number(local._savedAt||0))?disk:local;
    adopt(best||{},false);
    if(best && local && disk && local._savedAt===disk._savedAt){localOK=true;durable=true;describe()}
    else await save(current);
    window.addEventListener('storage',e=>{if(e.key!==key||!e.newValue)return;const fresh=readLocal();if(fresh&&Number(fresh._savedAt)>lastWrite)adopt(fresh,true)});
    try{channel=new BroadcastChannel(key);channel.onmessage=async()=>{const row=await diskRead();if(row&&Number(row._savedAt)>lastWrite&&!pending)adopt(row,true)}}catch{}
    badge.disabled=false;
    return current;
  }
  function exportFile(){
    const blob=new Blob([JSON.stringify({format:'xiti-study-backup',version:1,subject,exportedAt:new Date().toISOString(),data:current},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=subject+'学习记录-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  const modal=document.getElementById('recordsDialog'),file=document.getElementById('recordFile'),note=document.getElementById('recordNote'),restore=document.getElementById('recordRestore');
  let imported=null;
  badge.onclick=()=>{file.value='';imported=null;restore.hidden=true;note.textContent='';describe();modal.showModal()};
  document.getElementById('recordClose').onclick=()=>modal.close();
  document.getElementById('recordExport').onclick=exportFile;
  file.onchange=async()=>{
    imported=null;restore.hidden=true;
    try{const f=file.files[0];if(!f)return;
      const b=JSON.parse(await f.text(),(k,v)=>{if(['__proto__','constructor','prototype'].includes(k))throw Error();return v});
      if(b.format!=='xiti-study-backup'||b.version!==1||b.subject!==subject||!isObject(b.data))throw Error();
      for(const [k,v] of Object.entries(defaults())) if(v!==undefined && !(Array.isArray(v)?Array.isArray(b.data[k]):isObject(v)?isObject(b.data[k]):typeof v===typeof b.data[k]))throw Error();
      if(!validStudyBackup(b.data))throw Error();
      imported=b.data;note.textContent='已读取'+subject+'备份。恢复后，本浏览器的现有记录将替换为这份备份。';restore.hidden=false;
    }catch{note.textContent='未能读取这份备份，请选择本站导出的'+subject+'学习记录 JSON。'}
  };
  restore.onclick=async()=>{if(!imported)return;restore.disabled=true;
    try{const ok=await save(imported,true);onRestore(current,true);restore.hidden=true;imported=null;note.textContent=ok?'已恢复并保存。':'已恢复到本页，浏览器限制了保存，请保留备份文件。'}
    finally{restore.disabled=false}
  };
  return {init,save,read:()=>current};
}
function worksheetMeta(at) {
  const time=Number(at);
  const date=time>0 && Number.isFinite(new Date(time).getTime())?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(time)):'未记录';
  return '<div class="worksheetMeta"><span>生成时间（北京时间） '+date+'</span><span>本卷由 ChatGPT 按选题编排生成</span></div>';
}
