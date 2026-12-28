(() => {
  const nav = document.querySelector('#chapters');
  let pending;
  function position(){
    pending = 0;
    const current = nav.querySelector('[aria-current="step"]');
    if (!current || !nav.clientWidth) return;
    nav.style.setProperty('--cue-x', current.offsetLeft + 'px');
    nav.style.setProperty('--cue-width', current.offsetWidth + 'px');
  }
  function update(){if (!pending) pending = requestAnimationFrame(position)}
  new MutationObserver(update).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});
  new ResizeObserver(update).observe(nav);
  document.fonts.ready.then(update);
  update();
})();
