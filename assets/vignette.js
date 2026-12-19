(() => {
  'use strict';

  // Coordinates share a 152 × 78 sheet. All marks come from this local palette.
  const ink = 'var(--v-ink)', red = 'var(--accent)', blue = 'var(--v-water)';
  const paper = 'var(--paper)', sage = 'var(--v-leaf)', rose = 'var(--v-clay)';
  const line = (d, stroke = ink, width = 1.45, fill = 'none') =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const wash = (d, fill) => line(d, 'none', 0, fill);
  const dot = (cx, cy, r, fill = red) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
  const group = (transform, marks) => `<g transform="${transform}">${marks}</g>`;
  const animate = (name, marks, delay = 0) =>
    `<g class="v-${name}" style="--v-wait:${delay}ms">${marks}</g>`;
  const star = (x, y, scale = 1) => group(`translate(${x} ${y}) scale(${scale})`,
    wash('M0 -8Q.9 -.8 6 0Q.8 .9 0 8Q-.8 .9 -6 0Q-.9 -.8 0 -8', red));
  const leaf = (x, y, a, color) => group(`translate(${x} ${y}) rotate(${a})`,
    wash('M0 0Q-9 -7 2 -15Q7 -5 0 0', color) + line('M-1 3L1 -8', ink, 1));
  const ripples = animate('tide', line('M21 56h23m5 0h9m48 -2h23M36 62h7m50 0h22m-61 5h21', ink, 1.1));
  const birds = line('M22 29q4 -1 7 3q1 -5 6 -6m3 -6q3 0 5 3q1 -4 5 -5', ink, 1.2);

  const scenes = {
    bridge: ['水上的石拱桥，轻点让小舟驶过桥下', () =>
      dot(103,21,11,'color-mix(in srgb,var(--paper) 40%,var(--mark,#bf6041))') +
      group('translate(9 -9)',birds) +
      wash('M6 49Q24 36 35 38Q57 16 78 33Q94 40 118 29Q129 30 146 48L142 51H9Z',blue) +
      line('M9 52h134M32 55h17m52 0h18',ink,1) +
      line('M14 51Q35 44 49 34Q76 15 103 34Q116 44 138 51H100C97 23 55 23 52 51Z',ink,1.45,paper) +
      line('M20 44C44 38 51 19 76 19S108 38 132 44M28 42v4m15 -12v5m12 -13v5m14 -11v5m14 -5v5m14 1v5m12 3v5m15 3v4',ink,1.15) +
      line('M47 51Q48 44 52 40M105 51Q104 44 100 40M75 25v5M60 30l2 4m28 -4 -2 4',ink,1.08) +
      animate('sail',animate('bob',
        line('M49 53Q62 56 80 52L75 57H55Z',ink,1.25,red) +
        line('M57 54q1 -13 12 0Z',ink,1.25,sage) +
        line('M72 53l7 -8m-8 3 4 1',ink,1.1)+dot(72,46,1.6,ink))) +
      animate('tide',line('M14 60h29m7 3h16m6 -3h27m5 4h14m-49 4h11m41 -9h13',red,1.1))],

    clock: ['清晨四点半的闹钟，轻点让它轻轻晃一晃', () =>
      dot(108,26,13,rose) +
      wash('M11 53Q24 42 34 44Q47 35 60 40L94 48Q111 38 122 43L143 53Z',blue) +
      line('M11 55h28m5 0h9m45 0h28m6 0h7M19 63h17m4 0h68m5 0h18M50 67h18m13 0h16',ink,1.05) +
      group('translate(1 5) scale(.87)',birds) +
      line('M112 62q11 -10 20 -11m-10 5 1 -9',ink,1.15) +
      leaf(121,56,3,sage)+leaf(126,54,75,sage)+
      animate('ring',
        line('M63 55l-5 8h5l4 -6M87 56l5 7h-5l-4 -6M61 23l-4 -6m32 6 4 -6M75 18v-6M72 12h6',ink,1.65) +
        line('M51 24Q46 15 54 10Q62 5 68 13ZM82 13Q89 5 96 10Q104 15 99 24Z',ink,1.55,blue) +
        line('M54 10l-1.5 -2.5M96 10l1.5 -2.5',ink,1.9) +
        dot(75,38,22,ink)+dot(75,38,20.5,blue)+dot(75,38,18,red)+dot(75,38,17,paper)+
        Array.from({length:12},(_,i)=>group('rotate('+i*30+' 75 38)',line('M75 23v'+(i%3?'1':'2.5'),ink,i%3?1:1.6))).join('') +
        line('M75 51V38L81.7 44.7',ink,1.9)+line('M77 39L65 32','var(--mark,#b75d37)',1.2)+dot(75,38,2,red)) +
      animate('spark',line('M44 19l-4 -1m8 -6 -4 -4m62 11 4 -1m-7 -6 4 -4',red,1.25))],

    book: ['摊开的书，轻点让树叶落在书页上', () =>
      dot(99,22,13,rose) +
      line('M14 63h34m5 0h72m5 0h7',ink,1.1) +
      line('M75 33Q60 26 33 29L23 60Q44 56 75 65Q97 57 130 61L119 29Q94 26 75 33Z',ink,1.4,sage) +
      line('M75 32Q60 22 36 25L27 56Q51 52 75 62Q94 53 125 57L115 25Q93 22 75 32Z',ink,1.25,paper) +
      line('M75 31V61M37 33Q52 31 67 36M35 40Q49 38 66 43M34 47Q48 45 58 48M85 36Q98 31 112 33M85 43Q97 38 115 40M86 50Q96 46 102 46',ink,1) +
      wash('M91 49L97 48L100 69L96 66L93 70Z',red) +
      line('M16 15Q37 21 56 10M36 17L28 9',ink,1.25) +
      leaf(39,16,58,sage) + leaf(31,12,-51,sage) +
      animate('fall',animate('sway',leaf(55,11,99,red)))],
    sun: ['公园长椅，轻点让一片叶子落下', () =>
      dot(99, 23, 13, rose) +
      wash('M17 13Q32 4 49 10T72 8Q68 22 50 22T17 13', sage) +
      line('M13 9q29 15 66 5M28 14l12 -7m1 10q11 8 21 8m-1 -9 8 -6', ink, 1.25) +
      leaf(49, 18, -145, sage) +
      animate('fall', animate('sway', leaf(78, 16, 124, red))) +
      line('M49 38l54 -1 -1 10 -51 1ZM51 43l51 -1m-46 6v5m41 -6v5M50 53l53 -1 4 4 -61 1zM55 57l-2 9m46 -10 2 9M58 57l2 6m36 -7 -2 7') +
      line('M20 66l60 -1m7 0h28m8 0h9M35 65l-4 -5m4 5 2 -8m3 8 3 -4', ink, 1.15) +
      leaf(112, 64, 67, sage)],

    lens: ['显微镜，轻点让镜下的光亮起来', () =>
      dot(72, 35, 27, blue) +
      animate('shine', animate('glimmer', dot(69, 47, 9, rose) + star(69, 47, .85))) +
      line('M85 29C110 37 97 59 83 62H73C94 54 97 41 82 34Z', ink, 1.6, paper) +
      line('M57 52h28v3H57zM60 62h33q4 0 5 5H55q0 -3 5 -5Z', ink, 1.5, paper) +
      group('translate(82 21) rotate(28)',
        line('M-4 -9H4V1H-4ZM-6 -10H6v3H-6ZM-4 17H4V23H-4ZM-7 -1H7V17H-7Z', ink, 1.45, paper) +
        line('M-6 13H6M-2 1v9', red, 1.1)) +
      dot(86, 34, 5, ink) + dot(86, 34, 3, paper) + dot(86, 34, 1.4) +
      animate('spark', line('M43 39l7 3m-10 7h8m-1 -19 6 6M107 26l5 -4m-3 12 10 -2', red))],

    river: ['江上的小船，轻点送它顺流而下', () =>
      dot(104, 23, 11, rose) + birds +
      wash('M11 48Q34 35 54 43T95 40T144 47L124 49Z', blue) +
      line('M8 48l44 -1m43 1h48M41 51h8m53 -1h11', ink, 1) +
      animate('sail', animate('bob',
        line('M72 12v36M69 18Q65 31 53 41L69 40Z', ink, 1.45, paper) +
        wash('M75 19L88 42H75Z', sage) + line('M75 19L88 42H75') +
        wash('M72 12l12 3 -12 2Z', red) +
        line('M48 46Q74 48 96 44L88 52H58Z', ink, 1.4, rose))) +
      ripples + line('M63 59l18 -1m-12 4h7', red, 1.1)],

    track: ['操场跑道，轻点留下一串脚印', () =>
      wash('M9 44Q24 10 92 13Q129 14 141 38Q100 14 48 40L32 55Z', rose) +
      line('M8 46Q22 13 85 13Q127 13 143 39M17 50Q43 8 117 24M28 55Q57 14 134 38M39 60Q68 23 139 43', ink, 1.2) +
      line('M26 26l17 14m-12 -17 17 14M85 13l2 19', ink, 1) +
      animate('glimmer', dot(113, 11, 4.5)) +
      [[59, 61, 48], [71, 63, 58], [79, 48, 69], [94, 54, 76], [103, 42, 85]].map(([x, y, a], i) =>
        group(`translate(${x} ${y}) rotate(${a}) scale(${i % 2 ? -1 : 1} 1)`,
          animate('step', wash('M-2 1C-2 -2 -5 -6 -1 -8C3 -10 4 -3 2 0ZM-2 3L2 2Q4 7 0 7Q-2 7 -2 3', red), i * 185))
      ).join('')],

    night: ['新月和星星，轻点划过一颗流星', () =>
      wash('M80 8A26 26 0 1 0 103 45A24 24 0 0 1 80 8', blue) +
      line('M77 9A26 26 0 1 0 101 46A24 24 0 0 1 77 9Z') +
      animate('glimmer', star(98, 27, 1.1) + star(39, 36, .76)) +
      star(112, 49, .62) + dot(34, 21, 1.4) + dot(117, 16, 1.3, ink) + dot(54, 12, 1.3, ink) +
      line('M21 60h13q6 -10 15 -4q6 -4 11 4h13m9 5h9q6 -8 15 -3h18', ink, 1.15) +
      animate('meteor', line('M92 24l30 -15m-28 18 16 -8', red, 1.15) + star(91, 25, .68))],

    sound: ['耳机，轻点听见画里的节奏', () =>
      dot(76, 38, 27, blue) +
      line('M45 45C37 -3 115 -3 107 45M49 44C42 1 110 1 103 44', ink, 1.75) +
      [false, true].map(flip => group(flip ? 'translate(152 0) scale(-1 1)' : '',
        line('M48 39C35 41 39 61 52 58Z', ink, 1.5, paper) +
        line('M46 40Q46 36 52 36L58 59Q52 63 51 59Z', ink, 1.45, rose) +
        animate('spark', line('M28 45h6m-3 -9 5 4m-7 14 6 -4', red, 1.3))
      )).join('') +
      [3, 7, 4, 11, 6, 8, 3].map((h, i) =>
        animate('beat', line(`M${61 + i * 5} ${47 - h}v${h * 2}`, red, 2.4), i * 80)
      ).join('')],

    flower: ['玉兰枝，轻点飘下一瓣花', () =>
      dot(77, 34, 23, rose) +
      line('M23 69Q49 50 80 44Q104 37 120 19M55 52Q72 53 96 58M46 54L39 35M81 44l-4 -9', ink, 2) +
      leaf(89, 56, 68, sage) + leaf(107, 32, -12, sage) + leaf(46, 54, -64, sage) +
      line('M40 40Q30 36 32 26Q44 30 40 40M111 28Q114 15 126 14Q125 24 111 28', ink, 1.2, rose) +
      animate('sway',
        line('M77 41Q54 28 74 6Q87 23 77 41Z', ink, 1.3, paper) +
        line('M77 41Q74 15 96 11Q98 31 77 41ZM77 41Q56 43 53 19Q71 21 77 41Z', ink, 1.45, paper) +
        line('M77 40Q84 27 88 25M76 41Q64 29 62 29', red, 1.2)) +
      animate('fall', line('M104 32Q101 24 109 20Q111 26 104 32', red, 1.1, rose))],

    compass: ['指南针，轻点让指针转一圈', () =>
      dot(76, 8, 5, ink) + dot(76, 8, 3.4, paper) +
      dot(76, 41, 29, ink) + dot(76, 41, 27.6, paper) + dot(76, 41, 24, blue) +
      Array.from({length: 24}, (_, i) => group(`rotate(${i * 15} 76 41)`,
        line(`M76 17v${i % 6 ? 2 : 6}`, i ? ink : red, i % 6 ? .85 : 1.7))).join('') +
      group('rotate(33 76 41)', animate('spin', animate('sway',
        line('M76 20L81 41L76 62L71 41Z', ink, 1.35, paper) +
        wash('M76 19L81 41H71Z', red) + dot(76, 41, 2.4, ink)))) +
      star(32, 32, .67) + star(119, 48, .58) +
      line('M10 46h26m-10 5h14m73 -21h23m-14 5h20', ink, 1)],

    wind: ['梧桐叶，轻点吹来一阵风', () =>
      line('M8 35h31q12 -1 10 -9q-2 -7 -9 -2M19 42h37M106 42h22q15 0 12 -12q-3 -6 -9 -2M98 48h36M40 55h11', ink, 1.15) +
      leaf(30, 57, 105, sage) + leaf(118, 20, 57, sage) +
      animate('gust', animate('sway', group('rotate(22 76 39)',
        line('M75 56L54 59L58 50L44 37L59 38L58 26L70 33L76 9L84 32L95 26L93 39L108 36L95 50L98 58L77 56Z', ink, 1.35, rose) +
        line('M74 70Q80 51 76 23M76 54L56 43M77 54L96 42M77 47L88 36M77 46L65 36', red, 1.4))))],

    lake: ['湖边木屋，轻点让炊烟升起', () =>
      dot(56, 27, 12, rose) +
      wash('M11 48Q23 43 45 32L65 42L98 27L141 49Z', blue) +
      line('M12 49h43m41 0h43M18 46l22 -13 8 5 7 -3 9 6', ink, 1.15) +
      line('M58 49V35L70 24L82 35V49ZM82 35h19v14H82ZM62 29v-8h5v5', ink, 1.4, paper) +
      line('M54 35L70 22H90L105 35H81L70 25L58 35Z', ink, 1.45, sage) +
      wash('M66 49V37H73V49ZM87 38h7v6h-7Z', red) +
      line('M111 49V21m-6 11 6 -9 6 9m-13 5 7 -8 8 9m-15 5 7 -8 10 9', ink, 1.4) +
      animate('smoke', animate('bob', line('M64 18C75 11 50 16 56 7', ink, 1.25))) +
      ripples + line('M60 53l35 1m-27 3h14m-16 4h10', red, 1.1)]
  };

  function mount(button) {
    const [description, draw] = Object.hasOwn(scenes, button.dataset.mood)
      ? scenes[button.dataset.mood] : scenes.sun;
    button.innerHTML = `<svg viewBox="0 0 152 78" aria-hidden="true" focusable="false">${draw()}</svg>`;
    let timer;
    const off = () => document.documentElement.dataset.motion === 'off';
    function label() {
      button.title = off() ? description.split('，')[0] + '，轻点切换画面' : description;
      button.setAttribute('aria-label', button.title);
    }
    label();
    new MutationObserver(label).observe(document.documentElement, {attributeFilter: ['data-motion']});
    function play() {
      if (off()) {
        button.toggleAttribute('data-alt');
        return;
      }
      clearTimeout(timer);
      button.removeAttribute('data-playing');
      void button.offsetWidth;
      button.setAttribute('data-playing', '');
      timer = setTimeout(() => button.removeAttribute('data-playing'), 2500);
    }
    button.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse' && !off()) play();
    });
    button.addEventListener('click', play);
  }
  window.bookVignette = mount;
  const init = () => document.querySelectorAll('button.vignette').forEach(mount);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true});
  else init();
})();
