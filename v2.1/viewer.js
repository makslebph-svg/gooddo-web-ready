(() => {
  const dialog = document.createElement('dialog');
  dialog.id = 'work-viewer';
  dialog.setAttribute('aria-labelledby', 'wv-title');
  const icon = path => '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="' + path + '"/></svg>';
  const btn = (action, name, path) => '<button type="button" data-wv="'+action+'" aria-label="'+name+'" title="'+name+'">'+icon(path)+'</button>';
  const play = 'M6 4v16l13-8Z';
  const soundHigh = 'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12';
  const soundLow = 'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6';
  const soundMute = 'M3 9h4l5-4v14l-5-4H3z M16 9l6 6M16 15l6-6';

  dialog.innerHTML = `
    <div class="wv-shell">
      <div class="wv-bar">
        <span class="wv-category"></span>
        <span class="wv-bar-hint">Просмотр экспоната</span>
        ${btn('close','Закрыть','M5 5l14 14M5 19 19 5')}
      </div>
      <div class="wv-layout">
        <div class="wv-cinema">
          <div class="wv-frame">
            <div class="wv-stage">
              <video playsinline preload="none"></video>
              ${btn('resume','Воспроизвести', play)}
              <span role="status" class="wv-notice"></span>
            </div>
          </div>
          <div class="wv-controls">
            ${btn('toggle','Воспроизвести',play)}
            <input class="wv-seek" type="range" min="0" max="1" step="0.01" value="0" aria-label="Перемотка видео">
            <span class="wv-time"></span>
            <div class="wv-vol-wrap">
              ${btn('sound','Выключить звук',soundHigh)}
              <input class="wv-vol" type="range" min="0" max="1" step="0.02" value="0.65" aria-label="Громкость">
            </div>
            ${btn('expand','Во весь экран','M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5')}
          </div>
        </div>
        <aside class="wv-placard" aria-label="Описание работы">
          <div class="wv-placard-inner">
            <div class="wv-placard-top">
              <span class="wv-count"></span>
              <span class="wv-status"><i></i><span>В коллекции GoodDo</span></span>
            </div>
            <h2 id="wv-title" aria-live="polite"></h2>
            <dl class="wv-specs">
              <div><dt>Зал</dt><dd class="wv-spec-cat"></dd></div>
              <div><dt>Формат</dt><dd class="wv-spec-fmt"></dd></div>
              <div><dt>Хронометраж</dt><dd class="wv-spec-dur"></dd></div>
            </dl>
            <div class="wv-story"></div>
            <a class="wv-cta" href="#contacts">Рассчитать похожий проект ${icon('M5 19 19 5M5 5h14v14')}</a>
            <div class="wv-placard-nav">
              <button type="button" data-wv="prev" class="wv-step">${icon('M21 12H3m7-7-7 7 7 7')}<span>Предыдущая</span></button>
              <button type="button" data-wv="next" class="wv-step"><span>Следующая</span>${icon('M3 12h18m-7-7 7 7-7 7')}</button>
            </div>
          </div>
        </aside>
      </div>
    </div>`;
  document.body.append(dialog);

  const $ = selector => dialog.querySelector(selector);
  const control = name => $('[data-wv="'+name+'"]');
  const video = $('video'), seek = $('.wv-seek'), vol = $('.wv-vol'), status = $('.wv-notice');
  const pad = n => String(n).padStart(2,'0');
  const stamp = t => Math.floor(t/60)+':'+pad(Math.floor(t%60));

  // Comfortable default volume (65%) persisted in localStorage
  let savedVol = 0.65;
  try {
    const v = parseFloat(localStorage.getItem('gooddo_vol'));
    if (Number.isFinite(v) && v >= 0 && v <= 1) savedVol = v;
  } catch {}
  let lastNonZeroVol = savedVol > 0 ? savedVol : 0.65;
  video.volume = savedVol;

  let current = -1, activeList = null, opener, item, focusContact = false, delay;

  function updateButton(name, label, path) {
    const button = control(name);
    if (!button) return;
    button.title = label;
    button.setAttribute('aria-label',label);
    button.innerHTML = icon(path);
  }

  function syncVolumeUI() {
    const effective = video.muted ? 0 : video.volume;
    vol.value = String(effective);
    vol.style.setProperty('--wv-vol', Math.round(effective * 100) + '%');
    vol.setAttribute('aria-valuetext', Math.round(effective * 100) + '%');
    if (video.muted || effective === 0) {
      updateButton('sound','Включить звук',soundMute);
    } else if (effective < 0.45) {
      updateButton('sound','Выключить звук',soundLow);
    } else {
      updateButton('sound','Выключить звук',soundHigh);
    }
  }

  function progress(){
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    seek.max = duration || 1;
    seek.disabled = !duration;
    seek.value = video.currentTime || 0;
    seek.style.setProperty('--wv-played', 100*seek.value/seek.max+'%');
    const times = stamp(video.currentTime||0)+' / '+(duration ? stamp(Math.round(duration)) : item.duration);
    seek.setAttribute('aria-valuetext',times);
    $('.wv-time').textContent = times;
  }

  function transport(){
    clearTimeout(delay);
    status.textContent = '';
    control('resume').hidden = !video.paused;
    if(video.paused) updateButton('toggle','Воспроизвести',play);
    else updateButton('toggle','Пауза','M8 4v16M16 4v16');
  }

  function start(){
    if(video.error) video.load();
    video.play().catch(error => {
      if(!dialog.open || error.name==='AbortError' || video.error) return;
      transport();
    });
  }

  function toggle(){ video.paused ? start() : video.pause(); }
  function close(){ dialog.close(); }

  function show(index, list){
    const work = index === -1 ? window.reel : window.works[index];
    if(!work) return;
    if(Array.isArray(list) && list.length) activeList = list;
    else if(index === -1) activeList = null;
    else if(!activeList || !activeList.includes(index)) activeList = window.works.map((_,i)=>i);

    if(!dialog.open){
      opener = document.activeElement;
      focusContact = false;
      dialog.showModal();
      control('close').focus({preventScroll:true});
    }
    video.pause();
    current = index;
    item = work;
    const isReel = index === -1;
    dialog.classList.toggle('wv-reel', isReel);

    $('.wv-category').textContent = work.category;
    if (!isReel && activeList) {
      const pos = activeList.indexOf(index);
      $('.wv-count').textContent = 'ЭКСПОНАТ ' + pad(pos + 1) + ' / ' + pad(activeList.length);
      window.syncShelfToWork?.(index);
    } else {
      $('.wv-count').textContent = 'SHOWREEL';
    }
    $('.wv-placard-nav').hidden = isReel;
    $('#wv-title').textContent = work.title;
    $('.wv-spec-cat').textContent = work.category || '—';
    $('.wv-spec-fmt').textContent = work.format || 'Видеопродакшен';
    $('.wv-spec-dur').textContent = work.duration || '—';
    $('.wv-story').replaceChildren(...work.paragraphs.map(text => {
      const p = document.createElement('p');
      p.textContent = text;
      return p;
    }));
    video.setAttribute('aria-label', work.title);
    video.style.setProperty('--wv-aspect', work.aspectRatio);
    video.poster = work.poster;
    video.src = work.video;
    dialog.scrollTop = 0;
    syncVolumeUI();
    transport();
    progress();
    start();
  }

  function adjacent(step){
    if(current === -1 || !activeList || activeList.length < 2) return;
    const pos = activeList.indexOf(current);
    const nextPos = (pos + step + activeList.length) % activeList.length;
    show(activeList[nextPos], activeList);
  }

  control('close').onclick = close;
  dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
  control('prev').onclick = () => adjacent(-1);
  control('next').onclick = () => adjacent(1);
  control('sound').onclick = () => {
    if (video.muted || video.volume === 0) {
      video.muted = false;
      video.volume = lastNonZeroVol || 0.65;
    } else {
      lastNonZeroVol = video.volume;
      video.muted = true;
    }
    syncVolumeUI();
  };
  vol.oninput = () => {
    const v = parseFloat(vol.value);
    video.volume = v;
    video.muted = v === 0;
    if (v > 0) {
      lastNonZeroVol = v;
      try { localStorage.setItem('gooddo_vol', String(v)); } catch {}
    }
    syncVolumeUI();
  };

  control('resume').onclick = control('toggle').onclick = toggle;
  video.onclick = () => { if(!video.controls) toggle(); };
  $('.wv-cta').onclick = () => { focusContact = true; close(); };
  dialog.addEventListener('close', () => {
    if(dialog.open) return;
    clearTimeout(delay);
    video.pause();
    video.removeAttribute('poster');
    video.removeAttribute('src');
    video.load();
    if(!focusContact && opener?.isConnected) opener.focus({preventScroll:true});
  });
  dialog.addEventListener('keydown', event => {
    if(event.ctrlKey || event.altKey || event.metaKey) return;
    if(event.target === seek || event.target === vol || video.controls) return;
    if(event.key === 'ArrowRight' || event.key === 'ArrowLeft'){
      event.preventDefault();
      adjacent(event.key === 'ArrowRight' ? 1 : -1);
    } else if(event.code === 'Space' && !event.target.closest('button,a')){
      event.preventDefault();
      toggle();
    }
  });
  seek.oninput = () => { video.currentTime = +seek.value; progress(); };
  video.onvolumechange = syncVolumeUI;
  video.ondurationchange = video.ontimeupdate = progress;
  video.onplaying = video.onpause = video.onended = transport;
  video.onplay = () => {
    transport();
    if(video.readyState < 3) video.onwaiting();
  };
  video.onwaiting = () => {
    clearTimeout(delay);
    delay = setTimeout(() => { if(!video.paused && video.readyState < 3) status.textContent = 'Загрузка…'; }, 350);
  };
  video.onerror = () => {
    if(!dialog.open || !video.hasAttribute('src')) return;
    transport();
    status.textContent = 'Видео не загрузилось. Нажмите для повтора';
    control('resume').hidden = false;
  };
  control('expand').hidden = !(video.requestFullscreen || video.webkitEnterFullscreen);
  control('expand').onclick = async () => {
    try {
      video.controls = true;
      if(video.requestFullscreen) await video.requestFullscreen();
      else video.webkitEnterFullscreen();
    } catch {
      video.controls = false;
      status.textContent = 'Полный экран недоступен';
    }
  };
  video.addEventListener('fullscreenchange', () => { video.controls = document.fullscreenElement === video; });
  video.addEventListener('webkitendfullscreen', () => { video.controls = false; });

  syncVolumeUI();
  window.openWork = show;
})();
