import {wordFiles} from './word-export.mjs';
import {archive} from './archive.mjs';

const wordType='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const section=b=>Study.isOther(b)?'他山':'随笔';
function filename(title){
  const text=Array.from(title.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'－').trim()).slice(0,70).join('').replace(/[. ]+$/,'');
  return !text?'未题名':/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(text)?'《'+text+'》':text;
}
const style=document.createElement('link');
style.rel='stylesheet';style.href=new URL('export.css',import.meta.url);
document.head.append(style);

export function choose({books,filter,search,base,api,toast}){
  if(document.querySelector('dialog[open]'))return;
  const dialog=document.createElement('dialog');
  dialog.id='export-dialog';
  dialog.setAttribute('aria-labelledby','export-title');
  dialog.innerHTML='<header class="spread"><h2 id="export-title">导出文章</h2><button id="export-close">取消</button></header>'+
    '<p>单篇保存为 Word，多篇按栏目打包为 ZIP。只导出已发布的版本。</p>'+
    '<div id="export-tools" class="spread"><div class="line"><button data-kind="all">全部</button><button data-kind="essays">随笔</button><button data-kind="tashan">他山</button></div>'+
    '<input id="export-search" type="search" placeholder="搜索篇名、作者" aria-label="搜索要导出的文章"></div>'+
    '<div class="spread" id="export-bulk"><label><input id="export-all" type="checkbox">全选当前列表 <small></small></label><button id="export-reset">清空选择</button></div>'+
    '<div id="export-list" role="group" aria-label="已发布的文章"></div>'+
    '<div id="export-foot" class="spread"><span role="status"></span><button id="export-save" class="primary">导出 Word</button></div>';
  const $=s=>dialog.querySelector(s),list=$('#export-list'),query=$('#export-search');
  const save=$('#export-save'),all=$('#export-all'),reset=$('#export-reset'),status=$('[role="status"]');
  const chosen=new Set(),tabs=dialog.querySelectorAll('[data-kind]');
  let visible=[],kind=filter==='drafts'?'all':filter;
  query.value=filter==='drafts'?'':search;
  function update(){
    const n=visible.filter(b=>chosen.has(b)).length;
    all.checked=n>0&&n===visible.length;
    all.indeterminate=n>0&&n<visible.length;
    all.disabled=!visible.length;
    reset.disabled=save.disabled=!chosen.size;
    status.textContent='已选 '+chosen.size+' 篇'+(chosen.size>n?'，含其他列表 '+(chosen.size-n)+' 篇':'');
    save.textContent=chosen.size>1?'打包下载':'导出 Word';
  }
  function render(){
    const q=query.value.trim().toLowerCase();
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.kind===kind));
    visible=books.filter(b=>(kind==='all'||kind===b.section)&&
      [b.title,b.author||'Coffee401'].join(' ').toLowerCase().includes(q));
    $('#export-bulk small').textContent='（'+visible.length+' 篇）';
    list.replaceChildren();
    if(!visible.length)list.textContent='没有符合条件的文章。';
    for(const b of visible){
      const row=document.createElement('label');
      row.innerHTML='<input type="checkbox"><span class="tag"></span><span class="booktitle"></span><time></time>';
      const [box,tag,title,date]=row.children;
      box.checked=chosen.has(b);
      box.onchange=()=>{if(box.checked)chosen.add(b);else chosen.delete(b);update();};
      tag.hidden=kind!=='all';tag.textContent=section(b);tag.classList.toggle('other',Study.isOther(b));
      title.textContent=b.title;date.textContent=b.date.replaceAll('-','.');
      list.append(row);
    }
    list.scrollTop=0;
    update();
  }
  for(const tab of tabs)tab.onclick=()=>{kind=tab.dataset.kind;render();};
  query.oninput=render;
  all.onchange=()=>{for(const b of visible)if(all.checked)chosen.add(b);else chosen.delete(b);render();};
  reset.onclick=()=>{chosen.clear();render();};
  $('#export-close').onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  function busy(yes){
    save.disabled=yes;
    for(const node of dialog.querySelectorAll('#export-tools,#export-bulk,#export-list'))node.inert=yes;
  }
  save.onclick=async()=>{
    if(!chosen.size||save.disabled)return;
    busy(true);
    status.textContent='正在核验 Coffee401 的身份…';
    let article='';
    try{
      const items=books.filter(b=>chosen.has(b)).map(({key,revision})=>({key,revision}));
      const entries=await api('export',{base,items});
      const docs=[],used=new Set();
      for(const entry of entries){
        if(!dialog.open)return;
        article=entry.title;
        status.textContent='正在排版　'+(docs.length+1)+' / '+entries.length;
        const d=await StudyImport.published(entry);
        const file=await archive(await wordFiles(d),wordType);
        const stem=(entries.length>1?section(entry)+'/':'')+filename(entry.title);
        let path=stem+'.docx',no=1;
        while(used.has(path.toLowerCase()))path=stem+'（'+(++no)+'）.docx';
        used.add(path.toLowerCase());docs.push([path,file]);
      }
      if(!dialog.open)return;
      article='';
      status.textContent='正在整理文件…';
      const [name,data]=docs.length===1?docs[0]:['晴天请这边坐（'+docs.length+' 篇）.zip',await archive(docs)];
      if(!dialog.open)return;
      StudyImport.download(name,data,data.type);
      dialog.close();
      toast('已交给浏览器下载，文件名为「'+name+'」。');
    }catch(e){
      busy(false);
      status.textContent=(article?'《'+article+'》':'')+e.message;
    }
  };
  render();document.querySelector('main').append(dialog);dialog.showModal();
}
