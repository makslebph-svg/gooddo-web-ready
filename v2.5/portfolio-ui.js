(() => {
  let activeHall = window.GOODDO_HALLS[0];
  let works = window.GOODDO_CASES[activeHall.collection];
  const demo = document.getElementById('demo');
  const deck = document.getElementById('deck');
  const cards = document.getElementById('project-cards');
  const count = document.getElementById('carousel-count');
  const progress = document.getElementById('carousel-progress');
  const dialog = document.getElementById('project');
  const media = document.getElementById('project-media');
  const player = document.getElementById('case-player');
  const video = document.getElementById('project-video');
  const playerStatus = document.getElementById('case-player-status');
  const close = document.getElementById('close');
  const status = document.getElementById('status');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let selected = 0, centered = 0, closing = false;
  let dragStart = null, suppressClickUntil = 0, lastWheelAt = 0;
  let flight;

  // Keep one continuous belt position, even if a drag interrupts an arrow click.
  // Recycle a tile only on the far side of the strip, never across its centre.
  let position = 0, frame = 0;
  function placeStrip(value) {
    position = value;
    const n = works.length;
    for (let i = 0; i < n; i++) {
      const slot = i - value - n * Math.round((i - value) / n);
      const style = cards.children[i].style;
      style.setProperty('--slot', slot);
      style.setProperty('--distance', Math.abs(slot));
    }
  }

  function settleStrip(animate, velocity = 0) {
    cancelAnimationFrame(frame);
    cards.classList.remove('is-settling');
    const from = position;
    const delta = centered - from - works.length * Math.round((centered - from) / works.length);
    if (!animate || reduced.matches || Math.abs(delta) < .001) {
      placeStrip(centered);
      return;
    }
    cards.classList.add('is-settling');
    const start = performance.now();
    const duration = Math.min(375, 190 + 165 * Math.abs(delta));
    // Critically damped response, preserving release speed without crossing the target.
    const speed = Math.min(7, Math.max(0, velocity * duration / delta));
    const spring = t => 1 - (1 + (7 - speed) * t) * Math.exp(-7 * t);
    const end = spring(1);
    function slide(now) {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      if (t === 1) {
        cards.classList.remove('is-settling');
        return placeStrip(centered);
      }
      placeStrip(from + delta * spring(t) / end);
      frame = requestAnimationFrame(slide);
    }
    frame = requestAnimationFrame(slide);
  }

  function showCarousel(animate = false, velocity = 0) {
    [...cards.children].forEach((button, index) => {
      const distance = (index - centered + works.length) % works.length;
      const offset = distance === 0 ? 0 : distance === 1 ? 1 : distance === works.length - 1 ? -1 : 'hidden';
      button.dataset.offset = String(offset);
      button.tabIndex = offset === 'hidden' ? -1 : 0;
      button.setAttribute('aria-hidden',String(offset === 'hidden'));
      button.setAttribute('aria-label', (offset === 0 ? 'Смотреть проект ' : 'Выбрать проект ') + works[index].name);
      button.setAttribute('aria-current', offset === 0 ? 'true' : 'false');
    });
    settleStrip(animate, velocity);
    count.textContent = `${String(centered + 1).padStart(2,'0')} / ${String(works.length).padStart(2,'0')}`;
    progress.style.transform = `scaleX(${(centered + 1) / works.length})`;
  }

  function selectCard(index, velocity = 0) {
    centered = index;
    showCarousel(true, velocity);
    history.replaceState({card: works[index].id}, '', '#cases/' + activeHall.id);
  }

  function rotate(direction, focus = false, velocity = 0) {
    if (dialog.open || deck.inert) return;
    selectCard((centered + direction + works.length) % works.length, velocity);
    if (focus) cards.children[centered].focus({preventScroll:true});
    status.textContent = 'Выбран проект ' + works[centered].name;
  }

  // Decode the destination during the flight. Reuse the actual image elements
  // on arrival instead of painting the room first and loading covers afterwards.
  const pendingCovers = new Map();
  window.preparePortfolioHall = index => {
    const hall = window.GOODDO_HALLS[index];
    pendingCovers.clear();
    for (const work of window.GOODDO_CASES[hall.collection]) {
      const {poster} = artworkFor(work);
      if (!poster) continue;
      const image = new Image();
      image.decoding = 'async';
      image.src = poster;
      image.decode?.().catch(() => {});
      pendingCovers.set(poster, image);
    }
  };

  function renderCards() {
  cards.replaceChildren();
  works.forEach((work, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'art';
    button.tabIndex = 0;
    const artwork = artworkFor(work);
    const image = artwork.poster ? pendingCovers.get(artwork.poster) || new Image() : document.createElement('span');
    if (artwork.poster) {
      if (!image.getAttribute('src')) image.src = artwork.poster;
      image.alt = '';
      image.decoding = 'async';
    } else {
      image.className = 'case-card-cover';
      image.setAttribute('aria-hidden', 'true');
    }
    const caption = document.createElement('span');
    caption.className = 'card-caption';
    const index = document.createElement('small');
    index.className = 'card-index';
    index.textContent = work.format;
    const title = document.createElement('span');
    title.className = 'card-title';
    title.textContent = work.name;
    const arrow = document.createElement('span');
    arrow.className = 'card-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.innerHTML = '<svg viewBox="0 0 20 20" focusable="false"><path d="M6 3.5 16 10 6 16.5Z"/></svg>';
    button.title = 'Открыть кейс ' + work.name;
    caption.append(index, title, arrow);
    button.append(image, caption);
    button.onclick = event => {
      if (event.detail && performance.now() < suppressClickUntil) return;
      if (i !== centered) { selectCard(i); return; }
      openProject(i);
    };
    cards.append(button);
  });
  pendingCovers.clear();
  showCarousel();
  }

  function artworkFor(work) {
    return window.GOODDO_CASE_MEDIA[work.id] || {};
  }

  function showVideoLink() {
    player.hidden = true;
    const artwork = artworkFor(works[selected]);
    document.getElementById('project-poster').hidden = !artwork.poster;
    document.getElementById('project-watch').hidden = false;
    media.classList.add('project-media-external');
  }

  video.addEventListener('error', () => {
    if (dialog.open && video.getAttribute('src')) showVideoLink();
  });

  function setProject(index) {
    selected = (index + works.length) % works.length;
    const work = works[selected];
    window.gooddoCasePlayer.stop();
    playerStatus.textContent = '';
    document.getElementById('project-title').textContent = work.name;
    document.getElementById('project-desc').textContent = work.paragraphs[0];
    const story = document.getElementById('project-story');
    story.replaceChildren(...work.paragraphs.slice(1).map(text => {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      return paragraph;
    }));
    document.getElementById('project-index').textContent = activeHall.title;
    document.getElementById('project-count').textContent = `${String(selected+1).padStart(2,'0')} / ${String(works.length).padStart(2,'0')}`;
    document.getElementById('project-source').dataset.project = work.name;
    [...cards.children].forEach((button,i) => button.classList.toggle('selected',i===selected));
    const artwork = artworkFor(work);
    const poster = document.getElementById('project-poster');
    const watch = document.getElementById('project-watch');
    player.style.setProperty('--case-ratio', artwork.aspectRatio ?? '');
    watch.href = work.source;
    watch.hidden = true;
    media.classList.remove('project-media-external');
    player.hidden = !artwork.video;
    poster.hidden = true;
    player.classList.remove('has-played');
    const cover = player.querySelector('.gd-reel-cover');
    if (cover) {
      cover.hidden = !artwork.poster;
      if (artwork.poster) cover.src = artwork.poster;
    }
    if (artwork.poster) {
      video.poster = artwork.poster;
      poster.src = artwork.poster;
      poster.alt = work.name;
    } else {
      video.removeAttribute('poster');
      poster.removeAttribute('src');
    }
    document.querySelector('.project-tag').textContent = work.format;
    if (artwork.video) {
      video.preload = 'metadata';
      video.src = artwork.video;
    } else {
      video.removeAttribute('src');
      showVideoLink();
    }
    video.load();
    status.textContent = 'Открыт проект ' + work.name;
  }

  function flightTransform(rect) {
    const destination = media.getBoundingClientRect();
    const x = rect.left + rect.width/2 - destination.left - destination.width/2;
    const y = rect.top + rect.height/2 - destination.top - destination.height/2;
    return `translate(${x}px,${y}px) scale(${rect.width/destination.width},${rect.height/destination.height})`;
  }

  function projectHash() {
    return '#cases/' + activeHall.id + '/' + works[selected].id;
  }
  function openProject(index, restoring = false) {
    if (deck.inert || closing || dialog.open) return;
    const from = cards.children[index].getBoundingClientRect();
    settleStrip(false);
    setProject(index);
    if (!restoring) {
      history.replaceState({card: works[selected].id}, '', '#cases/' + activeHall.id);
      history.pushState({fromCarousel: true}, '', projectHash());
    }
    dialog.classList.remove('closing');
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    dialog.scrollTop = 0;
    if (!reduced.matches) {
      flight?.cancel();
      flight = media.animate([{transform:flightTransform(from),opacity:.45},{transform:'none',opacity:1}],{duration:650,easing:'cubic-bezier(.2,.8,.2,1)'});
    }
    close.focus({preventScroll:true});

  }

  async function closeProject() {
    if (!dialog.open || closing) return;
    closing = true;
    dialog.classList.add('closing');
    window.gooddoCasePlayer.stop();
    const current = getComputedStyle(media);
    const startFrame = {transform:current.transform, opacity:current.opacity};
    flight?.cancel();
    if (!reduced.matches) {
      flight = media.animate([startFrame,{transform:flightTransform(cards.children[selected].getBoundingClientRect()),opacity:0}],{duration:380,easing:'cubic-bezier(.4,0,.7,1)',fill:'forwards'});
      await flight.finished.catch(() => {});
    }
    if (!closing) return;
    if (history.state?.fromCarousel) history.back();
    else {
      history.replaceState({card: works[selected].id}, '', '#cases/' + activeHall.id);
      dialog.close();
    }
  }

  window.restorePortfolio = (id, card) => {
    const index = works.findIndex(work => work.id === id);
    if (index >= 0) {
      centered = index;
      showCarousel();
      if (dialog.open) setProject(index);
      else openProject(index, true);
      return;
    }
    if (dialog.open) {
      closing = false;
      dialog.close();
      return;
    }
    const saved = works.findIndex(work => work.id === card);
    if (saved >= 0 && !deck.inert) {
      centered = saved;
      showCarousel();
    }
  };
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    window.gooddoCasePlayer.stop();
    flight?.cancel();
    closing = false;
    dialog.classList.remove('closing');
    document.body.style.overflow = '';
    if (deck.inert) return;
    selectCard(selected % works.length);
    cards.children[centered].focus({preventScroll:true});
    status.textContent = 'Вы вернулись к работам';
  });
  dialog.addEventListener('cancel', event => {event.preventDefault();closeProject();});
  close.onclick = closeProject;
  document.getElementById('carousel-prev').onclick = () => rotate(-1);
  document.getElementById('carousel-next').onclick = () => rotate(1);
  cards.addEventListener('wheel', event => {
    if (!event.target.closest('.art') || deck.inert || dialog.open) return;
    // Vertical wheel gestures advance the gallery; horizontal input selects a case.
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || Math.abs(event.deltaX) < 3) return;
    event.preventDefault();
    const now = performance.now();
    if (now - lastWheelAt < 420) return;
    lastWheelAt = now;
    rotate(event.deltaX > 0 ? 1 : -1);
  }, {passive:false});
  function finishCaseGesture(direction, velocity = 0) {
    suppressClickUntil = performance.now() + 400;
    if (direction) rotate(direction, false, velocity);
  }

  // The route's touch handler owns finger gestures so a vertical swipe can change halls.
  window.finishCaseGesture = finishCaseGesture;
  cards.addEventListener('touchstart', () => { suppressClickUntil = 0; }, {passive:true});
  function releaseDrag() {
    const drag = dragStart;
    if (!drag) return;
    dragStart = null;
    cards.classList.remove('is-dragging');
    if (drag.moving) settleStrip(true);
    if (drag.card.hasPointerCapture(drag.id)) drag.card.releasePointerCapture(drag.id);
  }
  cards.addEventListener('dragstart', event => event.preventDefault());
  cards.addEventListener('pointerdown', event => {
    const card = event.target.closest('.art');
    if (!card || event.pointerType === 'touch' || event.button !== 0 || !event.isPrimary || deck.inert || dialog.open) return;
    releaseDrag();
    suppressClickUntil = 0;
    card.setPointerCapture(event.pointerId);
    dragStart = {card, id:event.pointerId, x:event.clientX, y:event.clientY, width:card.offsetWidth, lastX:event.clientX, time:event.timeStamp, speed:0};
  });
  cards.addEventListener('pointermove', event => {
    const drag = dragStart;
    if (event.pointerId !== drag?.id) return;
    if (!(event.buttons & 1)) return releaseDrag();
    const dx = event.clientX - drag.x;
    if (!drag.moving && Math.abs(dx) < 5) return;
    if (!drag.moving) {
      cancelAnimationFrame(frame);
      drag.origin = position;
      drag.pitch = drag.card.getBoundingClientRect().width + parseFloat(getComputedStyle(cards).columnGap);
      drag.moving = true;
    }
    const dt = Math.max(4,event.timeStamp - drag.time);
    drag.speed = dt > 100 ? 0 : .35 * drag.speed + .65 * (drag.lastX - event.clientX) / (drag.pitch * dt);
    drag.lastX = event.clientX;
    drag.time = event.timeStamp;
    cards.classList.add('is-dragging');
    placeStrip(drag.origin - Math.max(-1, Math.min(1, dx / drag.pitch)));
  });
  cards.addEventListener('pointerup', event => {
    const drag = dragStart;
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    releaseDrag();
    if (drag.moving || Math.abs(dx) >= 5) {
      const commit = Math.abs(dx) >= Math.min(44, drag.width * .12) && Math.abs(dx) > Math.abs(dy);
      finishCaseGesture(commit ? (dx < 0 ? 1 : -1) : 0, event.timeStamp - drag.time < 85 ? drag.speed : 0);
    }
  });
  for (const type of ['pointercancel','lostpointercapture']) {
    cards.addEventListener(type, event => {
      if (event.pointerId === dragStart?.id) releaseDrag();
    });
  }
  window.addEventListener('blur', releaseDrag);
  cards.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    rotate(event.key === 'ArrowRight' ? 1 : -1, true);
  });
  function switchProject(direction) {
    if (closing) return;
    setProject(selected + direction);
    centered = selected;
    showCarousel();
    history.replaceState(history.state, '', projectHash());
    dialog.scrollTop = 0;

  }
  document.getElementById('prev').onclick = () => switchProject(-1);
  document.getElementById('next').onclick = () => switchProject(1);
  const previousCards = new Map();
  window.setPortfolioHall = index => {
    previousCards.set(activeHall.id, centered);
    activeHall = window.GOODDO_HALLS[index];
    works = window.GOODDO_CASES[activeHall.collection];
    centered = previousCards.get(activeHall.id) ?? 0;
    cards.setAttribute('aria-label', 'Карусель проектов — '+activeHall.title);
    renderCards();
  };
  window.leavePortfolio = () => {
    releaseDrag();
    cancelAnimationFrame(frame);
    cards.classList.remove('is-settling');
    if (cards.childElementCount) placeStrip(centered);
  };
})();
