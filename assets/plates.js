// Full resolution originals remain available as ordinary links without JavaScript.
(() => {
  const figures=Array.from(document.querySelectorAll('figure[data-chart]'));
  if (!figures.length || typeof window.tashanChart!=='function') return;
  const dialog=document.createElement('dialog');
  dialog.className='plate-view';
  dialog.setAttribute('aria-labelledby','plate-title');
  dialog.innerHTML=`
    <div class="plate-head"><strong id="plate-title" aria-live="polite"></strong>
      <button class="plate-close" type="button" aria-label="关闭图表" autofocus>×</button>
    </div>
    <div class="plate-field" tabindex="0" role="region" aria-label="图表，放大后可滚动查看"><div class="plate-zoom"></div></div>
    <div class="plate-note"></div>
    <div class="plate-actions"><button class="swap" type="button"></button>
      <button class="size" type="button">放大</button><a class="raw" target="_blank" rel="noopener">原图 ↗</a>
    </div>
    <div class="plate-foot"><button class="before" type="button">← 上一图</button>
      <button class="locate" type="button">回到文中</button>
      <button class="after" type="button">下一图 →</button>
    </div>`;
  document.body.append(dialog);
  const inView=name=>dialog.querySelector(name);
  const stage=inView('.plate-zoom'),field=inView('.plate-field');
  const list=figures.map((fig,i)=>{
    const art=fig.querySelector('.chart-art'),img=art.querySelector('img');
    const title=fig.querySelector('.chart-heading strong').textContent;
    const note=fig.querySelector('figcaption').textContent;
    const tools=document.createElement('div');
    tools.className='chart-tools';
    tools.innerHTML='<button class="swap" type="button">看原图</button><button type="button" class="inspect">放大查看 <span aria-hidden="true">⤢</span></button>';
    fig.append(tools);
    const swap=tools.querySelector('.swap');
    const diagram=document.createElement('div');
    diagram.className='drawn';
    diagram.innerHTML=window.tashanChart(Number(fig.dataset.chart));
    art.prepend(diagram);
    const toggle=original=>{
      diagram.hidden=original;
      img.hidden=!original;
      swap.textContent=original?'看中文图解':'看原图';
      art.setAttribute('aria-label','放大'+(original?'原图':'中文图解')+'，'+title);
    };
    toggle(false);
    swap.onclick=()=>toggle(img.hidden);
    art.setAttribute('aria-haspopup','dialog');
    art.onclick=event=>{
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();open(i);
    };
    tools.querySelector('.inspect').onclick=()=>open(i);
    return {fig,img,title,note,diagram};
  });
  let current=0,original=false;
  const resize=big=>{
    stage.classList.toggle('enlarged',big);
    inView('.size').textContent=big?'还原':'放大';
    field.scrollTo({top:0,left:0,behavior:'instant'});
  };
  function show(index,raw){
    current=index;
    const item=list[index];
    original=raw;
    const art=(raw?item.img:item.diagram).cloneNode(true);
    art.hidden=false;
    if(raw)art.loading='eager';
    stage.replaceChildren(art);
    inView('#plate-title').textContent='图 '+String(index+1).padStart(2,'0')+'　'+item.title;
    inView('.plate-note').textContent=item.note;
    inView('.swap').textContent=raw?'看中文图解':'看原图';
    inView('.before').disabled=index===0;
    inView('.after').disabled=index===list.length-1;
    inView('.raw').href=item.img.src;
    resize(false);
  }
  function open(index){
    show(index,!list[index].img.hidden);
    dialog.showModal();
  }
  const browse=document.getElementById('plates-open');
  if(browse){
    browse.hidden=false;
    browse.textContent='图表 '+figures.length+' 幅 ↗';
    browse.onclick=()=>open(0);
  }
  inView('.plate-close').onclick=()=>dialog.close();
  inView('.size').onclick=()=>resize(!stage.classList.contains('enlarged'));
  inView('.swap').onclick=()=>show(current,!original);
  inView('.before').onclick=()=>show(current-1,original);
  inView('.after').onclick=()=>show(current+1,original);
  inView('.locate').onclick=()=>{
    dialog.close();
    const fig=list[current].fig;
    fig.querySelector('.chart-art').focus({preventScroll:true});
    fig.scrollIntoView({block:'center',behavior:document.documentElement.dataset.motion==='off'?'instant':'smooth'});
  };
  dialog.addEventListener('click',ev=>{
    if(ev.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)dialog.close();
  });
  dialog.addEventListener('keydown',event=>{
    if(stage.classList.contains('enlarged') || event.altKey || event.ctrlKey || event.metaKey)return;
    if(event.key==='ArrowLeft' && current>0)show(current-1,original);
    if(event.key==='ArrowRight' && current+1<list.length)show(current+1,original);
  });
})();
