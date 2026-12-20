(() => {
  const {storage, marks,notify,refreshBook}=window.essay;
  const $=id=>document.getElementById(id);
  const root=document.documentElement;
  const block=document.querySelector('.entry .prose');
  const refs=block.closest('.notebook')&&block.querySelector('.bibliography');
  if(refs){
    const fold=document.createElement('details'),summary=document.createElement('summary');
    fold.className='reading-refs';
    summary.textContent='书目与校读资料 · '+refs.querySelectorAll('a').length+' 条';
    refs.before(fold);fold.append(summary,refs);
    const showReference=()=>{if(/^#ref-\d+$/.test(location.hash))fold.open=true;};
    showReference();addEventListener('hashchange',showReference);
  }
  const report=block.closest('.report');
  const paragraphs=[...block.querySelectorAll('p')].filter(p=>!refs?.contains(p)&&!p.matches('.appendix-credit')&&!(report&&p.closest('.bibliography')));
  // Index report rows as reading positions without making them clippable paragraphs.
  const positions=report?[...block.querySelectorAll(':scope > p,.study-table tr,figure.study-image,h2,h3,h4')]:paragraphs;
  if(report)positions.forEach((node,i)=>{if(!node.matches('p')&&!node.id)node.id='row-'+i;});
  const title=document.querySelector('.piece-head h1').textContent;
  const url=location.pathname.replace(/index\.html$/,'');
  const keyFor=p=>{
    let h=0; for (const c of p.textContent) h=(Math.imul(31,h)+c.codePointAt(0))|0;
    return 'p-'+(h>>>0).toString(36);
  };
  const counts={};
  for (const p of paragraphs) {
    const key=keyFor(p);
    counts[key]=(counts[key]||0)+1;
    p.id=p.id || key+(counts[key]>1?'-'+counts[key]:'');
  }
  const record=(p,n)=>({id:p.id,url,title,text:p.textContent.slice(0,n)+(p.textContent.length>n?'…':'')});
  function paint(){
    const saved=new Set(marks().filter(item=>item.url===url).map(item=>item.id));
    paragraphs.forEach(p=>{
      p.classList.toggle('saved',saved.has(p.id));
      if(p.hasAttribute('role'))p.setAttribute('aria-pressed',String(saved.has(p.id)));
    });
  }
  paint();
  document.addEventListener('markchange',paint);
  let clipping=false, focused=false, current, pointed, reading;
  function mode(on){
    if(on && focused)focusRead(false);
    if(on)point(null);
    clipping=on;
    $('clip').setAttribute('aria-pressed',String(on));
    $('clip').querySelector('span').textContent=on?'完成':'摘录';
    block.classList.toggle('clipping',on);
    for(const p of paragraphs){
      if(on){p.tabIndex=0;p.setAttribute('role','button');}
      else for(const attr of ['tabindex','role','aria-pressed'])p.removeAttribute(attr);
    }
    paint();progress();
    if(on)notify('轻点段落放进书签，再点一次取消');
  }
  $('clip').onclick=()=>mode(!clipping);
  const toggle=p=>{
    const all=marks();
    const i=all.findIndex(m=>m.url===url && m.id===p.id);
    if(i<0)all.unshift(record(p,600));else all.splice(i,1);
    if(!storage.write('marks',JSON.stringify(all))){notify('这个浏览器无法保存书签');return;}
    paint();refreshBook();progress();
    notify(i<0?'已摘录到书签':'已移除摘录');
  };
  block.onkeydown=e=>{
    if(clipping && (e.key==='Enter'||e.key===' ') && e.target.matches('p')){e.preventDefault();toggle(e.target);}
  };
  // Keep the paragraph under the reader's eyes stable during reflow.
  const entry=block.closest('.entry'), ribbon=entry.querySelector('.ribbon');
  const panel=$('fonts');
  const choice=(name,fallback)=>{
    const stored=storage.read(name);
    return [...panel.querySelectorAll('input[name="'+name+'"]')].some(input=>input.value===stored)?stored:fallback;
  };
  const limit=n=>Math.min(7,Math.max(-2,Math.round(n)||0));
  let size=limit(Number(storage.read('size')));
  let face=choice('face','song'), measure=choice('measure','normal');
  const sizeLabel=()=>$('size-value').value=Number(parseFloat(getComputedStyle(block).fontSize).toFixed(1))+' px';
  function restorePosition(anchor,before){
    if(before && scrollY>0 && before.top<innerHeight*.75){
      const after=anchor.getBoundingClientRect();
      const offset=before.top<60?(60-before.top)*(after.height/before.height-1):0;
      window.scrollBy({top:after.top-before.top+offset,behavior:'instant'});
    }
  }
  function typeset(save=true){
    const anchor=save && (pointed||reading);
    const before=anchor?anchor.getBoundingClientRect():null;
    entry.dataset.face=face;
    entry.dataset.measure=measure;
    if(focused)fitCat();
    entry.style.setProperty('--adjust',size+'px');
    for(const input of panel.querySelectorAll('input')){
      input.checked=input.value===(input.name==='face'?face:measure);
    }
    $('smaller').disabled=size<=-2;
    $('larger').disabled=size>=7;
    sizeLabel();
    if(!save)return;
    restorePosition(anchor,before);
    storage.write('face',face);
    storage.write('measure',measure);
    storage.write('size',String(size));
    progress();
  }
  typeset(false);
  panel.onchange=e=>{
    const input=e.target;
    if(input.name==='face')face=input.value;
    else if(input.name==='measure')measure=input.value;
    else return;
    typeset();
  };
  $('smaller').onclick=()=>{size=limit(size-1);typeset();};
  $('larger').onclick=()=>{size=limit(size+1);typeset();};
  $('normal').onclick=()=>{size=0;measure='normal';face='song';typeset();};
  const fonts=(open,restore=false)=>{
    panel.hidden=!open;
    $('font').setAttribute('aria-expanded',String(open));
    if(open){
      if($('font').matches(':focus-visible'))panel.querySelector('input:checked').focus({preventScroll:true});
      const overflow=panel.getBoundingClientRect().bottom-innerHeight+12;
      if(overflow>0)window.scrollBy({top:overflow,behavior:'instant'});
    }else if(restore)$('font').focus({preventScroll:true});
  };
  $('font').onclick=()=>fonts(panel.hidden);
  $('close-fonts').onclick=()=>fonts(false,true);
  document.addEventListener('click',e=>{if(!panel.hidden && !e.target.closest('#fonts,#font'))fonts(false);});
  document.addEventListener('focusin',e=>{if(!panel.hidden && !e.target.closest('#fonts,#font'))fonts(false);});
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape' || document.querySelector('dialog[open]'))return;
    if(!panel.hidden)fonts(false,true);
    else if(clipping)mode(false);
    else if(focused)focusRead(false);
  });
  addEventListener('resize',sizeLabel);
  $('copy').onclick=async()=>{
    const href=document.querySelector('link[rel=canonical]').href;
    try {
      if(navigator.share){await navigator.share({title,url:href});return;}
      await navigator.clipboard.writeText(href);
      notify('文章链接已复制');
    } catch(e) {if(e.name!=='AbortError')prompt('复制这篇随笔的链接',href);}
  };
  // Read only the few positions needed to bracket a line. No stale height cache after reflow.
  function firstAfter(nodes, line, edge){
    let lo=0,hi=nodes.length;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(nodes[mid].getBoundingClientRect()[edge]<=line)lo=mid+1;
      else hi=mid;
    }
    return lo;
  }
  const heads=[...block.querySelectorAll('h2,h3,h4')];
  heads.forEach((h,i)=>h.id='section-'+(i+1));
  const chars=block.textContent.replace(/\s/g,'').length-(report?.querySelector('.bibliography')?.textContent.replace(/\s/g,'').length||0);
  const long=chars>=4000||paragraphs.length>=90;
  // For undivided prose, provide landmarks using the author's opening words.
  // Do not add headings to the article or change the original paragraph IDs.
  const landmarks=heads.slice();
  if(long&&!heads.length&&paragraphs.length>1){
    let next=0,total=0;
    for(const p of paragraphs){
      if(total>=next){landmarks.push(p);next=total+Math.max(1800,chars/40);}
      total+=p.textContent.length;
    }
  }
  const short=h=>h.dataset.nav||h.textContent.trim().replace(/\s+/g,' ');
  const label=h=>h.matches('p')?short(h).slice(0,18)+'…':short(h);
  // An appendix can list either short questions or group titles beneath it.
  const groups=new Set(block.querySelectorAll('h2.appendix ~ h3[data-nav]'));
  const chapters=landmarks.filter(h=>h.matches('h2')||groups.has(h));
  const chaptersForRail=chapters.length>=2?chapters:landmarks;
  const sectionList=$('outline').querySelector('.sections');
  let rail, railList, activeSection=-1, railAt=-1;
  function sectionLink(h,i,compact){
    const link=document.createElement('a');
    link.href='#'+h.id;
    link.textContent=compact?label(h):h.matches('p')?label(h):h.textContent;
    if(h.matches('h2'))link.classList.add('chapter-root');
    const appendix=h.matches('h2.appendix') && (groups.size>0 || h.matches(':last-of-type'));
    if(appendix)link.classList.add('appendix-link');
    if(groups.has(h))link.classList.add('appendix-group');
    if(h.matches('h4'))link.classList.add('chapter-detail');
    if(compact){
      link.title=h.matches('.question')?h.textContent:label(h);
      // The printed chapter heading already carries its own number in some books.
      if(!h.matches('p'))link.textContent=label(h).replace(/^(?:[一二三四五六七八九十百]+|[0-9]+)[、.．\s]+(?=\S)/,'');
      if(groups.has(h))link.setAttribute('aria-label','附录 · '+link.title);
      else if(report && h.dataset.chapter)link.dataset.number=h.dataset.chapter;
      else if(!report && !appendix)link.dataset.number=String(i+1).padStart(2,'0');
    }else link.onclick=()=>$('outline').close();
    return link;
  }
  if(long){
    entry.classList.add('long-read');
    if(chaptersForRail.length>1){
      rail=document.createElement('nav');
      rail.className='chapter-rail';
      rail.setAttribute('aria-label','长文分节');
      const fold=document.createElement('button');
      fold.type='button';fold.setAttribute('aria-controls','chapter-lines');
      railList=document.createElement('div');railList.id='chapter-lines';
      chaptersForRail.forEach((h,i)=>railList.append(sectionLink(h,i,true)));
      function setRail(open){
        railList.hidden=!open;
        fold.setAttribute('aria-expanded',String(open));
        fold.textContent=open?'收起小节':'展开小节';
        if(open)reveal(railList,railAt);
      }
      setRail(storage.read('chapters')!=='closed');
      fold.onclick=()=>{
        setRail(railList.hidden);
        storage.write('chapters',railList.hidden?'closed':'open');
      };
      rail.append(fold,railList);
      ribbon.append(rail);
    }
  }
  function reveal(list,i){
    const link=list.children[i];
    if(!link||!list.clientHeight)return;
    if(link.offsetTop<list.scrollTop || link.offsetTop+link.offsetHeight>list.scrollTop+list.clientHeight)
      list.scrollTop=link.offsetTop-list.clientHeight*.36;
  }
  if(landmarks.length){
    landmarks.forEach((h,i)=>sectionList.append(sectionLink(h,i,false)));
    $('chapters').hidden=false;
    $('chapters').onclick=()=>{
      const here=firstAfter(landmarks,innerHeight*.4,'top')-1;
      sectionList.querySelector('[aria-current]')?.removeAttribute('aria-current');
      sectionList.children[here]?.setAttribute('aria-current','location');
      $('outline').showModal();
      sectionList.scrollTop=0;
      reveal(sectionList,here);
    };
  }
  function trackSection(line){
    activeSection=firstAfter(landmarks,line,'top')-1;
    if(!rail)return;
    const next=chaptersForRail===landmarks?activeSection:firstAfter(chaptersForRail,line,'top')-1;
    if(railAt===next)return;
    railList.children[railAt]?.removeAttribute('aria-current');
    railAt=next;
    railList.children[next]?.setAttribute('aria-current','location');
    if(!railList.hidden)reveal(railList,next);
  }

  const tools=document.createElement('div');
  tools.className='reading-details';
  if(long){
    const time=document.createElement('span');
    time.textContent=chars>40000?'约 '+(chars/10000).toFixed(1)+' 万字':'约 '+Math.ceil(chars/400)+' 分钟';
    time.title=chars>40000?'含图表文字，不计篇末来源目录':'按每分钟约 400 字估算';
    tools.append(time);
  }
  const pin=document.createElement('button'), resume=document.createElement('button');
  pin.type=resume.type='button';
  pin.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m10 2 2.6 5.2 5.8.8-4.2 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L1.6 8l5.8-.8Z"/></svg><span></span>';
  pin.onclick=()=>window.essay.toggleFavorite({title,url});
  tools.append(pin,resume);
  entry.querySelector('.piece-head').append(tools);
  function updateTools(){
    const chosen=window.essay.favorite(url);
    pin.setAttribute('aria-pressed',String(chosen));
    pin.lastChild.textContent=chosen?'已收藏':'收藏';
    const saved=window.essay.position(url);
    resume.hidden=!saved || saved.pct===100;
    resume.textContent='接着读'+(saved?.pct?' · '+saved.pct+'%':'');
    resume.title=saved?.text||'上次读到的段落';
  }
  updateTools();
  document.addEventListener('shelfchange',updateTools);
  addEventListener('pageshow',updateTools);
  resume.onclick=resumeReading;
  document.addEventListener('resume-reading',resumeReading);
  const coda=entry.querySelector('.coda');
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(items=>items.forEach(({target,isIntersecting})=>{
      if(!isIntersecting)return;
      observer.unobserve(target);
      if(root.dataset.motion==='off')return;
      if(target.matches('p') && target.animate){
        target.animate([{opacity:.64,translate:'0 8px'},{opacity:1,translate:'0 0'}],
          {duration:520,easing:'cubic-bezier(.2,.6,.3,1)'});
      }else target.classList.add('arrived');
    }),{rootMargin:'0px 0px -12px'});
    const arrivals=long?[...heads,coda]:[...paragraphs,...heads,coda];
    arrivals.forEach(p=>{
      if(!p.matches('p') || p.getBoundingClientRect().top>innerHeight)observer.observe(p);
    });
  }

  const guide=block.querySelector('.guide'), cat=guide.querySelector('.reading-cat');
  // Use the actual margin, including the reader's chosen page width.
  function fitCat(){
    block.style.setProperty('--page-edge',entry.getBoundingClientRect().left+'px');
  }
  addEventListener('resize',()=>{if(focused)fitCat();});
  const accompany=readingCompanion(cat,root);
  function focusRead(on){
    const anchor=pointed||reading, before=anchor?.getBoundingClientRect();
    if(on)fitCat();
    else{
      if(document.activeElement===cat)$('focus-read').focus({preventScroll:true});
    }
    focused=on;
    accompany(on);
    $('focus-read').setAttribute('aria-pressed',String(on));
    block.classList.toggle('focused',on);
    if(on && clipping)mode(false);
    restorePosition(anchor,before);
    if(on)notify('轻点段落定位，也可以摸摸小黑猫「望叶」');
    progress();
  }
  $('focus-read').onclick=()=>focusRead(!focused);
  function point(p){
    pointed?.classList.remove('pointed');
    pointed=p;
    pointed?.classList.add('pointed');
  }
  let guideY, index=-1;
  function follow(p,layout=false){
    const changed=current!==p;
    const show=p && (focused || (!p.classList.contains('saved') && (scrollY>20 || pointed)));
    const movingInside=p && !pointed && p===reading && trackingTall;
    let y;
    if(show && (layout || changed || guideY===undefined || movingInside)){
      const style=getComputedStyle(p), rect=p.getBoundingClientRect();
      const half=parseFloat(style.lineHeight)/2;
      const first=parseFloat(style.paddingTop)+half;
      // The same paragraph can fill several screens. Keep the cat beside its visible lines.
      const inset=movingInside?Math.max(first,Math.min(rect.height-half,innerHeight*.35-rect.top)):first;
      y=rect.top-block.getBoundingClientRect().top+inset-4;
    }
    if(changed){
      current?.classList.remove('current');
      current=p;
      if(focused)accompany.wake();
      p?.classList.add('current');
    }
    guide.classList.toggle('shown',!!show);
    if(!show)guideY=undefined;
    if(y!==undefined && y!==guideY){
      guide.classList.toggle('instant',!!movingInside||guideY===undefined||Math.abs(y-guideY)>innerHeight);
      guideY=y;
      guide.style.transform='translateY('+guideY+'px)';
    }
  }
  block.onclick=e=>{
    const p=e.target.closest('p');
    if(!p || (report&&p.closest('.bibliography')) || refs?.contains(p) || !panel.hidden || e.target.closest('a,button') || getSelection()?.toString())return;
    if(clipping){toggle(p);return;}
    point(pointed===p?null:p);
    progress();remember();
  };
  // Scroll and the slider share the same start and end positions.
  const bar=ribbon.querySelector('.rule i'),seek=$('seek'), rule=seek.parentElement;
  let pending=false, saveTimer, distance=0, dragging=false, trackingTall=false;
  const percent=n=>{
    if($('percent').textContent===n+'%')return;
    $('percent').textContent=n+'%';
    rule.style.setProperty('--pos','clamp(30px,'+n+'%,100% - 30px)');
  };
  function progress(layout=true){
    pending=false;
    const r=block.getBoundingClientRect();
    const useHeight=innerHeight*.88;
    distance=Math.max(0,scrollY+r.bottom-useHeight);
    const pct=distance?Math.min(100,Math.max(0,100*scrollY/distance)):100;
    const floating=ribbon.getBoundingClientRect().top<1;
    const line=innerHeight*.35+Math.max(0,useHeight-r.bottom);
    const i=Math.min(positions.length-1,firstAfter(positions,line,'bottom'));
    reading=positions[i];
    if(layout||index!==i)trackingTall=reading?.getBoundingClientRect().height>innerHeight*.6;
    index=i;
    if(landmarks.length)trackSection(line);
    follow(pointed||reading,layout);
    bar.style.width=pct+'%';
    if(!dragging && Number(seek.value)!==Math.round(pct))seek.value=Math.round(pct);
    if(seek.disabled!==!distance)seek.disabled=!distance;
    if(seek.getAttribute('aria-valuetext')!==seek.value+'%')seek.setAttribute('aria-valuetext',seek.value+'%');
    percent(seek.value);
    ribbon.classList.toggle('floating',floating);
  }
  seek.oninput=()=>{
    window.scrollTo({top:distance*Number(seek.value)/100,behavior:'instant'});
    percent(seek.value);
  };
  seek.addEventListener('pointerdown',()=>{
    dragging=true;rule.classList.add('seeking');
    const end=()=>{
      dragging=false;rule.classList.remove('seeking');progress();
      removeEventListener('pointerup',end);removeEventListener('pointercancel',end);
    };
    addEventListener('pointerup',end);addEventListener('pointercancel',end);
  });
  let dirty=false, saveFailed=false;
  function remember(){
    clearTimeout(saveTimer);
    dirty=false;
    if(pending)progress(false);
    const p=pointed||reading;
    if(!p||(!pointed && (scrollY<45 || block.getBoundingClientRect().top>innerHeight*.5)))return;
    const rect=p.getBoundingClientRect();
    const pct=distance && distance-scrollY>1?Math.min(99,Math.max(1,Math.round(100*scrollY/distance))):100;
    const item=record(p,54);
    item.pct=pct;
    item.offset=pointed?0:Math.max(0,Math.min(1,(innerHeight*.35-rect.top)/Math.max(1,rect.height)));
    if(activeSection>=0)item.chapter=label(landmarks[activeSection]).slice(0,46);
    if(window.essay.remember(item))updateTools();
    else if(!saveFailed){saveFailed=true;notify('这个浏览器暂时无法保存阅读进度');}
  }
  function flush(){if(dirty)remember();}
  addEventListener('scroll',()=>{
    if(pointed)point(null);
    if(!pending){pending=true;requestAnimationFrame(()=>progress(false));}
    dirty=true;
    clearTimeout(saveTimer);saveTimer=setTimeout(remember,450);
  },{passive:true});
  document.addEventListener('save-reading',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
  addEventListener('pagehide',flush);
  addEventListener('resize',progress);
  if('ResizeObserver' in window)new ResizeObserver(progress).observe(block);
  document.addEventListener('markchange',progress);
  document.fonts?.addEventListener('loadingdone',progress);
  progress();
  const glow=dest=>{
    if(root.dataset.motion!=='off' && dest.animate)dest.animate([{background:'#dc993839'}, {background:'transparent'}],{duration:1700});
  };
  function resumeReading(){
    const saved=window.essay.position(url);
    if(!saved)return;
    const p=$(saved.id);
    if(p && block.contains(p)){
      const rect=p.getBoundingClientRect();
      const offset=Number.isFinite(saved.offset)?saved.offset:0;
      const top=scrollY+rect.top+offset*rect.height-innerHeight*.35+1;
      scrollTo({top:Math.max(0,top),behavior:'instant'});
      glow(p);
      if(focused)accompany.wake();
    }else if(Number.isFinite(saved.pct)){
      scrollTo({top:distance*saved.pct/100,behavior:'instant'});
      notify('原段落有变动，已回到相近的进度');
    }else notify('原段落有变动，请从小节中查找');
  }
  const locate=()=>{
    if(location.hash==='#resume'){
      resumeReading();
      history.replaceState(history.state,'',location.pathname+location.search);
      return;
    }
    const dest=$(location.hash.slice(1));
    if (dest && block.contains(dest)) {
      dest.scrollIntoView({block:'start',behavior:'instant'});
      if(dest.matches('p'))follow(dest);
      glow(dest);
    }
  };
  addEventListener('load',locate);
  addEventListener('hashchange',locate);
})();
document.querySelector('.coda button').onclick=()=>window.scrollTo({top:0,behavior:document.documentElement.dataset.motion==='off'?'instant':'smooth'});

