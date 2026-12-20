// Local-only OOXML reader. Do not resolve external relationships or inspect private document properties.
(() => {
  'use strict';
  const MiB = 1024 * 1024;
  const decode = new TextDecoder('utf-8', {fatal:true});
  const badFile = () => { throw Error('无法读取 Word 包，请另存为未加密的 .docx 文件。'); };
  const limit = () => { throw Error('文档内容过大或结构过于复杂，请拆分后导入。'); };
  const crcTable = Uint32Array.from({length:256}, (_,i) => {
    for (let j=0; j<8; j++) i = (i>>>1) ^ (i&1 ? 0xedb88320 : 0);
    return i;
  });
  async function openPackage(file) {
    if (!file || file.size < 22) badFile();
    if (file.size > 64*MiB) throw Error('请导入 64 MB 以内的 .docx 文件。');
    const buf = await file.arrayBuffer(), data = new DataView(buf);
    const u16 = i => data.getUint16(i,true), u32 = i => data.getUint32(i,true);
    let end=buf.byteLength-22;
    while (end>=0 && end>=buf.byteLength-65557 &&
      (u32(end)!==0x06054b50 || end+22+u16(end+20)!==buf.byteLength)) end--;
    if (end < 0 || u32(end)!==0x06054b50 || u32(end+4)!==0 || u16(end+8)!==u16(end+10)) badFile();
    const directory=u32(end+16), count=u16(end+10), entries=new Map();
    if (count>4096) limit();
    if (directory+u32(end+12)!==end) badFile();
    for (let i=0,p=directory; i<count; i++) {
      if (p+46>end || u32(p)!==0x02014b50) badFile();
      const len=u16(p+28), next=p+46+len+u16(p+30)+u16(p+32);
      if (next>end || len>1024) badFile();
      const name=decode.decode(new Uint8Array(buf,p+46,len));
      if (entries.has(name) || name.includes('\0')) badFile();
      entries.set(name,p);
      p=next;
    }
    let budget=96*MiB;
    async function bytes(name, cap) {
      if (!entries.has(name)) return null;
      const p=entries.get(name), pos=u32(p+42), method=u16(p+10), length=u32(p+24), size=u32(p+20);
      if (pos+30>directory || u32(pos)!==0x04034b50 || u16(p+8)&1 || u16(pos+6)&1 ||
          method!==u16(pos+8) || ![0,8].includes(method)) badFile();
      const off=pos+30+u16(pos+26)+u16(pos+28);
      if (off+size>directory || decode.decode(new Uint8Array(buf,pos+30,u16(pos+26)))!==name) badFile();
      if (length>cap || (budget -= length)<0) limit();
      const chunk=new Uint8Array(buf,off,size);
      let result=chunk;
      if (method===8) {
        if (!window.DecompressionStream) throw Error('浏览器暂不支持读取压缩文档，请使用新版浏览器。');
        result=new Uint8Array(length);
        const stream=new Blob([chunk]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        const reader=stream.getReader();
        let written=0;
        for (;;) {
          const part=await reader.read();
          if (part.done) break;
          if (written+part.value.length>length) { await reader.cancel(); limit(); }
          result.set(part.value,written);
          written+=part.value.length;
        }
        if (written!==length) badFile();
      }
      if (result.length!==length) badFile();
      let crc=-1;
      for (let i=0;i<result.length;i++) crc=(crc>>>8)^crcTable[(crc^result[i])&255];
      if ((~crc>>>0)!==u32(p+16)) badFile();
      return result;
    }
    async function xml(name, cap=3*MiB) {
      const arr=await bytes('word/'+name,cap);
      if (!arr) return null;
      const source=decode.decode(arr);
      if (/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet|\0/i.test(source)) badFile();
      const doc=new DOMParser().parseFromString(source,'application/xml');
      if (doc.getElementsByTagNameNS('*','parsererror').length) badFile();
      if (doc.getElementsByTagName('*').length>200000) limit();
      return doc.documentElement;
    }
    return {bytes,xml};
  }

  const all = (node,key) => Array.from(node?.getElementsByTagNameNS('*',key)||[]);
  const first = (node,key) => node?.getElementsByTagNameNS('*',key)[0];
  const child = (node,key) => Array.from(node?.children||[]).find(el=>el.localName===key);
  const attr = (node,key='val') => Array.from(node?.attributes||[]).find(a=>a.localName===key)?.value || '';
  const prop = (node,key) => attr(child(node,key));
  const on = node => !!node && !['false','0','off'].includes(attr(node));
  const isMath = node => /\/math$/.test(node.namespaceURI||'');
  const url = value => {
    try {
      if (!/^https?:\/\/[^/\s]/i.test(value) || /[\\\s]/.test(value)) return '';
      const u=new URL(value);
      return u.username || u.password ? '' : u.href;
    } catch { return ''; }
  };
  function linear(node, warn, depth=0) {
    if (depth>75) limit();
    const sub = key => linear(child(node,key),warn,depth+1);
    if (!node) return '';
    const tag=node.localName;
    if (tag==='t') return node.textContent;
    if (/Pr$/.test(tag)) return '';
    if (tag==='f') return '('+sub('num')+')/('+sub('den')+')';
    if (tag==='rad') {
      const degree=sub('deg');
      return (degree ? 'root['+degree+']' : '√')+'('+sub('e')+')';
    }
    if (['sSub','sSup','sSubSup','sPre'].includes(tag)) {
      const base=sub('e'), lower=sub('sub'), upper=sub('sup');
      const scripts=(lower?'_('+lower+')':'')+(upper?'^('+upper+')':'');
      return tag==='sPre'?scripts+base:base+scripts;
    }
    if (tag==='d') {
      const pr=child(node,'dPr');
      return (prop(pr,'begChr')||'(')+Array.from(node.children).filter(e=>e.localName==='e')
        .map(e=>linear(e,warn,depth+1)).join(prop(pr,'sepChr')||'|')+(prop(pr,'endChr')||')');
    }
    if (['m','nary','acc','groupChr','eqArr','bar','limLow','limUpp','box'].includes(tag))
      warn('复杂公式已转为普通文字，请对照原稿检查上下标、符号与矩阵。');
    let prefix=tag==='nary'? prop(child(node,'naryPr'),'chr') || '∫' : '';
    return prefix+Array.from(node.children).map(e=>linear(e,warn,depth+1))
      .join(tag==='mr'?'，':tag==='m'||tag==='eqArr'?'\n':'');
  }
  function listPrefix(numbering,warn) {
    const styles=new Map(), nums=new Map(), counts=new Map();
    for (const def of all(numbering,'abstractNum')) {
      const byLevel=new Map();
      for (const level of all(def,'lvl')) byLevel.set(attr(level,'ilvl')||'0',level);
      styles.set(attr(def,'abstractNumId'),byLevel);
    }
    for (const num of all(numbering,'num')) nums.set(attr(num,'numId'),num);
    return pr => {
      const id=prop(pr,'numId'), level=prop(pr,'ilvl')||'0';
      if (!id || id==='0') return '';
      const num=nums.get(id), def=styles.get(prop(num,'abstractNumId'))?.get(level);
      const fmt=prop(def,'numFmt');
      if (fmt==='none') return '';
      if (fmt==='bullet') return '• ';
      if (!def || level!=='0' || fmt!=='decimal') warn('复杂列表使用简化编号，请核对顺序。');
      const key=id+'-'+level;
      const override=all(num,'lvlOverride').find(l=>attr(l,'ilvl')===level);
      const n=counts.get(key) ?? Number(prop(override,'startOverride') || prop(def,'start') || 1);
      counts.set(key,n+1);
      return n+'. ';
    };
  }
  function frontMatter(items, result) {
    const fileTitle=result.title;
    let header=0;
    for (let i=0;i<Math.min(10,items.length);i++) {
      const row=items[i], s=row.text;
      if (!s || ['image','table','quote'].includes(row.type)) break;
      const labeled=s.match(/^(?:[【[])?(标题|副标题|原作者|作者|原著|原稿|撰文|文|译者|翻译|译|来源|出处|原文链接|链接|原文|author|translator|source|title|subtitle|url)(?:[】\]])?\s*[:：／|｜]\s*(.{1,350})$/i);
      if (labeled) {
        const label=labeled[1].toLowerCase(), value=labeled[2].trim();
        const key=/^(标题|title)$/.test(label)?'title':/^(副标题|subtitle)$/.test(label)?'subtitle':
          /^(原作者|作者|原著|原稿|撰文|文|author)$/.test(label)?'author':
          /^(译者|翻译|译|translator)$/.test(label)?'translator':
          /^(来源|出处|source)$/.test(label)?'source':'original_url';
        if (!value || (key!=='title' && result[key]) || (key==='title' && header)) break;
        if (key==='original_url' && !url(value)) break;
        result[key]=value;
        if (key==='source' && !result.original_url) result.original_url=url(value);
      } else if (i===0 && s.length<=160 && (row.title || fileTitle===s || row.big ||
          /^[(（]\d{4}年\d{1,2}月\d{1,2}日[）)]$/.test(items[1]?.text||''))) {
        result.title=s;
      } else if (!result.subtitle && s.length<=180 && (row.subtitle || (i===1 && row.center && row.italic))) {
        result.subtitle=s;
      } else if (!result.source && row.center && /[｜|].+[｜|].*\d{4}/.test(s)) {
        result.source=s;
      } else if (!result.date && /^[（(]?\d{4}年\d{1,2}月\d{1,2}日[）)]?$/.test(s)) {
        const parts=s.match(/\d+/g);
        const date=parts.map(x=>x.padStart(2,'0')).join('-');
        if (!Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date) break;
        result.date=date;
      } else break;
      header++;
    }
    return items.slice(header);
  }
  async function parse(file) {
    const pack=await openPackage(file);
    const documentXML=await pack.xml('document.xml',12*MiB), body=child(documentXML,'body');
    if (!body) badFile();
    const result={title:file.name?.replace(/\.docx$/i,'')||'',subtitle:'',author:'',translator:'',
      source:'',original_url:'',date:'',blocks:[],warnings:[]};
    const warn=message=>{if (!result.warnings.includes(message)) result.warnings.push(message);};
    const styles=new Map(), notes=new Map(), refs=new Map(), images=new Map();
    for (const st of all(await pack.xml('styles.xml'),'style')) {
      styles.set(attr(st,'styleId'),{name:prop(st,'name'), level:prop(child(st,'pPr'),'outlineLvl')});
    }
    const prefix=listPrefix(await pack.xml('numbering.xml'),warn);
    const readRels=async name=>{
      const rels=new Map();
      for (const r of all(await pack.xml('_rels/'+name+'.xml.rels'),'Relationship')) {
        const id=attr(r,'Id'), dest=attr(r,'Target'), type=attr(r,'Type').split('/').pop();
        if (id) rels.set(id,{type,dest,external:attr(r,'TargetMode')==='External'});
      }
      return rels;
    };
    const mainRels=await readRels('document');
    const image=async (node,rels,alt)=>{
      const rel=rels.get(attr(node,'embed')||attr(node,'id'));
      const unsupported='有图片未能导入。请补充本地 PNG、JPEG、GIF 或 WebP 图片，远程资源不会下载。';
      if (!rel || rel.type!=='image' || rel.external) {warn(unsupported);return;}
      let name='';
      try {name=decodeURIComponent(rel.dest.replace(/^\/?word\//,'').replace(/^\.\//,''));} catch {}
      if (!/^media\/[^/\\:\0]+$/.test(name)) {warn(unsupported);return;}
      if (!images.has(name)) {
        if (images.size>=120) limit();
        const bytes=await pack.bytes('word/'+name,24*MiB);
        if (!bytes || bytes.length<12) { warn(unsupported); return; }
        const sig=String.fromCharCode(...bytes.subarray(0,12));
        const mime=sig.startsWith('\x89PNG\r\n\x1A\n')?'image/png':
          sig.startsWith('\xff\xd8\xff')?'image/jpeg':/^GIF8[79]a/.test(sig)?'image/gif':
          sig.startsWith('RIFF')&&sig.endsWith('WEBP')?'image/webp':'';
        if (!mime) {warn(unsupported);return;}
        images.set(name,new Blob([bytes],{type:mime}));
      }
      return {type:'image',file:images.get(name),alt,caption:''};
    };

    let size=0, pictures=0;
    const items=[];
    function paragraph(p,rels,out) {
      const pr=child(p,'pPr'), id=prop(pr,'pStyle'), style=styles.get(id)||{};
      const styleName=(style.name||id).toLowerCase().replace(/\s/g,'');
      const level=prop(pr,'outlineLvl')||style.level||'';
      const rpr=first(p,'rPr'), center=prop(pr,'jc')==='center';
      const info={
        title:['title','标题'].includes(styleName),
        subtitle:['subtitle','副标题'].includes(styleName),
        center, italic:on(child(rpr,'i')),
        big:Number(prop(rpr,'sz'))>=36 && (on(child(rpr,'b'))||center)
      };
      let text='',before=prefix(child(pr,'numPr'));
      const flush=()=>{
        const value=text.trim();
        text='';
        if (!value) return;
        size+=value.length;
        if (size>1200000 || out.length>20000) limit();
        let type='p';
        if (level==='0'||/^(heading1|标题1)$/.test(styleName)) type='h2';
        else if (level==='1'||/^(?:heading|标题)2$/.test(styleName)) type='h3';
        else if (/^[2-8]$/.test(level)||/^(?:heading|标题)[3-9]$/.test(styleName)) type='h4';
        else if (/^(?:intensequote|quote|引用|强调引用)$/.test(styleName)) type='quote';
        else if (/^(?:（[一二三四五六七八九十]+）|[一二三四五六七八九十]+、)[^\n]{1,35}$/.test(value)) type='h2';
        const caption=/caption|题注|图注/.test(styleName) || (center && info.italic)
          || /^(?:图\s*[一二三四五六七八九十\d]+|fig(?:ure)?\.?\s*\d+)[ .:：、｜|　]/i.test(value);
        const prev=out.at(-1);
        if (type==='p' && caption && prev?.type==='image' && !prev.caption) {
          prev.caption=value;
          if (!prev.alt) prev.alt=value;
        } else out.push({type,text:before+value,...info});
        before='';
      };
      // Walk the run tree once. A drawing can occur between two text runs in one paragraph.
      const walk=(node,depth=0,alt='')=>{
        if (depth>80) limit();
        const tag=node.localName;
        if (/Pr$/.test(tag)||['del','moveFrom','instrText','delText','commentReference'].includes(tag)) return;
        if (tag==='r' && on(child(child(node,'rPr'),'vanish'))) {warn('已跳过隐藏文字。');return;}
        if (tag==='AlternateContent') {
          const branch=child(node,'Choice')||child(node,'Fallback');
          if (branch) walk(branch,depth+1,alt);
          return;
        }
        if (isMath(node) && tag==='oMath') {text+=linear(node,warn);return;}
        if (tag==='t') { text+=node.textContent;return; }
        if (tag==='br'||tag==='cr') {text+='\n';return;}
        if (tag==='tab') {text+='\t';return;}
        if (tag==='noBreakHyphen') {text+='‑';return;}
        if (tag==='footnoteReference'||tag==='endnoteReference') {
          const key=tag.replace('Reference','')+':'+attr(node,'id');
          if (!refs.has(key)) refs.set(key,refs.size+1);
          text+='['+refs.get(key)+']';
          return;
        }
        if (tag==='drawing'||tag==='pict') {
          const meta=first(node,'docPr')||first(node,'cNvPr');
          alt=attr(meta,'descr')||attr(meta,'title')||attr(first(node,'cNvPr'),'descr');
          if (!first(node,'blip')&&!first(node,'imagedata')) warn('部分图形、文本框或嵌入对象无法保留原样，请核对。');
        }
        if (tag==='blip'||tag==='imagedata') {
          if (++pictures>160) limit();
          flush();
          out.push({type:'image',node,rels,caption:'',alt:alt||attr(node,'title')});
          return;
        }
        if (tag==='object'||tag==='altChunk'||tag==='sym') warn('部分特殊字符或嵌入对象可能需要手动补充。');
        const initial=text.length;
        for (const n of node.children) walk(n,depth+1,alt);
        if (tag==='hyperlink') {
          const rel=rels.get(attr(node,'id'));
          const target=rel?.type==='hyperlink' && url(rel.dest);
          if (target && !text.slice(initial).includes(rel.dest) && !text.slice(initial).includes(target))
            text+=text.length>initial?'（'+target+'）':target;
        }
        if (tag==='p' && depth>0) text+='\n';
      };
      walk(p);
      flush();
    }
    function scan(container,rels,out,depth=0) {
      if (depth>50) limit();
      for (const n of container.children) {
        const tag=n.localName;
        if (tag==='p') paragraph(n,rels,out);
        else if (tag==='tbl') {
          const rows=[], embedded=[];
          for (const tr of n.children) {
            if (tr.localName!=='tr') continue;
            const row=[];
            for (const tc of tr.children) {
              if (tc.localName!=='tc') continue;
              const cells=[];
              scan(tc,rels,cells,depth+1);
              embedded.push(...cells.filter(cell=>cell.type==='image'));
              row.push(cells.filter(cell=>cell.type!=='image')
                .map(cell=>cell.type==='table'?cell.rows.map(r=>r.join('\t')).join('\n'):cell.text).join('\n'));
            }
            if (row.length) rows.push(row);
          }
          if (rows.length===1 && rows[0].length===1) {
            if (rows[0][0]) out.push({type:'quote',text:rows[0][0]});
          } else if (rows.length) out.push({type:'table',rows});
          if (embedded.length) {out.push(...embedded);warn('表格内的图片已放到该表格之后。');}
          if (first(n,'vMerge')||first(n,'gridSpan')||first(n,'tbl'))
            warn('合并单元格或嵌套表格已简化，请核对行列。');
        } else if (['sdt','sdtContent','customXml','ins','moveTo'].includes(tag)) scan(n,rels,out,depth+1);
        else if (tag==='altChunk') warn('未导入外部嵌入文档，请另行补充。');
      }
    }
    scan(body,mainRels,items);
    if (first(body,'del')||first(body,'ins')||first(body,'moveFrom'))
      warn('文档带修订，已按接受修改后的内容导入。');
    if (refs.size) {
      for (const type of ['footnote','endnote']) {
        const root=await pack.xml(type+'s.xml');
        if (!root) continue;
        const rels=await readRels(type+'s');
        for (const entry of all(root,type)) notes.set(type+':'+attr(entry,'id'),{entry,rels});
      }
      items.push({type:'h2',text:'注释'});
      for (const [key,num] of refs) {
        const ref=notes.get(key);
        if (!ref) {warn('部分脚注或尾注未找到，请核对正文中的编号。');continue;}
        const parts=[];
        scan(ref.entry,ref.rels,parts);
        if (parts[0]?.text) parts[0].text='['+num+'] '+parts[0].text;
        else parts.unshift({type:'p',text:'['+num+']'});
        items.push(...parts);
      }
    }
    for (const item of frontMatter(items,result)) {
      if (item.type==='image') {
        const block=await image(item.node,item.rels,item.alt);
        if (block) result.blocks.push({...block,caption:item.caption});
        else if (item.caption) result.blocks.push({type:'p',text:item.caption});
      } else if (item.type==='table') result.blocks.push(item);
      else result.blocks.push({type:item.type,text:item.text});
    }
    if (!result.blocks.length) throw Error('没有找到可用的正文，请检查文件，或粘贴文字。');
    return result;
  }
  window.StudyWord = {parse};
})();
