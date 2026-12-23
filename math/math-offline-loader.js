(() => {
  const entries = new Map();
  const loading = new Map();
  function read(path) {
    if (entries.has(path)) return Promise.resolve(entries.get(path));
    const paper = path.match(/^(?:volumes\/0*(\d+)-\d+\.webp|(?:prompt-tex|paper-answers)\/(\d+)\.json)$/);
    const bundle = paper ? 'p'+Number(paper[1] || paper[2]) : 'core';
    if (!loading.has(bundle)) {
      const script = document.createElement('script');
      script.src='offline/'+bundle+'.js';
      loading.set(bundle,new Promise((resolve,reject) => {
        script.onload=()=>{script.remove();resolve()};
        script.onerror=()=>{script.remove(); loading.delete(bundle); reject(Error('未能读取本地题库 '+bundle))};
      }));
      document.head.append(script);
    }
    return loading.get(bundle).then(()=>{
      if(!entries.has(path)) throw Error('本地题库缺少 '+path);
      return entries.get(path);
    });
  }
  window.mathOffline={
    register(data){for(const [key,value] of Object.entries(data))entries.set(key,value)},
    peek:path=>entries.get(path),
    read
  };
  // Practice cards also render in-place after a filter changes.
  new MutationObserver(mutations=>{
    for (const mutation of mutations) for(const node of mutation.addedNodes){
      if(node.nodeType!==1)continue;
      const images=node.matches('img[data-paper-src]')?[node]:node.querySelectorAll('img[data-paper-src]');
      for(const img of images)read(img.dataset.paperSrc).then(url=>{
        img.src=url;img.removeAttribute('data-paper-src');
      }).catch(()=>{img.alt+='（本地题图缺失）'});
    }
  }).observe(document.body,{childList:true,subtree:true});
})();
