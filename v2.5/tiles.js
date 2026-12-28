(() => {
  const strip = document.querySelector('#project-cards');
  if (!strip) return;
  const desktop = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  let active, film, timer, frame;
  function reset() {
    if (!active) return;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    active.classList.remove('screening');
    active.style.removeProperty('--pitch');
    active.style.removeProperty('--yaw');
    if (film) {
      film.pause();
      film.parentNode.remove();
      film.removeAttribute('src');
      film.load();
      film = null;
    }
    active = null;
  }
  function allowed(card) {
    return desktop.matches && !document.hidden && card?.isConnected && card.dataset.offset === '0'
      && !strip.matches('.is-dragging,.is-settling') && !card.closest('[inert]')
      && !document.querySelector('dialog[open]');
  }
  function preview(card) {
    const image = card.querySelector('img');
    if (!allowed(card) || !image || !card.matches(':hover')) return reset();
    const surface = document.createElement('span');
    surface.className = 'tile-film';
    surface.setAttribute('aria-hidden','true');
    const clip = document.createElement('video');
    film = clip;
    clip.muted = true;
    clip.playsInline = true;
    clip.disablePictureInPicture = true;
    surface.append(clip);
    image.after(surface);
    card.classList.add('screening');
    if (navigator.connection?.saveData) return;
    const id = new URL(image.src).pathname.split('/').pop().split('.')[0];
    clip.onloadedmetadata = () => clip.classList.toggle('portrait',clip.videoHeight > clip.videoWidth);
    clip.src = 'previews/' + id + '.mp4';
    const reveal = () => clip.classList.add('decoded');
    if (clip.requestVideoFrameCallback) clip.requestVideoFrameCallback(reveal);
    else clip.addEventListener('playing',reveal,{once:true});
    clip.play().catch(()=>clip.classList.remove('decoded'));
  }
  strip.addEventListener('pointermove', event => {
    const card = event.target.closest('.art');
    if (event.pointerType !== 'mouse' || event.buttons || !allowed(card)) return reset();
    if (card !== active) {
      reset();
      active = card;
      timer = setTimeout(()=>preview(card),220);
    }
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(()=>{
      const bounds = card.getBoundingClientRect();
      card.style.setProperty('--yaw', ((event.clientX-bounds.x)/bounds.width-.5)*5+'deg');
      card.style.setProperty('--pitch', (.5-(event.clientY-bounds.y)/bounds.height)*4+'deg');
    });
  });
  for (const type of ['pointerdown','pointerleave','pointercancel','wheel','keydown']) {
    strip.addEventListener(type,reset,{passive:true});
  }
  window.addEventListener('blur',reset);
  desktop.addEventListener('change',reset);
  document.addEventListener('visibilitychange',reset);
  new MutationObserver(()=>{if (active && !allowed(active)) reset()})
    .observe(strip,{attributes:true,attributeFilter:['class'],childList:true});
  new MutationObserver(reset).observe(document.querySelector('#deck'),{attributes:true,attributeFilter:['inert']});
})();
