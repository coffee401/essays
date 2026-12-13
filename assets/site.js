(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const storage = {
    read(key) { try { return localStorage.getItem('essays-' + key); } catch { return null; } },
    write(key,value) { try { localStorage.setItem('essays-' + key, value);return true; } catch {return false;} }
  };
  function showTheme(night) {
    root.dataset.theme = night ? 'night' : 'day';
    $('theme').setAttribute('aria-pressed', String(night));
    $('theme').title = night ? '切换日间阅读' : '切换夜间阅读';
  }
  showTheme(root.dataset.theme === 'night');
  $('theme').onclick = () => {
    const night = root.dataset.theme !== 'night';
    showTheme(night);
    storage.write('night', night ? '1' : '0');
  };
  const motion = $('motion');
  function motionText() {
    motion.textContent = root.dataset.motion === 'off' ? '开启动效' : '关闭动效';
  }
  motionText();
  motion.onclick = () => {
    root.dataset.motion = root.dataset.motion === 'off' ? 'on' : 'off';
    storage.write('motion',root.dataset.motion);
    motionText();
  };
  let noticeTimer;
  const notify = message => {
    $('notice').textContent = message;
    $('notice').classList.add('visible');
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(()=> $('notice').classList.remove('visible'), 2600);
  };
  const readJson = (name,fallback) => {
    try { return JSON.parse(storage.read(name)) || fallback; } catch { return fallback; }
  };
  const marks = () => readJson('marks',[]);
  function refreshBook() {
    const list = $('book-list');
    list.replaceChildren();
    const last = readJson('last',null);
    const all = last ? [last,...marks()] : marks();
    $('book-open').classList.toggle('filled',marks().length>0);
    if (!all.length) list.textContent = '读到喜欢的段落，点「摘录」，再点那一段。';
    for (const item of all) {
      if (!item.url?.startsWith('/essays/read/')) continue;
      const row=document.createElement('div'), link=document.createElement('a'), caption=document.createElement('small');
      link.href=item.url+'#'+item.id;
      caption.textContent=(item===last ? '上次读到　' : '') + '《'+item.title+'》';
      link.append(caption, document.createTextNode(item.text));
      link.onclick=()=> $('book').close();
      const remove=document.createElement('button');
      remove.textContent='移除';
      remove.setAttribute('aria-label','移除'+item.title+'的'+ (item===last?'阅读位置':'摘录'));
      remove.onclick=()=>{
        if(item===last) storage.write('last','null');
        else storage.write('marks',JSON.stringify(marks().filter(m=>m.url!==item.url || m.id!==item.id)));
        refreshBook();
        document.dispatchEvent(new Event('markchange'));
      };
      row.append(link,remove);
      list.append(row);
    }
  }
  $('book-open').classList.toggle('filled',marks().length>0);
  $('book-open').onclick=()=>{refreshBook();$('book').showModal();};
  window.essay={storage,marks,notify,refreshBook};
  if ($('shelf')) {
    const slides=[...document.querySelectorAll('.slide')];
    let current=0;
    const dots=slides.map((slide,i)=>{
      const button=document.createElement('button');
      button.setAttribute('aria-label','选段 '+(i+1)+' '+slide.querySelector('cite').textContent);
      button.onclick=()=>turn(i);
      $('dots').append(button);
      return button;
    });
    function turn(i) {
      if (!slides.length) return;
      current=(i+slides.length)%slides.length;
      slides.forEach((s,j)=>{
        s.hidden=j!==current;
        dots[j].setAttribute('aria-pressed',String(j===current));
      });
    }
    turn(0);
    $('prev-quote').onclick=()=>turn(current-1);
    $('next-quote').onclick=()=>turn(current+1);
    const scene=document.querySelector('.scene');
    let start=null;
    document.querySelector('.vista').addEventListener('touchstart',e=>{
      start=[e.touches[0].clientX,e.touches[0].clientY];
    },{passive:true});
    document.querySelector('.vista').addEventListener('touchend',e=>{
      if (!start) return;
      const dx=e.changedTouches[0].clientX-start[0],dy=e.changedTouches[0].clientY-start[1];
      if(Math.abs(dx)>48 && Math.abs(dx)>Math.abs(dy)*1.4)turn(current+(dx<0?1:-1));
      start=null;
    },{passive:true});
    scene.onclick=e=>{
      if(root.dataset.motion==='off')return;
      const {width,height,left,top}=scene.getBoundingClientRect();
      for(let i=0;i<4;i++){
        const leaf=document.createElement('i');
        leaf.className='flake';
        leaf.style.left=e.clientX-left+'px';
        leaf.style.top=Math.min(height*.84,e.clientY-top)+'px';
        leaf.style.setProperty('--side',((i-1.6)*width*.04)+'px');
        leaf.style.animationDelay=(i*.09)+'s';
        scene.append(leaf);
        setTimeout(()=>leaf.remove(),3400);
      }
    };
    const entries=[...$('shelf').children];
    const filter=$('year'), more=$('more'),step=24;
    let limit=step,matched=entries;
    const fillShelf=()=>{
      matched=entries.filter(row=>!filter.value || row.dataset.year===filter.value);
      entries.forEach(row=>row.hidden=true);
      matched.slice(0,limit).forEach(row=>row.hidden=false);
      more.hidden=matched.length<=limit;
      more.textContent='再看 '+Math.min(step,Math.max(0,matched.length-limit))+' 篇';
      document.querySelector('.count').textContent='共 '+matched.length+' 篇';
      $('shuffle').disabled=!matched.length;
    };
    filter.onchange=()=>{
      limit=step; fillShelf();
      if(root.dataset.motion!=='off') $('shelf').animate([{opacity:.4,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:360});
    };
    more.onclick=()=>{let first=matched[limit];limit+=step;fillShelf(); first?.querySelector('a').focus({preventScroll:true});};
    fillShelf();
    $('shuffle').onclick=()=>{
      const pick=matched[Math.floor(Math.random()*matched.length)];
      if(pick) location.assign(pick.querySelector('a').href);
    };
    addEventListener('pageshow',fillShelf);
  }
  const finder = $('finder');
  let library;
  function search() {
    const words = $('term').value.trim().toLowerCase().split(/\s+/);
    const container = $('results');
    container.replaceChildren();
    if (!library) return;
    const hits = library.filter(entry => words.every(word => (entry.title+' '+entry.body).toLowerCase().includes(word)));
    $('match-count').textContent = hits.length ? '共 ' + hits.length + ' 篇' : '没有找到相符的文章，试试别的字句。';
    for (const entry of hits) {
      const link = document.createElement('a');
      link.href = entry.href;
      link.textContent = entry.title;
      container.append(link);
    }
  }
  $('term').oninput = search;
  $('search-open').onclick = async () => {
    finder.showModal();
    $('term').value = '';
    $('term').focus();
    if (!library) {
      $('match-count').textContent = '正在翻阅…';
      try {
        const res = await fetch($('library').dataset.src);
        if (!res.ok) throw Error();
        library = await res.json();
      } catch {
        $('match-count').textContent = '暂时无法读取目录，请稍后重试。';
        return;
      }
    }
    search();
  };
  document.querySelectorAll('dialog').forEach(box=>box.addEventListener('click', e=>{
    const r=box.getBoundingClientRect();
    if(e.target===box && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom))box.close();
  }));
})();
