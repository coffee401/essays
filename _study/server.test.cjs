'use strict';
// Run with node --test _study/server.test.cjs. Only test-owned directories and loopback HTTP are used.
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {makeServer,catalog,plan}=require('./server.cjs');
const model=require('../assets/study-model.js');

const head='a'.repeat(40), sha='b'.repeat(40);
const article=(overrides={})=>({
  id:'c'.repeat(24),section:'essays',slug:'first',title:'第一篇',date:'2024-03-08',
  mood:'sun',blocks:[{type:'p',text:'写在纸上的第一句。'}],...overrides
});
const reading=overrides=>article({section:'tashan',kind:'full',author:'原作者',source:'原刊',...overrides});
const image={
  type:'image',size:'normal',width:1,height:1,caption:'图一 <原图>',alt:'原图',
  raw:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aL0AAAAASUVORK5CYII=',
  thumb:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
};
const md=title=>'---\r\ntitle: "'+title+'"\r\ndate: 2024-03-03\r\nmood: river\r\n---\r\n\r\n旧稿。\r\n';
function fixture(t){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'sunny-study-'));
  const dir=path.join(root,'repo'),store=path.join(root,'drafts');
  for(const folder of ['_essays','_tashan','desk'])fs.mkdirSync(path.join(dir,folder),{recursive:true});
  const write=(key,data)=>{
    const file=path.join(dir,key);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,data);
  };
  write('desk/index.html','<h1>书房</h1>');
  const commits=[],state={login:'Coffee401',head},requests=[];
  const repo={
    async status(){requests.push('status');return state;},
    async publish(change){commits.push(change);return {sha};},
    async progress(ref){requests.push(ref);return {sha:ref,done:true};}
  };
  let server;
  t.after(async()=>{
    if(server)await new Promise(resolve=>server.close(resolve));
    fs.rmSync(root,{recursive:true,force:true});
  });
  async function start(){
    const local=await makeServer({dir,store,repo,open:false});
    server=local.server;
    const addr=new URL(local.url);
    assert.equal(addr.hostname,'127.0.0.1');
    const defaults={'Origin':addr.origin,'X-Study':addr.hash.slice(1),'Content-Type':'application/json'};
    return (route,payload={},headers={},method='POST')=>new Promise((resolve,reject)=>{
      const req=http.request({
        host:'127.0.0.1',port:addr.port,method,agent:false,
        path:route.startsWith('/')?route:'/api/'+route,headers:{...defaults,...headers}
      },res=>{
        let body='';
        res.setEncoding('utf8');
        res.on('data',part=>{body+=part;});
        res.on('end',()=>{
          try {
            const json=res.headers['content-type']?.startsWith('application/json');
            resolve({status:res.statusCode,body:json&&body?JSON.parse(body):body,headers:res.headers});
          } catch(error){reject(error);}
        });
      });
      req.on('error',reject);
      req.setTimeout(5000,()=>req.destroy(Error('本地书房请求超时')));
      req.end(method==='POST'?JSON.stringify(payload):undefined);
    });
  }
  return {dir,store,repo,write,commits,state,requests,start};
}
const publish=(doc,action='publish')=>({base:head,action,doc});

test('书房只读静态入口不泄露会话信息，API 要求正确的请求来源、令牌和 JSON POST',async t=>{
  const f=fixture(t),call=await f.start();
  const home=await call('/essays/desk/',{},{},'GET');
  assert.equal(home.status,200);
  assert.equal(home.body,'<h1>书房</h1>');
  assert.equal(home.headers['cache-control'],'no-store');
  assert.equal(home.headers['x-content-type-options'],'nosniff');
  for(const headers of [
    {Host:'wrong.invalid'},{Origin:'https://other.invalid'},{'X-Study':''},{'X-Study':'not-this-session'},
    {'Content-Type':'text/plain'}
  ]) assert.equal((await call('publish',publish(article()),headers)).status,403);
  assert.equal((await call('status',{},{},'GET')).status,403);
  assert.equal((await call('/essays/_study/server.cjs',{},{},'GET')).status,403);
  assert.deepEqual(f.requests,[]);
  assert.deepEqual(f.commits,[]);
  assert.deepEqual((await call('status')).body,f.state);
  assert.equal((await call('progress',{sha:'bad'})).status,400);
  assert.deepEqual((await call('progress',{sha})).body,{sha,done:true});
  assert.deepEqual(f.requests,['status',sha]);
});

