// Long reports keep their complete static text, tables and source links without JavaScript.
(() => {
  const entry=document.querySelector('.entry.report');
  if(!entry)return;
  const refs=entry.querySelector('.bibliography');
  function search(label,rows){
    const input=document.createElement('input'),status=document.createElement('small');
    input.type='search';
    input.placeholder=label;
    input.setAttribute('aria-label',label);
    input.className='report-search';
    status.setAttribute('role','status');
    status.className='report-count';
    const items=rows.map(el=>[el,el.textContent.toLowerCase()]);
    input.oninput=()=>{
      const q=input.value.trim().toLowerCase();
      let count=0;
      for(const [el,content] of items){
        el.hidden=!content.includes(q);
        if(!el.hidden)count++;
      }
      status.textContent=q?'找到 '+count+' 条':'';
      rows[0].parentElement.scrollTop=0;
    };
    return [input,status];
  }
  if(refs){
    const fold=document.createElement('details'),label=document.createElement('summary');
    fold.className='report-sources';
    const rows=[...refs.querySelectorAll('p')];
    label.textContent='查阅来源　·　'+rows.length.toLocaleString('zh-CN')+' 条';
    const [filter,status]=search('查编号、题名或机构',rows);
    refs.before(fold);
    fold.append(label,filter,status,refs);
    function locate(){
      const dest=document.getElementById(location.hash.slice(1));
      if(dest&&refs.contains(dest)){
        fold.open=true;
        if(filter.value){filter.value='';filter.oninput();}
        dest.scrollIntoView({block:'center',behavior:'instant'});
      }
    }
    locate();
    addEventListener('hashchange',locate);
  }
  // The outline is populated by reader.js before DOMContentLoaded.
  document.addEventListener('DOMContentLoaded',()=>{
    const dialog=entry.querySelector('#outline'),list=dialog.querySelector('.sections');
    if(!list.childElementCount)return;
    const [filter,status]=search('查章节、公司或问题',[...list.children]);
    list.before(filter,status);
    dialog.addEventListener('close',()=>{if(filter.value){filter.value='';filter.oninput();}});
  });
})();