function readingCompanion(cat, root){
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const p=Object.fromEntries(['tail','near-ear','far-ear','head','eye','pupil','shut','leaf','torso'].map(k=>[k,cat.querySelector('.'+k)]));
  const set=(el,attr,value)=>el.setAttribute(attr,value), transform=(el,value)=>set(el,'transform',value);
  const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const ramp=(t,a,b)=>ease((t-a)/(b-a));
  const wave=(t,a,b,c,d)=>ramp(t,a,b)-ramp(t,c,d);
  const sin=Math.sin, pi=Math.PI;
  function paint(t,s=-1,h=-1,rest=0,stretch=0){
   const season=root.dataset.season;
   const winter=season==='winter', summer=season==='summer';
   const doze=rest*(summer?1:winter ? .93:.78);
   const breathing=sin(t*pi/3.2), flutter=sin(t*pi/1.6);
   const nod=doze*13-stretch*8-7*wave(s,0,.48,.58,1.05)+15*wave(s,.8,2.27,2.53,3.48);
   const blink=Math.max(doze,(s>=0&&s<3.7?0:1)*wave(t%9.1,4.94,5.08,5.19,5.39),wave(s,.13,.37,.62,.87),wave(s,2.38,2.49,2.54,2.7));
   const prick=-doze*9-16*wave(h,0,.12,.12,.41)-18*wave(s,0,.16,.17,.53)-7*wave(s,.55,.65,.68,.85)-11*wave(t%13.1,7.2,7.35,7.37,7.66);
   const curl=(winter ? .27 : .04)+stretch*.35+wave(t%6.4,3.3,4.65,4.65,6.28)*.48+wave(s,.32,1.1,1.18,2.5)+wave(s,2.25,2.65,2.68,3.35)*.24;
   // The tail tip moves freely while the base stays on the ground.
   const q=Math.min(1.2,curl), y=q*13, x=5*q;
   const d='M65 101C55 111 29 114 21 114C'+(10-x)+' '+(114-y*.18)+' '+(10-x)+' '+(110-y*.87)+' '+(14-x*.46)+' '+(107-y)+'C'+(17-x*.32)+' '+(103-y)+' '+(13-x*.2)+' '+(100-y)+' '+(8-x*.2)+' '+(103-y)+'C'+(-4-x*.8)+' '+(111-y*.82)+' '+(5-x)+' 125 26 124C44 124 68 120 77 115Q68 112 65 101Z';
   // The head leads the leaf down, then returns as it fades.
   const f=ramp(s,.49,2.46),back=ramp(s,2.69,3.56);
   const lx=127+(summer?6:2)*breathing+f*(1-back)*(-4+7*sin(4*pi*f));
   const ly=5+(summer?5:1.7)*flutter+105*f*(1-back)-9*wave(s,2.74,3.1,3.1,3.66);
   const spin=40+10*flutter+f*(1-back)*59+30*sin(4*pi*f);

     set(p.torso,'d','M88 16C77 20 78 30 72 36Q70 39 68 45C'+(48-breathing*.9)+' 56 55 65 44 81Q37 97 49 111C56 122 87 119 96 115Q107 113 104 98C108 89 104 76 108 62Q'+(112+.85*breathing)+' 47 104 36L100 26Z');
     set(p.tail,'d',d);
     transform(p.head,'translate(0 '+(-breathing*.42+3*doze-stretch*2)+') rotate('+(nod+breathing*.68)+' 92 29)');
     transform(p['near-ear'],'rotate('+prick+' 88 18)');
     transform(p['far-ear'],'rotate('+(-prick*.36)+' 97 12)');
     transform(p.eye,'translate(104 20.8) scale(1 '+(1-blink*.99)+') translate(-104 -20.8)');
     set(p.shut,'opacity',blink);
     const look=wave(s,.73,1.85,2.51,3.32);
     transform(p.pupil,'rotate('+(look*29)+' 104 20) translate('+(-look*.28)+' '+(look*.53)+')');
     transform(p.leaf,'translate('+lx+' '+ly+') rotate('+spin+')');
     set(p.leaf,'opacity',(1-doze*.76)*(summer ? .76+.24*flutter : 1)*(1-wave(s,2.42,2.8,3.14,3.63)));
  }
  let enabled=false, frame=0, timer, last=-100, began=-1e5, over=-1e5;
  let visible=!('IntersectionObserver' in window), awake=0, waking=-1e5;
  // Idle reading brings a little doze. Wake gently without restarting the loop.
  const nap=()=>root.dataset.theme==='night'?25:42;
  function wake(){
    const now=performance.now();
    if(now-awake>nap()*1000)waking=now;
    awake=now;
  }
  const still=()=>reduce.matches || root.dataset.motion==='off';
  function animate(now){
    const idle=(now-awake)/1000, since=(now-waking)/1000;
    if(now-last>=(idle>nap()+3?100:32)){
      const rest=Math.max(ramp(idle,nap(),nap()+2.6),1-ramp(since,0,.56));
      paint(now/1000,(now-began)/1000,(now-over)/1000,rest,wave(since,.45,.84,1.04,1.6));
      last=now;
    }
    frame=requestAnimationFrame(animate);
  }
  function sync(){
    cancelAnimationFrame(frame);clearTimeout(timer);
    if(!enabled || !visible || document.hidden)return;
    paint(0);
    if(!still())frame=requestAnimationFrame(animate);
  }
  cat.onpointerenter=e=>{if(e.pointerType==='mouse'){wake();over=performance.now();}};
  cat.onclick=()=>{
    wake();
    const now=performance.now();
    if(still()){
      clearTimeout(timer);paint(0,.51);
      timer=setTimeout(()=>paint(0),650);
    }else if(now-began>3650)began=now;
  };
  document.addEventListener('visibilitychange',sync);
  reduce.addEventListener('change',sync);
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-motion']});
  if('IntersectionObserver' in window){
    new IntersectionObserver(([e])=>{
      visible=e.isIntersecting;sync();
    }).observe(cat);
  }
  const show=on=>{enabled=on;awake=performance.now();waking=began=over=-1e5;sync();};
  show.wake=wake;
  return show;
}
