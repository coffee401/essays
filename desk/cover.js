(()=>{
  const plate=document.querySelector('.plate'),scene=plate.querySelector('.scene');
  window.addEventListener('message',e=>{
    if(e.source!==window.parent || e.origin!==location.origin || e.data?.type!=='cover')return;
    const card=Volume.resolve(e.data);
    document.documentElement.dataset.theme=e.data.night?'night':'day';
    plate.style.setProperty('--tint',card.ink);
    plate.dataset.surface=card.style;
    scene.replaceChildren(Volume.layer(card));
    plate.querySelector('.copy').replaceChildren(Volume.slide(card));
  });
})();
