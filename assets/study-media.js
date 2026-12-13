// Images are ordinary links first. Do not take over the existing chart viewer.
(() => {
  'use strict';
  const prose=document.querySelector('.entry .prose');
  if(!prose)return;
  const blocks=prose.querySelectorAll('.study-image,.study-table,.study-quote');
  if(!blocks.length)return;
  if('IntersectionObserver' in window){
    const visible=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries)target.classList.toggle('study-away',!isIntersecting);
    },{rootMargin:'-90px 0px -72px'});
    blocks.forEach(el=>visible.observe(el));
  }
  const tables=prose.querySelectorAll('.study-table');
  tables.forEach((el,i)=>{
    el.setAttribute('role','region');
    const name=el.querySelector('caption')?.textContent.trim()||'表格 '+(i+1);
    const adapt=()=>{
      const overflow=el.scrollWidth>el.clientWidth+1;
      el.tabIndex=overflow?0:-1;
      el.setAttribute('aria-label',name+(overflow?'，可左右滚动':''));
    };
    adapt();
    if('ResizeObserver' in window){
      const observer=new ResizeObserver(adapt);
      observer.observe(el);
      if(el.firstElementChild)observer.observe(el.firstElementChild);
    }
  });
  const items=[];
  for(const figure of prose.querySelectorAll('figure.study-image:not(.plate)')){
    const link=figure.querySelector('a[href]'),thumb=link?.querySelector('img');
    if(!thumb||!['http:','https:','file:'].includes(link.protocol))continue;
    items.push({figure,link,thumb,caption:figure.querySelector('figcaption')?.textContent.trim()||''});
  }
  if(!items.length || !window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal)return;
  const dialog=document.createElement('dialog');
  dialog.className='study-lightbox';
  dialog.setAttribute('aria-label','浏览插图');
  const icon=d=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  dialog.innerHTML=`
    <div class="study-head">
      <span class="study-count" role="status" aria-atomic="true"></span>
      <a class="study-source" target="_blank" rel="noopener noreferrer">原图 ↗<span class="sr">（在新窗口打开）</span></a>
      <button type="button" class="study-close" autofocus aria-label="关闭看图">${icon('M5 5l14 14M5 19 19 5')}</button>
    </div>
    <div class="study-stage" role="region" aria-label="插图。左右键翻看，放大后可拖动或用方向键滚动。" tabindex="0"></div>
    <div class="study-caption"></div>
    <div class="study-controls">
      <button type="button" class="study-prev">${icon('M21 12H3m6-6-6 6 6 6')}上一幅</button>
      <button type="button" class="study-zoom" aria-pressed="false">放大</button>
      <button type="button" class="study-locate">回到文中</button>
      <button type="button" class="study-next">下一幅${icon('M3 12h18m-6-6 6 6-6 6')}</button>
    </div>`;
  document.body.append(dialog);
  const find=name=>dialog.querySelector('.study-'+name);
  const stage=find('stage'),caption=find('caption'),zoom=find('zoom');
  const prev=find('prev'),next=find('next'),count=find('count');
  const animate=()=>document.documentElement.dataset.motion!=='off' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(items.length===1)prev.hidden=next.hidden=true;
  let index=0,image,zoomed=false,drag=null;
  function fit(x=.5,y=.5){
    if(!dialog.open||!image)return;
    const thumb=items[index].thumb;
    const ratio=image.naturalWidth/image.naturalHeight||thumb.width/thumb.height||1;
    const width=Math.min(stage.clientWidth,stage.clientHeight*ratio);
    image.style.width=Math.max(1,Math.round(width*(zoomed?2.5:1)))+'px';
    stage.scrollLeft=x*stage.scrollWidth-stage.clientWidth/2;
    stage.scrollTop=y*stage.scrollHeight-stage.clientHeight/2;
  }
  function enlarge(value,x,y){
    zoomed=value;
    stage.classList.toggle('is-zoomed',value);
    zoom.textContent=value?'还原':'放大';
    zoom.setAttribute('aria-pressed',String(value));
    fit(x,y);
  }
  function show(n){
    if(n<0||n>=items.length)return;
    const direction=Math.sign(n-index);
    index=n;
    const {link,thumb,caption:note}=items[n];
    const raw=link.href,preview=thumb.currentSrc||thumb.src;
    const photo=new Image();
    image=photo;
    photo.alt=thumb.alt||note||'插图 '+(n+1);
    photo.draggable=false;
    caption.textContent=note;
    caption.scrollTop=0;
    count.textContent='插图　'+String(n+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0');
    prev.setAttribute('aria-disabled',String(n===0));
    next.setAttribute('aria-disabled',String(n===items.length-1));
    find('source').href=raw;
    stage.replaceChildren(photo);
    enlarge(false);
    // A preview remains available if the high-resolution file is missing.
    photo.onload=()=>{if(photo===image)fit()};
    photo.onerror=()=>{
      if(photo!==image)return;
      if(photo.src!==preview){photo.src=preview;return}
      caption.textContent='图片暂时无法载入。'+(note||photo.alt);
    };
    photo.src=raw;
    if(animate()&&photo.animate)photo.animate(
      [{opacity:.55,transform:'translateX('+direction*16+'px)'},{opacity:1,transform:'none'}],
      {duration:260,easing:'ease-out'}
    );
  }
  if('ResizeObserver' in window)new ResizeObserver(()=>fit()).observe(stage);
  else addEventListener('resize',()=>fit());
  items.forEach(({link,thumb,caption:note},i)=>{
    link.setAttribute('aria-haspopup','dialog');
    link.setAttribute('aria-label','放大查看，'+(thumb.alt||note||'插图 '+(i+1)));
    link.addEventListener('click',e=>{
      if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      dialog.showModal();
      index=i;
      show(i);
    });
  });
  find('close').onclick=()=>dialog.close();
  find('locate').onclick=()=>{
    const {link,figure}=items[index];
    dialog.close();
    link.focus({preventScroll:true});
    figure.scrollIntoView({block:'center',behavior:animate()?'smooth':'instant'});
  };
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  prev.onclick=()=>show(index-1);
  next.onclick=()=>show(index+1);
  zoom.onclick=()=>enlarge(!zoomed);
  dialog.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    switch(e.key){
      case '+':case '=':enlarge(true);break;
      case '-':case '0':enlarge(false);break;
      case 'Enter':case ' ':if(e.target!==stage)return;enlarge(!zoomed);break;
      case 'ArrowLeft':case 'ArrowRight':
        if(zoomed){
          if(e.target===stage)return;
          stage.scrollBy(e.key==='ArrowLeft'?-80:80,0);
        }else show(index+(e.key==='ArrowLeft'?-1:1));
        break;
      default:return;
    }
    e.preventDefault();
  });
  // One-finger horizontal gestures turn pages at fit size. Native touch
  // scrolling takes over the enlarged image, with mouse dragging on desktop.
  const release=()=>{drag=null;stage.classList.remove('is-moving')};
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0){release();return}
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:stage.scrollLeft,top:stage.scrollTop,photo:e.target===image};
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId||!zoomed||e.pointerType==='touch')return;
    stage.classList.add('is-moving');
    stage.scrollLeft=drag.left+drag.x-e.clientX;
    stage.scrollTop=drag.top+drag.y-e.clientY;
  });
  stage.addEventListener('touchmove',e=>{
    if(zoomed||!drag||e.touches.length!==1||!e.cancelable)return;
    const {clientX,clientY}=e.touches[0];
    const dx=Math.abs(clientX-drag.x);
    if(dx>12&&dx>Math.abs(clientY-drag.y)*1.35)e.preventDefault();
  },{passive:false});
  stage.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!zoomed&&Math.abs(dx)>48&&Math.abs(dx)>1.35*Math.abs(dy))show(index+(dx<0?1:-1));
    else if(drag.photo&&Math.hypot(dx,dy)<8){
      const pos=image.getBoundingClientRect();
      enlarge(!zoomed,(e.clientX-pos.left)/pos.width,(e.clientY-pos.top)/pos.height);
    }
    release();
  });
  stage.addEventListener('lostpointercapture',release);
  stage.addEventListener('pointercancel',release);
  dialog.addEventListener('close',()=>{release();stage.replaceChildren();image=null});
})();
