// Import stays on this device. Only raster images are accepted, never embedded markup.
window.StudyImport=(()=>{
  const {check,lines,header,fields,moods,chartPath}=Study;
  const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
  const today=Study.today;
  function empty(section){
    return {id:id(),slug:today()+'-'+id().slice(0,10),section,date:today(),kind:'full',mood:section==='essays'?'sun':'river',blocks:[{type:'p',text:''}]};
  }
  const readData=file=>new Promise((resolve,reject)=>{
    const r=new FileReader();
    r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('图片读取失败。'));r.readAsDataURL(file);
  });
  async function image(file,b={}){
    if(!file||file.size>24*1024*1024)throw Error('请将单张图片控制在 24 MB 以内。');
    if(!/^image\/(png|jpeg|webp|avif|gif)$/.test(file.type))throw Error('请使用 PNG、JPG、GIF、WebP 或 AVIF 图片。');
    const raw=await readData(file);
    const img=new Image();img.src=raw;
    try{await img.decode();}catch{throw Error('浏览器无法显示这张图片，请另存为 PNG 或 JPG。');}
    const width=img.naturalWidth,height=img.naturalHeight;
    if(width*height>65000000||!width||!height)throw Error('插图尺寸过大，请缩小后再试。');
    const scale=Math.min(1,1600/width,2200/height);
    let thumb='';
    if((scale<1||file.size>260000)&&file.type!=='image/gif'){
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
      const ctx=canvas.getContext('2d');
      ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const reduced=canvas.toDataURL('image/webp',.9);
      if(reduced.startsWith('data:image/webp;')&&reduced.length<raw.length*.93)thumb=reduced;
    }
    return {type:'image',width,height,alt:b.alt||'',caption:b.caption||'',size:b.size||(height>width*1.28||width<400?'small':width>1600&&width/height>1.75?'wide':'normal'),raw,thumb};
  }
  async function fromFile(file,section){
    if(!file||file.size>95*1024*1024)throw Error('请分篇导入，单篇图文备份请小于 95 MB。');
    const ext=file.name.split('.').pop().toLowerCase();
    if(ext==='shufang'){
      let draft;
      try{draft=JSON.parse(await file.text());}catch{throw Error('备份文件无法读取。');}
      check(draft);
      return {...draft,id:id(),warnings:['已载入图文备份。请检查原稿及目标栏目。']};
    }
    let obj;
    if(ext==='docx'){
      obj=await StudyWord.parse(file);
      if(obj.author||obj.source)section='tashan';
    }else if(['markdown','md','txt'].includes(ext)){
      let t;
      try{t=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());}catch{throw Error('请将文本另存为 UTF-8。');}
      let {meta,body}=header(t);
      if(meta.kind||meta.author||meta.source)section='tashan';
      else if(meta.revisits?.length||meta.cover)section='essays';
      if(!meta.title&&/^#\s/.test(body)){
        meta.title=body.split('\n')[0].slice(2).trim();body=body.slice(body.indexOf('\n')<0?body.length:body.indexOf('\n')+1);
      }
      if(ext==='txt')body=body.replace(/\n/g,'\n\n');
      obj={...meta,blocks:lines(body),warnings:[]};
      if(/!\[.*?\]\(/.test(body))obj.warnings.push('Markdown 的外链图片保留为文字。请用「＋ 图片」插入本机原图。');
    }else throw Error('请导入 .docx、.txt、.md 或 .shufang 文件。');
    const d=empty(section);
    if(obj.revisits!==undefined)d.revisits=obj.revisits;
    if(obj.cover!==undefined){
      d.cover=obj.cover;
      if(d.cover?.style==='original'){
        d.cover.style='paper';
        obj.warnings.push('这是独立的新稿，专属插画留在原文。已改用文字卷首。');
      }
      if(d.cover?.style==='photo'){
        delete d.cover.image;
        obj.warnings.push('文字稿不含卷首原图，请重新选图或导入含图备份。');
      }
    }
    for(const k of fields)if(obj[k]&&typeof obj[k]==='string')d[k]=obj[k];
    if(section==='tashan'&&ext==='docx')d.date=today();
    d.title=d.title||file.name.replace(/\.[^.]+$/,'');
    if(!Object.hasOwn(moods,d.mood))d.mood='sun';
    d.blocks=[];
    let bytes=0;
    for(const b of obj.blocks){
      if(b.type!=='image'){d.blocks.push(b);continue;}
      const item=await image(b.file,b);
      bytes+=item.raw.length+item.thumb.length;
      if(bytes>92*1024*1024)throw Error('配图总量过大，请压缩大图或分篇导入。');
      d.blocks.push(item);
    }
    d.warnings=obj.warnings||[];
    if(!d.blocks.length)d.blocks=empty(section).blocks;
    check(d);
    return d;
  }
  // A range locates even a repeated citation without searching by label.
  function sourceMarks(node){
    const marks=[];
    for(const a of node.querySelectorAll('a[href]')){
      const href=a.getAttribute('href');
      if(!Study.sourceLink(href))continue;
      const range=node.ownerDocument.createRange();
      range.selectNodeContents(node);range.setEndBefore(a);
      marks.push({at:range.toString().length,label:a.textContent,href});
    }
    return marks.length?marks:undefined;
  }
  // A4 cannot accommodate a dozen columns. Repeat the row key and column
  // headings across balanced groups of at most six columns for both formats.
  function paperTables(node){
    const rows=Array.from(node.querySelectorAll('tr'),tr=>Array.from(tr.cells));
    const n=rows.reduce((max,row)=>Math.max(max,row.length),0);
    if(!n)return [];
    const groups=Math.max(1,Math.ceil((n-1)/5)),step=Math.ceil((n-1)/groups);
    return Array.from({length:groups},(_,i)=>{
      const start=1+i*step;
      const cells=rows.map(row=>[row[0],...row.slice(start,start+step)]);
      return {type:'table',layout:'reference',
        rows:cells.map(row=>row.map(c=>c?.textContent||'')),
        marks:cells.map(row=>row.map(c=>c&&sourceMarks(c)))};
    });
  }
  // Reopen the site's original Markdown, the hand-typeset report or the generated HTML format.
  async function published(entry){
    const {sourceText,section,revision,slug,key}=entry;
    const {meta,body}=header(sourceText);
    const d={...empty(section),...meta,slug,revision,blocks:[]};
    // Reopen only the images managed alongside this exact article, including its cover.
    const asset=async (url,base)=>{
      const prefix=base+'assets/uploads/'+section+'/'+slug+'/';
      if(!Study.safeSlug(slug)||typeof url!=='string'||!url.startsWith(prefix)||!/^[a-z0-9-]+\.(?:jpg|png|webp|gif|avif)$/.test(url.slice(prefix.length)))throw Error('图像路径不属于这篇文章。');
      const r=await fetch('../'+url.slice(base.length));
      if(!r.ok)throw Error('有图片未能读取，请重新打开文章。');
      return readData(await r.blob());
    };
    if(d.cover?.style==='photo')d.cover.image=await asset(d.cover.image,'/essays/');
    if(key.endsWith('.md'))d.blocks=lines(body);
    else{
      const dom=new DOMParser().parseFromString(body,'text/html');
      dom.querySelectorAll('br').forEach(br=>br.replaceWith('\n'));
      dom.querySelectorAll('.mistakes').forEach(ol=>{
        const items=Array.from(ol.querySelectorAll('li p'));
        items.forEach(el=>el.className='mistake');ol.replaceWith(...items);
      });
      dom.querySelectorAll('.bibliography').forEach(div=>{
        if(div.matches('.image-source'))for(const p of div.children)p.dataset.imageSource='yes';
        div.replaceWith(...div.children);
      });
      for(const n of dom.body.children){
        const text=n.textContent;
        if(n.matches('p,h2,h3,h4,blockquote')){
          const b={type:n.matches('blockquote')?'quote':n.localName,text};
          if(Study.isReference(d)){
            b.marks=sourceMarks(n);
            if(Study.sourceTarget(n.id))b.target=n.id;
            if(/^src-[A-Z]\d+$/.test(n.id))b.ref=n.id.slice(4);
          }
          if(n.querySelector('span.math'))b.math=Array.from(n.querySelectorAll('span.math'),m=>m.textContent);
          if(n.className)b.style=n.className;
          if(n.matches('h2[data-nav],h3[data-nav],h4.question[data-nav]'))b.shortTitle=n.dataset.nav;
          if(n.matches('.question[data-read]'))b.readSection=n.dataset.read;
          if(n.matches('p:not(.term)')&&n.querySelector('strong')&&!n.querySelector('.ref-note'))
            b.emphasis=Array.from(n.querySelectorAll('strong'),x=>x.textContent).filter(Boolean);
          if(n.dataset.imageSource)b.imageSource=true;
          if(n.querySelector('sup.ref'))b.cite=true;
          if(/^ref-\d+$/.test(n.id))b.ref=n.id.slice(4);
          if(b.ref&&n.querySelector('.ref-note')&&n.querySelector('.ref-source')){
            b.sources=['.ref-note a','.ref-source a'].map(selector=>{
              const a=n.querySelector(selector);
              return a?{label:a.textContent,url:a.getAttribute('href')}:null;
            });
            b.journal=n.querySelector('.ref-source i')?.textContent;
          }
          d.blocks.push(b);
        }else if(n.matches('figure')){
          const img=n.querySelector('img');
          const b={width:img.width,height:img.height,caption:n.querySelector('figcaption')?.textContent||'',size:n.dataset.size||'normal',alt:img.alt};
          if(Study.isReference(d)&&Study.sourceTarget(n.id))b.target=n.id;
          if(n.dataset.chart){
            d.blocks.push({...b,type:'chart',heading:n.querySelector('strong').textContent,no:+n.dataset.chart});
          }else{
            const original=n.querySelector('a').getAttribute('href'),src=img.getAttribute('src');
            d.blocks.push({...b,type:'image',raw:await asset(original,'../../'),thumb:src===original?'':await asset(src,'../../')});
          }
        }else if(n.matches('.study-table')){
          if(Study.isReference(d)){d.blocks.push(...paperTables(n));continue;}
          const table={type:'table',rows:Array.from(n.querySelectorAll('tr'),tr=>Array.from(tr.cells,c=>c.textContent))};
          if(n.dataset.layout==='notes')table.layout=n.querySelector('table.topic-jumps')?'jump':'notes';
          d.blocks.push(table);
        }else throw Error('这篇文章有特殊排版，已保留原文。');
      }
    }
    if(!d.blocks.length)d.blocks=empty(section).blocks;
    check(d);return d;
  }
  function download(name,content,type='application/json'){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  function markdown(d){
    const body=Study.isLink(d)?'':d.blocks.map(b=>{
      if(b.type==='image'||b.type==='chart')return '［插图］'+(b.caption||b.alt);
      if(b.type==='table')return b.rows.map(r=>r.join(' ｜ ')).join('  \n');
      return ({h2:'## ',h3:'### ',h4:'#### ',quote:'> '}[b.type]||'')+b.text.replace(/[&<>{}\[\]*_~\x60\\$!|^]/g,c=>'&#'+c.charCodeAt(0)+';').replace(/\n/g,'  \n');
    }).join('\n\n');
    download(d.slug+'.md',Study.front(d)+'\n'+body+'\n','text/markdown;charset=utf-8');
  }
  return {empty,id,image,fromFile,published,download,markdown};
})();
