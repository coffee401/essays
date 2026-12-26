// Typeset this one reading note without changing its source, anchors or passage text.
(() => {
  'use strict';
  const paper=document.querySelector('.tashan .entry.notebook');
  if(!paper)return;
  const head=paper.querySelector('.piece-head'), prose=paper.querySelector('.prose');
  const all=selector=>Array.from(prose.querySelectorAll(selector));
  const span=(name,...children)=>{
    const s=document.createElement('span');s.className=name;s.append(...children);return s;
  };
  const decoration=(name,svg)=>{
    const el=span(name);el.setAttribute('aria-hidden','true');el.innerHTML=svg;return el;
  };

  // The painting is the one at the entrance to 他山. Keep its sun and reflections aligned.
  head.prepend(decoration('lake-print',`
    <svg viewBox="0 0 1200 400" fill="none">
      <g class="swallows" fill="#243f3c">
        <g transform="translate(602 71) rotate(-6)"><path d="M-15-6Q-6-7 0 0Q5-8 15-7Q5-5 2 4L-1 6L-2 3Q-7-4-15-6Z"/></g>
        <g transform="translate(649 54) scale(.75) rotate(12)"><path d="M-16-6Q-6-7 0 0Q4-7 16-11Q6-5 1 5Q-6-3-16-6Z"/></g>
        <g transform="translate(674 76) scale(.57)"><path d="M-16-11Q-7-9 0 0Q6-7 14-5Q5-3 1 4Q-8-3-16-11Z"/></g>
      </g>
      <g class="glints" stroke="#fff2bf" stroke-linecap="round" stroke-width="2">
        <path d="M750 258h17m7 4h13m-39 8h39m-20 6h14"/>
        <path d="M743 286h41m-21 6h29m-53 9h28m10 6h18"/>
        <path d="M757 314h34m-52 8h32m9-3h15m-42 10h23"/>
      </g>
    </svg>`));
  const byline=head.querySelector('.note-byline');
  if(byline?.lastChild?.nodeType===3){
    const [before,after]=byline.lastChild.data.split(' × ');
    if(after)byline.lastChild.replaceWith(before,span('by-cross',' × '),span('by-editor',after));
  }

  const paras=all(':scope > p');
  if(paras[0]?.textContent.endsWith('问')&&paras[2]?.textContent==='答'){
    const [ask,question,reply,answer,book]=paras;
    const label=ask.textContent;
    ask.replaceChildren(span('asker',label.slice(0,-1)),span('seal','问'));
    reply.replaceChildren(span('seal','答'));
    ask.classList.add('speaker');reply.classList.add('speaker','reply');
    question.classList.add('first-question');answer.classList.add('first-answer');book.classList.add('book-source');
  }

  // Small landscape ornaments advance from the hills to the water.
  const ridge='<path fill="currentColor" opacity=".12" d="M4 38L31 34L55 20L64 23L76 15L85 20L104 8L124 24L133 21L160 37Z"/><path d="M4 38L30 34 54 20 64 23 76 15 86 20 104 8 124 24 133 21 148 32 161 37M20 39L45 33 57 26 71 34M58 38L82 25 88 27 107 16 121 29M99 37L118 32 126 36M36 41H77M88 41H139"/><circle cx="41" cy="17" r="6.4" fill="var(--mark)" stroke="none"/>';
  const boat='<circle cx="105" cy="16" r="8.5" fill="var(--mark)" stroke="none"/><path d="M4 32L24 30 39 23 47 25 65 16 86 28M110 29L124 24 130 25 139 21 159 31M17 34H51M102 34H150M57 37Q82 41 105 36L97 41H65ZM75 38Q75 27 82 28H89Q96 29 96 37M82 28Q88 29 88 38M69 34L61 46M40 43H71M85 44H118"/>';
  const scenes=[
    ridge,boat,
    '<path d="M9 38Q29 37 54 31T103 34L151 39M36 42H115M57 34L57 9M46 23L57 6 68 23 61 19 72 30 57 26 42 30 53 19ZM79 32V16M72 25L79 13 87 25M70 29L79 21 90 30"/><circle cx="111" cy="22" r="7" fill="var(--mark)" stroke="none"/>',
    '<path d="M8 37H53M31 42H63M99 41H146M118 36H156M39 34Q54 32 64 22Q82 4 102 22Q113 33 129 34M39 30Q54 28 64 18Q82 0 102 18Q113 29 129 30M60 34A23 21 0 0 1 106 34M69 40H96M47 29V33M57 24V28M68 15V20M82 9V14M96 14V19M108 23V27M119 28V33"/><circle cx="84" cy="28" r="3" fill="var(--mark)" stroke="none"/>',
    '<path d="M19 37H74M40 42H83M94 37H148M82 38Q82 28 77 13Q91 7 113 17L119 38M82 38Q80 27 70 15L52 22 46 38ZM83 38L106 22 111 37M94 42H129M68 21L56 35M75 28L64 38"/><path fill="var(--mark)" stroke="none" d="M97 12L98 4 110 10 97 9Z"/>',
    '<path d="M8 38L30 33 51 36 65 40M102 39L126 33 154 37M42 43H124M41 16Q50 16 54 22Q59 14 69 15M75 9Q80 8 84 13Q88 6 93 8M64 28Q70 28 73 32Q78 26 83 27"/><circle cx="113" cy="17" r="8" fill="var(--mark)" stroke="none"/>',
    '<path d="M10 38H72M40 43H114M94 38H151M23 34L38 30 50 20 60 26 69 23 79 30M108 31L125 23 148 33M83 35H104M88 31H99M91 26H96"/><circle cx="94" cy="14" r="8" fill="var(--mark)" stroke="none"/>'
  ];
  all('h2').forEach((h,i)=>{
    const title=h.textContent, point=title.indexOf('　');
    if(point<0)return;
    const art=decoration('chapter-scene','<svg viewBox="0 0 165 48" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round">'+(scenes[i]||ridge)+'</svg>');
    h.replaceChildren(art,span('chapter-mark',title.slice(0,point)),span('gap',title[point]),span('chapter-name',title.slice(point+1)));
    h.classList.add('chapter');
  });
  all('h3').forEach(h=>{
    const m=h.textContent.match(/^(\d+\. |案例 [AB]　)/);
    if(!m)return;
    const n=m[1], title=h.textContent.slice(n.length);
    const sep=title.includes('——')?'——':title.includes('，')?'，':'';
    const cut=sep?title.indexOf(sep):title.length;
    const name=span('term-name',title.slice(0,cut));
    h.replaceChildren(span('term-no',n),name);
    if(sep)h.append(span('gap',sep),span('term-detail',title.slice(cut+sep.length)));
    h.classList.add('term-head');
    if(sep==='，')h.classList.add('bilingual');
  });

  // Preserve the exact text used by the reader to identify saved excerpts.
  function rows(p){
    const lines=[[]];
    for(const node of p.childNodes){
      if(node.nodeName==='BR')lines.push([]);else lines.at(-1).push(node);
    }
    return lines;
  }
  for(const p of paras){
    const text=p.textContent;
    if(/^(·　|1\. )/.test(text)&&p.querySelector('br')){
      p.classList.add('note-list');
      const items=rows(p).map(line=>{
        const first=line[0], marker=first?.textContent.match(/^(·　|\d+\. )/)?.[0];
        if(!marker||first.nodeType!==3)return span('note-item',...line);
        first.deleteData(0,marker.length);
        return span('note-item',span(marker[0]==='·'?'seed':'item-no',marker),span('item-copy',...line));
      });
      p.replaceChildren(...items);continue;
    }
    if(p.matches('.study-ink')){
      p.replaceChildren(span('ink-words',...p.childNodes));
      if(/^[A-Z]/.test(text))p.lang='en';
    }
    if(p.matches('.study-jot')&&text.includes('↓')){
      const lines=rows(p).map(line=>line.map(n=>n.textContent).join(''));
      const mode=lines[0].startsWith('人类')?'handoff':lines[0]==='同一个任务'?'compare':'approval';
      p.classList.add('scheme',mode);
      let number=0;
      const pieces=lines.map(line=>{
        if(line==='↓')return span('gap',line);
        const row=span('step',line);row.style.setProperty('--i',number++);
        if(mode==='handoff'){
          const who=line.startsWith('AI')?'AI ':'人类';
          row.classList.add(who==='人类'?'author-step':'ai-step');
          row.replaceChildren(span('who',who),span('what',line.slice(who.length)));
        }else if(mode==='approval'&&number>3){
          const [choice,action]=line.split(' → ');
          if(action)row.replaceChildren(span('who',choice),span('gap',' → '),span('what',action));
        }else if(mode==='compare'&&number===2){
          const [a,b]=line.split('　　');
          if(b)row.replaceChildren(span('proposal',a),span('gap','　　'),span('proposal',b));
        }
        return row;
      });
      p.replaceChildren(...pieces);
    }else if(/^第.次　/.test(text)){
      p.classList.add('feedback');
      p.replaceChildren(span('label',text.slice(0,4)),span('words',text.slice(4)));
    }else if(p.matches('.study-jot')&&text.includes(' → ')){
      p.classList.add('inline-sequence');
      p.replaceChildren(...text.split(/( → )/).map(s=>span(s===' → '?'arrow':'fragment',s)));
    }
  }

  // Use the table headings so that edits in the study do not change a table's layout.
  const tables={'场景与页码':'cases','指标':'numbers','精读顺序':'pages','协作模式':'modes'};
  all('.study-table').forEach(box=>{
    const {rows}=box.querySelector('table'), header=rows[0].cells;
    const type=tables[header[0].textContent]||(header.length===2?'pair':'comparison');
    box.dataset.kind=type;
    if(type==='cases')for(const row of [...rows].slice(1)){
      const c=row.cells[0];
      if(c.querySelector('br'))c.lastChild.replaceWith(span('folio-pages',c.lastChild.textContent));
    }
    if(['pages','modes'].includes(type))for(const row of [...rows].slice(1)){
      const c=row.cells[0], t=c.textContent.match(/^(\d+[. 　]+)(.+)$/);
      if(t)c.replaceChildren(span('row-no',t[1]),span('row-title',t[2]));
    }
  });

  const start=paras.findIndex(p=>p.textContent.startsWith('我希望你以方案策划者'));
  if(start!==-1){
    const parts=paras.slice(start,start+9);
    if(parts.at(-1).textContent.startsWith('第七阶段')){
      const note=document.createElement('section');
      note.className='prompt-sheet';note.setAttribute('aria-label','七阶段协作提示词');
      const copy=parts.map(p=>p.textContent).join('\n\n');
      const bar=document.createElement('div');bar.className='prompt-bar';
      bar.append(span('prompt-title','协作提示词'));
      if(navigator.clipboard?.writeText){
        const button=document.createElement('button');button.type='button';button.textContent='复制提示词';
        button.setAttribute('aria-label','复制完整的七阶段提示词');
        button.onclick=async()=>{
          try{await navigator.clipboard.writeText(copy);window.essay.notify('已复制七阶段提示词');}
          catch{window.essay.notify('未能复制，请选中提示词手动复制');}
        };
        bar.append(button);
      }
      parts[0].before(note);note.append(bar,...parts);
      parts.slice(1).forEach(p=>{
        const t=p.textContent;
        if(/^第.阶段，/.test(t)){
          p.classList.add('phase');
          p.replaceChildren(span('label',t.slice(0,4)),span('gap',t[4]),span('words',t.slice(5)));
        }else p.classList.add('pause');
      });
    }
  }
  const end=paras.at(-1);
  if(end?.querySelector('strong')){
    end.classList.add('last-thought');
    const thought=end.querySelector('strong'), split=thought.textContent.indexOf('让人类');
    if(split>0){
      const lines=span('verse',thought.textContent.slice(0,split));
      const comma=lines.textContent.indexOf('、')+1;
      if(comma)lines.replaceChildren(span('phrase',lines.textContent.slice(0,comma)),span('phrase',lines.textContent.slice(comma)));
      thought.replaceChildren(lines,span('verse',thought.textContent.slice(split)));
    }
    const vignette=head.querySelector('.vignette');
    if(vignette)end.before(vignette);
  }
  if('IntersectionObserver' in window){
    const appear=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries){
        if(!isIntersecting)continue;
        appear.unobserve(target);
        if(document.documentElement.dataset.motion==='on')target.classList.add('traced');
      }
    },{rootMargin:'0px 0px -12%'});
    all('.chapter-scene,.scheme,.pause').forEach(el=>appear.observe(el));
  }
})();
