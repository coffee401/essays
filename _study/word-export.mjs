// Desktop-only Word writer. Data comes from StudyImport.published; no external assets or services.
const ns='http://schemas.openxmlformats.org/', w=ns+'wordprocessingml/2006/main';
const rel=ns+'officeDocument/2006/relationships', drawing=ns+'drawingml/2006/';
const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const x=v=>String(v??'').replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,'')
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const paper=11906, margin=1474, width=paper-2*margin; // A4 in twips
const colors={ink:'302E29',rust:'A5482B',sea:'26655E',muted:'666258'};
const date=s=>s?.replace(/^(\d+)-0?(\d+)-0?(\d+)$/,'$1 年 $2 月 $3 日');
const run=(v,props='')=>'<w:r>'+(props?'<w:rPr>'+props+'</w:rPr>':'')+
  x(v).split(/\r\n?|\n/).map(t=>'<w:t xml:space="preserve">'+t+'</w:t>').join('<w:br/>')+'</w:r>';
const p=(style,inner,extra='')=>'<w:p><w:pPr><w:pStyle w:val="'+style+'"/>'+extra+'</w:pPr>'+inner+'</w:p>';
const text=(style,v)=>p(style,run(v));
const center='<w:jc w:val="center"/>', keep='<w:keepNext/>', bold='<w:b/>';
const color=name=>'<w:color w:val="'+colors[name]+'"/>';
const spacing=(before,after,line=340)=>'<w:spacing w:before="'+before+'" w:after="'+after+'" w:line="'+line+'" w:lineRule="auto"/>';
const style=(name,size,shade,paragraph,format='')=>
  '<w:style w:type="paragraph" w:styleId="'+name+'"'+(name==='Normal'?' w:default="1"':'')+'>'+
  '<w:name w:val="'+name.replace(/^Heading(\d)$/,'heading $1')+'"/>'+(name==='Normal'?'':'<w:basedOn w:val="Normal"/>')+
  '<w:next w:val="Normal"/><w:qFormat/><w:pPr>'+paragraph+'</w:pPr><w:rPr>'+format+color(shade)+
  '<w:sz w:val="'+size+'"/><w:szCs w:val="'+size+'"/></w:rPr></w:style>';
const styles=decl+'<w:styles xmlns:w="'+w+'">'+
  style('Normal',24,'ink','<w:widowControl/>'+spacing(0,150,354),
    '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="宋体"/>')+
  style('Title',39,'ink',keep+spacing(120,140,300)+center,bold)+
  style('Subtitle',23,'muted',keep+spacing(0,150)+center)+
  style('Byline',22,'rust',keep+spacing(0,90)+center)+
  style('Details',19,'muted',spacing(0,300,315)+center)+
  style('Heading1',30,'sea',keep+spacing(260,150,310)+'<w:outlineLvl w:val="0"/>',bold)+
  style('Heading2',26,'ink',keep+spacing(170,100,320)+'<w:outlineLvl w:val="1"/>',bold)+
  style('Heading3',24,'sea',keep+spacing(150,90,320)+'<w:outlineLvl w:val="2"/>',bold)+
  style('Quote',24,'sea',spacing(80,190,365)+'<w:ind w:left="400" w:right="280"/>','<w:rFonts w:eastAsia="楷体"/>')+
  style('Small',20,'muted',spacing(25,145,314))+
  style('Caption',20,'muted',spacing(30,200,302)+center)+
  style('Cell',21,'ink',spacing(30,40,295))+
  style('Art',19,'ink',spacing(100,100,240)+center)+
  style('Folio',18,'muted',spacing(0,0,265)+center)+'</w:styles>';

const bookmark=(id,inner)=>'<w:bookmarkStart w:id="'+id+'" w:name="item'+id+'"/>'+inner+'<w:bookmarkEnd w:id="'+id+'"/>';
const jump=(id,v)=>'<w:hyperlink w:anchor="item'+id+'">'+run(v,color('sea'))+'</w:hyperlink>';
const linkedText=(value,marks,link,props='')=>Study.sourceParts(value,marks).map(part=>
  part.href?link(part.text,part.href):run(part.text,props)).join('');
