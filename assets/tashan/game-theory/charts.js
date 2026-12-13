// Chinese versions of the nine figures, in the same order as the source.
(() => {
  'use strict';
  const ink='var(--ink)', tea='var(--accent)', red='var(--mark)', faint='var(--muted)';
  const rule='var(--rule)', wash='var(--wash)', blush='var(--blush)', page='var(--paper)';
  const line=(x,y,u,v,c=rule,w=1.2,d='')=>
    `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${c}" stroke-width="${w}"${d?' stroke-dasharray="'+d+'"':''}/>`;
  const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const box=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  const text=(x,y,s,z=20,c=ink,b=500,align='middle')=>
    `<text x="${x}" y="${y}" font-size="${z}" fill="${c}" font-weight="${b}" text-anchor="${align}">${s}</text>`;
  const num=(x,y,s,c=ink)=>text(x,y,s,26,c,600);
  const svg=(h,alt,body)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 ${h}" width="520" height="${h}" role="img" aria-label="${alt}" style="display:block;width:100%;height:auto;font-family:Georgia,var(--song,serif);font-variant-numeric:lining-nums tabular-nums">${body}</svg>`;

  // A selects a row, B a column. The payoffs are always in A, B order.
  function matrix(names,values,marked,alt){
    let body=box(7,6,506,56,wash)+box(7,62,130,154,wash);
    for(const i of marked)body+=box(137+188*(i%2),62+77*Math.floor(i/2),188,77,blush);
    for(const x of [7,137,325,513])body+=line(x,6,x,216);
    for(const y of [6,62,139,216])body+=line(7,y,513,y);
    body+=line(7,6,137,62)+text(40,49,'A',20,tea,600)+text(103,31,'B',20,tea,600);
    names.forEach((name,i)=>{
      body+=text(231+i*188,41,name,21,ink,600)+text(72,108+i*77,name,21,ink,600);
    });
    values.forEach((pair,i)=>{
      body+=num(231+188*(i%2),109+77*Math.floor(i/2),pair,marked.includes(i)?red:ink);
    });
    return svg(223,alt,body);
  }

  function repeated(){
    // Domain 0 ≤ δ ≤ 0.8, visual scale 0–18. Sample each curve every 0.0025.
    const X=d=>51+d*550, Y=v=>264-v*12;
    function curve(value,color){
      let path='';
      for(let i=0;i<=320;i++){
        const d=i/400;
        path+=(i?'L':'M')+X(d).toFixed(2)+' '+Y(value(d)).toFixed(2);
      }
      return `<path d="${path}" fill="none" stroke="${color}" stroke-width="3.6" stroke-linecap="round"/>`;
    }
    let body=text(9,26,'模型价值',18,faint,500,'start')
      +line(212,20,242,20,tea,3.5)+text(292,26,'持续合作',19,tea,600)
      +line(365,20,395,20,red,3.5)+text(445,26,'偏离一次',19,red,600);
    for(const v of [0,6,12,18])body+=line(X(0),Y(v),X(.8),Y(v))+text(39,Y(v)+6,v,18,faint,400,'end');
    for(const d of [0,.2,.5,.8])body+=text(X(d),289,d,d===.5?21:19,d===.5?tea:faint,d===.5?600:400);
    const x=X(.5),y=Y(6);
    body+=line(X(0),Y(0),X(0),Y(18))+line(x,Y(0),x,Y(18),faint,1.5,'5 6')
      +curve(d=>3/(1-d),tea)+curve(d=>5+d/(1-d),red)
      +line(x,y,x-31,y-34,faint,1.5)+text(x-39,y-33,'(0.5, 6)',24,ink,600,'end')
      +dot(x,y,7,page)+dot(x,y,4.6,ink)+text(270,321,'贴现因子 δ',19,faint);
    return svg(333,'贴现因子为 0.5 时，持续合作与偏离一次的价值同为 6。低于 0.5 时偏离更有利，高于 0.5 时合作更有利。',body);
  }

  function tree(){
    const branch=(x,y,u,v,c)=>line(x,y,u,v,c,2.2);
    const body=branch(29,121,219,40,faint)+branch(29,121,219,200,tea)
      +branch(219,200,403,123,faint)+branch(219,200,403,265,tea)
      +text(104,65,'不进入')+text(103,193,'进入',21,tea,600)
      +text(305,142,'对抗')+text(303,268,'容纳',21,tea,600)
      +dot(29,121,6,ink)+text(25,99,'A',22,ink,600)+dot(219,200,6,ink)+text(223,176,'B',22,ink,600)
      +line(219,40,403,40,rule,1.5,'4 5')
      +num(461,47,'(0, 3)')+num(461,130,'(−1, 0)')+num(461,272,'(2, 2)',tea);
    return svg(292,'A 不进入，A 和 B 分别得 0 和 3。A 进入后，若 B 对抗，双方分别得负 1 和 0，若 B 容纳，双方各得 2。',body);
  }

  function bars(alt,labels,values,step,target){
    const base=232,w=94;
    let body='';
    values.forEach((value,i)=>{
      const x=values.length===2?155+212*i:90+170*i;
      const height=step*value,y=base-height;
      const color=i===1?tea:ink;
      body+=box(x-w/2,y,w,height,color)+text(x,266,labels[i],20);
      body+=target && target[1]===100?num(x,base-23,value,page):num(x,y-11,value,color);
    });
    if(target){
      const y=base-target[1]*step;
      body+=line(13,y,507,y,page,4)+line(13,y,507,y,red,2,'7 5')
        +text(14,y-12,target[0]+' '+target[1],20,red,600,'start');
    }
    return svg(280,alt,body+line(12,base,508,base));
  }

  function bargaining(){
    const X=p=>13+p*4.94, a=X(60),b=X(85);
    let body=box(13,73,494,14,rule)+box(a,71,b-a,18,red);
    for(const n of [60,85])body+=line(X(n),53,X(n),107,ink,1.8)+num(X(n),39,n);
    body+=text(a-14,138,'卖方最低价')+text(b+14,138,'买方最高价');
    return svg(160,'卖方最低接受价为 60，买方最高出价为 85，可议价区间为 60 至 85。',body);
  }

  window.tashanChart=function(n){
    switch(Number(n)){
      case 1:return matrix(['合作','背叛'],['3, 3','0, 5','5, 0','1, 1'],[3],
        '囚徒困境中，双方合作各得 3，双方背叛各得 1。一方背叛、另一方合作时，背叛者得 5，合作者得 0。');
      case 2:return matrix(['猎鹿','安全'],['4, 4','0, 2','2, 0','2, 2'],[0,3],
        '双方猎鹿各得 4，双方选安全项目各得 2。选择不同时，猎鹿者得 0，选安全项目者得 2。');
      case 3:return repeated();
      case 4:return tree();
      case 5:return bars('信号奖励为 2。高技能者发出信号的成本为 1，低技能者为 3。',['高技能者','低技能者'],[1,3],60,['奖励',2]);
      case 6:return bars('公共品贡献的个人收益为 0.5，群体收益为 2，贡献成本为 1。',['个人收益','群体收益','成本'],[.5,2,1],90);
      case 7:return bargaining();
      case 8:return bars('标的物的共同价值为 100。A、B、C 分别出价 90、110、130，C 中标并多付 30。',['A 出价','B 出价','C 出价'],[90,110,130],1.55,['共同价值',100]);
      case 9:return matrix(['正面','反面'],['1, −1','−1, 1','−1, 1','1, −1'],[],
        '两枚硬币同为正面或同为反面时，A 得 1，B 得负 1。正反不同时，A 得负 1，B 得 1。');
      default:return '';
    }
  };
})();
