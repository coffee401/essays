// Shared by the browser preview and by the local publisher. Never accept raw HTML from a draft.
(function (root) {
  'use strict';
  const fields=['title','date','mood','description','series','part','author','translator','subtitle','source','note','original_url','kind','original_date','study_mode','note_credit'];
  const moods={sun:'晴天长椅',river:'江面小船',flower:'花枝',night:'星夜',wind:'风里的树叶',lake:'湖边木屋',track:'操场跑道',sound:'耳机与声波',compass:'指南针',lens:'显微镜',book:'书与落叶',clock:'清晨的闹钟',bridge:'桥下一叶舟'};
  const safeSlug=s=>typeof s==='string' && /^[a-z0-9][a-z0-9-]{0,89}$/.test(s);
  const esc=s=>String(s??'').replace(/[&<>"'{}]/g,c=>'&#'+c.charCodeAt(0)+';');
  const plain=s=>esc(s).replace(/\r?\n/g,'<br>');
  const link=s=>{
    try {
      const url=new URL(s);
      return /^https?:\/\/[^/\s]/i.test(s) && !/[\s\\]/.test(s) && !url.username && !url.password;
    }catch{return false;}
  };
  const isOther=d=>d.section==='tashan';
  const isReference=d=>isOther(d)&&d.study_mode==='reference';
  const isLink=d=>isOther(d)&&d.kind==='link';
  const isNotes=d=>isOther(d)&&d.kind==='notes';
  const noteStyles=Object.freeze({'study-lead':'导语','study-ink':'原句引文','study-jot':'读后记','study-colophon':'落款'});
  const path=d=>(isOther(d)?'tashan/':'read/')+d.slug+'/';
  function header(raw,{catalog=false}={}){
    let body=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
    const match=body.match(/^---\n([\s\S]*?)\n---(?:\n|$)/),meta={};
    if(match){
      for(const line of match[1].split('\n')){
        const p=line.match(/^(\w+):\s*(.*)$/);
        // A JSON array is valid YAML and keeps the text independent of the Markdown body.
        if(!catalog&&p?.[1]==='revisits'){
          try{meta.revisits=JSON.parse(p[2]);}
          catch{throw Error('「重读时」的格式无法识别，请检查原稿。');}
          continue;
        }
        if(p?.[1]==='cover'){
          try{meta.cover=JSON.parse(p[2]);}
          catch{if(!catalog)throw Error('卷首设置的格式无法识别，请检查原稿。');}
          continue;
        }
        if(!p||!fields.includes(p[1]))continue;
        let v=p[2].trim();
        if(v.startsWith('"')){try{v=JSON.parse(v);}catch{}}
        else v=v.replace(/^'(.*)'$/,'$1');
        meta[p[1]]=String(v);
      }
      body=body.slice(match[0].length).trim();
    }
    return {meta,body};
  }
  function lines(raw){
    return raw.split(/\n\s*\n/).flatMap(para=>para.split(/\n(?=#{1,4}\s)/)).filter(s=>s.trim()).map(s=>{
      const match=s.trim().match(/^(#{1,4}|>)\s+([\s\S]*)/);
      const text=(match?match[2]:s.trim()).replace(/ +\n/g,'\n').replace(/&#(\d{1,3});/g,(m,n)=>+n>=32&&+n<127?String.fromCharCode(+n):m);
      return {type:match?({'#':'h2','##':'h2','###':'h3','####':'h4','>':'quote'})[match[1]]:'p',text};
    });
  }
  const types=['image','chart','table','h2','h3','h4','p','quote'];
  const ensure=(ok,msg)=>{if(!ok)throw Error(msg);};
  const validDate=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s);
  const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
  const volume=typeof module!=='undefined'&&module.exports&&typeof require==='function'?require('./volume.js'):root.Volume;
  const rasterData=data=>typeof data==='string'&&/^data:image\/(png|webp|jpeg|gif|avif);base64,[a-zA-Z0-9+/]+={0,2}$/.test(data);
  const quoteText=c=>(c.quote||'').trim().replace(/\r\n?/g,'\n');
  function checkCover(d,final){
    const c=d.cover;
    if(c===undefined)return;
    ensure(!isOther(d),'首页卷首只用于随笔。');
    ensure(c&&typeof c==='object'&&!Array.isArray(c)&&['off','original','art','paper','photo'].includes(c.style),'请检查卷首样式。');
    for(const k of ['quote','season','scene','image'])ensure(c[k]===undefined||typeof c[k]==='string','请检查卷首设置。');
    ensure(!c.season||['spring','summer','autumn','winter'].includes(c.season),'请选择卷首的季节。');
    ensure(c.featured===undefined||typeof c.featured==='boolean','请检查卷首推荐状态。');
    ensure(c.featuredAt===undefined||(Number.isSafeInteger(c.featuredAt)&&c.featuredAt>=0),'请检查卷首推荐时间。');
    ensure(!c.image||rasterData(c.image),'卷首请使用本机图片。');
    if(!final)return;
    ensure(d.slug!=='sunny-seat'||c.style==='original','《晴天请这边坐》固定使用湖畔长椅作为首幅。');
    if(c.style==='off')return;
    if(c.style==='original')ensure(volume&&Object.hasOwn(volume.originals,d.slug),'这篇文章没有专属卷首，请选择插画库或文字卷首。');
    if(c.style==='art')ensure(volume?.art.some(a=>a.id===c.scene),'请从插画库选择一幅画。');
    if(c.style==='photo')ensure(c.image,'请上传卷首图片。');
    const quote=quoteText(c);
    ensure([...quote.replace(/\n/g,'')].length<=28,'卷首摘句请控制在 28 字以内。');
    ensure(quote.split('\n').length<=2,'卷首摘句最多两行。');
  }
  function check(d,final=false){
    ensure(d&&['essays','tashan'].includes(d.section)&&safeSlug(d.slug)&&safeSlug(d.id),'无法辨认稿件或栏目。');
    ensure(Array.isArray(d.blocks)&&d.blocks.length<(isReference(d)?24000:6000),'请检查正文格式或分篇导入。');
    for(const key of fields)ensure(d[key]==null||typeof d[key]==='string','请检查稿件信息。');
    ensure(!d.kind||['link','full','excerpt','notes'].includes(d.kind),'请选择收录方式。');
    checkCover(d,final);
    if(d.revisits!==undefined){
      ensure(Array.isArray(d.revisits)&&d.revisits.every(n=>n&&typeof n.date==='string'&&typeof n.text==='string'),'请检查「重读时」的日期和文字。');
      ensure(!d.revisits.length||!isOther(d),'「重读时」只用于自己的随笔。');
    }
    for(const b of d.blocks){
      ensure(b&&types.includes(b.type),'发现不支持的内容，请检查备份。');
      if(b.type==='image'||b.type==='chart'){
        ensure(['small','normal','wide'].includes(b.size)&&[b.width,b.height].every(n=>Number.isInteger(n)&&n>=1&&n<=50000),'请核对插图尺寸。');
        if(b.type==='chart')ensure(d.slug==='game-theory'&&isOther(d)&&Number.isInteger(b.no)&&b.no>=1&&b.no<=9,'图解编号有误。');
        else {
          for(const data of [b.raw,b.thumb].filter(Boolean))ensure(rasterData(data),'不支持此图片格式，请改用 PNG 或 JPG。');
          ensure(b.raw,'图片不完整，请重新导入。');
        }
      }else if(b.type==='table'){
        ensure(Array.isArray(b.rows)&&b.rows.length&&b.rows.every(r=>Array.isArray(r)&&r.every(v=>typeof v==='string')),'请检查表格。');
      }else ensure(typeof b.text==='string','请检查段落。');
    }
    if(!final)return;
    ensure(d.title?.trim(),'请填写文章标题。');
    ensure(validDate(d.date),'请检查日期。');
    ensure(d.date<=today(),'请选择今天或更早的日期，未来的文章请先存为草稿。');
    for(const [i,n] of (d.revisits||[]).entries()){
      const label='第 '+(i+1)+' 段后记';
      ensure(validDate(n.date)&&n.date>=d.date&&n.date<=today(),label+'的日期应在写作日与今天之间。');
      ensure(n.text.trim(),'请填写或移除空白的'+label+'。');
    }
    ensure(d.title.length<=180&&Object.hasOwn(moods,d.mood),'请检查篇名长度和篇首插画。');
    if(isOther(d)){
      ensure(d.author?.trim()&&d.source?.trim(),isNotes(d)?'请填写原作者及所读书目。':'请填写原作者及来源。');
      if(d.original_url||isLink(d))ensure(link(d.original_url),'请填写有效的 http 或 https 原文链接。');
    }
    ensure(isLink(d)||d.blocks.some(b=>b.text?.trim()||['image','table','chart'].includes(b.type)),'请填写正文。');
  }
  // Keep the two original links when a Chinese footnote accompanies a bibliography entry.
  function annotatedSource(b){
    const lines=b.text.split('\n');
    const format=(line,index)=>{
      const source=b.sources[index];
      const at=source?.label ? line.indexOf(source.label) : -1;
      if(at<0||typeof source.url!=='string'||!link(source.url))return plain(line);
      let prefix=plain(line.slice(0,at));
      if(index===1&&typeof b.journal==='string'&&b.journal){
        const journal=esc(b.journal);
        prefix=prefix.replace(journal,()=>'<i>'+journal+'</i>');
      }
      return prefix+'<a href="'+esc(source.url)+'" target="_blank" rel="noopener noreferrer">'+
        esc(source.label)+'</a>'+plain(line.slice(at+source.label.length));
    };
    return '<span class="ref-note">'+format(lines.shift(),0)+'</span><br><span lang="en" class="ref-source">'+format(lines.join('\n'),1)+'</span>';
  }
  // Hand-set reference copies can link any text, including a table cell.
  // Keep labels as ordinary text. A link is restored only for its exact range.
  const sourceTarget=id=>typeof id==='string'&&/^(?:section-\d+|plate-\d+|src-[A-Z]\d+)$/.test(id);
  const sourceLink=href=>typeof href==='string'&&(href.startsWith('#')?sourceTarget(href.slice(1)):link(href));
  function sourceParts(value,marks){
    let pos=0;
    const parts=[];
    if(Array.isArray(marks))for(const m of marks){
      if(!Number.isInteger(m?.at)||m.at<pos||typeof m.label!=='string'||!m.label||
         !value.startsWith(m.label,m.at)||!sourceLink(m.href))continue;
      if(m.at>pos)parts.push({text:value.slice(pos,m.at)});
      parts.push({text:m.label,href:m.href});
      pos=m.at+m.label.length;
    }
    if(pos<value.length)parts.push({text:value.slice(pos)});
    return parts;
  }
  const linkedText=(value,marks)=>sourceParts(value,marks).map(part=>part.href?
    '<a href="'+esc(part.href)+'"'+(part.href.startsWith('#')?'':' target="_blank" rel="noopener noreferrer"')+'>'+plain(part.text)+'</a>':plain(part.text)).join('');
  function textBlock(b){
    if(b.type==='p'&&!b.ref&&typeof b.style==='string'&&Object.hasOwn(noteStyles,b.style)){
      const credit=b.style==='study-ink'&&b.text.match(/\r?\n(——[^\r\n]+)$/);
      const content=credit?plain(b.text.slice(0,credit.index))+'<br><cite>'+esc(credit[1])+'</cite>':plain(b.text);
      return '<p class="'+b.style+'">'+content+'</p>';
    }
    let s=plain(b.text);
    if(Array.isArray(b.math)){
      let pos=0;
      for(const term of b.math){
        const start=b.text.indexOf(term,pos);
        if(!term||start<0||typeof term!=='string')continue;
        const end=start+term.length;
        s=(pos?s:plain(b.text.slice(0,start)))+(pos?plain(b.text.slice(pos,start)):'')+'<span class="math">'+plain(term)+'</span>';
        pos=end;
      }
      if(pos)s+=plain(b.text.slice(pos));
    }
    const tag=b.type==='quote'?'blockquote':b.type;
    let attrs=b.type==='quote'?' class="study-quote"':'';
    if(['maxim','term','ts-translation','dialogue','ref-intro','appendix-credit'].includes(b.style)&&tag==='p'){
      attrs=' class="'+b.style+'"';
      if(b.style==='term')s=s.replace(/^([^：]+：)/,'<strong>$1</strong>');
    }
    if(tag==='p'&&Array.isArray(b.emphasis)&&!b.math&&!b.ref&&b.style!=='term'){
      let pos=0,rich='';
      for(const term of b.emphasis){
        if(!term||typeof term!=='string')continue;
        const i=b.text.indexOf(term,pos);if(i<0)continue;
        rich+=plain(b.text.slice(pos,i))+'<strong>'+plain(term)+'</strong>';pos=i+term.length;
      }
      if(pos)s=rich+plain(b.text.slice(pos));
    }
    if((tag==='h2'||tag==='h3')&&!b.style&&b.shortTitle)attrs=' data-nav="'+esc(b.shortTitle)+'"';
    if(tag==='h2'&&b.style==='topic'){
      attrs=' class="topic"'+(b.shortTitle?' data-nav="'+esc(b.shortTitle)+'"':'');
      s=s.replace(/^(\d{2}　)([^　]+　)/,'<span><i>$1</i>$2</span>');
    }
    if(((tag==='h3'||tag==='h4')&&b.style==='question')||(tag==='h2'&&b.style==='appendix')){
      attrs=' class="'+b.style+'"';
      if(b.style==='question'){
        if(b.shortTitle)attrs+=' data-nav="'+esc(b.shortTitle)+'"';
        if(b.readSection)attrs+=' data-read="'+esc(b.readSection)+'"';
      }
      s=s.replace(/^((?:问[一二三四五六七八九十百]+|附录)　)/,'<span>$1</span>');
    }
    if(b.ref && /^\d{1,3}$/.test(String(b.ref))&&tag==='p'){
      attrs=' id="ref-'+Number(b.ref)+'"';
      const ref=b.text.match(/^(.*?)(https?:\/\/\S+)$/);
      if(Array.isArray(b.sources)&&b.sources.length===2)s=annotatedSource(b);
      else if(ref&&link(ref[2]))s='<a href="'+esc(ref[2])+'" target="_blank" rel="noopener noreferrer">'+esc(ref[1].trimEnd())+'<span>'+esc(ref[2])+'</span></a>';
    }else if(b.cite)s=s.replace(/\[(\d+(?:,\d+)*)\]/g,(_,list)=>'<sup class="ref">['+list.split(',').map(n=>'<a href="#ref-'+n+'" aria-label="参考文献 '+n+'">'+n+'</a>').join(',')+']</sup>');
    if(b.marks)s=linkedText(b.text,b.marks);
    return '<'+tag+attrs+'>'+s+'</'+tag+'>';
  }
  function render(b,resolve,anchors){
    if(b.type==='table'&&b.layout==='reference'){
      const rows=b.rows.map((row,i)=>{
        const tag=i?'td':'th';
        return '<tr>'+row.map((value,j)=>'<'+tag+'>'+linkedText(value,b.marks?.[i]?.[j])+'</'+tag+'>').join('')+'</tr>';
      });
      return '<div class="study-table" tabindex="0"><table><tbody>'+rows.join('')+'</tbody></table></div>';
    }
    if(b.type==='table'&&['jump','notes'].includes(b.layout)){
      const jumps=b.layout==='jump';
      const rows=b.rows.map((row,i)=>'<tr>'+row.map((v,j)=>{
        if(!i)return '<th scope="col">'+plain(v)+'</th>';
        const label=!j||jumps?'':' data-label="'+esc(b.rows[0][j]||'')+'"';
        const id=jumps&&j===1?anchors?.get(v):0;
        return '<td'+label+'>'+(id?'<a href="#section-'+id+'">'+plain(v)+'</a>':plain(v))+'</td>';
      }).join('')+'</tr>').join('');
      return '<div class="study-table" data-layout="notes" tabindex="0"><table'+(jumps?' class="topic-jumps"':'')+'><tbody>'+rows+'</tbody></table></div>';
    }
    if(b.type==='table')return '<div class="study-table" tabindex="0"><table><tbody>'+b.rows.map(row=>'<tr>'+row.map(c=>'<td>'+plain(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    if(!['image','chart'].includes(b.type))return textBlock(b);
    const [href,src]=resolve(b);
    const art='<img loading="lazy" decoding="async" src="'+esc(src)+'" alt="'+esc(b.alt||b.caption||'')+'" width="'+b.width+'" height="'+b.height+'">';
    const note='<figcaption>'+plain(b.caption)+'</figcaption>';
    if(b.type==='chart'){
      const n=String(b.no).padStart(2,'0');
      return '<figure class="plate" id="fig-'+b.no+'" data-chart="'+b.no+'" data-size="'+b.size+'"><div class="chart-heading"><span class="fig-no">图 '+n+'</span><strong>'+esc(b.heading)+'</strong></div><a class="chart-art" href="'+esc(href)+'" aria-label="放大图 '+b.no+'，'+esc(b.heading)+'">'+art+'</a>'+note+'</figure>';
    }
    return '<figure class="study-image" data-size="'+b.size+'"><a href="'+esc(href)+'">'+art+'</a>'+(b.caption?note:'')+'</figure>';
  }
  function body(d,resolve){
    if(isLink(d))return '';
    let bib=false,mistake=false,out=[];
    const anchors=new Map(),linked=d.blocks.some(b=>b.type==='table'&&b.layout==='jump');
    let heading=0;
    if(linked)d.blocks.filter(b=>['h2','h3','h4'].includes(b.type)&&b.text.trim()).forEach((b,i)=>{
      if(b.type==='h2'&&b.shortTitle)anchors.set(b.shortTitle,i+1);
    });
    for(const b of d.blocks){
      if(b.text!==undefined&&!b.text.trim())continue;
      const list=b.style==='mistake'&&!b.ref;
      if(mistake&&!list)out.push('</ol>');
      if(bib!==!!b.ref){bib=!bib;out.push(bib?'<div class="bibliography'+(b.imageSource?' image-source':'')+'">':'</div>');}
      if(list&&!mistake)out.push('<ol class="mistakes">');
      mistake=list;
      let html=render(b,resolve,anchors);
      if(isReference(d)&&sourceTarget(b.target))html=html.replace('>',' id="'+b.target+'">');
      else if(linked&&['h2','h3','h4'].includes(b.type))html=html.replace('>',' id="section-'+(++heading)+'">');
      out.push(list?'<li>'+html+'</li>':html);
    }
    if(mistake)out.push('</ol>');
    if(bib)out.push('</div>');
    return out.join('\n');
  }
  const chartPath=b=>'assets/tashan/game-theory/fig-'+String(b.no).padStart(2,'0')+'.png';
  const summary=d=>(!isOther(d)&&d.description?.trim())||(isOther(d)&&d.subtitle?.trim())||(isOther(d)&&d.note?.trim().slice(0,68))||(!isLink(d)&&d.blocks.find(b=>b.type==='p'&&b.text.trim())?.text.trim().slice(0,68))||(isOther(d)&&d.source)||'';
  const yaml=v=>JSON.stringify(v).replace(/[\u007b\u0085\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  function revisitLine(d){
    if(isOther(d)||!d.revisits?.length)return '';
    const notes=d.revisits.map(n=>'{"date":'+yaml(n.date)+',"text":'+yaml(n.text.trim())+'}');
    return 'revisits: ['+notes.join(',')+']\n';
  }
  // A draft photo is never copied into YAML or a Markdown text export.
  // The local publisher supplies a content-addressed image URL instead.
  function coverLine(d){
    const c=d.cover;
    if(!c||isOther(d)||d.slug==='sunny-seat')return '';
    const meta={style:c.style};
    if(c.style!=='off'){
      if(c.style==='art')meta.scene=c.scene;
      if(c.style==='photo'&&c.image?.startsWith('/essays/assets/uploads/essays/'+d.slug+'/'))meta.image=c.image;
      if(quoteText(c))meta.quote=quoteText(c);
      if(c.season)meta.season=c.season;
      if(c.featured){meta.featured=true;meta.featuredAt=c.featuredAt||0;}
    }
    return 'cover: {'+Object.entries(meta).map(([key,value])=>yaml(key)+':'+yaml(value)).join(',')+'}\n';
  }
  function front(d){
    const meta={title:d.title.trim(),date:d.date,mood:d.mood,description:summary(d)};
    if(isOther(d)){
      meta.kind=d.kind||'full';
      for(const k of ['author','source','subtitle','translator','original_url','note'])if(d[k]?.trim())meta[k]=d[k].trim();
      if(isNotes(d)&&d.note_credit?.trim())meta.note_credit=d.note_credit.trim();
      if(/^\d{4}-\d\d-\d\d$/.test(d.original_date)&&Number.isFinite(Date.parse(d.original_date)))meta.original_date=d.original_date;
      if(!isLink(d)&&d.blocks.some(b=>b.type==='chart'))meta.chart_set='game-theory';
    }else {
      meta.sample=false;
      if(d.series){meta.series=d.series;meta.part=Number(d.part)||1;}
    }
    return '---\n'+Object.entries(meta).map(([k,v])=>k+': '+(k==='date'?v:yaml(v))).join('\n')+'\n'+coverLine(d)+revisitLine(d)+'render_with_liquid: false\n---\n';
  }
  const api={fields,moods,today,coverLine,revisitLine,safeSlug,esc,plain,link,sourceTarget,sourceLink,sourceParts,isOther,isReference,isLink,isNotes,noteStyles,path,header,lines,check,body,render,chartPath,front,summary};
  if(typeof module!=='undefined')module.exports=api;
  else root.Study=api;
})(globalThis);
