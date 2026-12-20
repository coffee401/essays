// Shared by the home page and the writing desk. No remote service or generated artwork at publication time.
(function(root){
  'use strict';
  const base=typeof document==='undefined'?'':new URL('.',document.currentScript.src).href;
  // These 15 paintings are bound to their own essays, never used as interchangeable stock.
  const originals={
    "sunny-seat":{"scene":"lakeside","sheet":"lakeside","top":0.0,"bottom":1.0,"ink":"#aa4c28","alt":"湖水和一张等人落座的长椅","first":"等天晴，","second":"公园的草坪上就长满了人。"},
    "before-forgetting":{"scene":"noodles","sheet":"folios/friends","top":0.0038,"bottom":0.32953,"ink":"#a1411b","alt":"老街小店的窗台上摆着两碗辣子鸡面","first":"偶尔我等他，","second":"时常他等我。"},
    "march":{"scene":"blossoms","sheet":"folios/friends","top":0.33713,"bottom":0.66287,"ink":"#a14359","alt":"春日湖边，一只黑猫坐在落花里","first":"春的热烈，","second":"从来都不止在枝头。"},
    "nantong-2":{"scene":"shower","sheet":"folios/friends","top":0.67047,"bottom":0.9962,"ink":"#316969","alt":"大雨里，两个人骑着电动车沿河而行","first":"下架之后，","second":"味道就停留在那个夏天。"},
    "fare":{"scene":"road","sheet":"folios/light","top":0.0038,"bottom":0.32953,"ink":"#9d421e","alt":"夕阳、田野和后视镜中的归途","first":"我们的对话就这样嵌在","second":"时高时低的音乐里。"},
    "t":{"scene":"meteor","sheet":"folios/light","top":0.33713,"bottom":0.66287,"ink":"#405b82","alt":"深夜，窗外的新月与桌前的孤灯","first":"无喜无悲，","second":"他眼里微微泛着光。"},
    "left-ear":{"scene":"echo","sheet":"folios/light","top":0.67047,"bottom":0.9962,"ink":"#33635d","alt":"镜子前，阳光照着仅剩的一只耳机","first":"世界以单声道的模式，","second":"一半喧嚣，一半寂静。"},
    "ai-1":{"scene":"library","sheet":"folios/inquiry","top":0.0038,"bottom":0.32953,"ink":"#974920","alt":"斜照的日光中，放大镜下摊着一页书","first":"写，很快。","second":"查，很慢。"},
    "ai-2":{"scene":"microscope","sheet":"folios/inquiry","top":0.33713,"bottom":0.66287,"ink":"#236575","alt":"夜里的实验室，显微镜下亮着一点光","first":"错误可不可逆，","second":"代价能不能承受。"},
    "values":{"scene":"compass","sheet":"folios/inquiry","top":0.67047,"bottom":0.9962,"ink":"#925223","alt":"山间的小路，摊开的地图和铜指南针","first":"价值观永远在进行时态，","second":"目标可以看成是完成时态。"},
    "walden-1":{"scene":"cabin","sheet":"folios/pond","top":0.0038,"bottom":0.32953,"ink":"#99482a","alt":"秋林中的木屋和从烟囱升起的炊烟","first":"《瓦尔登湖》对于我来说是","second":"一件尺寸合适的精神外套。"},
    "walden-2":{"scene":"ripples","sheet":"folios/pond","top":0.33713,"bottom":0.66287,"ink":"#426462","alt":"晨雾里，一只木船泊在静静的湖心","first":"在物质丰裕的社会，","second":"精神自由的边界在哪里？"},
    "nantong-1":{"scene":"lanterns","sheet":"folios/pond","top":0.67047,"bottom":0.9962,"ink":"#8b4332","alt":"灯火映在濠河的水面，石桥横跨两岸","first":"人生剧本早就暗中写好，","second":"所以，我一定会到南通。"},
    "run":{"scene":"track","sheet":"folios/steps","top":0.0038,"bottom":0.4962,"ink":"#a03d22","alt":"朝霞洒满红色跑道，一个人迎着光跑","first":"你需要勇气，迈出第一只脚，","second":"完成比完美重要。"},
    "hair":{"scene":"barber","sheet":"folios/steps","top":0.5038,"bottom":0.9962,"ink":"#915235","alt":"百叶窗边的理发椅和一面圆镜子","first":"留鬓角，微微修理就可以，","second":"或者，这次染茶棕色。"}
  };
  const art=[
    ['lake','湖畔','芦苇，远帆与水光','#306867'],
    ['window','窗前','落在窗帘和书页上的日光','#925323'],
    ['road','归途','晚照与归途中的巷口','#a44c25'],
    ['train','远行','驶过田野的一列火车','#366361'],
    ['friends','故人','树荫下同行的两个人','#6b5b29'],
    ['rain','雨天','水巷的桥与伞','#446479'],
    ['flowers','花事','海棠枝头的燕子','#984550'],
    ['lamp','夜读','灯下的书与窗外的月亮','#775543'],
    ['field','旷野','风中的草木和一棵树','#556a41'],
    ['desk','书桌','纸笔与一杯咖啡','#955232'],
    ['city','城市','轨道远处的城市','#465e73'],
    ['stars','微光','夜色里的星光和窗灯','#495c83']
  ].map(([id,name,alt,ink])=>({id,name,alt,ink,src:base+'editions/'+id+'.webp'}));
  const byId=id=>art.find(a=>a.id===id);
  const first='sunny-seat';
  // Rotate only daylight watercolours by default. The desk can still explicitly
  // request any original, library painting, paper or photograph for an essay.
  const seasonal={spring:'march',summer:'nantong-2',autumn:'walden-1',winter:'walden-2'};
  const companion={
    'before-forgetting':'friends',march:'flowers','nantong-1':'train','nantong-2':'lake',
    'ai-1':'desk','ai-2':'window',hair:'window',t:'desk','left-ear':'window',
    run:'field',values:'field',fare:'road','walden-2':'lake','walden-1':'window'
  };
  const outdoors=new Set(['train','field','road','flowers']);
  const trim=(s,n)=>Array.from(s).length>n ? Array.from(s).slice(0,n-1).join('').replace(/[，。？！、；：\s]+$/,'')+'…':s;
  function lines(text){
    const raw=String(text||'').trim().replace(/[ \t]+/g,' ').replace(/\s*\n\s*/g,'\n');
    const parts=trim(raw,raw.includes('\n')?29:28).split('\n');
    const chars=Array.from(parts.join(''));
    if(parts.length===2&&parts.every(p=>Array.from(p).length<=16))return parts;
    if(chars.length<=9)return [chars.join(''),''];
    const mid=chars.length/2;
    let best=Infinity,split=Math.floor(mid);
    for(let i=Math.max(2,chars.length-15);i<=Math.min(15,chars.length-2);i++){
      let score=Math.abs(i-mid);
      if(/[，。！？、；：,:;!? ]/.test(chars[i-1]))score-=3;
      if(/^[，。？！、；：,.!?…」』）”》]/.test(chars[i])||/[《「『（“]/.test(chars[i-1]))score+=10;
      if(/[a-z0-9]/i.test(chars[i-1])&&/[a-z0-9]/i.test(chars[i]))score+=6;
      if(score<best){split=i;best=score;}
    }
    return [chars.slice(0,split).join('').trim(),chars.slice(split).join('').trim()];
  }
  function resolve(piece,override){
    const old=originals[piece.slug], fixed=piece.slug===first;
    const config=fixed?{style:'original'}:(override||piece.cover||{style:old?'original':'off'});
    const {style,scene,image}=config;
    const title=piece.title||'未题';
    const own=config.quote?.trim() || (old?old.first+'\n'+old.second:piece.description?.trim()) || title;
    const [a,b]=lines(own);
    const card={...piece,title,style,first:a,second:b,top:0,bottom:1,ink:'#9c4529'};
    if(style==='original'&&old)return {...card,...old,first:a,second:b,src:base+old.sheet+'.webp'};
    const motif=style==='art'&&byId(scene);
    if(motif)return {...card,...motif,scene:'ink-'+scene};
    if(style==='photo'&&typeof image==='string'&&(/^data:image\/(?:webp|png|avif|jpeg|gif);base64,/.test(image)||
       /^\/essays\/assets\/uploads\/essays\/[a-z0-9-]+\/[a-z0-9-]+\.(?:webp|png|avif|jpg|gif)$/.test(image))){
      return {...card,scene:'photo',alt:title+' · 作者选图',src:image};
    }
    return {...card,style:'paper',scene:'paper',alt:'素笺上的日影与飞鸟',src:''};
  }
  function choose(pieces,season,date=new Date()){
    const cover=pieces.find(p=>p.slug===first)||{slug:first,title:'晴天请这边坐'};
    const pool=pieces.filter(p=>p.slug!==first && (p.cover?p.cover.style!=='off':Object.hasOwn(originals,p.slug)));
    const day=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
    const used=new Set([first]),seen=new Set(['lakeside']);
    function pick(list,offset,original=false){
      const free=list.filter(p=>!used.has(p.slug));
      let card;
      for(let i=0;i<free.length;i++){
        const p=free[(offset+i)%free.length];
        const scene=!p.cover&&!original&&companion[p.slug];
        const candidate=resolve(p,scene?{style:'art',scene}:undefined);
        const key=candidate.style==='photo'?candidate.src:candidate.scene;
        // Prefer a different illustration when several essays share a motif.
        if(!card||!seen.has(key))card=candidate;
        if(!seen.has(key))break;
      }
      if(card){
        used.add(card.slug);
        seen.add(card.style==='photo'?card.src:card.scene);
      }
      return card;
    }
    const explicit=pool.filter(p=>p.cover);
    const classic=pool.filter(p=>!p.cover&&Object.hasOwn(originals,p.slug));
    const featured=explicit.filter(p=>p.cover.featured).sort((a,b)=>(b.cover.featuredAt||0)-(a.cover.featuredAt||0));
    const favorite=pick(featured,0);
    const selectedSeason=pick(explicit.filter(p=>p.cover.season===season),day);
    const next=pick(explicit,day);
    // An author's own spring flowers or summer lake take precedence over the
    // default artwork. Keep the same season but avoid showing that image twice.
    const springOriginal=season==='spring'&&seen.has('ink-flowers');
    const seasonSlug=season==='summer'&&seen.has('ink-lake')?'nantong-1':seasonal[season];
    const timely=selectedSeason
      ||pick(classic.filter(p=>p.slug===seasonSlug),0,springOriginal||season==='autumn'||season==='winter')
      ||pick(classic,day)||pick(pool,day);
    const chosen=favorite||pick(classic.filter(p=>p.slug==='before-forgetting'&&!seen.has('ink-friends')),0)
      ||pick(classic,day+1)||pick(pool,day+1);
    const previous=pick(classic.filter(p=>companion[p.slug]!=='lake'),day+2)||pick(pool,day+2);
    const daily=next||pick(classic.filter(p=>outdoors.has(companion[p.slug])),day+7)||pick(pool,day+7);
    return [resolve(cover),timely,chosen,previous,daily].filter(Boolean);
  }
  function picture(el,id){
    const motif=byId(id);
    if(!motif)return;
    const img=document.createElement('img');
    img.src=motif.src;img.alt=motif.alt;img.decoding='async';
    img.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:right center;display:block';
    el.replaceChildren(img);
  }
  function slide(card){
    const a=document.createElement(card.href?'a':'div');
    a.className='slide';
    if(card.href)a.href=card.href;
    a.dataset.article=card.slug;
    const s=document.createElement('span');
    const longest=Math.max(...[card.first,card.second].map(v=>Array.from(v).length));
    if(longest>12)s.classList.add('wide-line');
    if(longest>14)s.classList.add('fine-line');
    s.append(card.first,document.createElement('br'),card.second||'\u00a0');
    const c=document.createElement('cite');
    c.textContent='《'+card.title+'》';c.title=c.textContent;
    if(Array.from(card.title).length>15)c.classList.add('long-cite');
    a.append(s,c);return a;
  }
  function layer(card,loaded){
    const paint=document.createElement('div');
    paint.className='painting';paint.dataset.scene=card.scene;
    paint.dataset.style=card.style;
    if(card.style==='paper'){
      paint.innerHTML=paper;
    }else{
      const img=loaded?loaded.cloneNode():new Image();
      img.alt=card.alt;
      if(!loaded)img.src=card.src;
      if(card.style==='original'){
        img.style.height=100/(card.bottom-card.top)+'%';
        img.style.top=-card.top*100/(card.bottom-card.top)+'%';
      }
      paint.append(img);
    }
    return paint;
  }
  const paper=`<svg class="sun-paper" viewBox="0 0 1200 400" preserveAspectRatio="none" aria-hidden="true">
 <defs>
  <filter id="fibres" x="0%" y="0%" width="100%" height="100%"><feTurbulence baseFrequency=".48" numOctaves="3" seed="9" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
  <linearGradient id="dawn" x2="0%" y2="100%"><stop stop-color="#b84d2e"/><stop offset="1" stop-color="#de8660"/></linearGradient>
 </defs>
 <g class="paper-sun" transform="translate(845 150)">
  <circle r="33" fill="url(#dawn)"/><path d="M-32 4Q-12 3 31 4M-26 18L27 17M-24 21H22M-17 26H22M-8 32H13" fill="none" stroke="#fff5da" opacity=".37"/>
 </g>
 <g fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round">
  <path opacity=".43" d="M574 227l92-1 23 1 65-1m-47 8 32-1m139-6h71l19-1 104 .5m-67 10h69m-400 20 27-1 48 1m257-8 35 1h39"/>
  <path opacity=".28" d="M539 229h20m163-9h34m-44 23h121m69-8h72m-66 8h26m18 19h-63m-84 30 11-.5 13 .5m88-12h29m141-54h22"/>
 </g>
 <g class="sun-echo" fill="none" stroke="#c6714b" stroke-linecap="round" stroke-width="1.65">
  <path d="M802 226h63m-28 3h50m-57 4h29m-54 3h47m-20 5 25 1 14-1m-26 6h-20m42 3h-26m-6 6 17-.5m-9 5h6m11 8h-22m-1 7h9m16 8h-6m-12 11h6"/>
 </g>
 <g class="paper-swifts" fill="currentColor">
  <path d="M663 139q10-2 16 4 8-7 17-6-10 3-15 9l-5 4 1-5q-6-5-14-6"/>
  <path d="M706 123q7-1 11 3 5-6 13-6-7 3-11 8l-3 3v-3q-4-4-10-5"/>
  <path d="M656 150q5-1 8 2 5-5 9-4l-8 6-2 2v-3z"/>
 </g>
 <g transform="translate(1087 326) rotate(-3)" fill="#ab4d32"><path d="M0 1L22 0 23 22 1 23Z"/><path d="M4 5h4v12H4zM4 11h4m2-6h9m-8 3h7m-8 3h9M14 3v8m-3 8v-6h7v6h-2m-5-3h7" stroke="#fff0d6" stroke-width="1.1" fill="none" stroke-linecap="round"/></g>
 <text x="1073" y="343" text-anchor="end" fill="currentColor" font-family="Georgia,serif" font-size="18" font-style="italic" letter-spacing="1">Coffee401</text>
 <rect width="1200" height="400" opacity=".095" filter="url(#fibres)"/>
</svg>`;
  const api={art,originals,resolve,lines,choose,slide,layer,picture};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.Volume=api;
})(globalThis);
