(() => {
  const {storage, marks,notify,refreshBook}=window.essay;
  const $=id=>document.getElementById(id);
  const root=document.documentElement;
  const block=document.querySelector('.entry .prose');
  const paragraphs=[...block.querySelectorAll('p')];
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
    p.id=key+(counts[key]>1?'-'+counts[key]:'');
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
  let clipping=false;
  function mode(on){
    clipping=on;
    $('clip').setAttribute('aria-pressed',String(on));
    $('clip').querySelector('span').textContent=on?'完成':'摘录';
    block.classList.toggle('clipping',on);
    for(const p of paragraphs){
      if(on){p.tabIndex=0;p.setAttribute('role','button');}
      else for(const attr of ['tabindex','role','aria-pressed'])p.removeAttribute(attr);
    }
    paint();
    if(on)notify('轻点段落放进书签，再点一次取消');
  }
  $('clip').onclick=()=>mode(!clipping);
  const toggle=p=>{
    const all=marks();
    const i=all.findIndex(m=>m.url===url && m.id===p.id);
    if(i<0)all.unshift(record(p,600));else all.splice(i,1);
    if(!storage.write('marks',JSON.stringify(all))){notify('这个浏览器无法保存书签');return;}
    paint();refreshBook();
    notify(i<0?'已摘录到书签':'已移除摘录');
  };
  block.onclick=e=>{
    const p=e.target.closest('p');
    if(p && clipping && !e.target.closest('a') && !getSelection()?.toString()) toggle(p);
  };
  block.onkeydown=e=>{
    if(clipping && (e.key==='Enter'||e.key===' ') && e.target.matches('p')){e.preventDefault();toggle(e.target);}
  };
  let size=Number(storage.read('size'))||0;
  function resize(to){
    const p=paragraphs.find(p=>p.getBoundingClientRect().bottom>75);
    const top=p?.getBoundingClientRect().top;
    size=Math.min(7,Math.max(-2,to));
    block.style.setProperty('--adjust',size+'px');
    $('smaller').disabled=size<=-2;
    $('larger').disabled=size>=7;
    storage.write('size',String(size));
    if(p && top<100) window.scrollBy({top:p.getBoundingClientRect().top-top,behavior:'instant'});
  }
  resize(size);
  $('smaller').onclick=()=>resize(size-1);
  $('larger').onclick=()=>resize(size+1);
  $('normal').onclick=()=>resize(0);
  const fonts=on=>{$('fonts').hidden=!on;$('font').setAttribute('aria-expanded',String(on));};
  $('font').onclick=()=>fonts($('fonts').hidden);
  document.addEventListener('click',e=>{if(!e.target.closest('#fonts,#font'))fonts(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){fonts(false);if(clipping)mode(false);}});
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
    link.onclick=()=>{$('outline').close();};
    document.querySelector('.sections').append(link);
  });
  if(heads.length){
    $('chapters').hidden=false;
    $('chapters').onclick=()=>$('outline').showModal();
  }
  const reveal = p=>{
    if(root.dataset.motion!=='off' && p.animate) p.animate(
      [{opacity:.56,translate:'0 9px'},{opacity:1,translate:'0 0'}],
      {duration:610,easing:'cubic-bezier(.2,.6,.3,1)'});
  };
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(items=>items.forEach(({target,isIntersecting})=>{
      if(isIntersecting){reveal(target);observer.unobserve(target);}
    }),{rootMargin:'0px 0px -12px'});
    [...paragraphs,...heads,document.querySelector('.coda')].forEach(p=>{
      if(p.getBoundingClientRect().top>innerHeight)observer.observe(p);
    });
  }
  let pending=false,saveTimer;
  const bar=document.querySelector('.rule i');
  const ribbon=document.querySelector('.ribbon');
  const progress=()=>{
    const r=block.getBoundingClientRect();
    const pct=Math.min(1,Math.max(0,(innerHeight*.88-r.top)/r.height));
    bar.style.width=pct*100+'%';
    ribbon.classList.toggle('floating',ribbon.getBoundingClientRect().top<1);
    pending=false;
  };
  const remember=()=>{
    if(scrollY<45)return;
    const visible=paragraphs.find(p=>p.getBoundingClientRect().bottom>innerHeight*.27);
    if(visible)storage.write('last',JSON.stringify(record(visible,54)));
  };
  addEventListener('scroll',()=>{
    if(!pending){pending=true;requestAnimationFrame(progress);}
    clearTimeout(saveTimer);saveTimer=setTimeout(remember,450);
  },{passive:true});
  addEventListener('resize',progress);
  if('ResizeObserver' in window)new ResizeObserver(progress).observe(block);
  progress();
  const locate=()=>{
    const dest=$(location.hash.slice(1));
    if (dest && block.contains(dest)) {
      dest.scrollIntoView({block:'start',behavior:'instant'});
      if(root.dataset.motion!=='off')dest.animate([{background:'#dc993839'}, {background:'transparent'}],{duration:1700});
    }
  };
  addEventListener('load',locate);
  addEventListener('hashchange',locate);
})();
document.querySelector('.coda button').onclick=()=>window.scrollTo({top:0,behavior:document.documentElement.dataset.motion==='off'?'instant':'smooth'});
