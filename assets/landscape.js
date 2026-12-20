// The transparent foreground uses the same coordinates as each 3:1 print.
window.makeLandscape=function(canvas){
  'use strict';
  const ctx=canvas.getContext('2d'),{sin,cos,PI,pow,exp}=Math;
  const tau=2*PI;
  const frac=x=>x-Math.floor(x);
  const rand=i=>frac(sin(i*47.59+1.632)*43271.23);
  const loop=(n,f)=>{for(let i=0;i<n;i++)f(i,rand(i),rand(i+70),rand(i+145));};
  let mode='lakeside',frame,active=false,clock=0,prev=0,touches=[];
  function dimensions(){
    const rect=canvas.getBoundingClientRect();
    const d=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.max(1,Math.round(rect.width*d));
    canvas.height=Math.max(1,Math.round(rect.height*d));
    ctx.setTransform(canvas.width/1200,0,0,canvas.height/400,0,0);
    ctx.lineCap='round';
  }
  dimensions();
  if('ResizeObserver' in window)new ResizeObserver(dimensions).observe(canvas);
  else window.addEventListener('resize',dimensions);
  const path=(paint,width,alpha)=>{
    ctx.globalAlpha=Math.min(1,Math.max(0,alpha));
    if(width){ctx.strokeStyle=paint;ctx.lineWidth=width;ctx.stroke();}
    else {ctx.fillStyle=paint;ctx.fill();}
  };
  function oval(x,y,w,h,col,a=1,weight=0,rot=0){
    ctx.beginPath();ctx.ellipse(x,y,w,h,rot,0,tau);path(col,weight,a);
  }
  function stroke(x,y,xx,yy,col,a,w){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);path(col,w,a);
  }
  function glow(x,y,r,col,a){
    const light=ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,col);light.addColorStop(1,col+'00');
    ctx.globalAlpha=Math.min(1,Math.max(0,a));ctx.fillStyle=light;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function sparkle(x,y,r,a){
    glow(x,y,r*1.6,'#fff0ad',a*.75);
    stroke(x-r,y,x+r,y,'#fffad9',a,1.3);
    stroke(x,y-r*1.4,x,y+r*1.4,'#fffff2',a,1.2);
  }
  function water(x,y,w,h,t,col,n=60){
    loop(n,(i,u,v,b)=>{
      const pulse=pow(.5+.5*sin(t*(1+b*2)+i),3);
      const xx=x+u*w+sin(t+u*15)*9,yy=y+v*h+2*sin(i+t);
      stroke(xx,yy,xx+3+13*b,yy-.6,col,pulse*(.25+v*.62),.8+b);
    });
  }
  function rings(x,y,t,r=1){
    for(let k=0;k<3;k++){
      const p=t-k*.14;if(p<0||p>1)continue;
      oval(x,y,(3+58*p)*r,(2+12*p)*r,'#fffbd3',.74*(1-p),1.65-.6*p);
    }
  }
  function leaf(x,y,angle,depth,col,petal=false){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.scale(depth*(.35+.65*Math.abs(cos(angle*1.78))),depth);
    ctx.beginPath();ctx.moveTo(0,8);
    if(petal){ctx.bezierCurveTo(-4,6,-10,-8,-2,-6);ctx.lineTo(0,-4);ctx.bezierCurveTo(8,-13,8,2,0,8);}
    else{ctx.lineTo(-3,3);ctx.lineTo(-8,2);ctx.lineTo(-5,-1);ctx.lineTo(-6,-6);ctx.lineTo(-2,-4);ctx.lineTo(0,-10);ctx.lineTo(3,-4);ctx.lineTo(7,-5);ctx.lineTo(5,-1);ctx.lineTo(8,2);ctx.lineTo(3,3);ctx.closePath();}
    path(col,0,.93);stroke(0,7,0,-3,petal?'#eba9a5':'#795026',.43,.8);
    ctx.restore();
  }
  function drift(t,n,palette,left,right,petal=false,h=440){
    loop(n,(i,a,b,d)=>{
      const p=frac(d+t/(6+b*5)),angle=t*(.86+.5*b)+i;
      const x=left+a*(right-left)+37*sin(angle)-p*58;
      const y=-20+p*h+7*sin(2*angle);
      leaf(x,y,angle+sin(p*12)*.54,.48+b*.65,palette[i%palette.length],petal);
    });
  }
  function dust(t,x,y,w,h,n=36){
    loop(n,(i,a,b,d)=>{
      const xx=x+w*a+14*sin(i+t*.8),yy=y+frac(b-t*.038)*h;
      const opacity=(.4+.56*sin(t*1.72+i))*sin(PI*(yy-y)/h);
      oval(xx,yy,.8+1.4*d,.8+1.4*d,'#fff7bf',opacity);
    });
  }
  // A loose column of steam billows upward, widening as it cools.
  function steam(x,y,t,h,lean=0,scale=1){
    for(let j=0;j<3;j++){
      let prevX,prevY;
      const phase=t*1.65+j*2.6;
      for(let i=0;i<=28;i++){
        const a=i/28,cy=y-a*h,cx=x+scale*((j-1)*19+sin(phase-a*8)*(5+14*a)+8*sin(3*a-phase*.63))+a*lean;
        if(i){
          const strength=.5+.5*sin(phase-6*a);
          const opacity=(.12+strength*.2)*sin(PI*Math.pow(a,.7));
          const w=scale*(4+9*a);
          stroke(prevX,prevY,cx,cy,'#fff9e9',opacity*.45,w*2.6);
          stroke(prevX,prevY,cx,cy,'#fffef3',opacity,w);
        }
        prevX=cx;prevY=cy;
      }
    }
  }
  function shootingStar(t,x,y,len){
    if(t<0||t>1)return;
    x-=len*t;y+=len*.45*t;
    const grad=ctx.createLinearGradient(x,y,x+63,y-28);
    grad.addColorStop(0,'#fff6d0');grad.addColorStop(1,'#fff6d000');
    stroke(x,y,x+63,y-28,grad,sin(t*PI),1.85);
    sparkle(x,y,3,sin(t*PI));
  }
  function gleam(x,y,w,h,t){
    ctx.save();ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,tau);ctx.clip();
    const xx=x-w*2.2+frac(t)*w*4.4;
    for(let i=0;i<4;i++)stroke(xx-h*.43+i*8,y+h,xx+h*.43+i*8,y-h,'#fffee1',.12+i*.075,9);
    ctx.restore();
  }
  const maple=['#eeb132','#b57420','#db851c','#a05b1b'];
  const petals=['#ffefec','#f9acb8','#ffd4ce','#fde3e6'];
  const amber='#ffd585',gold='#fff4b2';
  const scenes={
    // The desk's reusable prints have their own lighting and motion.
    'ink-lake'(t){
      water(752,183,133,174,t,gold,82);
      rings(941,271,frac(t/3.5),.66);
    },
    'ink-window'(t){
      dust(t,513,24,361,282,42);
      glow(747,161,175,'#fff4c7',.13+.11*sin(t*.84));
    },
    'ink-road'(t){
      drift(t,8,maple,662,1216);
      glow(765,166,133,amber,.12+.1*sin(t));
    },
    'ink-train'(t){
      loop(15,(i,u,v,b)=>{
        const x=1160-600*frac(t*.14+u),y=332+67*v;
        stroke(x,y,x+23+21*b,y-4,'#ffefba',.6*sin(PI*(1160-x)/600),1.4);
      });
      dust(t,511,183,525,208,23);
    },
    'ink-friends'(t){
      dust(t,621,30,490,296,39);
      drift(t,6,['#ab9543','#a3ad51','#c3a749'],739,1203);
    },
    'ink-rain'(t){
      loop(121,(i,u,v,b)=>{
        const y=frac(t*(.68+.66*b)+v)*452-28,x=425+871*u-y*.22;
        stroke(x,y,x-2-b*2,y+9+b*11,'#effbff',.16+b*.5,.74+b*.55);
      });
      loop(9,(i,u,v,b)=>rings(521+665*u,325+74*v,frac(t*(.7+b)+u*14),.23+.18*v));
    },
    'ink-flowers'(t){drift(t,17,petals,552,1230,true);},
    'ink-lamp'(t){dust(t,819,73,320,219,19);glow(978,143,116,amber,.17+.067*sin(2.2*t));},
    'ink-field'(t){
      loop(19,(i,u,v,b)=>{
        const x=455+frac(u+t*.066)*775,y=224+v*160+19*sin(i+t*.8);
        oval(x,y,3+2*b,.94,'#fff5d5',.7*sin(PI*frac(u+t*.066)),0,-.42+.18*sin(i+t));
      });
    },
    'ink-desk'(t){steam(994,125,t,104,-25,.67);dust(t,548,15,277,309,24);},
    'ink-city'(t){glow(775,135,103,amber,.18+.12*sin(t*1.23));gleam(1061,243,114,42,t/5+.3);},
    'ink-stars'(t){
      loop(41,(i,u,v,b)=>sparkle(488+552*u,177*v,1+2.6*b,pow((1+sin(i+t*1.42))*.5,3)));
      shootingStar(frac((t+.12)/6)*4,963,35,153);
      glow(1082,326,51,amber,.17+.1*sin(t*1.9));
    },
    paper(){},
    photo(t){dust(t,530,6,670,386,18);},
    lakeside(t){
      water(615,203,121,77,t,gold);
      const season=document.documentElement.dataset.season;
      if(!season || season==='autumn')drift(t,9,maple,665,1190);
      glow(676,123,49,amber,.2+.07*sin(t));
    },
    noodles(t){
      steam(759,239,t,165,-23,1.12);steam(985,177,t+2.7,141,19,.92);
      dust(t,470,55,227,194,19);
    },
    blossoms(t){
      water(490,245,238,70,t,'#fffcf4',29);
      drift(t,30,petals,426,1210,true);
      rings(639,285,frac(t/3.4),.65);
    },
    shower(t){
      loop(185,(i,u,v,b)=>{
        const y=frac(t*(.72+.74*b)+v)*451-26,x=418+846*u-y*.29;
        stroke(x,y,x-3-4*b,y+10+14*b,'#e9fbff',.2+.4*b,.5+b*.98);
      });
      loop(11,(i,u,v,b)=>rings(417+748*u,340+60*v,frac(t*(.9+b)+u*14),.21+.24*v));
      glow(845,258,14,'#fc5e30',.65+.15*sin(t*3));
    },
    road(t){
      const pulse=pow(.5+.5*sin(t*1.4),2);
      glow(881,129,88,'#ffbd45',.18+.23*pulse);
      gleam(1030,248,68,50,t/5+.28);
      loop(28,(i,u,v,b)=>{
        const x=960-frac(t*(.63+v*.2)+u)*540;
        const y=355-(x-425)*.11+b*56;
        stroke(x,y,x-32*v-7,y+4*v,'#fff5ba',v*.58,1+u*1.5);
      });
    },
    meteor(t){
      loop(27,(i,u,v,b)=>{
        const x=562+346*u,y=14+135*v;
        if(x<833||y<80)sparkle(x,y,1+b*2.5,pow(.5+.5*sin(i+t*1.33),2));
      });
      shootingStar(frac((t+.12)/5.4)*4,751,21,154);
      glow(947,214,76,amber,.22+.07*sin(t*2));
    },
    echo(t){
      for(let i=0;i<3;i++){
        const p=frac(t/2.7+i/3);
        ctx.beginPath();ctx.arc(680,274,15+80*p,2.64,3.93);path('#fff5ce',2.5,1-p);
      }
      gleam(1035,53,96,90,t/6+.24);
      glow(810,213,6,'#9ae89d',.35+.3*sin(2*t));
    },
    library(t){
      dust(t,469,0,312,250,55);
      gleam(852,221,64,32,t/4.8+.28);
      sparkle(908,249,8,pow(.5+.5*sin(2*t),3));
    },
    microscope(t){
      glow(903,221,42,gold,.32+.28*sin(t*1.9));
      glow(903,292,34,'#ffd247',.45+.18*cos(t*1.9));
      loop(14,(i,u,v,b)=>{
        const p=frac(t*.52+u),x=(i%2?610:698)+(v-.5)*(i%2?49:35)+sin(6*p+i)*3;
        oval(x,297-p*32,1.5+b*1.8,1.7+b*1.8,'#e1ffbf',.8*sin(p*PI),1.1);
      });
      dust(t,810,40,271,171,19);
    },
    compass(t){
      const arc=t*.76;
      const x=987+116*cos(arc),y=234+79*sin(arc)-cos(arc)*19;
      sparkle(x,y,10,.67+.28*sin(t*2));
      glow(986,233,19,gold,.2+.15*sin(t*2));
      drift(t,6,['#cd571e','#f29a24'],863,1187);
    },
    cabin(t){
      steam(916,109,t,119,19,.65);
      glow(843,204,43,amber,.31+.11*sin(t*2));
      drift(t,8,['#d65b10','#ee8d0f','#ed6b24'],947,1203);
      water(785,295,112,65,t,amber,24);
    },
    ripples(t){
      rings(927,271,frac(t*.23+.24),1.56);
      rings(575,309,frac(t*.3+.74),1.25);
      water(350,192,249,120,t,'#ffffe8',47);
      loop(6,(i,u,v,b)=>oval(478+i*90+76*sin(.17*t+i),165+22*v,120+50*b,7+7*u,'#f2fff8',.038+.028*sin(.7*t+i)));
    },
    lanterns(t){
      for (const [x,y] of [[620,89],[614,124],[698,127],[698,151],[793,133]])glow(x,y,30,'#ff9e32',.4+.26*sin(t*2+x));
      for(const x of [623,699,796,920])water(x-16,291,28,121,t,amber,27);
      dust(t,479,94,316,184,18);
    },
    track(t){
      glow(805,148,66,'#ffd591',.29+.13*sin(t*1.4));
      loop(9,(i,u,v,b)=>{
        const p=frac(t*.26+i/9);
        const x=553+599*p-190*p*p,y=397-98*p;
        const intensity=pow(.5+.5*cos(4*p-t*2.3),2);
        stroke(x,y,x+15-11*p,y-2.9,'#fff7bd',intensity*(1-p),3);
      });
      drift(t,5,maple,950,1235);
    },
    barber(t){
      gleam(1018,50,91,104,t/5.8+.22);
      sparkle(1035,217,9,pow(.5+.5*sin(2.5*t),2));
      dust(t,443,48,487,277,47);
      glow(637,83,49,gold,.12+.09*cos(t*3));
    }
  };
  function respond({x,y,birth}){
    const age=clock-birth,p=age/1.75;
    if(mode==='paper'){
      for(let i=0;i<3;i++){const line=p-.12*i;if(line>0)oval(x,y,71*line,10*line,'#b77545',(1-line)*.68,.85);}return;
    }
    if(mode==='meteor'||mode==='ink-stars'){shootingStar(p,774,29,166);return;}
    if(mode==='noodles'){steam(774,235,clock*1.7,168,-53,1.22*sin(.24+2.66*p));return;}
    if(['lakeside','blossoms','cabin','compass','track','ink-flowers','ink-friends','ink-road','ink-field'].includes(mode)){
      const blossom=mode==='blossoms'||mode==='ink-flowers';
      loop(10,(i,u,v,b)=>{
        const dx=(u-.5)*204*p+19*sin(p*6.5+i)-19*sin(i);
        if(p<.72+b*.28)leaf(x+dx,y-170*p*v+282*p*p,i+6*p,(.85+.6*b)*(1-p*p), (blossom?petals:maple)[i%4],blossom);
      });
    }else if(['ripples','shower','lanterns','ink-lake','ink-rain'].includes(mode)){
      rings(x,y,p*1.4,1.8);
      rings(x+25,y+15,Math.max(0,p*1.4-.26),1.3);
    }else if(mode==='echo'){
      for(let i=0;i<4;i++){
        const r=p-.11*i;
        if(r>0)oval(x,y,r*106,r*106,'#fff7d8',1-r,2);
      }
    }else{
      loop(15,(i,u,v,b)=>{
        const a=u*tau,d=(50+68*v)*(1-pow(1-p,3));
        sparkle(x+d*cos(a),y+d*sin(a)-20*p,3+3*b,1-p);
      });
    }
  }
  function paint(ms){
    if(!active)return;
    frame=requestAnimationFrame(paint);
    if(ms-prev<31)return;
    clock+=Math.min(.065,(ms-prev)*.001);prev=ms;
    ctx.clearRect(0,0,1200,400);
    scenes[mode](clock);
    touches=touches.filter(t=>clock-t.birth<1.75);
    touches.forEach(respond);
  }
  return {
    set(key){
      mode=Object.hasOwn(scenes,key)?key:'lakeside';
      clock=0;touches=[];
      ctx.clearRect(0,0,1200,400);
    },
    resume(on){
      if(active===on)return;
      active=on;
      if(active){prev=performance.now();frame=requestAnimationFrame(paint);}
      else {cancelAnimationFrame(frame);ctx.clearRect(0,0,1200,400);}
    },
    tap(x,y){
      touches.push({x:x*1200,y:y*400,birth:clock});
      if(touches.length>3)touches.shift();
    }
  };
};
