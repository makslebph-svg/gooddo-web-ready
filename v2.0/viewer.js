(() => {
  const dialog = document.createElement('dialog');
  dialog.id = 'work-viewer';
  dialog.setAttribute('aria-labelledby', 'wv-title');
  const icon = path => '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' + path + '"/></svg>';
  const btn = (action, name, path) => '<button type="button" data-wv="'+action+'" aria-label="'+name+'" title="'+name+'">'+icon(path)+'</button>';
  const play = 'M6 4v16l13-8Z';
  const sound = 'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12';
  dialog.innerHTML = `
    <div class="wv-shell">
      <div class="wv-bar">
        <span class="wv-category"></span>
        <div class="wv-nav">
          ${btn('prev','Предыдущая работа','M21 12H3m7-7-7 7 7 7')}
          <span class="wv-count"></span>
          ${btn('next','Следующая работа','M3 12h18m-7-7 7 7-7 7')}
        </div>
        ${btn('close','Закрыть','M5 5l14 14M5 19 19 5')}
      </div>
      <div class="wv-layout">
        <div class="wv-cinema">
          <div class="wv-stage">
            <video playsinline preload="none"></video>
            ${btn('resume','Воспроизвести', play)}
            <span role="status" class="wv-notice"></span>
          </div>
          <div class="wv-controls">
            ${btn('toggle','Воспроизвести',play)}
            <input type="range" min="0" max="1" step="0.01" value="0" aria-label="Перемотка видео">
            <span class="wv-time"></span>
            ${btn('sound','Выключить звук',sound)}
            ${btn('expand','Во весь экран','M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5')}
          </div>
        </div>
        <div class="wv-info">
          <h2 id="wv-title" aria-live="polite"></h2>
          <div class="wv-story"></div>
          <a href="#contacts">Рассчитать проект ${icon('M5 19 19 5M5 5h14v14')}</a>
        </div>
      </div>
    </div>`;
  document.body.append(dialog);
  const $ = selector => dialog.querySelector(selector);
  const control = name => $('[data-wv="'+name+'"]');
  const video = $('video'), seek = $('input'), status = $('.wv-notice');
  const pad = n => String(n).padStart(2,'0');
  const stamp = t => Math.floor(t/60)+':'+pad(Math.floor(t%60));
  let current, opener, item, focusContact = false, delay;
  function updateButton(name, label, path) {
    const button = control(name);
    button.title = label;
    button.setAttribute('aria-label',label);
    button.innerHTML = icon(path);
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
  function close(){dialog.close();}
  function show(index){
    const work = index === -1 ? window.reel : window.works[index];
    if(!work) return;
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
    dialog.classList.toggle('wv-reel',isReel);
    $('.wv-category').textContent = work.category;
    $('.wv-count').textContent = pad(index+1)+' / '+pad(window.works.length);
    $('.wv-nav').hidden = isReel;
    $('#wv-title').textContent = work.title;
    $('.wv-story').replaceChildren(...work.paragraphs.map(text => {
      const p=document.createElement('p');
      p.textContent=text;
      return p;
    }));
    video.setAttribute('aria-label',work.title);
    video.style.setProperty('--wv-aspect',work.aspectRatio);
    video.poster = work.poster;
    video.src = work.video;
    dialog.scrollTop = 0;
    transport();
    progress();
    start();
  }
  function adjacent(step){
    if(current === -1) return;
    show((current+step+window.works.length)%window.works.length);
  }
  control('close').onclick = close;
  control('prev').onclick = () => adjacent(-1);
  control('next').onclick = () => adjacent(1);
  control('sound').onclick = () => { video.muted = !video.muted; };
  control('resume').onclick = control('toggle').onclick = toggle;
  video.onclick = () => {if(!video.controls) toggle();};
  $('a').onclick = () => { focusContact = true; close(); };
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
    if(event.target===seek || video.controls) return;
    if(event.key==='ArrowRight' || event.key==='ArrowLeft'){
      event.preventDefault();
      adjacent(event.key==='ArrowRight'?1:-1);
    }else if(event.code==='Space' && !event.target.closest('button,a')){
      event.preventDefault();
      toggle();
    }
  });
  seek.oninput = () => { video.currentTime = +seek.value; progress(); };
  video.onvolumechange = () => video.muted
    ? updateButton('sound','Включить звук','M3 9h4l5-4v14l-5-4H3z M16 9l6 6M16 15l6-6')
    : updateButton('sound','Выключить звук',sound);
  video.ondurationchange = video.ontimeupdate = progress;
  video.onplaying = video.onpause = video.onended = transport;
  video.onplay = () => {
    transport();
    if(video.readyState<3) video.onwaiting();
  };
  video.onwaiting = () => {
    clearTimeout(delay);
    delay = setTimeout(()=>{if(!video.paused && video.readyState<3) status.textContent='Загрузка…';},350);
  };
  video.onerror = () => {
    if(!dialog.open || !video.hasAttribute('src')) return;
    transport();
    status.textContent='Видео не загрузилось. Нажмите для повтора';
    control('resume').hidden=false;
  };
  control('expand').hidden = !(video.requestFullscreen || video.webkitEnterFullscreen);
  control('expand').onclick = async () => {
    try{
      video.controls=true;
      if(video.requestFullscreen) await video.requestFullscreen();
      else video.webkitEnterFullscreen();
    }catch{
      video.controls=false;
      status.textContent='Полный экран недоступен';
    }
  };
  video.addEventListener('fullscreenchange',()=>{video.controls=document.fullscreenElement===video;});
  video.addEventListener('webkitendfullscreen',()=>{video.controls=false;});
  window.openWork = show;
})();
