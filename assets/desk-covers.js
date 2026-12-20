// A draft is changed only by “应用到文稿”. All composition and cropping stay in this browser.
'use strict';
window.DeskCovers=({apply})=>{
  const $=id=>document.getElementById(id);
  const dialog=$('cover-dialog'),proof=$('cover-proof'),options=$('cover-options');
  const quote=$('cover-quote'),season=$('cover-season'),featured=$('cover-featured');
  const library=$('cover-library'),save=$('cover-save'),crop=$('cover-crop'),guide=$('cover-guide');
  const locked=d=>d.slug==='sunny-seat';
  const V=window.Volume;
  const original=d=>V&&Object.hasOwn(V.originals,d.slug)?V.originals[d.slug]:null;
  const inferred=d=>d.cover?.style||(original(d)?'original':'off');
  const names={off:'不展示',paper:'纯文字',art:'插画库',original:'专属原画',photo:'自选图片'};
  const msg='首页只展五幅。首幅固定，其余按时节、精选和旧文轮换。';
  let doc=null,style='',scene='',image='',night=false,stamp=0;
  let picture=null,loading=false,busy=0,request=0,frame=0;
  function caption(d){
    if(locked(d))return '首幅 · 晴天长椅';
    const c=d.cover,kind=inferred(d);
    if(kind==='off')return '不展示';
    const name=kind==='art'?V?.art.find(a=>a.id===c.scene)?.name:'';
    return [name||names[kind],c?.featured?'作者精选':'参与轮换'].join(' · ');
  }
  function refresh(d){
    $('cover-open').hidden=Study.isOther(d)||!V;
    $('cover-caption').textContent=caption(d);
    $('cover-link').textContent=locked(d)?'查看 →':'设置 →';
  }
  const selected=(el,on)=>el.setAttribute('aria-pressed',String(on));
  const text=()=>quote.value.trim();
  const length=()=>Array.from(text().replace(/\n/g,'')).length;
  function value(){
    if(style==='off')return {style:'off'};
    const c={style};
    if(style==='art')c.scene=scene;
    if(style==='photo')c.image=image;
    if(text())c.quote=text();
    if(season.value)c.season=season.value;
    if(featured.checked){c.featured=true;c.featuredAt=stamp;}
    return c;
  }
  function validate(){
    const tooLong=length()>28,tooMany=text().split('\n').length>2;
    quote.setAttribute('aria-invalid',String(tooLong||tooMany));
    $('cover-count').textContent=length()+' / 28';
    if(style==='off'||locked(doc))return '';
    if(tooLong)return '摘句最多 28 字，请稍作删减。';
    if(tooMany)return '摘句最多两行，请减少换行。';
    if(style==='photo'&&loading)return '正在整理图片…';
    if(style==='photo'&&!image)return '请先选一张图片。';
    return '';
  }
  function feedback(message=''){
    const error=validate();
    save.disabled=!!error;
    guide.classList.toggle('issue',!!(message||error));
    guide.textContent=message||error||(locked(doc)?'':msg);
  }
  function draw(){
    if(!doc||!dialog.open||$('cover-stage').hidden||!proof.contentWindow)return;
    // All fields are plain text. Only our own same-origin frame receives an uploaded photo.
    proof.contentWindow.postMessage({
      type:'cover',slug:doc.slug,title:doc.title?.trim()||'未题名',
      description:Study.summary(doc),cover:value(),night
    },location.origin==='null'?'*':location.origin);
  }
  proof.addEventListener('load',draw);
  function render(){
    const hidden=style==='off'||(style==='photo'&&!image);
    $('cover-stage').hidden=hidden;
    $('cover-night').hidden=hidden;
    feedback();
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(draw);
  }
  function buildLibrary(){
    if(library.children.length)return;
    for(const art of V.art){
      const button=document.createElement('button');
      button.type='button';button.dataset.scene=art.id;
      const sample=document.createElement('span');
      sample.setAttribute('aria-hidden','true');
      const name=document.createElement('span');name.textContent=art.name;
      button.append(sample,name);library.append(button);
      V.picture(sample,art.id);
      button.onclick=()=>{
        scene=art.id;
        for(const b of library.children)selected(b,b===button);
        render();
      };
    }
  }
  function configure(next){
    style=next;
    const off=style==='off',fixed=locked(doc);
    for(const b of options.children){
      b.hidden=b.dataset.style==='original'&&!original(doc);
      selected(b,b.dataset.style===style);
    }
    options.hidden=fixed;
    $('cover-message').hidden=!off;
    $('cover-fixed').hidden=!fixed;
    $('cover-fields').hidden=off||fixed;
    $('cover-upload').hidden=style!=='photo';
    library.hidden=style!=='art';
    $('cover-cancel').hidden=fixed;
    save.textContent=fixed?'返回文稿':'应用到文稿';
    if(style==='art'){
      buildLibrary();
      for(const b of library.children)selected(b,b.dataset.scene===scene);
    }
    if(!off&&!proof.dataset.loaded){
      proof.dataset.loaded='1';proof.src='cover.html?v=1';
    }
    const legacy=original(doc);
    const fallback=legacy?[legacy.first,legacy.second]:V.lines(Study.summary(doc)||'');
    quote.placeholder=fallback.filter(Boolean).join('\n')||'留空时从目录摘句或正文中选取';
    $('cover-tip').textContent=legacy?'留空沿用原画摘句，可手动换一次行。':'留空自动摘取，可手动换一次行。';
    render();
  }
  function open(d,dark){
    if(!V||Study.isOther(d))return;
    $('toast').hidden=true;
    doc=d;night=dark;
    const c=locked(d)?{}:d.cover||{};
    scene=c.scene||V.art[0].id;
    image=c.image||'';
    quote.value=c.quote||'';
    season.value=c.season||'';
    featured.checked=!!c.featured;
    stamp=c.featuredAt||0;
    $('cover-crop-label').hidden=true;
    $('cover-file').textContent=image?'换一张图片':'＋ 选一张图片，也可拖到这里';
    selected($('cover-night'),night);
    configure(locked(d)?'original':inferred(d));
    dialog.showModal();
    $('cover-scroll').scrollTop=0;
    (options.hidden?save:options.querySelector('[aria-pressed=true]')).focus({preventScroll:true});
  }
  dialog.addEventListener('close',()=>{
    cancelAnimationFrame(frame);
    clearTimeout(request);busy++;
    doc=null;picture=null;loading=false;image='';quote.value='';
    proof.src='about:blank';delete proof.dataset.loaded;
  });
  for(const b of options.children)b.onclick=()=>configure(b.dataset.style);
  $('cover-close').onclick=$('cover-cancel').onclick=()=>dialog.close();
  $('cover-start').onclick=()=>{configure('art');options.querySelector('[data-style=art]').focus({preventScroll:true});};
  $('cover-night').onclick=()=>{night=!night;selected($('cover-night'),night);render();};
  quote.oninput=render;
  featured.onchange=()=>{stamp=featured.checked?Date.now():0;};
  save.onclick=()=>{
    if(locked(doc)){dialog.close();return;}
    if(validate()){feedback();return;}
    let next=value();
    if(style==='off'&&!original(doc))next=undefined;
    const draft=doc;
    dialog.close();
    if(JSON.stringify(draft.cover)!==JSON.stringify(next)){
      apply(next);
      refresh(draft);
    }
  };
  dialog.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
      e.preventDefault();e.stopPropagation();save.click();
    }
  });

  // Only the visible 1.95:1 crop is saved, so original EXIF data stays off the website.
  const ratio=1.95;
  function cropData(pic){
    const w=pic.naturalWidth,h=pic.naturalHeight;
    const sw=Math.min(w,h*ratio),sh=sw/ratio,position=Number(crop.value)/100;
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(Math.min(sw,1600)));
    canvas.height=Math.max(1,Math.round(canvas.width/ratio));
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#f5eddc';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(pic,(w-sw)*position,(h-sh)*position,sw,sh,0,0,canvas.width,canvas.height);
    const webp=canvas.toDataURL('image/webp',.89);
    return webp.startsWith('data:image/webp;')?webp:canvas.toDataURL('image/jpeg',.9);
  }
  function applyCrop(){
    if(!picture)return;
    image=cropData(picture);
    render();
  }
  crop.oninput=()=>{
    clearTimeout(request);
    request=setTimeout(applyCrop,120);
  };
  crop.onchange=()=>{clearTimeout(request);applyCrop();};
  $('cover-file').onclick=()=>$('cover-photo').click();
  $('cover-photo').onchange=e=>{
    const file=e.target.files[0];e.target.value='';
    if(file)loadPhoto(file);
  };
  async function loadPhoto(file){
    if(!doc||locked(doc)||!dialog.open)return;
    if(!/^image\/(jpeg|webp|png|avif)$/.test(file.type)||file.size>24*1024*1024){
      feedback('请选用 24 MB 以内的 JPG、PNG、WebP 或 AVIF 图片。');return;
    }
    const token=++busy;
    loading=true;configure('photo');
    const pic=new Image(),src=URL.createObjectURL(file);
    try{
      pic.src=src;await pic.decode();
      if(!dialog.open||token!==busy)return;
      const w=pic.naturalWidth,h=pic.naturalHeight;
      if(!w||!h||w*h>65000000)throw Error();
      crop.value='50';
      image=cropData(pic);picture=pic;loading=false;
      $('cover-crop-label').hidden=Math.abs(w/h-ratio)<.02;
      $('cover-crop-label').firstChild.textContent=w/h>ratio?'左右取景':'上下取景';
      $('cover-file').textContent='换一张图片';
      render();
    }catch{
      if(dialog.open&&token===busy){
        loading=false;feedback('图片读取失败，请缩小尺寸或另存为 JPG 后重试。');
      }
    }finally{URL.revokeObjectURL(src);}
  }
  function drop(files){
    if(!doc||locked(doc))return;
    if(files.length===1)loadPhoto(files[0]);
    else feedback('一次只需选一张图。');
  }
  return {open,refresh,caption,drop,visible:()=>dialog.open};
};
