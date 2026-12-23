// The offline edition reads the same assets through local classic scripts.
async function readMathJSON(path, options) {
  if (window.mathOffline) return mathOffline.read(path);
  const response = await fetch(path, options);
  if (!response.ok) throw Error('读取失败 ' + path);
  return response.json();
}
function paperImageAttrs(path) {
  if (window.mathOffline && !mathOffline.peek(path)) return 'data-paper-src="'+esc(path)+'"';
  return 'src="'+esc(window.mathOffline ? mathOffline.peek(path) : path)+'"';
}
function hydratePaperImages(root) {
  return Promise.all([...root.querySelectorAll('img[data-paper-src]')].map(async img => {
    const path = img.dataset.paperSrc;
    img.src = await mathOffline.read(path);
    img.removeAttribute('data-paper-src');
  }));
}
async function paperDataURL(path) {
  if (window.mathOffline) return mathOffline.read(path);
  const response = await fetch(path);
  if (!response.ok) throw Error('未能读取题图');
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
function fileSafeTitle(title) {
  const stem = title.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').trim().replace(/[. ]+$/g,'').slice(0,65);
  return stem || '高考数学习题';
}
const worksheetCSS = `
*{box-sizing:border-box}
body{max-width:206mm;margin:0 auto;padding:7mm 8mm;color:#172a24;font:16px/1.65 "Microsoft YaHei","PingFang SC",sans-serif;background:white}
h1{font-size:24pt;text-align:center;line-height:1.3;overflow-wrap:anywhere}
.sheetEdition,.worksheetMeta{text-align:center;color:#4b6156}.worksheetMeta{font-size:9pt;display:flex;gap:4mm;justify-content:center;flex-wrap:wrap}
.sheetProblem{border-top:1px solid #cad6ce;margin-top:4mm;padding-top:2mm}.sheetProblem h3{margin:0;font-size:12pt}
.sheetSource,.credits{color:#48574f;font-size:9pt;line-height:1.5}.sheetSource{margin:.5mm 0 2mm}.sheetStem{white-space:normal}.sheetOptions{display:grid;grid-template-columns:1fr 1fr;gap:2mm}
.clip{overflow:hidden;position:relative;width:100%;background:white}.clip img{position:absolute;max-width:none}.sheetSolution{overflow-wrap:anywhere}
.toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;color:#355348;background:#edf5ef;border-radius:6px;padding:8px 12px;font-size:14px}.toolbar button{font:inherit;cursor:pointer;background:#195f4e;color:white;border:0;border-radius:4px;padding:7px 14px}
.credits{margin-top:8mm;border-top:1px solid #c4d2cb;padding-top:2mm}a{color:inherit}
@media print{body{margin:0;padding:0;max-width:none;color:#000;font-size:11pt}.toolbar{display:none}.sheetProblem h3,.sheetSource,.sheetEdition,.worksheetMeta,h1{break-after:avoid}.clip,.sheetOptions{break-inside:avoid}.mathSheet h1{font-size:18pt}.clip{max-width:180mm}}
`;
let katexCSSLoad;
function exportKatexCSS() {
  if (window.mathExportTypesetting) return Promise.resolve(window.mathExportTypesetting);
  if (!katexCSSLoad) katexCSSLoad = new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.src = 'math/export-typesetting.js';
    script.onload = () => resolve(window.mathExportTypesetting);
    script.onerror = () => { katexCSSLoad = null; script.remove(); reject(Error('公式字体读取失败')); };
    document.head.append(script);
  });
  return katexCSSLoad;
}
function worksheetSize(value) { return value === 'A3' ? 'A3' : 'A4'; }
function worksheetPageRule(size) { return '@page{size:'+worksheetSize(size)+' portrait;margin:15mm}'; }
function setWorksheetPrintSize(size) {
  let style = document.getElementById('worksheetPageRule');
  if (!style) { style = document.createElement('style'); style.id = 'worksheetPageRule'; document.head.append(style); }
  style.textContent = worksheetPageRule(size);
}
let sheetSaving = false;
async function downloadWorksheet(sheet, answer, size = worksheetSize(sheet.size)) {
  if (sheetSaving) return;
  sheetSaving = true;
  noteSheet('正在打包公式与题图…');
  try {
    if (answer) await loadSheetAnswers(sheet);
    const template = document.createElement('template');
    template.innerHTML = worksheetArticle({...sheet,size},answer);
    const images = new Map();
    for (const img of template.content.querySelectorAll('img')) {
      const path = img.dataset.paperSrc || img.getAttribute('src');
      if (!images.has(path)) images.set(path, path.startsWith('data:') ? Promise.resolve(path) : paperDataURL(path));
      img.setAttribute('src', await images.get(path));
      img.removeAttribute('data-paper-src');
    }
    const fonts = template.content.querySelector('.katex') ? await exportKatexCSS() : '';
    const edition = answer ? '答案卷' : '学生卷';
    const title = sheet.title+' · '+edition+' · '+size;
    const credits = '<p class="credits">试题由 deekur / gaokaomath 整理（<a href="https://github.com/deekur/gaokaomath">来源</a>，<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>），原题与题图权利依各来源说明。'+(answer?'答案与解析据 DxAThing / Gaokao-Math-Problems-Compilation 及贡献者资料配卷、分题和排版（<a href="https://github.com/DxAThing/Gaokao-Math-Problems-Compilation">来源</a>，<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>）。':'')+'</p>';
    const html = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><style>'+fonts+worksheetCSS+worksheetPageRule(size)+'</style><body><div class="toolbar"><button onclick="window.print()">打印或存为 PDF</button><span>'+size+' 纵向 · 使用原始大小打印</span></div>'+template.innerHTML+credits+'</body></html>';
    const filename = fileSafeTitle(sheet.title)+'-'+edition+'-'+size+'.html';
    const url = URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
    const link = document.createElement('a');
    link.href=url; link.download=filename; document.body.append(link); link.click(); link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    const record={id:sheetId(),sheetId:sheet.id,at:Date.now(),size,answer,filename};
    (state.sheetDownloads ??= []).push(record);
    const stored = await studyRecords.save(state);
    const message=stored?'已发起下载，记录已保存。':'已发起下载。请在「数据管理」导出记录，当前浏览器限制了存储。';
    if(view==='builder')render();
    noteSheet(message);
  } catch { noteSheet('未能打包这份试卷。请检查题库文件是否完整，然后再次下载。'); }
  finally { sheetSaving=false; }
}
