(() => {
  const labels = {
    showreel: ['GoodDo', 'Showreel'],
    tenet: ['Презентация', 'TENET'],
    garden: ['Москва 2030', 'Киберсады'],
    't-bank-cipr-2026': ['ЦИПР 2026', 'Т-Банк'],
    visualization: ['Презентация', 'HONGQI HS3'],
    't-bankfuturism': ['Финополис', 'Т-Банк'],
    volga: ['AI-ролик', 'VOLGA'],
    rostelecom: ['Интро', 'Ростелеком'],
    interrosmaster: ['Новый год', 'Интеррос'],
    't-sync': ['Конференция', 'T-Sync'],
    'sber-giga-cowork': ['Сбер', 'Giga Cowork'],
    exeed: ['Консерватория', 'EXEED'],
    luzhniki: ['Беговой маршрут', 'Лужники'],
    'chery-lifestyle': ['Один день', 'CHERY'],
    baon: ['Новая коллекция', 'BAON'],
    omoda: ['Имиджевый ролик', 'OMODA'],
    'big-jack': ['Бэкстейдж', 'Big Jack'],
    marathon: ['Сбер', 'Зелёный марафон'],
    jetourmary: ['Концерт', 'JETOUR'],
    gq: ['Бэкстейдж', 'GQ'],
    'sber-protech': ['Репортаж', 'Сбер ПроТех']
  };
  for (const video of document.querySelectorAll('.gd-screen > video,.single-cover > video')) {
    const layer = document.createElement('div');
    layer.className = 'cover-title';
    layer.setAttribute('aria-hidden','true');
    const kicker = document.createElement('span');
    const title = document.createElement('strong');
    layer.append(kicker,title);
    video.parentElement.append(layer);
    function update() {
      const id = video.poster.split('/').pop().split('.')[0];
      layer.hidden = !labels[id];
      if (layer.hidden) return;
      [kicker.textContent,title.textContent] = labels[id];
      layer.classList.toggle('long-title',title.textContent.length > 12);
    }
    update();
    if (video.id === 'project-video') {
      new MutationObserver(update).observe(video,{attributes:true,attributeFilter:['poster']});
    }
    if (video.parentElement.matches('.single-cover')) {
      const play = document.createElement('button');
      play.className = 'single-play';
      play.setAttribute('aria-label','Воспроизвести видео');
      video.controls = false;
      video.after(play);
      const restoreControls = () => {
        play.remove();
        layer.remove();
        video.controls = true;
      };
      play.onclick = () => video.play().catch(restoreControls);
      video.addEventListener('playing',restoreControls,{once:true});
    }
  }
})();