function table(b,anchors,link){
  const n=b.rows.reduce((m,r)=>Math.max(m,r.length),1);
  const ratios=n===3&&['jump','notes'].includes(b.layout)?(b.layout==='jump'?[.32,.22,.46]:[.2,.4,.4]):Array(n).fill(1/n);
  const widths=ratios.map(v=>Math.floor(width*v));
  const border=['top','bottom','insideH','insideV'].map(dir=>'<w:'+dir+' w:val="single" w:sz="4" w:color="DCDAD2"/>').join('');
  const pad=['top','left','bottom','right'].map(dir=>'<w:'+dir+' w:w="85" w:type="dxa"/>').join('');
  const prop='<w:tblW w:w="'+width+'" w:type="dxa"/><w:tblBorders>'+border+'</w:tblBorders>'+
    '<w:tblLayout w:type="fixed"/><w:tblCellMar>'+pad+'</w:tblCellMar>';
  const rows=b.rows.map((row,i)=>{
    const cells=widths.map((size,j)=>{
      const v=row[j]||'',anchor=i&&b.layout==='jump'&&j===1&&anchors.get(v);
      const content=anchor?jump(anchor,v):linkedText(v,b.marks?.[i]?.[j],link,i?'':bold+color('sea'));
      return '<w:tc><w:tcPr><w:tcW w:w="'+size+'" w:type="dxa"/>'+(i?'':'<w:shd w:val="clear" w:fill="EEF2ED"/>')+
        '</w:tcPr>'+p('Cell',content,i?'':keep)+'</w:tc>';
    });
    return '<w:tr>'+(i?'':'<w:trPr><w:tblHeader/></w:trPr>')+cells.join('')+'</w:tr>';
  });
  return '<w:tbl><w:tblPr>'+prop+'</w:tblPr><w:tblGrid>'+widths.map(v=>'<w:gridCol w:w="'+v+'"/>').join('')+
    '</w:tblGrid>'+rows.join('')+'</w:tbl>';
}

async function imageData(b){
  if(b.type==='chart'){
    const response=await fetch('../'+Study.chartPath(b));
    if(!response.ok)throw Error('图解读取失败，请重新打开书房。');
    return ['png',await response.blob()];
  }
  const [prefix,data]=b.raw.split(',');
  const ext=prefix.slice(11,prefix.indexOf(';'));
  if(ext==='webp'||ext==='avif'){
    const img=new Image();
    img.src=b.raw;
    await img.decode();
    const canvas=document.createElement('canvas');
    const ratio=Math.min(1,3200/Math.max(img.naturalWidth,img.naturalHeight));
    canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw Error('无法转换这张图片，请检查原图。');
    return ['png',blob];
  }
  return [ext,Uint8Array.from(atob(data),c=>c.charCodeAt(0))];
}

function illustration(b,id,rid,anchor){
  const scale=Math.min(width*(b.size==='small'?.68:1)/b.width,10600/b.height);
  const size='cx="'+Math.round(635*scale*b.width)+'" cy="'+Math.round(635*scale*b.height)+'"';
  const name='id="'+id+'" name="Image '+id+'"';
  const inline='<wp:inline><wp:extent '+size+'/><wp:docPr '+name+' descr="'+x(b.alt||b.caption)+'"/>'+
    '<a:graphic><a:graphicData uri="'+drawing+'picture"><pic:pic><pic:nvPicPr><pic:cNvPr '+name+'/>'+
    '<pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+rid+'"/><a:stretch><a:fillRect/></a:stretch>'+
    '</pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext '+size+'/></a:xfrm>'+
    '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline>';
  const title=b.type==='chart'?p('Caption',run('图 '+String(b.no).padStart(2,'0')+'　'+b.heading,bold+color('sea')),keep):'';
  const drawingRun='<w:r><w:drawing>'+inline+'</w:drawing></w:r>';
  return title+p('Art',anchor?bookmark(anchor,drawingRun):drawingRun,b.caption?keep:'')+
    (b.caption?text('Caption',b.caption):'');
}

// Reuse the editor's allowlisted text markup for emphasis, notes and bibliography links.
function formatted(node,link,refs,props=''){
  if(node.nodeType===3)return run(node.textContent,props);
  if(node.localName==='br')return '<w:r><w:br/></w:r>';
  if(node.localName==='strong')props+=bold;
  if(node.localName==='i')props+='<w:i/>';
  if(node.localName==='sup')props+='<w:vertAlign w:val="superscript"/>';
  if(node.localName==='a'){
    const href=node.getAttribute('href');
    if(refs.has(href))return '<w:hyperlink w:anchor="item'+refs.get(href)+'">'+run(node.textContent,props)+'</w:hyperlink>';
    if(Study.link(href))return link(node.textContent,href);
  }
  return Array.from(node.childNodes,n=>formatted(n,link,refs,props)).join('');
}

function front(d,link){
  const other=Study.isOther(d),notes=Study.isNotes(d),joint=d.source==='本站共创';
  const author=!other?'文 ／ Coffee401':notes?(d.note_credit||'Coffee401　亲读 · 选摘 · 笔记'):
    joint?d.author:'原作者　'+(d.author||'未署名');
  const details=[];
  if(notes)details.push('原作者　'+d.author);
  if(d.translator)details.push('译者　'+d.translator);
  if(d.source&&!joint)details.push((notes?'书目':'来源')+'　'+d.source);
  details.push((d.original_date?'原稿 '+date(d.original_date)+'　':'')+date(d.date)+(other?' 收录':''));
  const url=Study.link(d.original_url)?'　':'';
  return text('Title',d.title)+(d.subtitle?text('Subtitle',d.subtitle):'')+text('Byline',author)+
    p('Details',run(details.join('\n')+url)+(url?link('阅读原文',d.original_url):''))+
    (d.note?text('Quote','Coffee401 的推荐语\n'+d.note):'');
}

