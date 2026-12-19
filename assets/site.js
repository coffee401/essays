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
  const validPath=url=>typeof url==='string' && /^\/essays\/(?:read|tashan)\/[^/?#\\]+\/(?:index\.html)?$/.test(url);
  const clean=url=>url.replace(/index\.html$/,'');
  const rows=key=>{
    const list=readJson(key,[]);
    return Array.isArray(list)?list.filter(m=>validPath(m?.url) && typeof m.title==='string' &&
      (key==='favorites'||typeof m.id==='string')).map(m=>({...m,url:clean(m.url)})):[];
  };
  const marks=()=>rows('marks');
  const save=(key,list)=>storage.write(key,JSON.stringify(list));
  // Keep the original browser-local bookmark format. Migrate the single old position once.
  const legacy=readJson('last',null);
  if(validPath(legacy?.url) && typeof legacy.id==='string' && typeof legacy.title==='string'){
    const progress=rows('progress');
    if(progress.some(x=>x.url===clean(legacy.url)) || save('progress',[legacy,...progress]))storage.write('last','null');
  }
  const position=url=>rows('progress').find(m=>m.url===url);
  const remember=item=>save('progress',[item,...rows('progress').filter(m=>m.url!==item.url)]);
  const favorite=url=>rows('favorites').some(m=>m.url===url);
  function toggleFavorite(item){
    const list=rows('favorites'), pinned=favorite(item.url);
    if(!save('favorites',pinned?list.filter(m=>m.url!==item.url):[item,...list])){
      notify('这个浏览器无法保存收藏');return;
    }
    refreshBook();
    document.dispatchEvent(new Event('shelfchange'));
    notify(pinned?'已取消收藏':'已放进「书签 · 收藏」');
  }
  let library, published, loading, checking;
  async function fetchJson(url){
    const res=await fetch(url,{cache:'no-cache'});
    if(!res.ok)throw Error();
    const data=await res.json();
    if(!Array.isArray(data))throw Error();
    return data;
  }
  function loadLibrary(){
    if(!loading)loading=fetchJson($('library').dataset.src).then(entries=>{
      library=entries.filter(e=>validPath(e?.href)).map(e=>({...e,
        haystack:[e.title,e.author,e.section,e.other,e.body].join(' ').toLowerCase()}));
      published=new Set(library.map(e=>e.href));
    }).finally(()=>{loading=null;});
    return loading;
  }
  function checkLinks(){
    // Opening the notebook only needs a list of URLs, never the entire full-text index.
    if(published||checking)return;
    checking=fetchJson($('library').dataset.catalog).then(urls=>{
      if(!urls.every(validPath))return;
      published=new Set(urls);
      if($('book').open)flagUnavailable();
    }).catch(()=>{}).finally(()=>{checking=null;});
  }
  function flagUnavailable(){
    if(!published)return;
    for(const a of $('book-list').querySelectorAll('a[href]')){
      if(!published.has(a.pathname)){
        a.querySelector('small').append(' · 已下架');
        a.removeAttribute('href');a.setAttribute('aria-disabled','true');
      }
    }
  }
  const tabs=[...document.querySelectorAll('#book [data-shelf]')];
  const empty={
    progress:'读过一段，再回来时，就能从这里接着读。',
    marks:'读到喜欢的段落，点「摘录」，再点那一段。',
    favorites:'在篇名下点「收藏」，把想重读的文章放到这里。'
  };
  const labels={progress:'阅读位置',marks:'摘录',favorites:'收藏'};
  const percent=item=>Number.isFinite(item.pct)?Math.round(Math.min(100,Math.max(0,item.pct))):null;
  let shelf='progress';
  function refreshBook(){
    $('book-open').classList.toggle('filled',!!(marks().length||rows('favorites').length));
    if(!$('book').open)return;
    for(const t of tabs)t.setAttribute('aria-pressed',String(t.dataset.shelf===shelf));
    const list=$('book-list'), items=rows(shelf);
    list.replaceChildren();
    $('book-export').disabled=!tabs.some(t=>rows(t.dataset.shelf).length);
    if(!items.length)list.textContent=empty[shelf];
    for(const item of items){
      const row=document.createElement('div'), link=document.createElement('a'), caption=document.createElement('small');
      const pct=shelf==='progress'?percent(item):null;
      caption.textContent=(item.url.startsWith('/essays/tashan/')?'他山':'随笔')+
        (pct===null?'':pct===100?'　已读完':'　'+pct+'%')+(shelf==='progress' && item.chapter?'　'+item.chapter:'');
      const name=document.createElement('strong');
      name.textContent=item.title;
      link.append(caption,name);
      if(item.text && shelf!=='favorites'){
        const line=document.createElement('span');
        line.textContent=item.text;link.append(line);
      }
      if(pct!==null){
        const gauge=document.createElement('i');
        gauge.setAttribute('aria-hidden','true');gauge.style.setProperty('--read',pct+'%');link.append(gauge);
      }
      link.href=item.url+(shelf==='progress'?'#resume':shelf==='marks'?'#'+encodeURIComponent(item.id):'');
      link.onclick=e=>{
        $('book').close();
        if(link.pathname===location.pathname && link.hash==='#resume'){
          e.preventDefault();document.dispatchEvent(new Event('resume-reading'));
        }
      };
      const remove=document.createElement('button');
      remove.textContent='移除';
      remove.setAttribute('aria-label','移除'+item.title+'的'+labels[shelf]);
      remove.onclick=()=>{
        if(!save(shelf,rows(shelf).filter(m=>m.url!==item.url || (shelf==='marks' && m.id!==item.id)))){
          notify('无法更新书签');return;
        }
        refreshBook();
        document.dispatchEvent(new Event(shelf==='marks'?'markchange':'shelfchange'));
      };
      row.append(link,remove);list.append(row);
    }
    if(items.length){flagUnavailable();checkLinks();}
  }
  for(const tab of tabs)tab.onclick=()=>{shelf=tab.dataset.shelf;refreshBook();};
  $('book-open').onclick=()=>{
    document.dispatchEvent(new Event('save-reading'));
    if(!rows(shelf).length)shelf=tabs.find(t=>rows(t.dataset.shelf).length)?.dataset.shelf||'progress';
    $('book').showModal();refreshBook();
  };
  $('book-export').onclick=()=>{
    const text=['晴天请这边坐　·　我的书签'];
    for(const tab of tabs){
      const key=tab.dataset.shelf;
      text.push('\n'+tab.textContent+'\n');
      for(const item of rows(key)){
        const pct=key==='progress'?percent(item):null;
        text.push('《'+item.title+'》'+(pct===null?'':'　'+pct+'%'));
        if(item.chapter)text.push(item.chapter);
        if(item.text)text.push(item.text);
        text.push(location.origin+item.url+(item.id?'#'+encodeURIComponent(item.id):''), '');
      }
    }
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\uFEFF'+text.join('\n')],{type:'text/plain;charset=utf-8'}));
    a.download='晴天请这边坐 · 我的书签.txt';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  addEventListener('storage',e=>{
    if(!e.key || /^essays-(marks|progress|favorites)$/.test(e.key)){
      refreshBook();
      document.dispatchEvent(new Event('shelfchange'));
      document.dispatchEvent(new Event('markchange'));
    }
  });
  refreshBook();
  window.essay={storage,marks,notify,refreshBook,position,remember,favorite,toggleFavorite};
  if ($('shelf')) {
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
  function search() {
    const words = $('term').value.trim().toLowerCase().split(/\s+/);
    const container = $('results');
    container.replaceChildren();
    if (!library) return;
    const hits = library.filter(entry => words.every(word => entry.haystack.includes(word)));
    $('match-count').textContent = hits.length ? '共 ' + hits.length + ' 篇' : '没有找到相符的文章，试试别的字句。';
    for (const entry of hits) {
      const link = document.createElement('a');
      link.href = entry.href;
      link.textContent = entry.title;
      if(entry.section==='他山'){
        const credit=document.createElement('small');
        credit.textContent='他山 · '+entry.author;
        link.append(credit);
      }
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
        await loadLibrary();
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
