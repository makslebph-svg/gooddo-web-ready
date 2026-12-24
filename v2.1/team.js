(() => {
  const section = document.getElementById('team');
  if (!section) return;
  const people = [
    ['Рамиль Арифуллов', 'CEO, генеральный продюсер'],
    ['Сергей Гарник', 'Главный по съёмкам'],
    ['Валерия Свиридова', 'Менеджер проектов'],
    ['Максим Лебедев', 'ИИ-специалист, продюсер по графике и анимации']
  ];
  section.setAttribute('aria-labelledby','cast-heading');
  section.innerHTML = `
    <div class="cast-scene">
      <div class="cast-room" aria-hidden="true"></div>
      <div class="cast-head">
        <h2 id="cast-heading">Наша команда</h2>
        <span class="cast-hint">Нажмите на участника, чтобы познакомиться</span>
      </div>
      <div class="cast-stage" role="group" aria-label="Участники команды">
        ${people.map(([name,role],i)=>`
        <button type="button" class="cast-actor" aria-label="${name}, ${role}" aria-pressed="false" style="--matte:url('../v2.0/assets/people/${i}.svg')">
          <span class="cast-light" aria-hidden="true"></span>
          <span class="cast-figure"><img loading="lazy" decoding="async" draggable="false" src="../v2.0/assets/people/${i}.webp" alt=""></span>
        </button>`).join('')}
      </div>
      <div class="cast-footer">
        <div class="cast-label">
          <button type="button" aria-label="Предыдущий участник" class="cast-prev"><svg viewBox="0 0 36 16" aria-hidden="true"><path d="M35 8H2L9 1M2 8l7 7"/></svg></button>
          <div class="cast-text" aria-live="polite" aria-atomic="true"></div>
          <button type="button" aria-label="Следующий участник" class="cast-next"><svg viewBox="0 0 36 16" aria-hidden="true"><path d="M1 8H34L27 1M34 8l-7 7"/></svg></button>
        </div>
        <div class="cast-dots" role="tablist" aria-label="Выбор участника">
          ${people.map(([name],i)=>`<button type="button" role="tab" aria-selected="false" aria-label="${name}">${name.split(' ')[0]}</button>`).join('')}
        </div>
      </div>
    </div>`;

  const stage = section.querySelector('.cast-stage');
  const actors = [...stage.children];
  const dots = [...section.querySelectorAll('.cast-dots button')];
  const caption = section.querySelector('.cast-text');
  let active = -1;

  function select(i){
    if (active === i) return;
    active = i;
    actors.forEach((button,n) => button.setAttribute('aria-pressed', String(n === i)));
    dots.forEach((dot,n) => dot.setAttribute('aria-selected', String(n === i)));
    stage.style.setProperty('--pan', (1.5 - i) * 25 + '%');
    caption.innerHTML = '<strong>' + people[i][0] + '</strong><span>' + people[i][1] + '</span>';
  }

  actors.forEach((button,i) => {
    button.addEventListener('click', () => select(i));
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) select(i); });
  });
  dots.forEach((dot,i) => {
    dot.addEventListener('click', () => select(i));
  });

  section.querySelector('.cast-prev').addEventListener('click', () => select((active + 3) % 4));
  section.querySelector('.cast-next').addEventListener('click', () => select((active + 1) % 4));

  // Horizontal swipe on touch devices
  let touchX = 0;
  stage.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, {passive:true});
  stage.addEventListener('touchend', e => {
    const dx = touchX - e.changedTouches[0].clientX;
    if (Math.abs(dx) > 45) select((active + (dx > 0 ? 1 : 3)) % 4);
  }, {passive:true});

  section.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const i = (active + (event.key === 'ArrowLeft' ? 3 : 1)) % 4;
    select(i);
    if (stage.contains(event.target)) actors[i].focus({preventScroll:true});
  });

  select(0);
})();
