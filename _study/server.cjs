'use strict';
// Desktop-only companion. This directory is not part of the Pages build.
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const os=require('node:os');
const crypto=require('node:crypto');
const {execFile}=require('node:child_process');
const model=require('../assets/study-model.js');
const root=path.resolve(__dirname,'..');
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const normalize=text=>text.replace(/\r\n?/g,'\n');
const ensure=(v,message)=>{if(!v)throw Error(message);};
const read=(root,p)=>fs.readFileSync(path.join(root,p));
const kinds=['essays','tashan'];
const MAX=96*1024*1024;
function catalog(dir){
  const output=[];
  for(const section of kinds){
    for(const name of fs.readdirSync(path.join(dir,'_'+section))){
      if(!/^[a-z0-9][a-z0-9-]{0,89}\.(md|html)$/.test(name))continue;
      const key='_'+section+'/'+name;
      const raw=normalize(read(dir,key).toString('utf8'));
      const {meta}=model.header(raw,{catalog:true});
      output.push({...meta,slug:name.split('.')[0],key,section,revision:hash(raw)});
    }
  }
  return output.sort((a,b)=>b.date.localeCompare(a.date)||a.key.localeCompare(b.key));
}
function imageFile(data){
  const buf=Buffer.from(data.slice(data.indexOf(',')+1),'base64');
  const ext=data.slice(11,data.indexOf(';')).replace('jpeg','jpg');
  const known={jpg:'ffd8ff',png:'89504e470d0a1a0a',gif:'47494638',webp:'52494646'};
  ensure(buf.length<25*1024*1024&&buf.length>12,'请将单张图片控制在 24 MB 以内。');
  const match=ext==='avif'?buf.toString('ascii',4,12)==='ftypavif':known[ext]&&buf.toString('hex',0,12).startsWith(known[ext]);
  ensure(match&&(ext!=='webp'||buf.toString('ascii',8,12)==='WEBP'),'图片内容与格式不符，请重新导入。');
  return {name:hash(buf).slice(0,32)+'.'+ext,buf};
}
// Changes to cover or postscript alone preserve Markdown and handwritten metadata.
function metadataOnly(dir,old,doc){
  if(!old?.key.endsWith('.md')||old.section!=='essays')return;
  const original=normalize(read(dir,old.key).toString('utf8'));
  const {meta,body}=model.header(original);
  if(!meta.cover&&!doc.cover&&!meta.revisits?.length&&!doc.revisits?.length)return;
  const blocks=model.lines(body);
  if(JSON.stringify(blocks)!==JSON.stringify(doc.blocks))return;
  const base=d=>model.front({...d,blocks,cover:undefined,revisits:undefined});
  if(base(meta)!==base(doc))return;
  const end=original.indexOf('\n---\n');
  if(end<0)return;
  let preamble=original.slice(0,end+1);
  const prior={...meta,section:doc.section,slug:doc.slug};
  if(model.coverLine(prior)!==model.coverLine(doc))
    preamble=preamble.replace(/^cover:.*\n/m,'')+model.coverLine(doc);
  if(model.revisitLine(prior)!==model.revisitLine(doc))
    preamble=preamble.replace(/^revisits:.*\n/m,'')+model.revisitLine(doc);
  return Buffer.from(preamble+original.slice(end+1));
}
function editable(item){
  ensure(!item||!model.isReference(item),'这篇报告有专门排版，书房仅供阅读和导出。请在「导出文章」中选择 Word 或 PDF。');
}
function plan(dir,doc,action){
  const writing=action==='publish';
  ensure(['publish','withdraw','delete'].includes(action),'操作无效。');
  model.check(doc,writing);
  const {section,slug}=doc;
  const all=catalog(dir);
  const old=all.find(x=>x.section===section&&x.slug===slug);
  ensure(old?old.revision===doc.revision:!doc.revision&&writing,'这篇文章的线上版本已变动。请保留草稿，重新从书房打开已发布版本。');
  editable(old);editable(doc);
  if(writing)ensure(!all.some(x=>x.section===section&&x.slug!==slug&&x.title===doc.title.trim()),'本栏已有同名文章。请从目录打开原文修改，或另取篇名。');
  const files={},remove=[];
  const key='_'+section+'/'+slug+'.html',folder='assets/uploads/'+section+'/'+slug+'/';
  const save=data=>{
    const {name,buf}=imageFile(data),p=folder+name;
    files[p]=buf;
    return p;
  };
  const page=writing&&doc.cover?.style==='photo'
    ? {...doc,cover:{...doc.cover,image:'/essays/'+save(doc.cover.image)}} : doc;
  const revised=writing&&metadataOnly(dir,old,page);
  if(revised)files[old.key]=revised;
  else if(old&&(!writing||old.key!==key))remove.push(old.key);
  if(writing&&!revised){
    const html=model.body(doc,b=>{
      if(b.type==='chart'){
        const p='../../'+model.chartPath(b);
        return [p,p];
      }
      const orig='../../'+save(b.raw);
      return [orig,b.thumb?'../../'+save(b.thumb):orig];
    });
    files[key]=Buffer.from(model.front(page)+html+'\n');
  }
  // Only retire assets referenced by this version, inside this article's own managed folder.
  if(old){
    const original=read(dir,old.key).toString();
    const links=new Set();
    for(const match of original.matchAll(/(?:src|href)="\.\.\/\.\.\/(assets\/uploads\/(?:essays|tashan)\/[a-z0-9-]+\/[a-z0-9-]+\.(?:png|webp|jpg|avif|gif))"/g))links.add(match[1]);
    if(old.cover?.style==='photo' && /^\/essays\/assets\/uploads\/essays\/[a-z0-9-]+\/[a-f0-9]{32}\.(?:png|webp|jpg|avif|gif)$/.test(old.cover.image))
      links.add(old.cover.image.slice('/essays/'.length));
    for(const p of links){
      if(revised&&revised.includes(p))continue;
      if(p.startsWith(folder)&&!files[p]&&fs.existsSync(path.join(dir,p)))remove.push(p);
    }
  }
  const label=writing?(old?'修订':'发表'):action==='withdraw'?'撤回':'删除';
  const title=(writing?doc:old).title.replace(/[\r\n\0]/g,' ').slice(0,180);
  return {files,remove,message:label+(section==='essays'?'随笔':'他山')+'《'+title+'》'};
}
function makeServer({repo,dir=root,store,open=false}){
  const token=crypto.randomBytes(32).toString('hex');
  const mime={css:'text/css',html:'text/html',js:'text/javascript',woff2:'font/woff2',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',webp:'image/webp',avif:'image/avif',gif:'image/gif'};
  const assets=/^assets\/(?:[a-z-]+\.(?:css|js)|sun\.svg|(?:at-the-window|lakeside|folios\/[a-z-]+|editions\/[a-z-]+)\.webp|fonts\/(?:song|kai)\.woff2|tashan\/game-theory\/(?:charts\.js|fig-0[1-9]\.png)|uploads\/(?:essays|tashan)\/[a-z0-9-]+\/[a-z0-9-]+\.(?:jpg|png|avif|gif|webp))$/;
  const disk=id=>{
    ensure(/^[a-f0-9]{24}$/.test(id),'草稿编号有误。');
    return path.join(store,id+'.json');
  };
  function save(doc){
    model.check(doc);
    const p=disk(doc.id);
    const tmp=p+'.'+crypto.randomBytes(8).toString('hex')+'.tmp';
    fs.writeFileSync(tmp,JSON.stringify(doc),{mode:0o600,flag:'wx'});
    fs.renameSync(tmp,p);
    return {ok:true};
  }
  fs.mkdirSync(store,{recursive:true,mode:0o700});
  let active=false,origin,timer;
  const idle=()=>{clearTimeout(timer);timer=setTimeout(()=>server.close(),6*3600000);timer.unref();};
  // Each request for a published manuscript needs a live owner check. Session
  // tokens and the account name shown in the browser are not proof of identity.
  async function owner(){
    const state=await repo.status();
    if(state?.login?.toLowerCase()!=='coffee401')
      throw Object.assign(Error('请用 Coffee401 的 GitHub 账号登录后再试。'),{statusCode:403});
    return state;
  }
  function source(item){
    ensure(item,'未找到这篇文章，请刷新书房。');
    const sourceText=read(dir,item.key).toString('utf8');
    ensure(hash(normalize(sourceText))===item.revision,'文章已更新，请刷新书房后重新选择。');
    return {...item,sourceText};
  }
  let printing=false;
  async function call(route,payload,signal){
    const {doc,id}=payload;
    switch(route){
      case 'status':return await owner();
      case 'progress':
        ensure(/^[a-f0-9]{40}$/.test(payload.sha),'提交编号无效。');
        return await repo.progress(payload.sha);
      case 'list':return catalog(dir);
      case 'read':{
        await owner();
        const item=catalog(dir).find(it=>it.key===payload.key);
        editable(item);
        return source(item);
      }
      case 'export':{
        const {head}=await owner();
        ensure(!active&&head===payload.base,'书房版本已变化，请刷新目录再导出。');
        const items=payload.items;
        const index=new Map(catalog(dir).map(it=>[it.key,it]));
        ensure(Array.isArray(items)&&items.length&&items.length<=index.size,'请勾选已发布的文章。');
        const entries=items.map(choice=>{
          const item=index.get(choice?.key);
          ensure(item&&item.revision===choice.revision,'篇目重复或已变动，请刷新目录再导出。');
          index.delete(item.key);
          return source(item);
        });
        if(payload.format===undefined||payload.format==='docx')return entries;
        ensure(payload.format==='pdf','请选择 Word 或 PDF。');
        ensure(!printing,'正在排版另一份 PDF，请稍后再试。');
        printing=true;
        try{return await require('./pdf.cjs').printBatch(entries,dir,signal);}
        finally{printing=false;}
      }
      case 'draft-list':{
        const items=[];
        for(const name of fs.readdirSync(store)){
          if(!/^[a-f0-9]{24}\.json$/.test(name))continue;
          const id=name.split('.')[0];
          try {
            const {section,title,date,updated,withdrawn,author,mood,slug}=JSON.parse(fs.readFileSync(disk(id),'utf8'));
            items.push({id,section,title,date,updated,withdrawn,author,mood,slug});
          }catch{items.push({id,title:'请检查损坏的草稿文件',section:'essays'});}
        }
        return items;
      }
      case 'draft-read':return JSON.parse(fs.readFileSync(disk(id),'utf8'));
      case 'draft-save':return save(doc);
      case 'draft-drop':fs.rmSync(disk(id),{force:true});return {ok:true};
      case 'publish':{
        ensure(!active,'有一篇稿件正在发布，请稍候。');
        active=true;
        try{
          const state=await owner();
          ensure(state.head===payload.base,'书房版本已变化，请保留草稿并刷新。');
          const change=plan(dir,doc,payload.action);
          const result=await repo.publish({base:state.head,...change});
          return {...result,path:model.path(doc)};
        }finally{active=false;}
      }
      default:throw Error('未知操作。');
    }
  }
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-src 'self'; frame-ancestors 'self'; object-src 'none'; form-action 'none'; base-uri 'none'");
    const deny=()=>{res.writeHead(403);res.end();};
    if(req.headers.host!==origin.slice(7))return deny();
    const uri=req.url.split('?')[0];
    if(req.method==='GET'&&uri.startsWith('/essays/')){
      // Only the desktop server provides these modules. Never map arbitrary paths into _study.
      if(/^\/essays\/desk\/(?:export\.css|(?:export|word-export|archive)\.mjs)$/.test(uri)){
        try{
          const data=read(__dirname,path.basename(uri));
          res.writeHead(200,{'Content-Type':uri.endsWith('.css')?'text/css':'text/javascript'});
          return res.end(data);
        }catch{res.writeHead(404);return res.end();}
      }
      const p=uri==='/essays/desk/'?'desk/index.html':uri.slice(8);
      if(!['desk/index.html','desk/proof.html','desk/cover.html','desk/cover.js','desk/spread.html','desk/spread.js'].includes(p)&&!assets.test(p))return deny();
      try {
        const data=read(dir,p);
        res.writeHead(200,{'Content-Type':mime[path.extname(p).slice(1)]});
        return res.end(data);
      }catch{res.writeHead(404);return res.end();}
    }
    if(!uri.startsWith('/api/')||req.method!=='POST'||req.headers.origin!==origin||
       req.headers['x-study']!==token||req.headers['content-type']!=='application/json')return deny();
    idle();
    res.setHeader('Content-Type','application/json; charset=utf-8');
    try{
      const chunks=[];
      let n=0;
      for await(const c of req){
        ensure((n+=c.length)<=MAX,'含图稿件过大，请分篇或压缩图片。');
        chunks.push(c);
      }
      const controller=new AbortController();
      res.once('close',()=>controller.abort());
      const result=await call(uri.slice(5),JSON.parse(Buffer.concat(chunks).toString()),controller.signal);
      if(res.destroyed)return;
      if(result instanceof Blob){
        res.setHeader('Content-Type',result.type);
        res.setHeader('Content-Length',result.size);
        res.setHeader('Content-Disposition','attachment');
        return require('node:stream').Readable.fromWeb(result.stream()).on('error',()=>res.destroy()).pipe(res);
      }
      res.end(JSON.stringify(result));
    }catch(e){
      if(res.destroyed)return;
      res.writeHead(e.statusCode===403?403:400);
      res.end(JSON.stringify({error:e.code?'无法读写文件，请检查本机存储或重新打开书房。':e.message}));
    }
  });
  return new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(0,'127.0.0.1',()=>{
      origin='http://127.0.0.1:'+server.address().port;
      const url=origin+'/essays/desk/#'+token;
      idle();
      if(open)execFile('explorer.exe',[url],{windowsHide:true},()=>{});
      resolve({server,url});
    });
  });
}
module.exports={makeServer,catalog,plan};
if(require.main===module){
  process.chdir(root);
  makeServer({repo:require('./repository.cjs'),store:path.join(process.env.LOCALAPPDATA||os.homedir(),'SunnySeat','Drafts'),open:true});
}
