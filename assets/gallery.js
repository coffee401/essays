(() => {
  'use strict';
  const root=document.documentElement;
  const box=document.querySelector('.vista'), V=window.Volume;
  if(!box||!V)return;
  const scene=box.querySelector('.scene'), display=box.querySelector('.slides');
  const artwork=window.makeLandscape(box.querySelector('.weather'));
  const still=()=>root.dataset.motion==='off';
  const pieces=[...document.querySelectorAll('#shelf li')].map(row=>{
    const a=row.querySelector('a'), slug=row.dataset.slug;
    let cover;
    if(row.dataset.cover){try{cover=JSON.parse(row.dataset.cover);}catch{}}
    return {slug,cover,href:a.href,title:a.querySelector('.row-title').textContent,
      description:a.querySelector('.row-note').textContent};
  });
  let cards=[],sheets=[],count=0;
  const wrap=i=>(i%count+count)%count;
  const duration=3000;
  let now=0, target=0, ticket=0, auto=box.dataset.autoplay!=='off', reading=false, hovering=false, visible=true, swiping=false;
  let timer, prefetch, touch, lastDate;
  const cache=new Map();
  function fetchSheet(i) {
    const src=cards[wrap(i)].src;
    if(!src)return Promise.resolve(null);
    if(!cache.has(src)) {
      const ready=new Promise((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>img.decode().catch(()=>{}).then(()=>resolve(img));
        img.onerror=()=>{cache.delete(src);reject(new Error('画面暂时无法加载'));};
        img.src=src;
      });
      cache.set(src,ready);
      if(cache.size>6)cache.delete(cache.keys().next().value);
    }
    return cache.get(src);
  }
  function warm(){
    clearTimeout(prefetch);
    if(navigator.connection?.saveData)return;
    prefetch=setTimeout(()=>{
      for(const i of [now+1,now-1])fetchSheet(i).catch(()=>{});
    },250);
  }
  function schedule(){
    clearTimeout(timer);
    const run=auto && !still() && visible && !document.hidden && !reading && !hovering && !swiping;
    box.dataset.playback=run?'running':'paused';
    display.setAttribute('aria-live',run?'off':'polite');
    if(run && count>1)timer=setTimeout(()=>show(now+1,false),duration);
    artwork.resume(!still()&&visible&&!document.hidden);
  }
  function sync(i){
    const {scene:key,style,ink,alt}=cards[i];
    const keepFocus=document.activeElement===sheets[now];
    sheets[now].hidden=true;
    sheets[i].hidden=false;
    now=i;
    box.dataset.current=key;box.dataset.surface=style;
    box.style.setProperty('--tint',ink);
    scene.setAttribute('aria-label',alt);
    box.dataset.position=String(i+1);
    if(keepFocus)sheets[i].focus({preventScroll:true});
    artwork.set(key);warm();schedule();
  }
  async function show(i,manual=true){
    clearTimeout(timer);
    const seq=++ticket;
    const j=target=wrap(i);
    if(j===now){
      box.removeAttribute('aria-busy');schedule();return;
    }
    box.setAttribute('aria-busy','true');
    let image;
    try{
      image=await fetchSheet(j);
    }catch{
      if(seq!==ticket)return;
      // An unavailable picture should never take the article out of the rotation.
      cards[j]={...cards[j],style:'paper',scene:'paper',src:'',alt:'素笺上的日影与飞鸟'};
    }finally{if(seq===ticket)box.removeAttribute('aria-busy');}
    if(seq!==ticket)return;
    if(!manual && (!auto || still() || reading || hovering || swiping || !visible || document.hidden)){
      target=now;schedule();return;
    }
    const paint=V.layer(cards[j],image);
    const prior=scene.querySelector('.painting:last-of-type');
    for(const layer of scene.querySelectorAll('.painting'))if(layer!==prior)layer.remove();
    prior.getAnimations().forEach(a=>a.cancel());
    scene.insertBefore(paint,scene.querySelector('.weather'));
    if(!still()&&paint.animate){
      const change=paint.animate([{opacity:0},{opacity:1}],{duration:460,easing:'cubic-bezier(.32,.05,.24,1)'});
      change.onfinish=change.oncancel=()=>prior.remove();
    }else prior.remove();
    sync(j);
  }
  function arrange(){
    const date=new Date();
    lastDate=date.toDateString();
    const next=V.choose(pieces,root.dataset.season||'winter',date);
    if(cards.length===next.length && next.every((c,i)=>c.slug===cards[i].slug&&c.scene===cards[i].scene))return;
    ++ticket;
    box.removeAttribute('aria-busy');
    cards=next;count=cards.length;
    sheets=cards.map(c=>{const a=V.slide(c);a.hidden=true;return a;});
    display.replaceChildren(...sheets);
    if(now!==0){
      scene.querySelectorAll('.painting').forEach(el=>el.remove());
      scene.insertBefore(V.layer(cards[0]),scene.querySelector('.weather'));
    }
    now=target=0;sync(0);
  }
  arrange();
  new MutationObserver(arrange).observe(root,{attributeFilter:['data-season']});
  function checkDay(){if(lastDate!==new Date().toDateString())arrange();}
  addEventListener('pageshow',checkDay);
  addEventListener('focus',checkDay);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDay();});
  // Proof thumbnails can choose a painting without adding a player to the page.
  box.addEventListener('volume-select',e=>{
    const i=e.detail;
    if(Number.isInteger(i)&&i>=0&&i<count)show(i);
  });
  box.addEventListener('focusin',e=>{
    if(e.target.matches(':focus-visible')){reading=true;schedule();}
  });
  box.addEventListener('focusout',e=>{
    if(!box.contains(e.relatedTarget)){reading=false;schedule();}
  });
  display.addEventListener('pointerenter',e=>{
    if(e.pointerType==='mouse'){hovering=true;schedule();}
  });
  display.addEventListener('pointerleave',()=>{hovering=false;schedule()});
  box.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.code==='Space'&&!e.repeat){
      e.preventDefault();auto=!auto;reading=hovering=false;schedule();return;
    }
    const nxt={ArrowLeft:target-1,ArrowRight:target+1,Home:0,End:count-1}[e.key];
    if(nxt!==undefined){e.preventDefault();show(nxt);}
  });
  let drag, suppressTap=false;
  scene.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='mouse'||e.button!==0)return;
    drag=e.clientX;suppressTap=false;swiping=true;schedule();scene.setPointerCapture(e.pointerId);
  });
  scene.addEventListener('pointerup',e=>{
    if(drag==null)return;
    const dx=e.clientX-drag;
    drag=null;swiping=false;suppressTap=Math.abs(dx)>32;
    if(suppressTap)show(target+(dx<0?1:-1));else schedule();
  });
  scene.addEventListener('lostpointercapture',()=>{
    if(drag!=null){drag=null;swiping=false;schedule();}
  });
  box.addEventListener('touchstart',e=>{
    if(e.touches.length!==1){touch=null;swiping=false;schedule();return;}
    touch=e.touches[0];swiping=true;schedule();
  },{passive:true});
  box.addEventListener('touchend',e=>{
    if(!touch)return;
    const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
    touch=null;swiping=false;
    if(Math.abs(dx)>38&&Math.abs(dx)>1.35*Math.abs(dy))show(target+(dx<0?1:-1));
    else schedule();
  },{passive:true});
  box.addEventListener('touchcancel',()=>{touch=null;swiping=false;schedule();},{passive:true});
  scene.addEventListener('click',e=>{
    if(suppressTap){suppressTap=false;return;}
    if(still())return;
    const rect=scene.querySelector('canvas').getBoundingClientRect();
    artwork.tap((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height);
  });
  document.addEventListener('visibilitychange',schedule);
  new MutationObserver(()=>{
    if(still()){
      scene.querySelectorAll('.painting').forEach(n=>n.getAnimations().forEach(a=>a.finish()));
    }
    schedule();
  }).observe(root,{attributeFilter:['data-motion']});
  if('IntersectionObserver' in window) new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;schedule();
  },{threshold:0}).observe(box);
})();
