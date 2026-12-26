// The text and the worked example remain complete in print, exports and no-script readers.
(() => {
  const heading=document.querySelector('.notebook h2[data-nav="生成与选择"]');
  if(!heading)return;
  let example=heading.nextElementSibling;
  while(example?.matches('p')&&!example.matches('.study-jot'))example=example.nextElementSibling;
  if(!example?.matches('.study-jot')||!example.nextElementSibling?.matches('p'))return;

  const trial=document.createElement('figure');
  trial.className='choice-trial';
  trial.innerHTML=`
    <figcaption>三选一，何时更好？<small>假设数据 · 共 100 题</small></figcaption>
    <div class="trial-plot" aria-hidden="true">
      <span>取第一份</span><i><b style="width:75%"></b></i><span>75 题</span>
      <span>三选一</span><i><b class="chosen"></b></i><span class="trial-score"></span>
    </div>
    <label for="chosen-count">在有合格答案的 90 道题里，你能选对几道？</label>
    <input type="range" min="0" max="90" step="1" value="72" id="chosen-count">
    <div class="trial-presets">
      <button type="button" value="72">原例 72 题</button>
      <button type="button" value="75">持平 75 题</button>
      <button type="button" value="90">上限 90 题</button>
    </div>
    <output for="chosen-count" aria-live="polite" aria-atomic="true"></output>`;
  const slider=trial.querySelector('input');
  const output=trial.querySelector('output');
  const buttons=trial.querySelectorAll('button');
  function draw(){
    const n=slider.valueAsNumber;
    const rate=Number((n/90*100).toFixed(1));
    const change=n===75?'与直接取第一份持平':'比直接取第一份'+(n>75?'多':'少')+'答对 '+Math.abs(n-75)+' 道';
    trial.querySelector('.chosen').style.width=n+'%';
    trial.querySelector('.trial-score').textContent=n+' 题';
    slider.setAttribute('aria-valuetext',n+' 道，共 90 道');
    output.textContent='候选中有合格答案时，选对率为 '+rate+'%。最终'+change+'。';
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.value===slider.value)));
  }
  buttons.forEach(b=>b.addEventListener('click',()=>{slider.value=b.value;draw();}));
  slider.addEventListener('input',draw);
  draw();
  example.nextElementSibling.after(trial);
})();
