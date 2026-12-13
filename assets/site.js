(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const storage = {
    read(key) { try { return localStorage.getItem('essays-' + key); } catch { return null; } },
    write(key,value) { try { localStorage.setItem('essays-' + key, value); } catch {} }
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
  if ($('order')) {
    const order = $('order');
    let oldestFirst = false;
    order.onclick = () => {
      oldestFirst = !oldestFirst;
      $('shelf').append(...Array.from($('shelf').children).reverse());
      order.querySelector('span').textContent = oldestFirst ? '最早在前' : '最新在前';
      order.classList.toggle('oldest', oldestFirst);
      order.setAttribute('aria-label', oldestFirst ? '当前按日期从旧到新，切换为从新到旧' : '当前按日期从新到旧，切换为从旧到新');
    };
    const active = () => {
      const atIndex = location.hash === '#contents';
      document.querySelector('.nav-home').toggleAttribute('data-active', !atIndex);
      document.querySelector('.nav-index').toggleAttribute('data-active', atIndex);
      document.querySelector('.nav-home').removeAttribute('aria-current');
      document.querySelector('.nav-index').removeAttribute('aria-current');
      document.querySelector(atIndex ? '.nav-index' : '.nav-home').setAttribute('aria-current', 'location');
    };
    active();
    addEventListener('hashchange',active);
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
  finder.onclick = e => {
    const r = finder.getBoundingClientRect();
    if (e.target === finder && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) finder.close();
  };
  if ($('copy')) {
    const block = document.querySelector('.prose');
    let size = Number(storage.read('size')) || 0;
    function setSize(delta) {
      size = Math.max(-2,Math.min(6,size + delta));
      block.style.setProperty('--adjust',size+'px');
      $('smaller').disabled = size <= -2;
      $('larger').disabled = size >= 6;
      if (delta) storage.write('size', String(size));
    }
    setSize(0);
    $('smaller').onclick = () => setSize(-1);
    $('larger').onclick = () => setSize(1);
    $('copy').onclick = async () => {
      const url = document.querySelector('link[rel=canonical]').href;
      try {
        await navigator.clipboard.writeText(url);
        $('copy').textContent = '已复制';
        setTimeout(() => { $('copy').textContent = '复制链接'; }, 2000);
      } catch { window.prompt('复制这篇随笔的链接',url); }
    };
  }
})();
