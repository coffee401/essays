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
  const paragraphs=[...block.querySelectorAll('p')].filter(p=>!refs?.contains(p));
  const title=document.querySelector('.piece-head h1').textContent;
  const url=location.pathname;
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
  function typeset(save=true){
    const anchor=save && (pointed||reading);
    const before=anchor?anchor.getBoundingClientRect():null;
    entry.dataset.face=face;
    entry.dataset.measure=measure;
    block.style.setProperty('--adjust',size+'px');
    for(const input of panel.querySelectorAll('input')){
      input.checked=input.value===(input.name==='face'?face:measure);
    }
    $('smaller').disabled=size<=-2;
    $('larger').disabled=size>=7;
    sizeLabel();
    if(!save)return;
    if(before && scrollY>0 && before.top<innerHeight*.75){
      const after=anchor.getBoundingClientRect();
      const offset=before.top<60?(60-before.top)*(after.height/before.height-1):0;
      window.scrollBy({top:after.top-before.top+offset,behavior:'instant'});
    }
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
  const heads=[...block.querySelectorAll('h2,h3')];
  heads.forEach((h,i)=>{
    h.id='section-'+(i+1);
    const link=document.createElement('a');
    link.href='#'+h.id;
    link.textContent=h.textContent;
    if(h.matches('h2'))link.classList.add('chapter-root');
    link.onclick=()=>{$('outline').close();};
    document.querySelector('.sections').append(link);
  });
  if(heads.length){
    $('chapters').hidden=false;
    $('chapters').onclick=()=>{
      const here=heads.filter(h=>h.getBoundingClientRect().top<=innerHeight*.4).at(-1);
      for(const link of $('outline').querySelectorAll('a')){
        if(link.hash==='#'+here?.id)link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
      }
      $('outline').showModal();
    };
  }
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
    [...paragraphs,...heads,coda].forEach(p=>{
      if(!p.matches('p') || p.getBoundingClientRect().top>innerHeight)observer.observe(p);
    });
  }

  const guide=block.querySelector('.guide');
  function focusRead(on){
    focused=on;
    $('focus-read').setAttribute('aria-pressed',String(on));
    block.classList.toggle('focused',on);
    if(on && clipping)mode(false);
    if(on)notify('随滚动聚焦，轻点可选中一段');
    progress();
  }
  $('focus-read').onclick=()=>focusRead(!focused);
  function point(p){
    pointed?.classList.remove('pointed');
    pointed=p;
    pointed?.classList.add('pointed');
  }
  let guideY;
  function follow(p,layout=false){
    const changed=current!==p;
    if(changed){
      current?.classList.remove('current');
      current=p;
      p?.classList.add('current');
    }
    const show=p && !p.classList.contains('saved') && (scrollY>20 || focused || pointed);
    guide.classList.toggle('shown',!!show);
    if(layout || changed)guideY=undefined;
    if(show && guideY===undefined){
      guideY=p.offsetTop+parseFloat(getComputedStyle(p).lineHeight)/2-4;
      guide.style.transform='translateY('+guideY+'px)';
    }
  }
  block.onclick=e=>{
    const p=e.target.closest('p');
    if(!p || !panel.hidden || e.target.closest('a,button') || getSelection()?.toString())return;
    if(clipping){toggle(p);return;}
    point(pointed===p?null:p);
    progress();remember();
  };
  // Scroll and the slider share the same start and end positions.
  const bar=ribbon.querySelector('.rule i'),seek=$('seek'), rule=seek.parentElement;
  let pending=false, saveTimer, distance=0, dragging=false;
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
    reading=paragraphs.find(p=>p.getBoundingClientRect().bottom>line)||paragraphs.at(-1);
    bar.style.width=pct+'%';
    if(!dragging)seek.value=Math.round(pct);
    seek.disabled=!distance;
    seek.setAttribute('aria-valuetext',seek.value+'%');
    percent(seek.value);
    ribbon.classList.toggle('floating',floating);
    follow(pointed||reading,layout);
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
  const remember=()=>{
    if(scrollY>=45 && reading)storage.write('last',JSON.stringify(record(pointed||reading,54)));
  };
  addEventListener('scroll',()=>{
    if(pointed)point(null);
    if(!pending){pending=true;requestAnimationFrame(()=>progress(false));}
    clearTimeout(saveTimer);saveTimer=setTimeout(remember,450);
  },{passive:true});
  addEventListener('resize',progress);
  if('ResizeObserver' in window)new ResizeObserver(progress).observe(block);
  document.addEventListener('markchange',progress);
  progress();
  const locate=()=>{
    const dest=$(location.hash.slice(1));
    if (dest && block.contains(dest)) {
      dest.scrollIntoView({block:'start',behavior:'instant'});
      if(dest.matches('p'))follow(dest);
      if(root.dataset.motion!=='off' && dest.animate)dest.animate([{background:'#dc993839'}, {background:'transparent'}],{duration:1700});
    }
  };
  addEventListener('load',locate);
  addEventListener('hashchange',locate);
})();
document.querySelector('.coda button').onclick=()=>window.scrollTo({top:0,behavior:document.documentElement.dataset.motion==='off'?'instant':'smooth'});
