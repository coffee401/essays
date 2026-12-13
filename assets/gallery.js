(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const root=document.documentElement;
  const box=document.querySelector('.vista');
  const sheets=[...box.querySelectorAll('.slide')];
  if (!sheets.length) {box.hidden=true;return;}
  const scene=box.querySelector('.scene');
  const artwork=window.makeLandscape(box.querySelector('.weather'));
  const chooser=$('choose'), toggle=$('auto-quote'), display=box.querySelector('.slides');
  const count=sheets.length, number=i=>String(i).padStart(2,'0');
  const still=()=>root.dataset.motion==='off';
  const wrap=i=>(i%count+count)%count;
  const url=i=>box.dataset.base+sheets[wrap(i)].dataset.sheet+'.webp';
  const duration=3000;
  let now=0, target=0, ticket=0, auto=true, reading=false, visible=true, swiping=false;
  let timer, prefetch, touch;
  const cache=new Map();
  function fetchSheet(i) {
    const src=url(i);
    if(!cache.has(src)) {
      const ready=new Promise((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>img.decode().catch(()=>{}).then(()=>resolve(img));
        img.onerror=()=>{cache.delete(src);reject(new Error('画面暂时无法加载'));};
        img.src=src;
      });
      cache.set(src,ready);
      if(cache.size>6) cache.delete(cache.keys().next().value);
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
    const run=auto && !still() && visible && !document.hidden && !reading && !swiping;
    toggle.hidden=still();
    toggle.setAttribute('aria-label',toggle.title=auto?'暂停自动翻阅':'自动翻阅');
    toggle.classList.toggle('stopped',!auto);
    display.setAttribute('aria-live',auto?'off':'polite');
    if(run && count>1)timer=setTimeout(()=>show(now+1,false),duration);
    artwork.resume(!still()&&visible&&!document.hidden);
  }
  function indicate(i){
    chooser.value=i+1;
    chooser.style.setProperty('--percent',(count===1?100:100*i/(count-1))+'%');
    chooser.setAttribute('aria-valuetext','第 '+(i+1)+' 篇，'+sheets[i].querySelector('cite').textContent);
    $('folio').textContent=number(i+1);
  }
  function sync(i){
    const {scene:key,ink,alt}=sheets[i].dataset;
    sheets[now].hidden=true;
    sheets[i].hidden=false;
    now=i;
    box.dataset.current=key;
    box.style.setProperty('--tint',ink);
    scene.setAttribute('aria-label',alt);
    indicate(i);
    artwork.set(key);
    warm();
    schedule();
  }
  async function show(i,manual=true){
    clearTimeout(timer);
    const seq=++ticket;
    const j=target=wrap(i);
    if(j===now && scene.querySelector('.painting:last-of-type').dataset.scene===sheets[j].dataset.scene) {
      box.removeAttribute('aria-busy');
      indicate(j);schedule();return;
    }
    box.setAttribute('aria-busy','true');
    let image;
    try{
      image=await fetchSheet(j);
    }catch(e){
      if(seq===ticket){
        target=now;auto=false;
        indicate(now);schedule();
        window.essay?.notify(e.message+'，请再试一次');
      }
      return;
    }finally{if(seq===ticket)box.removeAttribute('aria-busy');}
    if(seq!==ticket)return;
    if(!manual && (!auto || still() || reading || swiping || !visible || document.hidden) && j!==now){
      target=now;schedule();return;
    }
    const {scene:key,top,bottom,alt}=sheets[j].dataset;
    const paint=document.createElement('div');
    paint.className='painting';paint.dataset.scene=key;
    const img=image.cloneNode();
    img.alt=alt;
    img.style.height=(100/(bottom-top))+'%';
    img.style.top=(-top*100/(bottom-top))+'%';
    paint.append(img);
    const prior=scene.querySelector('.painting:last-of-type');
    for (const layer of scene.querySelectorAll('.painting')) if(layer!==prior)layer.remove();
    prior.getAnimations().forEach(a=>a.cancel());
    scene.insertBefore(paint,scene.querySelector('.weather'));
    if(!still() && paint.animate){
      const change=paint.animate([{opacity:0},{opacity:1}],{duration:460,easing:'cubic-bezier(.32,.05,.24,1)'});
      change.onfinish=change.oncancel=()=>prior.remove();
    }else prior.remove();
    sync(j);
  }
  chooser.max=count;
  $('total').textContent=number(count);
  box.querySelector('.pager').hidden=count<2;
  if(sheets[0].dataset.scene==='lakeside')sync(0);
  else show(0,false);
  $('next-quote').onclick=()=>show(target+1);
  $('prev-quote').onclick=()=>show(target-1);
  chooser.oninput=()=>show(Number(chooser.value)-1);
  chooser.addEventListener('pointerdown',()=>{
    swiping=true;schedule();
    const end=()=>{
      swiping=false;schedule();
      removeEventListener('pointerup',end);removeEventListener('pointercancel',end);
    };
    addEventListener('pointerup',end);addEventListener('pointercancel',end);
  });
  toggle.onclick=()=>{auto=!auto;schedule();};
  // Keep the link still while a keyboard user is about to follow it.
  display.addEventListener('focusin',e=>{
    if(e.target.matches(':focus-visible')){reading=true;schedule();}
  });
  display.addEventListener('focusout',()=>{reading=false;schedule();});
  box.addEventListener('keydown',e=>{
    if(e.target===chooser||e.altKey||e.metaKey||e.ctrlKey)return;
    const nxt={ArrowLeft:target-1,ArrowRight:target+1,Home:0,End:count-1}[e.key];
    if(nxt!==undefined){e.preventDefault();show(nxt);}
  });
  box.addEventListener('touchstart',e=>{
    if(e.target.closest('.pager')||e.touches.length!==1)return;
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
