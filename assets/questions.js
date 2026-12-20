// reader.js has already given the headings and paragraphs their reading anchors.
(() => {
  const entry=document.querySelector('.with-questions');
  if(!entry)return;
  const text=entry.querySelector('.prose'),nav=entry.querySelector('.question-route');
  function part(label,target,count,unit='条'){
    if(!target?.id)return;
    const a=document.createElement('a');
    a.href='#'+target.id;
    a.textContent=label;
    if(count){
      const size=document.createElement('small');
      a.setAttribute('aria-label',label+'，共 '+count+' '+unit);
      size.textContent=count;
      a.append(size);
    }
    nav.append(a);
  }
  const report=entry.classList.contains('report');
  const refs=!report&&text.querySelector('.bibliography:not(.image-source)');
  // Match a cited short title to the live outline. The manuscript stays readable
  // in print and in the study, even if a section is renamed or moved.
  const appendix=text.querySelector('h2.appendix');
  if(appendix){
    const sections=new Map();
    for(const heading of text.querySelectorAll(report?'h2,h3,h4':'h2')){
      if(heading===appendix)break;
      if(heading.dataset.nav)sections.set(heading.dataset.nav,heading);
    }
    const back=document.createElement('a');
    back.className='back-to-question';
    function citation(origin,target,label){
      const a=document.createElement('a');
      a.className='chapter-citation';
      a.href='#'+target.id;
      a.textContent=label;
      a.title='回看原文 · '+target.textContent;
      const number=origin.querySelector('span')?.firstChild?.textContent.trim();
      a.addEventListener('click',e=>{
        if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
        back.href='#'+origin.id;
        back.textContent='回到'+(number||'读后问答')+' ↩';
        target.after(back);
      });
      return a;
    }
    let question;
    for(const item of text.querySelectorAll('.appendix ~ :is(.question,p)')){
      if(item.matches('.question')){
        question=item;
        // Prefer a break between clauses when a long question needs two lines.
        const title=item.lastChild;
        if(item.dataset.nav && title?.nodeType===Node.TEXT_NODE){
          const mid=title.length/2;
          const stops=[...title.data.matchAll(/[，。]/g)].map(m=>m.index+1);
          const cut=stops.sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid))[0];
          if(cut)title.replaceWith(...[title.data.slice(0,cut),title.data.slice(cut)].map(part=>{
            const clause=document.createElement('bdi');
            clause.className='question-clause';
            clause.textContent=part;
            return clause;
          }));
        }
        const target=sections.get(item.dataset.read);
        if(target?.id)item.querySelector('span')?.append(citation(item,target,'回看 · '+item.dataset.read));
        continue;
      }
      if(!question)continue;
      for(const node of [...item.childNodes]){
        if(node.nodeType!==Node.TEXT_NODE)continue;
        const parts=node.data.split(/(「[^「」]+」)/);
        if(parts.length===1)continue;
        node.replaceWith(...parts.map((s,i)=>{
          const target=i%2 && sections.get(s.slice(1,-1));
          return target?.id?citation(question,target,s):s;
        }));
      }
    }
    addEventListener('hashchange',()=>{
      if(back.isConnected && location.hash!=='#'+back.previousElementSibling.id)back.remove();
    });
  }

  const topics=text.querySelectorAll('h2.topic');
  if(report){
    for(const h of text.querySelectorAll('h2[data-route]'))part(h.dataset.route,h);
    part('读后问答',appendix,text.querySelectorAll('.question').length,'问');
  }else if(topics.length){
    for(const h of topics)part(h.dataset.nav||h.textContent,h);
  }else{
    part('正文',text.querySelector('p'));
    const label=appendix?.lastChild?.textContent.trim()==='读后问答'?'读后问答':'理论问答';
    part(label,appendix||text.querySelector('.question'),text.querySelectorAll('.question').length,'问');
  }
  if(refs)part('参考文献',[...text.querySelectorAll('h2')].find(h=>h.textContent==='参考文献')||refs.querySelector('p'),refs.querySelectorAll('p').length);
  nav.hidden=!nav.children.length;

  // Native endnote links continue to work even without the pop-up.
  if(!refs)return;
  const box=document.createElement('dialog');
  box.className='footnote-window';
  box.setAttribute('aria-labelledby','footnote-title');
  box.innerHTML='<form method="dialog"><h2 id="footnote-title"></h2><button aria-label="关闭脚注" type="submit">×</button></form><div class="footnote-text"></div><a class="see-source">查看文献 →</a>';
  const go=box.querySelector('.see-source');
  go.onclick=()=>box.close();
  box.addEventListener('click',e=>{
    const r=box.getBoundingClientRect();
    if(e.target===box&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))box.close();
  });
  entry.append(box);
  for(const link of text.querySelectorAll('sup.ref a')){
    const ref=document.getElementById(link.hash.slice(1));
    const note=ref?.querySelector('.ref-note');
    if(!note||!refs.contains(ref))continue;
    const number=link.textContent;
    if(!ref.querySelector('.back-to-text')){
      const back=document.createElement('a');
      back.href='#'+link.closest('p').id;
      back.className='back-to-text';
      back.setAttribute('aria-label','回到正文中引用第 '+number+' 条文献的位置');
      ref.append(back);
    }
    if(!box.showModal)continue;
    link.setAttribute('aria-haspopup','dialog');
    link.setAttribute('aria-label','查看脚注 '+number);
    link.addEventListener('click',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
      e.preventDefault();
      box.querySelector('h2').textContent='脚注　'+number.padStart(2,'0');
      box.querySelector('.footnote-text').replaceChildren(note.cloneNode(true));
      go.href=link.hash;
      box.showModal();
    });
  }
})();
