'use strict';

// One A4 canvas at a time keeps long reports usable on mobile devices.
async function renderQuizPdf(report,onPage=()=>{}) {
  const page=document.createElement('canvas');
  const width=794,height=1123,scale=2,left=52,right=width-left,bodyWidth=right-left;
  page.width=width*scale;
  page.height=height*scale;
  const ctx=page.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Canvas unavailable');
  ctx.scale(scale,scale);
  ctx.textBaseline='top';
  const green='#165444',ink='#1b3028',muted='#52645d',rust='#994025';
  const fonts='"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",Arial,sans-serif';
  const pages=[];
  let y=0,section='';
  function font(size,bold=false){ctx.font=(bold?'bold ':'')+size+'px '+fonts}
  function text(value,x,top,size=15,color=ink,bold=false){
    font(size,bold);ctx.fillStyle=color;ctx.fillText(String(value),x,top);
  }
  function rect(x,top,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,top,w,h)}
  function wrap(value,maxWidth,size,bold=false){
    font(size,bold);
    const lines=[];
    for(const part of String(value).split(/\r?\n/)){
      let line='';
      for(const token of part.match(/[a-zA-Z0-9’'_-]+|./gu)||[]){
        if(line&&ctx.measureText(line+token).width>maxWidth){
          lines.push(line.trimEnd());line='';
        }
        if(ctx.measureText(token).width>maxWidth){
          for(const ch of token){
            if(ctx.measureText(line+ch).width>maxWidth){lines.push(line);line=''}
            line+=ch;
          }
        }else if(line||token.trim())line+=token;
      }
      if(line)lines.push(line.trimEnd());
    }
    return lines;
  }
  function newPage(){
    rect(0,0,width,height,'#ffffff');
    rect(left,30,5,18,green);
    text('习题簿  /  高考英语 · 语法填空',left+13,30,14,green,true);
    text('测验报告',right-58,30,14,muted);
    rect(left,59,bodyWidth,1,'#bdd0c5');
    rect(left,height-56,bodyWidth,1,'#d7e1db');
    text('由 ChatGPT 编排生成  ·  '+quizTime(report.s.finished)+'（北京时间）',left,height-42,12,muted);
    text('第 '+(pages.length+1)+' 页',right-63,height-42,12,muted);
    y=78;
    if(section){text(section+'（续）',left,y,15,green,true);y+=30}
  }
  async function finishPage(){
    const image=await new Promise((ok,no)=>page.toBlob(b=>b?ok(b):no(Error('JPEG export failed')),'image/jpeg',0.93));
    pages.push(new Uint8Array(await image.arrayBuffer()));onPage(pages.length);
  }
  async function need(space){
    if(y+space<=height-73)return;
    await finishPage();newPage();
  }
  async function paragraph(value,size=15,color=ink,bold=false,pad=0){
    const lines=wrap(value,bodyWidth-pad*2,size,bold);
    const advance=Math.ceil(size*1.55);
    for(const line of lines){await need(advance);text(line,left+pad,y,size,color,bold);y+=advance}
  }
  async function heading(value,minimum=85){
    section='';
    await need(minimum);section=value;
    y+=8;rect(left,y,4,20,green);text(value,left+12,y,17,green,true);y+=32;
  }
  newPage();
  await paragraph(report.s.title,23,ink,true);y+=6;
  text('交卷时间  '+quizTime(report.s.finished)+'（北京时间）    '+report.parts.length+' 篇 · '+report.total+' 空'+(report.s.expired?' · 到时收卷':''),left,y,14,muted);
  y+=31;
  const cell=bodyWidth/5;
  quizStats(report).forEach(([key,value],i)=>{
    const x=left+i*cell;
    rect(x,y,cell-2,74,i===0?green:'#eff5f0');
    text(key,x+12,y+11,13,i===0?'#fff':muted);
    text(value,x+12,y+34,22,i===0?'#fff':ink,true);
  });
  y+=86;
  await paragraph('正确率按全部空数计算。计时包含离开页面的时间。',13,muted);
  await heading('本次失分分析');
  if(!report.weak.length)await paragraph(quizSummary(report));
  for(const t of report.weak.slice(0,3)){
    await need(74);
    await paragraph(t.name+'   ·   错 '+t.wrong+' / 已答 '+(t.total-t.empty),15,green,true);
    await paragraph(quizAdvice(t.name),14,ink);y+=6;
  }
  for(const part of report.parts){
    const source='第 '+(part.index+1)+' 篇 · '+label(part.p);
    await heading(source+'   |   答对 '+part.correct+' / '+part.items.length,112);
    const columns=[60,229,264,bodyWidth-553];
    function tableRow(cells,isHeader,good){
      const groups=cells.map((v,i)=>wrap(v,columns[i]-18,14,isHeader));
      const rowHeight=Math.max(...groups.map(g=>g.length))*21+11;
      const draw=()=>{
        if(isHeader)rect(left,y,bodyWidth,rowHeight,'#e7f1eb');
        let x=left;
        groups.forEach((lines,i)=>{
          const color=isHeader?green:i===3?(good?green:rust):ink;
          lines.forEach((line,j)=>text(line,x+8,y+6+j*21,14,color,isHeader||i===3));
          x+=columns[i];
        });
        y+=rowHeight;rect(left,y-1,bodyWidth,1,'#d4e1da');
      };
      return {draw,rowHeight};
    }
    const header=tableRow(['原题号','你的答案','参考答案','结果'],true,true);
    header.draw();
    for(const item of part.items){
      const row=tableRow([item.n,item.response||'—',item.answer,item.ok?'正确':item.response?'答错':'未答'],false,item.ok);
      if(y+row.rowHeight>height-73){await finishPage();newPage();header.draw()}
      row.draw();
    }
    y+=12;
    const missed=part.items.filter(item=>!item.ok);
    if(!missed.length)continue;
    let firstMistake=true;
    for(const item of missed){
      const reason='第 '+item.n+' 空  ·  '+item.topic+'  ·  '+(item.response?'答错':'未答');
      const comparison='你的答案  '+(item.response||'未答')+'      参考答案  '+item.answer;
      const lines=[item.context,comparison,item.explanation];
      const space=52+lines.reduce((n,t,i)=>n+wrap(t,bodyWidth,15,i===1).length*24,0);
      if(firstMistake){
        await heading(source+' · 错题分析',Math.min(space+41,960));
        firstMistake=false;
      }
      await need(Math.min(space,920));
      text(reason,left,y,15,rust,true);y+=26;
      await paragraph(item.context,15,muted);
      await paragraph(comparison,15,green,true);
      await paragraph(item.explanation,15,ink);
      y+=8;rect(left,y,bodyWidth,1,'#d4e1da');y+=14;
    }
  }
  await finishPage();
  const pdf=quizPdfFile(pages,page.width,page.height);
  page.width=page.height=1;
  return pdf;
}

// PDF 1.4: a catalog, page tree, then page, drawing stream and JPEG per sheet.
function quizPdfFile(images,width,height){
  const chunks=[],offsets=[0],encoder=new TextEncoder();
  let length=0;
  function append(value){
    const bytes=typeof value==='string'?encoder.encode(value):value;
    chunks.push(bytes);length+=bytes.length;
  }
  function object(id,body){
    offsets[id]=length;append(id+' 0 obj\n'+body+'\nendobj\n');
  }
  append('%PDF-1.4\n%âãÏÓ\n');
  object(1,'<< /Type /Catalog /Pages 2 0 R >>');
  object(2,'<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
  images.forEach((image,i)=>{
    const id=3+i*3;
    object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Report '+(id+2)+' 0 R >> >> /Contents '+(id+1)+' 0 R >>');
    const commands='q\n595.28 0 0 841.89 0 0 cm\n/Report Do\nQ\n';
    object(id+1,'<< /Length '+commands.length+' >>\nstream\n'+commands+'endstream');
    offsets[id+2]=length;
    append((id+2)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+image.length+' >>\nstream\n');
    append(image);append('\nendstream\nendobj\n');
  });
  const xref=length;
  append('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  for(const offset of offsets.slice(1))append(String(offset).padStart(10,'0')+' 00000 n \n');
  append('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  return new Blob(chunks,{type:'application/pdf'});
}
async function downloadQuizReport(session){
  if(!session?.finished)return;
  const control=$('[data-act="quizPDF"]');
  if(!control||control.disabled)return;
  control.disabled=true;control.textContent='正在生成…';
  try{
    if(document.fonts)await document.fonts.ready;
    const pdf=await renderQuizPdf(quizReport(session),n=>control.textContent='正在生成 · '+n+' 页');
    const url=URL.createObjectURL(pdf),link=document.createElement('a');
    link.href=url;link.download='语法填空测验报告-'+quizTime(session.finished).replace(/[^0-9]/g,'')+'.pdf';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),120000);
    notice('PDF 已生成。');
  }catch(error){console.error(error);notice('PDF 导出失败，请重试或使用浏览器打印保存。')}
  finally{control.disabled=false;control.textContent='导出 PDF'}
}
