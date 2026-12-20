(()=>{
  const proof=window.frameElement?.proof;
  if(!proof)return;
  const {cards,at,night,season}=proof;
  const root=document.documentElement,box=document.querySelector('.vista');
  root.dataset.motion=matchMedia('(prefers-reduced-motion: reduce)').matches?'off':'on';
  root.dataset.theme=night?'night':'day';
  root.dataset.season=season;
  const scene=box.querySelector('.scene');
  scene.prepend(Volume.layer(cards[0]));
  window.Volume={...Volume,choose:()=>cards};
  const script=document.createElement('script');
  script.src='../assets/gallery.js';
  script.onload=()=>{
    const pick=i=>box.dispatchEvent(new CustomEvent('volume-select',{detail:i}));
    if(at>0)pick(at);
    addEventListener('message',e=>{
      if(e.origin!==location.origin||e.source!==parent||![1,-1].includes(e.data?.step))return;
      pick((Number(box.dataset.position)-1+e.data.step+cards.length)%cards.length);
    });
  };
  document.body.append(script);
})();