test('附录可直接列问，保留短题与原文章节名，不向标题插入额外文字',()=>{
  const blocks=[
    {type:'h2',style:'appendix',text:'附录　读后问答'},
    {type:'h3',style:'question',text:'问一　为什么？',shortTitle:'为何？',readSection:'两道鸿沟'}
  ];
  assert.equal(model.body(article({blocks})),[
    '<h2 class="appendix"><span>附录　</span>读后问答</h2>',
    '<h3 class="question" data-nav="为何？" data-read="两道鸿沟"><span>问一　</span>为什么？</h3>'
  ].join('\n'));
});

test('附录下的分组和问题保留三层标题，原有两层问答不受影响',()=>{
  const blocks=[
    {type:'h2',style:'appendix',text:'附录　读后问答'},
    {type:'h3',shortTitle:'快与慢',text:'为什么有快有慢？'},
    {type:'h4',style:'question',text:'问一　十倍？'}
  ];
  const doc=article({blocks});
  model.check(doc);
  assert.equal(model.body(doc),[
    '<h2 class="appendix"><span>附录　</span>读后问答</h2>',
    '<h3 data-nav="快与慢">为什么有快有慢？</h3>',
    '<h4 class="question"><span>问一　</span>十倍？</h4>'
  ].join('\n'));
  assert.equal(model.render({...blocks[2],type:'h3'}),'<h3 class="question"><span>问一　</span>十倍？</h3>');
  assert.deepEqual(model.lines('## 附录\n### 分组\n#### 问一').map(b=>b.type),['h2','h3','h4']);
});

test('空标题草稿可单独创建、更新、读取、删除，列表不含正文或图片',async t=>{
  const f=fixture(t),call=await f.start();
  const doc=article({title:'',blocks:[image]});
  assert.equal((await call('draft-save',{doc})).status,200);
  assert.deepEqual((await call('draft-read',{id:doc.id})).body,doc);
  doc.title='新标题';
  doc.blocks.push({type:'p',text:'本机保留'});
  assert.equal((await call('draft-save',{doc})).status,200);
  assert.deepEqual(fs.readdirSync(f.store),[doc.id+'.json']);
  const {body}=await call('draft-list');
  assert.equal(body.length,1);
  assert.equal(body[0].title,doc.title);
  assert.ok(!('blocks' in body[0]));
  assert.deepEqual((await call('draft-read',{id:doc.id})).body,doc);
  assert.equal((await call('draft-drop',{id:'bad'})).status,400);
  assert.equal((await call('draft-drop',{id:doc.id})).status,200);
  assert.deepEqual((await call('draft-list')).body,[]);
  assert.equal((await call('draft-read',{id:doc.id})).status,400);
  assert.deepEqual(f.requests,[]);
  assert.deepEqual(f.commits,[]);
});

