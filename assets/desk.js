(()=>{
  'use strict';
  const S=Study,I=StudyImport,$=id=>document.getElementById(id),txt=(el,text)=>el.textContent=text;
  const local=location.hostname==='127.0.0.1';
  let key='';
  if(local){
    key=location.hash.slice(1)||sessionStorage.getItem('study-session')||'';
    history.replaceState(null,'',location.pathname);
    sessionStorage.setItem('study-session',key);
  }
  const base='https://coffee401.github.io/essays/';
  const theme=document.documentElement;
  const sectionName=s=>s==='essays'?'随笔':'他山';
  const image=b=>b.type==='image'||b.type==='chart';
  const button=(label,fn)=>{const e=document.createElement('button');e.textContent=label;e.onclick=fn;return e;};
  const show=(id,yes)=>$(id).hidden=!yes;
  const set=(id,s)=>txt($(id),s);
  let timeout;
  function toast(message){
    set('toast',message);show('toast',true);clearTimeout(timeout);
    timeout=setTimeout(()=>show('toast',false),4800);
  }
  const alertError=e=>toast(e.message||String(e));
  const popup=$('popup');
  function ask(title,msg,choices=['知道了']){
    set('question',title);$('details').replaceChildren(msg);
    $('answers').replaceChildren();
    return new Promise(resolve=>{
      popup.onclose=()=>resolve(popup.returnValue);
      popup.returnValue='';
      choices.forEach((s,i)=>{
        const b=button(s,()=>popup.close(s));
        if(i===choices.length-1)b.className='primary';
        $('answers').append(b);
      });
      popup.showModal();
    });
  }
  function look(){
    const night=theme.dataset.theme==='night';
    $('theme').setAttribute('aria-label',night?'切换至日间':'切换至夜间');
    $('theme').innerHTML=night?'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2.4 2.4M17.6 17.6 20 20M4 20l2.4-2.4M17.6 6.4 20 4"/></svg>':'<svg viewBox="0 0 24 24"><path d="M20.8 14.4A9.1 9.1 0 0 1 9.5 3.1 9.1 9.1 0 1 0 20.8 14.4Z"/></svg>';
  }
  try{theme.dataset.theme=localStorage.getItem('essays-night')==='1'?'night':'day';}catch{}
  look();
  $('theme').onclick=()=>{
    theme.dataset.theme=theme.dataset.theme==='night'?'day':'night';
    try{localStorage.setItem('essays-night',theme.dataset.theme==='night'?'1':'0');}catch{}
    look();
  };
  async function api(route,payload={},signal){
    let res;
    try{res=await fetch('/api/'+route,{signal,method:'POST',headers:{'Content-Type':'application/json','X-Study':key},body:JSON.stringify(payload)});}
    catch{throw Error('本机书房已断开，请先备份当前稿件，再双击启动书房。');}
    if(res.status===403&&!res.headers.get('Content-Type')?.includes('application/json'))throw Error('请从电脑上的「打开书房」启动，不要使用上次的网址。');
    if(res.ok&&route==='export'&&payload.format==='pdf'){
      const type=payload.items.length===1?'application/pdf':'application/zip';
      if(res.headers.get('Content-Type')!==type)throw Error('请关闭旧窗口，从桌面重新打开新版书房再导出 PDF。');
      return res.blob();
    }
    const result=await res.json();
    if(!res.ok)throw Error(result.error||'请检查书房连接。');
    return result;
  }
  let database;
  async function drafts(action,payload={}){
    if(local)return api('draft-'+action,payload);
    database||=new Promise((yes,no)=>{
      const request=indexedDB.open('sunny-seat-study',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('drafts',{keyPath:'id'});
      request.onerror=()=>no(Error('请允许浏览器保存草稿。'));
      request.onsuccess=()=>yes(request.result);
    });
    const db=await database;
    return new Promise((yes,no)=>{
      const tx=db.transaction('drafts',action==='save'||action==='drop'?'readwrite':'readonly');
      const store=tx.objectStore('drafts');
      const req=action==='save'?store.put(payload.doc):action==='drop'?store.delete(payload.id):action==='read'?store.get(payload.id):store.getAll();
      tx.oncomplete=()=>yes(req.result);
      tx.onabort=()=>no(Error('草稿没有保存，请先下载备份并检查可用空间。'));
    });
  }
  let account,connectionIssue='',books=[],saved=[],filter='all',d=null,current=0,dirty=false,saveTimer,queue=Promise.resolve(),gen=0;
  let importing=false,working=false,proofNight=theme.dataset.theme==='night';
  function publisherInfo(){
    return local?connectionIssue||'已连接本机的 GitHub 账号 Coffee401。\n在「我的文稿」旁点「导出文章」，可以把已发布的文章下载为 Word 或 PDF。\n文章和使用到的图片会一同发布到 coffee401/essays。未发布的草稿只在这台电脑上保存。':
      '网页版可以整理、预览和保存图文。正式发布与修订请从电脑上双击「打开书房」，使用本机的 GitHub 登录。\n\n若在此处已经写好，请下载图文备份，再将 .shufang 文件拖入本机书房。';
  }
  $('account').onclick=()=>ask('发布与草稿',publisherInfo());
  set('privacy',local?'草稿自动保存在本机。确认发布后，读者才能在网站看到文章。':'草稿保存在这个浏览器。清理前请下载备份，发布请用本机书房。');
  // Nothing is added to the online drafting page or the public reader.
  const exportButton=button('导出文章',async()=>{
    if(!account||!local)return;
    try{
      const {choose}=await import('../desk/export.mjs');
      show('toast',false);
      choose({books,filter,search:$('query').value,base:account.head,api,toast});
    }catch(e){alertError(e);}
  });
  exportButton.id='export-open';
  exportButton.setAttribute('aria-haspopup','dialog');
  if(local){
    exportButton.hidden=true;
    document.querySelector('.titlebar h1').after(exportButton);
  }
  async function connect(){
    if(!local){set('account','网页整理版');return;}
    exportButton.hidden=true;
    set('account','正在连接 GitHub');
    try{
      account=await api('status');
      exportButton.hidden=account.login?.toLowerCase()!=='coffee401';
      connectionIssue='';set('account','Coffee401 · 已连接');$('account').classList.add('ok');
    }catch(e){
      account=null;connectionIssue=e.message;set('account','检查连接');$('account').classList.remove('ok');
    }
  }
  async function refresh(){
    try{
      if(local)books=await api('list');
      else{
        const r=await fetch('../library.json',{cache:'no-store'});
        if(!r.ok)throw Error('目录暂不可用，请重试。');
        books=(await r.json()).map(b=>({title:b.title,section:b.section==='他山'?'tashan':'essays',author:b.author,date:b.date||'',slug:b.href.split('/').at(-2)}));
      }
      books.sort((a,b)=>b.date.localeCompare(a.date));
    }catch(e){alertError(e);}
    try{saved=(await drafts('list')).sort((a,b)=>b.updated-a.updated);}catch(e){alertError(e);}
    shelf();
  }
  $('refresh').onclick=()=>{refresh();connect();};
  function shelf(){
    const q=$('query').value.toLowerCase().trim();
    const showingDraft=filter==='drafts';
    for(const b of $('filter').children){
      const val=b.dataset.choice,ct=val==='drafts'?saved.length:books.filter(x=>val==='all'||x.section===val).length;
      b.setAttribute('aria-pressed',String(val===filter));
      let count=b.querySelector('small');
      if(!count)b.append(count=document.createElement('small'));
      count.textContent=ct;
      b.onclick=()=>{filter=val;shelf();};
    }
    const list=(showingDraft?saved:books).filter(b=>(showingDraft||filter==='all'||b.section===filter)&&(!q||[b.title,b.author||'Coffee401'].join(' ').toLowerCase().includes(q)));
    $('stack').replaceChildren();
    set('result',list.length?'':q?'没有找到匹配的文稿。':showingDraft?'还没有草稿。写下第一段，书房会自动保存。':'这个栏目暂时没有文章。');
    list.forEach((b,i)=>{
      const li=document.createElement('li');
      const url=base+S.path(b);
      const name=b.title||'未题名';
      const open=async()=>{
        if(importing)return;
        if(!local&&!showingDraft){window.open(url,'_blank','noopener');return;}
        importing=true;
        try{
          const copy=showingDraft?await drafts('read',{id:b.id}):await I.published(await api('read',{key:b.key}));
          if(!copy)throw Error('草稿未找到，请刷新目录。');
          begin(copy);
        }catch(e){alertError(e);}finally{importing=false;}
      };
      const title=button(name,open);title.className='booktitle';
      const date=showingDraft&&b.updated?new Date(b.updated).toLocaleDateString('sv-SE'):b.date||'';
      li.innerHTML='<span class="number">'+String(i+1).padStart(2,'0')+'</span><span class="tag '+(b.section==='tashan'?'other':'')+'">'+(b.withdrawn?'已撤回':sectionName(b.section))+'</span><time>'+S.esc(date.replaceAll('-','.'))+'</time>';
      li.children[1].after(title);
      if(showingDraft)li.append(button('删除',async()=>{
        if(await ask('删除本机草稿？','《'+name+'》的这份草稿会被删除。已发布的版本不受影响。',['取消','删除草稿'])!=='删除草稿')return;
        try{await drafts('drop',{id:b.id});await refresh();}catch(e){alertError(e);}
      }));
      else{
        const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent='阅读 ↗';li.append(a);
      }
      $('stack').append(li);
    });
  }
  $('query').oninput=shelf;
  function save(){
    clearTimeout(saveTimer);
    if(!d)return Promise.resolve();
    const snapshot={...d,updated:Date.now()};
    const n=gen;
    set('state','正在保存…');
    const task=queue.catch(()=>{}).then(()=>drafts('save',{doc:snapshot}));
    queue=task;
    return task.then(()=>{
      if(n===gen&&d){d.updated=snapshot.updated;dirty=false;set('state','草稿已保存 · '+new Date().toTimeString().slice(0,5));}
    }).catch(e=>{set('state','未能保存');throw e;});
  }
  function changed(){
    dirty=true;gen++;set('state','正在编辑');clearTimeout(saveTimer);
    saveTimer=setTimeout(()=>save().catch(alertError),1000);
  }
  const covers=window.DeskCovers({
    apply:cover=>{
      if(cover)d.cover=cover;
      else delete d.cover;
      changed();
      toast('已应用到文稿，发布后生效。');
    }
  });
  // Rebuild the five positions from this desk's latest catalogue, without publishing or posting the draft.
  const spread=$('spread-dialog'),season=$('spread-season');
  function trial(){
    const item={slug:d.slug,title:d.title?.trim()||'未题名',description:S.summary(d),date:d.date,cover:d.cover};
    const pool=books.filter(b=>b.section==='essays'&&b.slug!==d.slug).concat(item);
    pool.sort((a,b)=>b.date.localeCompare(a.date)||a.slug.localeCompare(b.slug));
    const cards=Volume.choose(pool,season.value);
    const at=cards.findIndex(card=>card.slug===item.slug);
    const frame=document.createElement('iframe');
    frame.title='卷首五幅';
    frame.proof={cards,at,night:proofNight,season:season.value};
    frame.src='spread.html?v=1';
    $('spread-frame').replaceChildren(frame);
    set('spread-note',at>=0?'本稿排在第 '+(at+1)+' 幅 · 仅本机试排':
      !d.cover&&!Volume.originals[d.slug]||d.cover?.style==='off'?'本稿未设置展示，仍会收入随笔目录。':'本轮未选入这篇，可尝试其他时节或设为作者精选。');
    for(const [id,delta] of [['spread-prev',-1],['spread-next',1]]){
      $(id).disabled=cards.length<2;
      $(id).onclick=()=>frame.contentWindow.postMessage({step:delta},location.origin);
    }
  }
  $('cover-try').onclick=()=>{
    if(!local||!d||working||importing||S.isOther(d))return;
    season.value=['winter','spring','summer','autumn'][Math.floor((new Date().getMonth()+1)/3)%4];
    spread.showModal();trial();
  };
  season.onchange=trial;
  $('spread-close').onclick=()=>spread.close();
  spread.onclose=()=>$('spread-frame').replaceChildren();
  $('cover-open').onclick=()=>{if(d&&!working&&!importing)covers.open(d,proofNight);};
  $('save').onclick=()=>save().catch(alertError);
  function backup(){
    I.download((d.title||'未题名').replace(/[\\/:*?"<>|]/g,'-').slice(0,90)+'.shufang',JSON.stringify(d));
    toast('已下载含图备份，可以拖回书房继续编辑。');
  }
  // Keep personal draft backups available offline. Recheck the account before
  // using the older export shortcuts in a published article's editing session.
  async function saveCopy(action){
    const current=d;
    try{
      if(local&&current.revision)await api('status');
      if(current===d)action();
    }catch(e){alertError(e);}
  }
  $('backup').onclick=()=>saveCopy(backup);
  $('markdown').onclick=()=>saveCopy(()=>{
    S.check(d,true);I.markdown(d);toast('文字稿不含图片，完整图文请点「备份」。');
  });
  window.addEventListener('beforeunload',e=>{if(dirty||working){e.preventDefault();e.returnValue=true;}});
  async function home(){
    if(working||importing)return;
    if(dirty){
      try{await save();}catch(e){
        if(await ask('草稿没有保存',e.message,['继续编辑','放弃修改'])!=='放弃修改')return;
      }
    }
    clearTimeout(saveTimer);
    if(d&&d.updated)filter='drafts';
    d=null;gen++;dirty=false;
    $('blocks').replaceChildren();$('revisit-list').replaceChildren();resetPreview();
    for(const k of controls)$(k).value='';
    show('masthead',true);show('overview',true);show('studio',false);
    $('query').value='';window.scrollTo(0,0);await refresh();
  }
  $('return').onclick=home;
  $('write').onclick=()=>begin(I.empty('essays'));
  $('curate').onclick=()=>begin(I.empty('tashan'));
  $('drop').onclick=$('fileOpen').onclick=()=>$('file').click();
  $('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)loadFile(f);};
  let dragDepth=0;
  window.addEventListener('dragenter',e=>{if(!covers.visible()&&e.dataTransfer.types.includes('Files')){dragDepth++;show('veil',true);}});
  window.addEventListener('dragleave',()=>{if(!covers.visible()&&--dragDepth<1){dragDepth=0;show('veil',false);}});
  window.addEventListener('dragover',e=>e.preventDefault());
  window.addEventListener('drop',e=>{
    e.preventDefault();dragDepth=0;show('veil',false);
    const items=Array.from(e.dataTransfer.files);
    if(covers.visible()){covers.drop(items);return;}
    if(!items.length||document.querySelector('dialog[open]')||working||importing)return;
    if(d&&!S.isLink(d)&&items.every(f=>f.type.startsWith('image/')))return addImages(items);
    if(items.length!==1)return toast('请一次导入一份文稿。');
    loadFile(items[0]);
  });
  async function loadFile(f){
    if(importing||working)return;
    importing=true;
    try{
      if(d&&dirty)await save();
      if(d&&(d.title||d.revision||d.blocks.some(b=>b.type!=='p'||b.text))&&await ask('另开一份稿件？','导入会打开一份独立稿件，保留原来的文章和草稿。',['取消','继续导入'])!=='继续导入')return;
      set('veil','正在整理图文…');show('veil',true);
      let doc=await I.fromFile(f,d?.section||(filter==='tashan'?'tashan':'essays'));
      if(!d&&!doc.cover&&!doc.revisits?.length&&!doc.revision&&!f.name.endsWith('.shufang')&&!doc.author&&!doc.source&&filter==='all'){
        show('veil',false);
        const choice=await ask('放在哪一栏？',doc.title,['取消','他山','随笔']);
        if(!choice||choice==='取消')return;
        if(choice==='他山'){doc.section='tashan';doc.date=I.empty('tashan').date;doc.mood='river';}
      }
      begin(doc,true);
    }catch(e){alertError(e);}
    finally{importing=false;show('veil',false);set('veil','拖到这里导入');}
  }
  // The proof is an isolated page using the same type, line lengths and media rules as the reader.
  const proof=$('proof'),sheet=()=>proof.contentDocument;
  const previewImg=b=>b.type==='chart'?'../'+S.chartPath(b):b.thumb||b.raw;
  const previewPaths=b=>[previewImg(b),previewImg(b)];
  const controls=S.fields.filter(k=>$(k));
  function resetPreview(){
    const page=sheet();
    page?.getElementById('holder')?.replaceChildren();
    page?.querySelector('.revisits')?.replaceChildren();
  }
  function previewRevisits(editing){
    const doc=sheet(),section=doc?.querySelector('.revisits');
    if(!d||!section)return;
    section.hidden=S.isOther(d)||!d.revisits?.length;
    const opened=new Set(Array.from(section.querySelectorAll('details[open]'),el=>+el.dataset.index));
    section.replaceChildren();
    if(section.hidden)return;
    const notes=d.revisits.map((n,i)=>({...n,i})).sort((a,b)=>a.date.localeCompare(b.date));
    for(const {date,text,i} of notes){
      const row=doc.createElement('details');
      row.className='revisit';row.dataset.index=i;
      row.innerHTML='<summary><span>重读时</span><time></time></summary><div class="revisit-ink"><p></p><bdi class="penname">Coffee401</bdi></div>';
      row.querySelector('time').dateTime=date;
      txt(row.querySelector('time'),date.replace(/^(\d+)-0?(\d+)-0?(\d+)$/,'$1 年 $2 月 $3 日')||'待填写');
      txt(row.querySelector('p'),text.trim()||'写下这次重读的感受…');
      row.open=editing===i||opened.has(i);
      section.append(row);
    }
    if(editing!==undefined){
      const row=section.querySelector('[data-index="'+editing+'"]');
      row?.scrollIntoView({block:'nearest'});
    }
  }
  function revisitEditor(){
    $('revisit-list').replaceChildren();
    (d.revisits||[]).forEach((note,i)=>{
      const row=document.createElement('div');
      row.innerHTML='<div class="spread"><label>重读日期<input type="date"></label></div><textarea rows="2" placeholder="今天重读这篇随笔，想添几句话…"></textarea>';
      const date=row.querySelector('input'),field=row.querySelector('textarea');
      date.value=note.date;date.min=d.date;date.max=S.today();
      field.value=note.text;
      field.setAttribute('aria-label','第 '+(i+1)+' 段后记');
      row.addEventListener('focusin',()=>previewRevisits(i));
      date.oninput=()=>{note.date=date.value;previewRevisits(i);changed();};
      field.oninput=()=>{
        note.text=field.value;resize(field);changed();
        // Leave the open sheet in place so the ink doesn't fade in on every keystroke.
        const proofRow=sheet()?.querySelector('.revisit[data-index="'+i+'"]');
        if(!proofRow){previewRevisits(i);return;}
        txt(proofRow.querySelector('p'),note.text.trim()||'写下这次重读的感受…');
        proofRow.open=true;proofRow.scrollIntoView({block:'nearest'});
      };
      row.firstElementChild.append(button('移除后记',async()=>{
        if(note.text.trim()&&await ask('移除这段后记？',note.text.slice(0,100),['取消','移除'])!=='移除')return;
        d.revisits.splice(i,1);
        revisitEditor();previewRevisits();changed();
        $('revisit-add').focus({preventScroll:true});
      }));
      $('revisit-list').append(row);
      resize(field);
    });
  }
  $('revisit-add').onclick=()=>{
    if(!d||S.isOther(d))return;
    (d.revisits||=[]).push({date:S.today(),text:''});
    revisitEditor();changed();
    const field=$('revisit-list').lastElementChild.querySelector('textarea');
    field.focus();field.scrollIntoView({block:'nearest'});
  };
  function updateTop(){
    const doc=sheet();
    if(!d||!doc?.getElementById('holder'))return;
    const night=proofNight?'night':'day',other=S.isOther(d),notes=S.isNotes(d);
    doc.querySelector('.paper.entry').classList.toggle('notebook',notes);
    $('dark').setAttribute('aria-pressed',String(proofNight));
    doc.documentElement.dataset.theme=night;doc.body.classList.toggle('tashan',other);
    doc.documentElement.dataset.motion=matchMedia('(prefers-reduced-motion:reduce)').matches?'off':'on';
    txt(doc.querySelector('h1'),d.title||'未题名');
    const pic=doc.getElementById('picture');
    if(pic.dataset.mood!==d.mood){
      pic.dataset.mood=d.mood;
      const b=doc.createElement('button');b.className='vignette';b.dataset.mood=d.mood;
      pic.replaceChildren(b);window.bookVignette(b);
    }
    const esc=S.esc;
    const day=esc(d.date).replace(/^(\d+)-0?(\d+)-0?(\d+)$/,'$1 年 $2 月 $3 日');
    const credit=notes&&d.note_credit?'<span class="note-byline">'+esc(d.note_credit)+'</span>':
      notes?'<span><bdi class="penname">Coffee401</bdi>　亲读 · 选摘 · 笔记</span>':
      '<span>原作者 <bdi>'+esc(d.author||'待填写')+'</bdi></span>'+(d.translator?'<span>译者 '+esc(d.translator)+'</span>':'');
    const source=notes?'':'<span>来源 '+esc(d.source||'待填写')+'</span>';
    doc.getElementById('byline').innerHTML=other?
      (d.subtitle?'<p class="ts-subtitle">'+esc(d.subtitle)+'</p>':'')+'<p class="ts-credits'+(notes?' notebook-credit':'')+'">'+credit+'</p><p class="ts-publication">'+source+'<time>'+day+' 收录</time></p>':
      '<div class="details"><span class="byline">文／<bdi class="penname">Coffee401</bdi></span><time>'+day+'</time></div>';
    doc.getElementById('intro').innerHTML=!other?'':(d.note?'<aside class="ts-note"><a>Coffee401 的推荐语</a><p>'+S.plain(d.note)+'</p></aside>':'')+'<div class="ts-edition">他山 · Coffee401 选读<span>'+esc($('kind').selectedOptions[0]?.text)+'</span>'+(d.original_url?'阅读原文 ↗':'')+'</div>';
  }
  function proofBlock(b,i){
    const template=sheet().createElement('template');
    template.innerHTML=S.render(b,previewPaths);
    const el=template.content.firstElementChild;el.dataset.index=i;
    if(b.type==='chart'&&window.tashanChart){
      const art=el.querySelector('.chart-art');
      art.innerHTML='<div class="drawn">'+window.tashanChart(b.no)+'</div>';
    }
    return el;
  }
  function previewAll(){
    const doc=sheet(),holder=doc?.getElementById('holder');
    if(!d||!holder)return;
    updateTop();previewRevisits();holder.replaceChildren();
    if(!S.isLink(d))holder.append(...d.blocks.map(proofBlock));
    const entry=holder.closest('.entry');
    entry.classList.toggle('with-questions',!!holder.querySelector('.question'));
    entry.classList.toggle('by-topic',!!holder.querySelector('.question')&&!!holder.querySelector('h2.topic'));
    holder.onclick=e=>{
      e.preventDefault();
      const hit=e.target.closest('[data-index]');
      if(!hit)return;
      $('studio').classList.remove('expanded','proofOnly');set('expand','展开');set('flip','预览');
      select(+hit.dataset.index,true,false);
    };
  }
  proof.onload=previewAll;
  function stats(){
    const items=S.isLink(d)?[]:d.blocks;
    const n=items.reduce((total,b)=>total+String(b.text||b.rows?.flat().join('')||'').replace(/\s/g,'').length,0);
    set('count',n.toLocaleString('zh')+' 字 · '+items.filter(image).length+' 图');
  }
  function resize(el){
    if(!el.matches('textarea')||!el.clientWidth)return;
    el.style.height='auto';el.style.height=(el.scrollHeight+3)+'px';
  }
  function sizes(){
    const fields=Array.from($('editor').querySelectorAll('textarea'));
    fields.forEach(el=>el.style.height='auto');
    const heights=fields.map(el=>el.scrollHeight+3);
    fields.forEach((el,i)=>el.style.height=heights[i]+'px');
  }
  new ResizeObserver(sizes).observe($('editor'));
  function update(i){
    const target=sheet()?.getElementById('holder')?.children[i];
    if(target)target.replaceWith(proofBlock(d.blocks[i],i));
    stats();changed();
  }
  function select(i,go=false,follow=true){
    if(!d||!d.blocks.length)return;
    current=Math.min(Math.max(0,i),d.blocks.length-1);
    const b=d.blocks[current];
    const node=$('blocks').children[current];
    if(!node)return;
    $('blocks').querySelector('.selected')?.classList.remove('selected');
    node.classList.add('selected');
    const type=$('blockType');
    type.disabled=image(b)||b.type==='table';
    const special=S.isNotes(d)&&b.type==='p'&&Object.hasOwn(S.noteStyles,b.style);
    type.value=type.disabled?'p':special?b.style:b.type;
    $('up').disabled=!current;$('down').disabled=current===d.blocks.length-1;
    if(go){
      node.scrollIntoView({block:'center'});
      node.querySelector('textarea,select')?.focus({preventScroll:true});
    }
    const holder=sheet()?.getElementById('holder');
    holder?.querySelector('.point')?.classList.remove('point');
    const item=holder?.children[current];
    if(item&&follow){
      item.classList.add('point');
      const r=item.getBoundingClientRect();
      if(r.bottom>proof.clientHeight||r.top<0)item.scrollIntoView({block:'center'});
    }
  }
  function buildNode(b,i){
    const row=document.createElement('div');
    row.className='block '+b.type;row.dataset.index=i;
    row.onfocusin=()=>select(i);
    row.onclick=()=>select(i);
    if(image(b)){
      row.innerHTML='<div class="spread"><strong>插图</strong><select aria-label="插图尺寸"><option value="small">小幅居中</option><option value="normal">适应正文</option><option value="wide">宽幅展示</option></select></div><img alt=""><label>图注<textarea placeholder="图下说明，选填" rows="1"></textarea></label><label>替代文字<input placeholder="简单描述画面，供读屏使用"></label><div class="line"></div>';
      const img=row.querySelector('img');img.src=previewImg(b);
      const size=row.querySelector('select');size.value=b.size;size.onchange=()=>{b.size=size.value;update(i);};
      const caption=row.querySelector('textarea');caption.value=b.caption||'';caption.oninput=()=>{b.caption=caption.value;resize(caption);update(i);};
      const alt=row.querySelector('input');alt.value=b.alt||'';alt.oninput=()=>{b.alt=alt.value;update(i);};
      if(b.type==='chart'){
        const title=document.createElement('input');title.value=b.heading;title.setAttribute('aria-label','图表题名');
        title.oninput=()=>{b.heading=title.value;update(i);};img.before(title);
      }
      row.querySelector('.line').append(button('替换图片',()=>choosePicture(i)),button('移动到…',()=>choosePlace(i)),button('移除',()=>remove(i)));
    }else{
      const field=document.createElement('textarea');field.rows=1;
      field.setAttribute('aria-label',b.type==='table'?'表格内容':'第 '+(i+1)+' 段');
      field.placeholder=b.style==='study-ink'?'引文后按 Shift + Enter，另起一行用“——”注明作者与书名':b.type==='p'?'写下第一句话，或粘贴正文…':'在这里输入…';
      field.value=b.type==='table'?b.rows.map(r=>r.join('\t')).join('\n'):b.text;
      if(b.type==='table'){
        const tip=document.createElement('small');tip.textContent='表格 · 每行一排，列与列之间用制表符分隔';row.append(tip);
      }
      field.oninput=()=>{
        resize(field);
        if(b.type==='table')b.rows=field.value.split('\n').map(line=>line.split('\t'));
        else b.text=field.value;
        update(i);
      };
      field.onkeydown=e=>{
        if(b.type==='table'||e.isComposing||e.ctrlKey||e.metaKey)return;
        if(e.key==='Enter'&&!e.shiftKey){
          e.preventDefault();
          const tail=field.value.slice(field.selectionEnd);
          b.text=field.value.slice(0,field.selectionStart);
          splice(i+1,0,[{type:'p',text:tail}]);
          $('blocks').children[i+1].querySelector('textarea').setSelectionRange(0,0);
        }else if(e.key==='Backspace'&&i&&field.selectionStart===0&&field.selectionEnd===0){
          const prev=d.blocks[i-1];if(typeof prev.text!=='string')return;
          e.preventDefault();const pos=prev.text.length;prev.text+=b.text;
          splice(i,1,[],i-1);
          $('blocks').children[i-1].querySelector('textarea').setSelectionRange(pos,pos);
        }
      };
      field.onpaste=e=>{
        const s=e.clipboardData.getData('text/plain').replaceAll('\r','');
        if(b.type==='table'||Object.hasOwn(S.noteStyles,b.style)||!s.includes('\n'))return;
        e.preventDefault();
        const parts=S.lines(field.value.slice(0,field.selectionStart)+s.replace(/\n+/g,'\n\n')+field.value.slice(field.selectionEnd));
        if(parts.length)splice(i,1,parts,i+parts.length-1);
      };
      row.append(field);
    }
    return row;
  }
  function rebuild(){
    $('blocks').replaceChildren(...(S.isLink(d)?[]:d.blocks.map(buildNode)));
    sizes();previewAll();stats();select(current,false,false);
  }
  function splice(i,k,parts,pos=i){
    d.blocks.splice(i,k,...parts);
    if(!d.blocks.length)d.blocks.push({type:'p',text:''});
    rebuild();select(pos,true);changed();
  }
  function move(from,to){
    if(from===to||to<0||to>=d.blocks.length)return;
    const [item]=d.blocks.splice(from,1);splice(to,0,[item]);
  }
  async function choosePlace(i){
    const box=document.createElement('div');
    const label=document.createElement('label');label.textContent='将插图放在以下段落后面';
    const list=document.createElement('select');list.append(new Option('放到文首','-1'));
    d.blocks.forEach((b,j)=>{
      if(i!==j)list.append(new Option((j+1)+'　'+(b.text||b.caption||b.heading||'图表').slice(0,35),j));
    });
    list.value=i-1;label.append(list);box.append(label);
    if(await ask('移动插图',box,['取消','移动'])==='移动'){
      const pos=Number(list.value);move(i,pos<i?pos+1:pos);
    }
  }
  async function remove(i){
    const b=d.blocks[i];
    if((b.type!=='p'||b.text)&&await ask('移除这一项？',(b.text||b.caption||'此项将从当前稿件中移除。').slice(0,90),['取消','移除'])!=='移除')return;
    splice(i,1,[]);
  }
  $('blockType').onchange=e=>{
    const b=d.blocks[current],choice=e.target.value;
    if(Object.hasOwn(S.noteStyles,choice)){
      b.type='p';b.style=choice;
    }else{
      b.type=choice;
      if(Object.hasOwn(S.noteStyles,b.style))delete b.style;
    }
    rebuild();select(current,true);changed();
  };
  $('plus').onclick=()=>splice(current+1,0,[{type:'p',text:''}]);
  $('append').onclick=()=>splice(d.blocks.length,0,[{type:'p',text:''}]);
  $('up').onclick=()=>move(current,current-1);
  $('down').onclick=()=>move(current,current+1);
  $('cut').onclick=()=>remove(current);
  let replacing=-1;
  function choosePicture(i=-1){
    replacing=i;$('pictures').multiple=i===-1;$('pictures').click();
  }
  $('photo').onclick=()=>choosePicture();
  $('pictures').onchange=e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length)addImages(files,replacing);};
  async function addImages(files,index=-1){
    if(importing||working||S.isLink(d))return;
    importing=true;
    try{
      const old=d.blocks[index],items=[];
      if(old?.type==='chart'&&await ask('替换专门绘制的图表？','替换后此图将成为普通插图，不再切换中英文图解。',['取消','替换'])!=='替换')return;
      for(const f of files)items.push(await I.image(f,old));
      splice(old?index:current+1,old?1:0,items);
    }catch(e){alertError(e);}finally{importing=false;}
  }
  $('jump').onclick=async()=>{
    const el=document.createElement('div');el.id='outlineList';
    let fig=0;
    d.blocks.forEach((b,i)=>{
      if(!image(b)&&!['h2','h3','h4'].includes(b.type))return;
      const text=image(b)?'图 '+(++fig)+'　'+(b.heading||b.caption||b.alt||'插图'):b.text;
      const item=button(text,()=>popup.close(String(i)));item.className=b.type;
      el.append(item);
    });
    if(!S.isOther(d))el.append(button('重读时 · 篇末',()=>popup.close('revisits')));
    if(!el.children.length)el.textContent='添加章标题、小标题或图片后，可以从这里跳转。';
    const s=await ask('章节与插图',el,['关闭']);
    if(s==='revisits')$('revisit-add').focus();
    else if(/^\d+$/.test(s))select(+s,true);
  };
  for(const [key,label] of Object.entries(S.moods))$('mood').append(new Option(label,key));
  function modes(){
    const other=S.isOther(d),notes=S.isNotes(d);
    for(const [style,label] of Object.entries(S.noteStyles)){
      const existing=$('blockType').querySelector('option[value="'+style+'"]');
      if(notes&&!existing)$('blockType').append(new Option(label,style));
      if(!notes&&existing)existing.remove();
    }
    set('sourceLabel',notes?'所读书目':'来源');
    $('author').placeholder=notes?'多位作者，或逐一列出姓名':'按原作署名填写';
    $('source').placeholder=notes?'请列出书名，在引文末尾注明出处':'刊物、网站或书名';
    $('studio').dataset.section=d.section;
    for(const b of $('sections').children){
      b.setAttribute('aria-pressed',String(b.dataset.section===d.section));
      b.disabled=!!d.revision&&b.dataset.section!==d.section;
    }
    covers.refresh(d);
    show('cover-try',local&&!other);
    show('revisit-edit',!other);show('blurb',!other);show('credits',other);show('bodyEdit',!S.isLink(d));
    set('dateLabel',other?'收录日期':'写作日期');
    show('manage',local&&!!d.revision);set('publish',!local?'如何发布':d.revision?'更新文章':'发布文章');
    sizes();updateTop();stats();
  }
  for(const b of $('sections').children)b.onclick=async()=>{
    if(!d||d.revision||b.dataset.section===d.section)return;
    if(d.revisits?.length)return toast('后记仅归入自己的随笔，请先备份并移除后记再移至他山。');
    if(d.cover&&d.cover.style!=='off'&&await ask('移至他山？','卷首仅用于随笔。移至他山会移除这篇稿件的卷首设置，保留正文和插图。',['取消','移至他山'])!=='移至他山')return;
    delete d.cover;
    d.section=b.dataset.section;modes();rebuild();changed();
  };
  for(const k of controls)$(k).oninput=e=>{
    d[k]=e.target.value;resize(e.target);
    if(k==='date')for(const date of $('revisit-list').querySelectorAll('input'))date.min=d.date;
    if(k==='kind'){
      if(S.isNotes(d)&&d.mood==='river')d.mood=$('mood').value='book';
      modes();rebuild();
    }else updateTop();
    changed();
  };
  function begin(doc,modified=false){
    S.check(doc);
    clearTimeout(saveTimer);dirty=false;gen++;d=doc;current=0;
    if(!d.blocks.length)d.blocks=[{type:'p',text:''}];
    for(const k of controls)$(k).value=d[k]||'';
    show('overview',false);show('masthead',false);show('studio',true);
    $('studio').classList.remove('expanded','proofOnly');
    set('flip','预览');set('expand','展开');
    set('state',d.revision?'正在修订':d.updated?'本机草稿':'新稿');
    const warn=Array.isArray(d.warnings)?d.warnings.join(' '):'';
    set('alert',warn);show('alert',!!warn);
    resetPreview();revisitEditor();modes();rebuild();
    $('editor').scrollTop=0;proof.contentWindow.scrollTo(0,0);window.scrollTo(0,0);
    if(modified){changed();toast('已导入 · '+$('count').textContent+'，请核对署名和图文。');}
  }
  function device(mobile){
    $('galley').classList.toggle('mobile',mobile);
    $('phone').setAttribute('aria-pressed',String(mobile));
    $('computer').setAttribute('aria-pressed',String(!mobile));
  }
  $('computer').onclick=()=>device(false);$('phone').onclick=()=>device(true);
  $('dark').onclick=()=>{proofNight=!proofNight;updateTop();};
  $('expand').onclick=()=>set('expand',$('studio').classList.toggle('expanded')?'收起':'展开');
  $('flip').onclick=()=>set('flip',$('studio').classList.toggle('proofOnly')?'编辑':'预览');
  async function track(result,action){
    let finished=false;
    const node=document.createElement('div'),note=document.createElement('p'),link=document.createElement('a');
    link.href='https://github.com/coffee401/essays/actions';link.target='_blank';link.rel='noopener';link.textContent='查看部署进度 ↗';
    node.append(note,link);
    note.textContent=result.warning||'正在更新网站。现在可以关闭此窗口，刷新目录可查看最新提交。';
    ask('GitHub 已接收',node,['返回书房']).then(()=>finished=true);
    for(let i=0;i<26&&!finished;i++){
      await new Promise(r=>setTimeout(r,5000));if(finished)break;
      const step=await api('progress',{sha:result.sha}).catch(()=>null);
      if(!step)continue;
      link.href=step.url;
      if(step.status==='success'){
        set('question','网站已更新');
        note.textContent=result.warning||'目录与全文搜索已更新。';
        link.href=base+(action==='publish'?result.path:'');link.textContent=action==='publish'?'阅读文章 ↗':'返回网站 ↗';
        return;
      }
      if(step.status==='failure'){
        set('question','网站部署未完成');note.textContent='提交已保存，请打开部署记录排查，无需重复发布。';return;
      }
    }
  }
  async function publish(action){
    if(importing||working||!d)return;
    const writing=action==='publish',withdraw=action==='withdraw';
    if(!local){
      if(await ask('用本机书房发布',publisherInfo(),['取消','下载图文备份'])==='下载图文备份')backup();
      return;
    }
    try{
      S.check(d,writing);
      const entry=books.find(x=>x.section===d.section&&x.slug===d.slug);
      if(!writing&&(!entry||!d.revision))throw Error('未找到原稿，请刷新后重试。');
      if(!account){await connect();if(!account)throw Error(connectionIssue);}
      const label=writing?(d.revision?'确认更新':'确认发布'):withdraw?'确认撤回':'删除文章';
      const selected='「'+sectionName(d.section)+'」《'+(writing?d.title:entry.title)+'》';
      const images=d.blocks.filter(image).length;
      const message=writing?
        selected+'\n'+(S.isNotes(d)?(d.note_credit||'Coffee401 亲读 · 选摘 · 笔记'):S.isOther(d)?'原作者 '+d.author+' · '+$('kind').selectedOptions[0].text:'Coffee401 著')+' · '+$('count').textContent+
        (!S.isOther(d)?'\n首页卷首 · '+covers.caption(d):'')+
        (d.cover?.style==='photo'?'\n自选的卷首图片将与文章一起公开。':'')+
        (d.revisits?.length?' · '+d.revisits.length+' 段后记':'')+
        (S.isLink(d)?'\n仅发布原文链接和收录信息，隐藏的正文及图片留在本机。':images?'\n配图会连同高清原图公开，请确认图片中的个人信息及原图元数据可以公开。':'')+
        (S.isOther(d)&&!S.isLink(d)?'\n请确认文字和图片均可公开转载。':'')+'\n\n将提交到公开仓库 coffee401/essays。原始 Word 不会上传。':
        selected+'\n'+(withdraw?'将已发布版本另存为本机草稿，并从网站撤下。可用这份草稿恢复原网址。':'将从网站移除这篇文章，不另存撤回副本。')+'\n已有的本机草稿不会删除。公开仓库的历史提交仍可查看。';
      if(await ask(label+'？',message,['取消',label])!==label)return;
      working=true;$('studio').inert=true;set('veil','正在核对版本并提交…');show('veil',true);
      if(dirty||writing)await save();
      await queue.catch(()=>{});
      let copy;
      if(withdraw){
        copy=await I.published(await api('read',{key:entry.key}));
        if(copy.revision!==d.revision)throw Error('线上文章已变化，请重新打开。');
        delete copy.revision;copy.withdrawn=true;copy.updated=Date.now();
        await drafts('save',{doc:copy});
      }
      const result=await api('publish',{base:account.head,action,doc:d});
      account.head=result.sha;
      if(writing&&S.isLink(d)&&d.blocks.some(b=>b.type!=='p'||b.text)){
        try{
          const copy={...d,updated:Date.now(),kind:'full',slug:I.empty(d.section).slug};
          delete copy.revision;
          await drafts('save',{doc:copy});
        }catch{result.warning||='提交已保存，隐藏正文仍在原草稿中。';}
      }else if(writing){
        try{await drafts('drop',{id:d.id});}catch{result.warning||='提交已保存，原草稿仍在本机。';}
      }
      dirty=false;filter=withdraw?'drafts':d.section;d=null;working=false;
      await home();track(result,action);
    }catch(e){alertError(e);if(working)connect();}
    finally{working=false;$('studio').inert=false;set('veil','拖到这里导入');show('veil',false);}
  }
  for(const op of ['publish','withdraw','delete'])$(op).onclick=()=>publish(op);
  window.addEventListener('keydown',e=>{
    if(d&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
      e.preventDefault();if(!working)save().catch(alertError);
    }
  });
  refresh();connect();
})();
