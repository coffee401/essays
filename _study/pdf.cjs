'use strict';
// Print the same validated manuscript model as Word. No public URL, desktop
// session, browser profile, article HTML or filesystem path comes from the client.
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const book='https://print.invalid/essays/';
const schema=['volume.js','study-model.js','study-import.js'];
const sheet='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'self\'; style-src \'self\'; font-src \'self\'; img-src \'self\' data:; connect-src \'self\'; base-uri \'none\'; form-action \'none\'">'+
  '<title></title><link rel="stylesheet" href="print.css">'+schema.map(s=>'<script src="../assets/'+s+'"></script>').join('')+
  '</head><body></body></html>';

async function pageFor(browser,dir){
  const page=await browser.newPage({serviceWorkers:'block',locale:'zh-CN'});
  await page.emulateMedia({media:'print'});
  // Route every request to a fixed local resource or refuse it, including any
  // external references found by the HTML parser while reading a manuscript.
  await page.route('**/*',async route=>{
    const url=route.request().url();
    if(!url.startsWith(book))return route.abort();
    const file=url.slice(book.length);
    if(file==='desk/print.html')return route.fulfill({contentType:'text/html; charset=utf-8',body:sheet});
    if(file==='desk/print.css')return route.fulfill({path:path.join(__dirname,'pdf.css')});
    if(schema.some(s=>file==='assets/'+s)||file==='assets/sun.svg'||file==='assets/fonts/song.woff2')
      return route.fulfill({path:path.join(root,file)});
    if(/^assets\/(?:uploads\/(?:essays|tashan)\/[a-z0-9-]+\/[a-z0-9-]+\.(?:png|jpg|gif|webp|avif)|tashan\/game-theory\/fig-0[1-9]\.png)$/.test(file))
      return route.fulfill({path:path.join(dir,file)}).catch(()=>route.abort());
    return route.abort();
  });
  await page.goto(book+'desk/print.html');
  return page;
}

// Executed inside a disposable, network-isolated tab. Only Study.body's
// allowlisted output enters the DOM; all bylines and titles are plain text.
async function compose(entry){
  const d=await StudyImport.published(entry);
  const other=Study.isOther(d),notes=Study.isNotes(d),joint=d.source==='本站共创';
  const date=s=>s.replace(/^(\d+)-0?(\d+)-0?(\d+)$/,'$1 年 $2 月 $3 日');
  function add(parent,tag,text='',className=''){
    const el=document.createElement(tag);
    el.textContent=text;el.className=className;parent.append(el);return el;
  }
  document.body.replaceChildren();
  document.title=d.title+' · 晴天请这边坐';
  const header=add(document.body,'header');
  add(header,'img').src='../assets/sun.svg';
  add(header,'h1',d.title);
  if(d.subtitle)add(header,'p',d.subtitle,'subtitle');
  const credit=notes?(d.note_credit||'Coffee401　亲读 · 选摘 · 笔记'):!other?'文 ／ Coffee401':joint?d.author:'原作者　'+(d.author||'未署名');
  add(header,'p',credit,'author');
  const details=[];
  if(notes)details.push('原作者　'+d.author);
  if(d.translator)details.push('译者　'+d.translator);
  if(d.source&&!joint)details.push((notes?'书目':'来源')+'　'+d.source);
  details.push((d.original_date?'原稿 '+date(d.original_date)+'　':'')+date(d.date)+(other?' 收录':''));
  const meta=add(header,'p',details.join('\n'),'meta');
  if(Study.link(d.original_url))add(meta,'a','阅读原文').href=d.original_url;
  if(d.note)add(document.body,'blockquote','Coffee401 的推荐语\n'+d.note);
  const body=add(document.body,'article');
  body.innerHTML=Study.body(d,b=>['#',b.type==='chart'?'../'+Study.chartPath(b):b.raw]);
  for(const img of body.querySelectorAll('figure img')){
    img.loading='eager';
    img.parentElement.replaceWith(img);
  }
  for(const table of body.querySelectorAll('table')){
    if(table.rows[0]?.querySelector('th'))table.createTHead().append(table.rows[0]);
  }
  for(const ref of body.querySelectorAll('.bibliography a span'))ref.before(document.createElement('br'));
  if(d.revisits?.length){
    add(body,'h2','重读时');
    for(const r of [...d.revisits].sort((a,b)=>a.date.localeCompare(b.date))){
      add(body,'h3',date(r.date)+'　Coffee401','revisit');
      add(body,'p',r.text,'afterword');
    }
  }
  await Promise.all(Array.from(document.images,img=>img.decode()));
  await document.fonts.ready;
}

async function printBatch(entries,dir,signal){
  let chromium;
  try{({chromium}=require('playwright-core'));}
  catch{throw Error('缺少 PDF 排版组件，请在仓库运行 npm ci --prefix _study。Word 仍可用。');}
  const {archive,documentNames}=await import('./archive.mjs');
  const names=documentNames(entries,'pdf'),docs=[];
  if(signal.aborted)throw Error('已取消导出。');
  let browser;
  try{browser=await chromium.launch({channel:'msedge',headless:true,chromiumSandbox:true,timeout:25000});}
  catch{throw Error('未能启动本机 Edge。请检查安装后重试，或先导出 Word。');}
  const stop=()=>browser.close().catch(()=>{});
  signal.addEventListener('abort',stop,{once:true});
  try{
    if(signal.aborted)throw Error('已取消导出。');
    const page=await pageFor(browser,dir);
    for(const [i,entry] of entries.entries()){
      try{
        await page.evaluate(compose,entry);
        const data=await page.pdf({format:'A4',preferCSSPageSize:true,printBackground:true,tagged:true,outline:true});
        docs.push([names[i],new Blob([data],{type:'application/pdf'})]);
      }catch{
        throw Error('《'+entry.title+'》排版失败，请检查原图和正文后重试。');
      }
    }
    return docs.length===1?docs[0][1]:await archive(docs);
  }finally{
    signal.removeEventListener('abort',stop);
    await stop();
  }
}
module.exports={printBatch};
