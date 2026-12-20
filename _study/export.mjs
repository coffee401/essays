import {wordFiles} from './word-export.mjs';
import {archive,documentNames} from './archive.mjs';

const wordType='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const section=b=>Study.isOther(b)?'他山':'随笔';
const style=document.createElement('link');
style.rel='stylesheet';style.href=new URL('export.css',import.meta.url);
document.head.append(style);

export function choose({books,filter,search,base,api,toast}){
  if(document.querySelector('dialog[open]'))return;
  const dialog=document.createElement('dialog');
  dialog.id='export-dialog';
  dialog.setAttribute('aria-labelledby','export-title');
  dialog.innerHTML='<header class="spread"><h2 id="export-title">导出文章</h2><button id="export-close">取消</button></header>'+
    '<p>只导出已发布的版本。多篇文章按栏目打包为 ZIP。</p>'+
    '<div id="export-format" role="radiogroup" aria-label="文件格式">'+
      '<label><input type="radio" name="file-format" value="docx" checked>Word <small>方便编辑</small></label>'+
      '<label><input type="radio" name="file-format" value="pdf">PDF <small>适合阅读和打印</small></label></div>'+
    '<div id="export-tools" class="spread"><div class="line"><button data-kind="all">全部</button><button data-kind="essays">随笔</button><button data-kind="tashan">他山</button></div>'+
    '<input id="export-search" type="search" placeholder="搜索篇名、作者" aria-label="搜索要导出的文章"></div>'+
    '<div class="spread" id="export-bulk"><label><input id="export-all" type="checkbox">全选当前列表 <small></small></label><button id="export-reset">清空选择</button></div>'+
    '<div id="export-list" role="group" aria-label="已发布的文章"></div>'+
    '<div id="export-foot" class="spread"><span role="status"></span><button id="export-save" class="primary">导出 Word</button></div>';
  const $=s=>dialog.querySelector(s),list=$('#export-list'),query=$('#export-search');
  const save=$('#export-save'),all=$('#export-all'),reset=$('#export-reset'),status=$('[role="status"]');
  const format=()=>$('#export-format :checked').value;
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
    save.textContent=(chosen.size>1?'打包':'导出')+(format()==='pdf'?' PDF':' Word');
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
  $('#export-format').onchange=update;
  query.oninput=render;
  all.onchange=()=>{for(const b of visible)if(all.checked)chosen.add(b);else chosen.delete(b);render();};
  reset.onclick=()=>{chosen.clear();render();};
  $('#export-close').onclick=()=>dialog.close();
  const controller=new AbortController();
  dialog.onclose=()=>{controller.abort();dialog.remove();};
  function busy(yes){
    save.disabled=yes;
    for(const node of dialog.querySelectorAll('#export-format,#export-tools,#export-bulk,#export-list'))node.inert=yes;
  }
  save.onclick=async()=>{
    if(!chosen.size||save.disabled)return;
    busy(true);
    status.textContent='正在核验 Coffee401 的身份…';
    let article='';
    try{
      const selected=books.filter(b=>chosen.has(b)),ext=format();
      const items=selected.map(({key,revision})=>({key,revision}));
      const names=documentNames(selected,ext);
      const name=items.length===1?names[0]:'晴天请这边坐（'+items.length+' 篇）.zip';
      if(ext==='pdf')status.textContent='正在核验身份并排版 '+items.length+' 篇 PDF…';
      const result=await api('export',{base,items,format:ext},controller.signal);
      let data=result;
      if(ext==='docx'){
        const docs=[];
        for(const [i,entry] of result.entries()){
          if(!dialog.open)return;
          article=entry.title;
          status.textContent='正在排版　'+(i+1)+' / '+result.length;
          const d=await StudyImport.published(entry);
          docs.push([names[i],await archive(await wordFiles(d),wordType)]);
        }
        if(!dialog.open)return;
        article='';
        status.textContent='正在整理文件…';
        data=docs.length===1?docs[0][1]:await archive(docs);
      }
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