const relationships=items=>decl+'<Relationships xmlns="'+ns+'package/2006/relationships">'+items.join('')+'</Relationships>';
const relationship=(id,type,target)=>'<Relationship Id="'+id+'" Type="'+rel+'/'+type+'" Target="'+x(target)+'"'+
  (type==='hyperlink'?' TargetMode="External"':'')+'/>';
const types=decl+'<Types xmlns="'+ns+'package/2006/content-types">'+
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
  '<Default Extension="xml" ContentType="application/xml"/>'+
  ['png','jpeg','gif'].map(ext=>'<Default Extension="'+ext+'" ContentType="image/'+ext+'"/>').join('')+
  ['document','styles','footer'].map(key=>'<Override PartName="/word/'+key+'.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.'+
    (key==='document'?'document.main':key)+'+xml"/>').join('')+'</Types>';

export async function wordFiles(d){
  Study.check(d);
  const files=[],rels=[];
  function add(type,target){
    const id='rId'+(rels.length+1);
    rels.push(relationship(id,type,target));
    return id;
  }
  const refs=new Map();
  const link=(label,href)=>href.startsWith('#')?
    (refs.has(href)?jump(refs.get(href),label):run(label)):'<w:hyperlink r:id="'+add('hyperlink',href)+'">'+run(label,color('sea')+'<w:u w:val="single"/>')+'</w:hyperlink>';
  add('styles','styles.xml');
  const foot=add('footer','footer.xml');
  const out=[front(d,link)],anchors=new Map();
  const blocks=Study.isLink(d)?[]:d.blocks;
  blocks.forEach((b,i)=>{
    if(Study.sourceTarget(b.target))refs.set('#'+b.target,i+1);
    if(b.ref)refs.set('#ref-'+b.ref,i+1);
    if(b.type==='h2'&&b.shortTitle)anchors.set(b.shortTitle,i+1);
  });
  let images=0,mistakes=0;
  for(const [i,b] of blocks.entries()){
    if(b.style!=='mistake')mistakes=0;
    if(b.type==='image'||b.type==='chart'){
      const [ext,data]=await imageData(b);
      const target='media/art'+(++images)+'.'+ext;
      files.push(['word/'+target,data]);
      out.push(illustration(b,images,add('image',target),Study.sourceTarget(b.target)?i+1:0));
    }else if(b.type==='table')out.push(table(b,anchors,link));
    else if(b.text.trim()){
      const heading=({h2:'Heading1',h3:'Heading2',h4:'Heading3'})[b.type];
      const style=heading||(
        b.type==='quote'||['study-ink','maxim'].includes(b.style)?'Quote':
        b.ref||['study-colophon','ts-translation','ref-intro'].includes(b.style)?'Small':'Normal');
      let inner=b.marks?linkedText(b.text,b.marks,link):b.emphasis||b.ref||b.cite||b.style==='term'?
        formatted(new DOMParser().parseFromString(Study.render(b),'text/html').body,link,refs):run(b.text);
      if(b.style==='mistake')inner=run(++mistakes+'．')+inner;
      if(heading||b.ref)inner=bookmark(i+1,inner);
      if(b.style==='appendix-credit')out.push(p('Small',run(b.text,'<w:i/>'),center+keep));
      else out.push(p(style,inner,b.style==='appendix'&&blocks[i+1]?.style==='appendix-credit'?center:''));
    }
  }
  if(d.revisits?.length){
    out.push(text('Heading1','重读时'));
    for(const note of [...d.revisits].sort((a,b)=>a.date.localeCompare(b.date)))
      out.push(p('Small',run(date(note.date)+'　Coffee401',color('rust')),keep),text('Normal',note.text));
  }
  const section='<w:sectPr><w:footerReference w:type="default" r:id="'+foot+'"/><w:pgSz w:w="'+paper+'" w:h="16838"/>'+
    '<w:pgMar w:top="1380" w:bottom="1380" w:left="'+margin+'" w:right="'+margin+'" w:header="680" w:footer="680" w:gutter="0"/></w:sectPr>';
  const doc=decl+'<w:document xmlns:w="'+w+'" xmlns:r="'+rel+'" xmlns:wp="'+drawing+'wordprocessingDrawing" xmlns:a="'+drawing+
    'main" xmlns:pic="'+drawing+'picture"><w:body>'+out.join('')+section+'</w:body></w:document>';
  const footer=decl+'<w:ftr xmlns:w="'+w+'" xmlns:r="'+rel+'">'+
    p('Folio',run('晴天请这边坐　　　')+'<w:fldSimple w:instr=" PAGE ">'+run('1')+'</w:fldSimple>')+'</w:ftr>';
  return [['[Content_Types].xml',types],['_rels/.rels',relationships([relationship('rId1','officeDocument','word/document.xml')])],
    ['word/document.xml',doc],['word/styles.xml',styles],['word/footer.xml',footer],
    ['word/_rels/document.xml.rels',relationships(rels)],...files];
}
