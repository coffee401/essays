// reader.js has already given the headings and paragraphs their reading anchors.
(() => {
  const entry=document.querySelector('.with-questions');
  if(!entry)return;
  const text=entry.querySelector('.prose'),nav=entry.querySelector('.question-route');
  function part(label,target,count){
    if(!target?.id)return;
    const a=document.createElement('a');
    a.href='#'+target.id;
    a.textContent=label;
    if(count){
      const size=document.createElement('small');
      a.setAttribute('aria-label',label+'，共 '+count+(label==='理论问答'?' 问':' 条'));
      size.textContent=count;
      a.append(size);
    }
    nav.append(a);
  }
  const refs=text.querySelector('.bibliography');
  const topics=text.querySelectorAll('h2.topic');
  if(topics.length){
    for(const h of topics)part(h.dataset.nav||h.textContent,h);
  }else{
    part('正文',text.querySelector('p'));
    part('理论问答',text.querySelector('.appendix, .question'),text.querySelectorAll('.question').length);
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