test('新随笔只产生一个正文变更，草稿编号不写入文件，正文按纯文字转义',t=>{
  const f=fixture(t);
  const doc=article({blocks:[
    {type:'h2',text:'小节一'},{type:'quote',text:'一句 & 一句'},
    {type:'table',rows:[['甲','乙'],['1','2']]},{type:'p',text:'<em>正文</em>\n下一行 {{ 页码 }}'}
  ]});
  const change=plan(f.dir,doc,'publish');
  assert.deepEqual(change.remove,[]);
  assert.deepEqual(Object.keys(change.files),['_essays/first.html']);
  const raw=change.files['_essays/first.html'].toString();
  const {meta,body}=model.header(raw);
  assert.ok(!raw.includes(doc.id)&&!body.includes('<em>')&&!raw.includes('{{'));
  assert.equal(meta.title,doc.title);
  assert.equal(meta.description,doc.blocks.at(-1).text);
  assert.match(body,/<blockquote[^>]*>一句 &#38; 一句<\/blockquote>/);
  assert.match(body,/<td>乙<\/td>/);
  assert.match(body,/&#60;em&#62;正文.*<br>下一行/);
  assert.deepEqual(catalog(f.dir),[]);
});

test('重读时用纯文字保存多段后记，日期独立于原稿，重开和移除不改正文',t=>{
  const f=fixture(t);
  const revisits=[
    {date:'2024-04-12',text:'第一段。\n\n<em>再读</em>\n---\n{{ site.title }}'},
    {date:'2024-03-10',text:'第二段 “未完” \\ "续"。',private:'草稿备注'}
  ];
  const doc=article({revisits});
  const change=plan(f.dir,doc,'publish'),key='_essays/first.html';
  const source=change.files[key].toString();
  const {meta,body}=model.header(source);
  assert.deepEqual(meta.revisits,revisits.map(({date,text})=>({date,text})));
  assert.equal(meta.date,doc.date);
  assert.equal(body,model.body(doc));
  assert.ok(!source.includes('{{')&&!source.includes('草稿备注'));
  f.write(key,source);
  const [old]=catalog(f.dir);
  assert.ok(!('revisits' in old));
  const removed=plan(f.dir,{...doc,revision:old.revision,revisits:[]},'publish').files[key].toString();
  assert.equal(removed,model.front(article())+body+'\n');
});

test('仅增改后记时保留 Markdown 原文、手写元数据、系列与原文件名',t=>{
  const f=fixture(t),key='_essays/first.md';
  const original=md('原稿').replace('mood: river','series: "湖畔"\r\npart: 2\r\ncustom: true\r\nmood: river')
    .replace('旧稿。','## 小节一\r\n\r\n旧稿。  \r\n第二行。').replaceAll('\r\n','\n');
  f.write(key,original);
  for(const text of ['第一次重读。','第二次重读。','']){
    const [entry]=catalog(f.dir);
    const {meta,body}=model.header(fs.readFileSync(path.join(f.dir,key),'utf8'));
    const doc=article({...meta,revision:entry.revision,blocks:model.lines(body),revisits:text?[{date:'2024-04-02',text}]:[]});
    const change=plan(f.dir,doc,'publish');
    assert.deepEqual(change.remove,[]);
    assert.deepEqual(Object.keys(change.files),[key]);
    const source=change.files[key].toString();
    assert.equal(source.replace(/^revisits:.*\n/m,''),original);
    assert.deepEqual(model.header(source).meta.revisits||[],doc.revisits);
    f.write(key,source);
  }
});

test('后记允许未完成的草稿，发布时检查栏目、真实日期和文字',t=>{
  const f=fixture(t);
  for(const date of ['2023-12-01','2024-02-31','2024-06-31','9999-12-31','']){
    const d=article({revisits:[{date,text:'一行。'}]});
    model.check(d);
    assert.throws(()=>plan(f.dir,d,'publish'),/后记的日期/);
  }
  const empty=article({revisits:[{date:'2024-03-08',text:'  \n '}]});
  model.check(empty);
  assert.throws(()=>plan(f.dir,empty,'publish'),/空白/);
  assert.throws(()=>model.check(reading({revisits:empty.revisits})),/只用于自己的随笔/);
  for(const revisits of [{},null,[null],[{text:23,date:'1990-02-03'}]])assert.throws(()=>model.check(article({revisits})),/重读时/);
  assert.throws(()=>model.header('---\nrevisits: {wrong}\n---\n旧稿。'),/重读时/);
});

test('读书笔记保留独立署名，与原书作者分列',()=>{
  const doc=reading({kind:'notes',note_credit:'A × B'});
  const {meta}=model.header(model.front(doc));
  assert.equal(meta.note_credit,doc.note_credit);
  assert.equal(meta.author,doc.author);
  assert.equal(model.header(model.front({...doc,kind:'full'})).meta.note_credit,undefined);
});

test('图文、原图和缩略图同一批提交，按内容去重并保持相对地址',async t=>{
  const f=fixture(t),call=await f.start();
  const doc=reading({blocks:[image,{type:'p',text:'正文'},image]});
  const response=await call('publish',publish(doc));
  assert.equal(response.status,200);
  assert.deepEqual(response.body,{sha,path:'tashan/first/'});
  assert.equal(f.commits.length,1);
  const [{base,files,remove}]=f.commits;
  assert.equal(base,head);
  assert.deepEqual(remove,[]);
  assert.equal(Object.keys(files).length,3);
  const raw=files['_tashan/first.html'].toString();
  assert.equal(model.header(raw).meta.author,doc.author);
  assert.equal(raw.match(/class="study-image"/g).length,2);
  assert.ok(raw.includes('图一 &#60;原图&#62;'));
  for(const [value,ext,attribute] of [[image.raw,'png','href'],[image.thumb,'gif','src']]){
    const bytes=Buffer.from(value.split(',')[1],'base64');
    const name=createHash('sha256').update(bytes).digest('hex').slice(0,32);
    const key='assets/uploads/tashan/first/'+name+'.'+ext;
    assert.deepEqual(files[key],bytes);
    assert.ok(raw.includes(attribute+'="../../'+key+'"'));
  }
  const bad=reading({blocks:[image,{...image,thumb:image.raw.replace('image/png','image/gif')}]});
  assert.equal((await call('publish',publish(bad))).status,400);
  assert.equal(f.commits.length,1);
});

test('修订旧 Markdown 只替换对应源文件，保留目录链接与系列信息',async t=>{
  const f=fixture(t),call=await f.start();
  const key='_essays/first.md';
  f.write(key,md('先前篇名').replace('mood: river','series: "湖畔"\r\npart: 2\r\nmood: river'));
  const {body:old}=await call('read',{key});
  assert.ok(old.sourceText.includes('旧稿。'));
  const changed=article({title:'修订稿',series:old.series,part:old.part,revision:old.revision});
  const response=await call('publish',publish(changed));
  assert.equal(response.status,200);
  assert.equal(response.body.path,'read/first/');
  assert.equal(f.commits.length,1);
  const [{files,remove}]=f.commits;
  assert.deepEqual(remove,[key]);
  assert.deepEqual(Object.keys(files),['_essays/first.html']);
  const {meta}=model.header(files['_essays/first.html'].toString());
  assert.equal(meta.title,'修订稿');assert.equal(meta.series,'湖畔');assert.equal(meta.part,'2');
});

test('撤回前保存本地副本，撤回只移除当前文章和自己的旧图，不动其他文章及无关文件',async t=>{
  const f=fixture(t),call=await f.start();
  const doc=article({blocks:[image]});
  const initial=plan(f.dir,doc,'publish');
  for(const [name,data] of Object.entries(initial.files))f.write(name,data);
  const key='_essays/first.html',other='assets/uploads/essays/other/art.png';
  f.write(other,'other');
  f.write('assets/uploads/essays/first/unrelated.png','unrelated');
  f.write(key,initial.files[key].toString()+'<img src="../../'+other+'">');
  const [entry]=catalog(f.dir);
  doc.revision=entry.revision;
  const saved={...doc,withdrawn:true,revision:''};
  assert.equal((await call('draft-save',{doc:saved})).status,200);
  assert.equal((await call('publish',publish(doc,'withdraw'))).status,200);
  assert.equal(f.commits.length,1);
  assert.deepEqual(f.commits[0].files,{});
  assert.deepEqual(f.commits[0].remove.sort(),Object.keys(initial.files).sort());
  assert.deepEqual((await call('draft-read',{id:doc.id})).body,saved);
  assert.match(f.commits[0].message,/撤回/);
});

test('拒绝同名新稿、过期版本、错误账号与不存在的撤回对象，不向仓库提交',async t=>{
  const f=fixture(t),call=await f.start();
  f.write('_essays/first.md',md('第一篇'));
  const [entry]=catalog(f.dir);
  const old=article({revision:entry.revision});
  f.write(entry.key,md('最新修订'));
  for(const payload of [
    publish(article()),publish(article({slug:'other',title:'最新修订'})),publish(old),
    publish(old,'withdraw'),publish(article({slug:'other'}),'withdraw'),
    {...publish(article({slug:'new'})),base:sha}
  ]) assert.equal((await call('publish',payload)).status,400);
  f.state.login='wrong';
  assert.equal((await call('publish',publish(article({slug:'new'})))).status,403);
  assert.equal(f.commits.length,0);
});

test('修订中不能与同栏另一篇重名，另一个栏目同名不受影响',t=>{
  const f=fixture(t);
  f.write('_essays/first.md',md('第一篇'));
  f.write('_essays/second.md',md('第二篇'));
  const old=catalog(f.dir).find(item=>item.slug==='first');
  assert.throws(()=>plan(f.dir,article({title:'第二篇',revision:old.revision}),'publish'),/同名/);
  assert.doesNotThrow(()=>plan(f.dir,reading({title:'第二篇'}),'publish'));
});

test('他山原文链接只发元数据，不把隐藏正文、图表、缩略图写入摘要或发布包',t=>{
  const f=fixture(t);
  const doc=reading({
    kind:'link',original_url:'https://example.org/work',note:'只推荐原文',description:'不公开的文字摘句',
    blocks:[{type:'p',text:'不公开的文字'},image]
  });
  const {files}=plan(f.dir,doc,'publish');
  assert.deepEqual(Object.keys(files),['_tashan/first.html']);
  const raw=files['_tashan/first.html'].toString();
  const {meta,body}=model.header(raw);
  assert.equal(meta.kind,'link');assert.equal(meta.original_url,doc.original_url);
  assert.equal(meta.note,doc.note);assert.equal(body,'');
  assert.ok(!raw.includes('不公开的文字')&&!raw.includes('data:image'));
  assert.throws(()=>plan(f.dir,{...doc,original_url:''},'publish'));
});

test('同时提交时后一个请求会被拒绝，失败后可重试',async t=>{
  const f=fixture(t);
  let enter,finish;
  const entered=new Promise(resolve=>{enter=resolve;}),release=new Promise(resolve=>{finish=resolve;});
  const normal=f.repo.publish;
  f.repo.publish=async()=>{enter();await release;throw Error('模拟发布失败');};
  const call=await f.start(),payload=publish(article());
  const first=call('publish',payload);
  await Promise.race([entered,first.then(()=>assert.fail('未能进入发布流程'))]);
  try {assert.equal((await call('publish',payload)).status,400);}
  finally {finish();}
  assert.equal((await first).status,400);
  f.repo.publish=normal;
  assert.equal((await call('publish',payload)).status,200);
  assert.equal(f.commits.length,1);
});

test('卷首可选，图库和文字稿只写作者选择的公开信息，恢复原画与退出不影响正文',t=>{
  const f=fixture(t);
  const key='_essays/fare.html';
  const initial=article({slug:'fare',title:'十七块六'});
  const cover={style:'art',scene:'window',season:'autumn',featured:true,featuredAt:1725800000000,quote:'推窗。\n{{ test }} “风”'};
  let doc=initial;
  for(const selection of [undefined,{...cover,private:'草稿备注'}, {style:'paper',quote:'留白'}, {style:'original'}, {style:'off',quote:'草稿备注',image:image.raw}]){
    const change=plan(f.dir,{...doc,cover:selection},'publish');
    assert.deepEqual(Object.keys(change.files),[key]);
    const source=change.files[key].toString();
    assert.ok(!source.includes('data:image')&&!source.includes('草稿备注')&&!source.includes('{{'));
    const {meta,body}=model.header(source);
    assert.equal(body,model.body(initial));
    const expected=selection?.style==='art'?cover:selection?.style==='off'?{style:'off'}:selection;
    assert.deepEqual(meta.cover,expected);
    f.write(key,source);
    const [entry]=catalog(f.dir);
    assert.deepEqual(entry.cover,expected);
    doc={...initial,revision:entry.revision};
  }
});

test('固定首幅保留，卷首只用于随笔，图片和摘句在发布前复查',t=>{
  const f=fixture(t),pick=cover=>plan(f.dir,article({cover}),'publish');
  for(const style of ['off','paper','art','photo']){
    assert.throws(()=>plan(f.dir,article({slug:'sunny-seat',cover:{style}}),'publish'),/湖畔长椅/);
  }
  assert.throws(()=>plan(f.dir,reading({cover:{style:'paper'}}),'publish'),/只用于随笔/);
  assert.throws(()=>pick({style:'original'}),/专属卷首/);
  assert.throws(()=>pick({style:'art',scene:'../../../x'}),/插画库/);
  assert.throws(()=>pick({style:'paper',season:'haze'}),/季节/);
  assert.throws(()=>pick({style:'paper',featuredAt:'000'}),/推荐时间/);
  assert.throws(()=>pick({style:'photo',image:'https://example.org/x.jpg'}),/本机/);
  assert.throws(()=>pick({style:'photo',image:'data:image/svg+xml;base64,AA=='}),/本机/);
  assert.throws(()=>pick({style:'photo',image:'data:image/png;base64,AA=='}),/图片/);
  model.check(article({cover:{style:'photo'}}));
  assert.throws(()=>pick({style:'photo'}),/上传/);
  assert.throws(()=>pick({style:'paper',quote:'书'.repeat(29)}),/28/);
  assert.throws(()=>pick({style:'paper',quote:'一\n二\n三'}),/两行/);
  assert.doesNotThrow(()=>pick({style:'paper',quote:'夏'.repeat(14)+'\n'+'𠀀'.repeat(14)}));
  assert.doesNotThrow(()=>pick({style:'paper',quote:'  '}));
  assert.throws(()=>model.header('---\ncover: [\n---\n正文'),/卷首/);
});

test('仅改旧稿卷首时保留原文、前言和重读时的格式，换图与删除只清理本篇的旧卷首',t=>{
  const f=fixture(t),key='_essays/first.md';
  const original=md('第一篇').replace('mood: river','custom: true\r\nmood: river\r\nrevisits: [{"date":"2024-04-02", "text":"旧记"}]').replaceAll('\r\n','\n');
  f.write(key,original);
  const {meta,body}=model.header(original);
  const update=cover=>plan(f.dir,article({...meta,blocks:model.lines(body),revision:catalog(f.dir)[0].revision,cover}),'publish');
  let prior;
  for(const data of [image.raw,image.thumb,null]){
    const cover=data?{style:'photo',image:data}:{style:'paper'};
    const change=update(cover);
    assert.deepEqual(change.remove,prior?[prior]:[]);
    const source=change.files[key].toString();
    assert.equal(source.replace(/^cover:.*\n/m,''),original);
    assert(!source.includes('data:image'));
    const nextCover=model.header(source).meta.cover;
    if(data){
      assert.match(nextCover.image,/^\/essays\/assets\/uploads\/essays\/first\/[a-f0-9]{32}\.(png|gif)$/);
      prior=nextCover.image.slice('/essays/'.length);
      assert.deepEqual(change.files[prior],Buffer.from(data.split(',')[1],'base64'));
      assert.equal(cover.image,data);
    }else assert.deepEqual(nextCover,cover);
    for(const [p,content] of Object.entries(change.files))f.write(p,content);
  }
});

test('上传图片同时用作卷首与插图时共享文件，撤下卷首不丢正文图',t=>{
  const f=fixture(t),key='_essays/first.html',doc=article({cover:{style:'photo',image:image.raw},blocks:[image]});
  const change=plan(f.dir,doc,'publish');
  assert.equal(Object.keys(change.files).length,3);
  for(const [p,data] of Object.entries(change.files))f.write(p,data);
  const [entry]=catalog(f.dir);
  assert.ok(!entry.cover.image.startsWith('data:'));
  assert.ok(change.files[key].toString().includes('../../'+entry.cover.image.slice('/essays/'.length)));
  const detached=plan(f.dir,{...doc,revision:entry.revision,cover:{style:'off'}},'publish');
  assert.deepEqual(detached.remove,[]);
  const withdraw=plan(f.dir,{...doc,revision:entry.revision},'withdraw');
  assert.deepEqual(withdraw.remove.sort(),Object.keys(change.files).sort());
});

test('书房可以重开同篇卷首，备份包含图像，文字稿不读取其他文稿或网络图片',async t=>{
  const f=fixture(t);
  const key='_essays/first.md';
  f.write(key,md('旧稿'));
  const [entry]=catalog(f.dir);
  const doc=article({...entry,blocks:[{type:'p',text:'旧稿。'}],cover:{style:'photo',image:image.raw,quote:'一张照片'}});
  const {files}=plan(f.dir,doc,'publish');
  const sourceText=files[key].toString();
  const requests=[],window={};
  const context={
    window,Study:model,crypto:require('node:crypto').webcrypto,TextDecoder,Blob,
    fetch:async url=>{
      requests.push(url);
      return {ok:true,blob:async()=>new Blob([files[url.slice(3)]],{type:'image/png'})};
    },
    FileReader:class {
      async readAsDataURL(blob){this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onload();}
    }
  };
  require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/study-import.js'),'utf8'),context);
  const I=window.StudyImport;
  const opened=await I.published({...entry,sourceText});
  assert.equal(opened.cover.image,image.raw);
  assert.equal(requests.length,1);
  const backup=await I.fromFile({name:'稿.shufang',text:async()=>JSON.stringify(opened)},'essays');
  assert.equal(backup.cover.image,image.raw);
  const source=model.front(backup)+'\n再读。';
  assert(!source.includes('data:image'));
  const imported=await I.fromFile({name:'稿.md',arrayBuffer:async()=>Buffer.from(source)},'essays');
  assert(!imported.cover.image);assert.equal(imported.cover.quote,'一张照片');
  assert(imported.warnings.some(s=>s.includes('卷首')));
  await assert.rejects(I.published({...entry,sourceText:sourceText.replace('/essays/assets/uploads/essays/first/','/essays/assets/uploads/essays/other/')}),/不属于/);
  assert.equal(requests.length,1);
});

test('导出只读已发布的指定版本，不能请求草稿、重复篇目、任意路径或过期版本',async t=>{
  const f=fixture(t);
  f.write('_essays/first.md',md('随笔'));
  f.write('_tashan/other.html',md('选读'));
  const call=await f.start();
  await call('draft-save',{doc:article({title:'未发布的草稿'})});
  const items=catalog(f.dir).map(({key,revision})=>({key,revision})).reverse();
  const good={base:head,items};
  const ok=await call('export',good);
  assert.equal(ok.status,200);
  assert.equal(ok.headers['cache-control'],'no-store');
  assert.deepEqual(ok.body.map(x=>x.sourceText),[md('选读'),md('随笔')]);
  assert.deepEqual((await call('export',{...good,items:[items[1]]})).body.map(x=>x.key),[items[1].key]);
  for(const bad of [
    {...good,base:sha},{...good,items:[]},{...good,items:[null]},
    {...good,items:[items[0],items[0]]},{...good,items:[{...items[0],revision:'old'}]},
    {...good,items:[{...items[0],key:'../drafts/'+article().id+'.json'}]}
  ]){
    const r=await call('export',bad);
    assert.equal(r.status,400);
    assert.deepEqual(Object.keys(r.body),['error']);
  }
  f.write(items[1].key,md('已更新'));
  assert.equal((await call('export',good)).status,400);
  assert.deepEqual(f.commits,[]);
  assert.deepEqual(fs.readdirSync(f.store),[article().id+'.json']);
});

test('导出每次验证站主身份，拦截无会话、跨域、换号、断网和旧的原稿读取路径',async t=>{
  const f=fixture(t);
  f.write('_essays/first.md',md('随笔'));
  const call=await f.start();
  const [{key,revision}]=catalog(f.dir);
  const payload={base:head,items:[{key,revision}]};
  for(const headers of [{Host:'wrong.invalid'},{Origin:'https://coffee401.github.io'},{'X-Study':''},{'Content-Type':'text/plain'}])
    assert.equal((await call('export',payload,headers)).status,403);
  assert.equal((await call('export',payload,{},'GET')).status,403);
  assert.equal((await call('/essays/desk/repository.cjs',{},{},'GET')).status,403);
  assert.deepEqual(f.requests,[]);
  assert.equal((await call('export',payload)).status,200);
  f.state.login='reader';
  for(const route of ['status','read','export']){
    const r=await call(route,{...payload,key,login:'Coffee401'});
    assert.equal(r.status,403);
    assert.deepEqual(Object.keys(r.body),['error']);
  }
  assert.deepEqual(f.requests,Array(4).fill('status'));
  f.repo.status=async()=>{throw Error('无法连接 GitHub。');};
  assert.equal((await call('export',payload)).status,400);
  assert.deepEqual(f.commits,[]);
});

test('标记为参考文稿的他山报告可以导出，无法误入普通编辑器或覆盖排版',async t=>{
  const f=fixture(t);
  const key='_tashan/first.html';
  const raw=model.front(reading()).replace('kind:','study_mode: "reference"\nkind:')+'<p>手工排版</p>';
  f.write(key,raw);
  const [{revision}]=catalog(f.dir),doc=reading({revision});
  const call=await f.start();
  assert.match((await call('read',{key})).body.error,/仅供阅读和导出/);
  for(const action of ['publish','withdraw','delete']){
    assert.match((await call('publish',publish(doc,action))).body.error,/仅供阅读和导出/);
  }
  assert.deepEqual(f.commits,[]);
  const exported=await call('export',{base:head,format:'docx',items:[{key,revision}]});
  assert.equal(exported.body[0].sourceText,raw);
  const blocks=Array(6100).fill({type:'p',text:'摘记。'});
  assert.doesNotThrow(()=>model.check(reading({study_mode:'reference',blocks})));
  assert.throws(()=>model.check(reading({blocks})),/分篇导入/);
});

test('参考文稿保留正文和表格外链，忽略失配链接及非 HTTP(S) 网址',async()=>{
  const {wordFiles}=await import('./word-export.mjs');
  const prior=global.Study;
  const mark={at:6,label:'[S001]',href:'https://example.org/?a=1&b=2'};
  const marks=[mark,{at:13,label:'乙',href:'javascript:alert(0)'},{...mark,at:13}];
  const value='[S001][S001] 乙';
  const blocks=[{type:'p',text:value,marks},
    {type:'table',layout:'reference',rows:[['出处'],[value]],marks:[[],[marks]]}];
  const doc=reading({study_mode:'reference',blocks});
  const target={type:'h2',text:'原文',target:'section-2'};
  const pointer={type:'p',text:'参见',marks:[{at:0,label:'参见',href:'#section-2'}]};
  const local=reading({study_mode:'reference',blocks:[pointer,target]});
  assert.equal(model.body(local),'<p><a href="#section-2">参见</a></p>\n<h2 id="section-2">原文</h2>');
  const html=model.body(doc);
  assert.equal(html.split('href="https://example.org/?a=1&#38;b=2"').length,3);
  assert.ok(html.includes('[S001]<a')&&html.includes('<th>出处</th>')&&!html.includes('javascript:'));
  try{
    global.Study=model;
    const files=new Map(await wordFiles(doc));
    assert.equal(files.get('word/document.xml').split('<w:hyperlink ').length,3);
    const rels=files.get('word/_rels/document.xml.rels');
    assert.equal(rels.split('Target="https://example.org/?a=1&amp;b=2"').length,3);
    assert.ok(!rels.includes('javascript:'));
    const localXML=new Map(await wordFiles(local)).get('word/document.xml');
    assert.match(localXML,/<w:hyperlink w:anchor="item2">/);
    assert.match(localXML,/<w:bookmarkStart w:id="2" w:name="item2"\/>/);
  }finally{if(prior===undefined)delete global.Study;else global.Study=prior;}
});

test('Word 保留署名、正文、重读、原生表格、图像和合法中文文件名',async()=>{
  const {archive}=await import('./archive.mjs');
  const {wordFiles}=await import('./word-export.mjs');
  // The simple text path doesn't rely on browser DOM parsing.
  const prior=global.Study;
  try{
    global.Study=model;
    const doc=article({blocks:[{type:'p',text:'日光 & 湖面 <一>'},image,
      {type:'table',rows:[['甲','乙'],['一','二']]}],revisits:[{date:'2024-05-01',text:'又见湖面。'}]});
    const parts=new Map(await wordFiles(doc)),xml=parts.get('word/document.xml');
    for(const word of ['Coffee401','日光 &amp; 湖面 &lt;一&gt;','重读时','又见湖面。','<w:tbl>','<w:drawing>'])assert.ok(xml.includes(word),word);
    assert.equal(Buffer.from(parts.get('word/media/art1.png')).toString('base64'),image.raw.split(',')[1]);
    const docx=await archive(parts);
    const batch=await archive([['随笔/第一篇.docx',docx]]);
    const buf=Buffer.from(await batch.arrayBuffer());
    assert.equal(buf.readUInt32LE(0),0x04034b50);
    assert.equal(buf.readUInt16LE(6),0x0800);
    assert.equal(buf.readUInt32LE(buf.length-22),0x06054b50);
    assert.ok(buf.includes(Buffer.from('随笔/第一篇.docx')));
    await assert.rejects(archive([['../x',docx]]),/文件名/);
    await assert.rejects(archive([['x',docx],['x',docx]]),/文件名/);
  }finally{if(prior===undefined)delete global.Study;else global.Study=prior;}
});

test('PDF 与 Word 共用站主校验和版本检查，不向网页提供渲染器或任意文件转换',async t=>{
  const f=fixture(t);
  f.write('_essays/first.md',md('随笔'));
  const call=await f.start();
  const [{key,revision}]=catalog(f.dir);
  const pdf={base:head,format:'pdf',items:[{key,revision}]};
  assert.equal((await call('/essays/desk/pdf.cjs',{},{},'GET')).status,403);
  assert.equal((await call('export',pdf,{'X-Study':'expired'})).status,403);
  f.state.login='visitor';
  assert.equal((await call('export',pdf)).status,403);
  f.state.login='Coffee401';
  for(const args of [{format:'html'},{base:sha},{items:[{key,revision:'old'}]},
    {items:[{key:'../drafts/local.json',revision}]},{items:[],sourceText:'<p>自填</p>'}]){
    const r=await call('export',{...pdf,...args});
    assert.equal(r.status,400);
    assert.deepEqual(Object.keys(r.body),['error']);
  }
  assert.equal((await call('export',{...pdf,format:'docx'})).body[0].sourceText,md('随笔'));
  assert.deepEqual(f.commits,[]);
});

test('同名文章在 Word 和 PDF 文集中使用相同的安全文件名，随笔、他山各自成册',async()=>{
  const {documentNames}=await import('./archive.mjs');
  for(const ext of ['docx','pdf']){
    const entries=['A/B','A/B','a/b'].map(title=>({section:'essays',title}));
    entries.push({section:'tashan',title:'A/B'});
    assert.deepEqual(documentNames(entries,ext),['随笔/A－B','随笔/A－B（2）','随笔/a－b（3）','他山/A－B'].map(s=>s+'.'+ext));
    assert.deepEqual(documentNames([{section:'essays',title:'CON'}],ext),['《CON》.'+ext]);
  }
});
