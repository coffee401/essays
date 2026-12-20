(() => {
  'use strict';
  const root = document.documentElement;
  const footer = document.querySelector('footer.end');
  // The essay gallery has its own scene-specific animation in landscape.js.
  const view = document.querySelector('.ranges .distance');

  // Small pen-and-wash prints for the rule at the foot of each page.
  const prints = {
    spring: ['春', `
      <path d="M5 7Q27 2 44 11Q57 16 69 14M19 6Q27 11 31 26M38 10Q49 14 53 32M51 13Q61 17 63 26" fill="none" stroke="currentColor" stroke-width="1.1"/>
      <path fill="#759565" d="M15 6Q13 9 10 20Q16 15 15 6M23 10Q24 18 19 23Q18 14 23 10M28 14Q35 13 39 21Q32 20 28 14M31 22Q31 31 27 35Q26 27 31 22M34 9Q39 12 45 3Q36 3 34 9M44 13Q37 17 38 25Q44 20 44 13M58 16Q54 21 56 26Q61 21 58 16"/>
      <path fill="#a7b969" d="M19 7Q23 2 32 3Q27 8 19 7M27 12Q30 13 34 11Q29 9 27 12M51 24Q48 26 47 34Q52 29 51 24M48 17Q54 16 55 22Q49 20 48 17M63 24Q68 26 70 34Q63 31 63 24M62 14Q66 10 74 10Q69 14 62 14"/>
      <path fill="currentColor" d="M72 19Q79 11 84 13L89 9L87 13L94 12L86 15Q83 16 81 22Q81 17 83 15Q78 15 72 19M56 6Q62 3 64 6L69 5L66 7L69 9Q62 7 60 10L62 7Z"/>`],
    summer: ['夏', `
      <g fill="none" stroke="currentColor" stroke-width="1">
        <path d="M9 31H29M39 35H70M75 32H90M17 36H25M29 33Q26 23 31 15M52 32Q50 24 51 18M74 33Q77 22 74 19"/>
      </g>
      <path fill="#568f84" d="M7 25Q15 16 28 18L32 22L31 18Q38 17 47 20Q43 30 23 27Q13 26 7 25M62 23Q75 14 91 22Q82 27 62 23"/>
      <path fill="#9db276" d="M8 24Q15 15 29 16L32 22Q18 20 8 24M30 15Q27 10 33 6Q33 12 30 15M45 32Q37 24 23 30Q34 34 45 32M66 22Q69 19 81 19L73 23Z"/>
      <path fill="#c97565" d="M51 23Q40 17 50 6Q58 15 51 23M48 22Q39 20 40 11Q48 13 48 22M53 22Q52 13 62 10Q60 20 53 22"/>
      <path fill="#e6a491" d="M50 23Q44 18 46 9Q54 14 50 23M51 23Q50 15 56 9Q58 16 51 23M51 23Q44 16 36 17Q43 25 51 23M52 23Q58 17 66 16Q59 24 52 23"/>
      <path fill="#f5d0ae" d="M51 24Q44 20 43 16Q50 16 51 24M51 24Q51 18 59 15Q56 21 51 24"/>
      <path d="M72 11L90 9M76 11Q66 1 79 10Q88 0 81 10Q92 15 79 11Q71 19 76 11" fill="#deb36f" stroke="currentColor" stroke-width=".85"/>`],
    autumn: ['秋', `
      <path d="M8 33Q22 31 43 28L55 16M33 30Q40 29 56 31M30 30L24 21M67 35L78 29" fill="none" stroke="currentColor"/>
      <path fill="#d69135" d="M25 22Q21 19 9 21Q9 16 12 14L17 16L14 11Q18 6 23 8Q30 9 25 22M75 31Q82 27 86 20Q93 23 90 30L86 29L89 33Q83 36 75 31"/>
      <path fill="#dcaa42" d="M50 22Q52 16 48 7Q52 3 56 5Q61 1 66 5L60 12L69 6Q74 7 75 11Q80 14 78 18Q61 16 50 22"/>
      <path fill="#c76a33" d="M53 31Q61 29 64 22Q71 22 71 28L65 29L70 30Q66 36 63 36Z"/>
      <path fill="none" stroke="#ffda86" stroke-width=".85" d="M51 21Q61 12 73 12M51 21Q56 15 55 6M51 21Q57 15 61 6M51 21Q65 15 74 16M25 21L21 9M25 21L12 17M57 31L66 25M57 31L65 33M78 31L86 25"/>`],
    winter: ['冬', `
      <path fill="currentColor" d="M5 32L22 29L34 21L46 20L60 11L76 9L89 4L77 10L64 12L47 22L36 23L25 31L9 35Z"/>
      <path d="M20 32L32 31L46 33L63 26L72 27M30 26L37 15L35 9M58 13L61 6L68 2M73 10L78 15L89 15" fill="none" stroke="currentColor" stroke-width="1.3"/>
      <path d="M9 31L22 28L34 20L46 19L56 13M62 10L76 8L85 5" fill="none" stroke="#a3bac2" stroke-width="3" stroke-linecap="round"/>
      <g fill="#b74835">
        <path d="M39 10C32 11 29 3 36 4Q39 -2 42 4C49 2 49 9 45 10Q45 17 40 13Q34 17 34 10Z"/>
        <path d="M62 28C56 31 53 25 58 24Q57 17 63 21Q68 17 68 24C75 24 70 31 66 29Q63 34 62 28Z"/>
        <circle cx="25" cy="22" r="2.4"/><circle cx="50" cy="12" r="2"/><circle cx="77" cy="8" r="2.9"/><circle cx="82" cy="15" r="2.4"/>
      </g>
      <path fill="#e78567" d="M34 8Q35 1 39 8L46 6L40 12ZM58 24L63 21L65 25L69 27L63 29Z"/>
      <g fill="#f3cf87"><circle cx="40" cy="8" r="1.6"/><circle cx="63" cy="25" r="1.6"/></g>
      <g fill="#8faab7"><circle cx="15" cy="13" r="1.5"/><circle cx="56" cy="5" r="1"/><circle cx="85" cy="25" r="1.6"/><circle cx="75" cy="32" r="1"/></g>`]
  };

  const field = view && document.createElement('span');
  if (field) {
    field.className = 'season-field';
    field.setAttribute('aria-hidden', 'true');
    view.append(field);
  }
  const key = 'essays-season';
  const readChoice = () => {
    try {
      const value = localStorage.getItem(key);
      if (Object.hasOwn(prints, value)) return value;
    } catch {}
    return 'auto';
  };
  let choice = readChoice();
  let timer;
  const picker = document.createElement('div');
  picker.className = 'season-picker';
  picker.innerHTML = `
    <button type="button" class="season-print" aria-controls="season-choices" aria-expanded="false"></button>
    <div id="season-choices" role="group" aria-label="选择季节" hidden>
      <button type="button" data-choice="auto" title="随当地月份切换">自动</button>
      <button type="button" data-choice="spring">春</button>
      <button type="button" data-choice="summer">夏</button>
      <button type="button" data-choice="autumn">秋</button>
      <button type="button" data-choice="winter">冬</button>
    </div>`;
  const print = picker.querySelector('.season-print');
  const panel = picker.querySelector('#season-choices');
  const options = [...panel.children];
  footer?.append(picker);

  function changeSeason() {
    const now = new Date();
    const month = now.getMonth();
    const natural = ['winter', 'spring', 'summer', 'autumn'][Math.floor((month + 1) / 3) % 4];
    const season = choice === 'auto' ? natural : choice;
    clearTimeout(timer);
    if (choice === 'auto' && !document.hidden) {
      // Recheck at midnight even if the page stays open through a season change.
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      timer = setTimeout(changeSeason, midnight - now + 100);
    }
    const label = '切换季节，当前' + (choice === 'auto' ? '自动 · ' : '为') + prints[season][0] + '季';
    print.setAttribute('aria-label', label);
    print.title = label;
    options[0].title = '随当地月份切换 · ' + prints[natural][0] + '季';
    for (const option of options) option.setAttribute('aria-pressed', String(option.dataset.choice === choice));
    // Choosing this month's season still changes the preference, even when the ink stays the same.
    if (root.dataset.season === season) return;
    root.dataset.season = season;
    if (footer) {
      const [stamp, drawing] = prints[season];
      print.innerHTML = `<svg viewBox="0 0 116 40" aria-hidden="true">${drawing}
        <path fill="#ae4932" d="M96 16L111 15.5L112 32L96.5 32.5Z"/>
        <text x="104" y="28" text-anchor="middle" font-size="12" font-weight="600" fill="#fff6dd">${stamp}</text>
        </svg>`;
    }
    if (!field) return;
    const count = {spring: 7, summer: 8, autumn: 4, winter: 17}[season];
    field.replaceChildren();
    for (let i = 0; i < count; ++i) {
      const mote = document.createElement('i');
      // Staggered starts keep the first frame balanced on a narrow screen, too.
      mote.style.left = (9 + (i * 37 + 23) % 79) + '%';
      mote.style.top = season === 'summer' ? (55 + i * 13 % 35) + '%' : '0';
      mote.style.animationDuration = (8 + i * 7 % 6) + 's';
      mote.style.animationDelay = (-.21 - (i * 2.53 + 3.2) % 9) + 's';
      field.append(mote);
    }
  }
  function setOpen(open, restore = false) {
    panel.hidden = !open;
    print.setAttribute('aria-expanded', String(open));
    if (open) panel.querySelector('[aria-pressed="true"]').focus({preventScroll: true});
    else if (restore) print.focus({preventScroll: true});
  }
  print.onclick = () => setOpen(panel.hidden);
  for (const option of options) {
    option.onclick = () => {
      choice = option.dataset.choice;
      try {
        if (choice === 'auto') localStorage.removeItem(key);
        else localStorage.setItem(key, choice);
      } catch {
        window.essay?.notify('这个浏览器无法保存偏好，季节只在当前页面生效');
      }
      changeSeason();
      setOpen(false, true);
    };
  }
  picker.addEventListener('keydown', e => {
    if (panel.hidden) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      setOpen(false, true);
      return;
    }
    const i = options.indexOf(e.target);
    if (i < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 :
      (i + (e.key === 'ArrowLeft' ? -1 : 1) + options.length) % options.length;
    options[next].focus({preventScroll: true});
  });
  function dismiss(e) {
    if (!panel.hidden && !picker.contains(e.target)) setOpen(false);
  }
  document.addEventListener('pointerdown', dismiss);
  document.addEventListener('focusin', dismiss);
  function sync() {
    choice = readChoice();
    changeSeason();
  }
  addEventListener('storage', e => { if (e.key === key || e.key === null) sync(); });
  addEventListener('pageshow', e => { if (e.persisted) sync(); });
  changeSeason();
  if (view && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => field.classList.toggle('away', !entry.isIntersecting)).observe(view);
  }
  document.addEventListener('visibilitychange', () => {
    field?.classList.toggle('dormant', document.hidden);
    if (document.hidden) clearTimeout(timer);
    else changeSeason();
  });
})();
