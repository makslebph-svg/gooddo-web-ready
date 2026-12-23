(() => {
  const section = document.getElementById('team');
  if (!section) return;
  const people = [
    ['Рамиль Арифуллов', 'CEO, генеральный продюсер'],
    ['Сергей Гарник', 'Главный по съёмкам'],
    ['Валерия Свиридова', 'Менеджер проектов'],
    ['Максим Лебедев', 'ИИ-специалист, продюсер по графике и анимации']
  ];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  section.setAttribute('aria-labelledby','cast-heading');
  section.innerHTML = `
    <div class="cast-scene">
      <div class="cast-room" aria-hidden="true"></div>
      <h2 id="cast-heading">Наша команда</h2>
      <div class="cast-stage" role="group" aria-label="Участники команды">
        ${people.map(([name,role],i)=>`
        <button type="button" class="cast-actor" aria-label="${name}, ${role}" aria-pressed="false" style="--matte:url('assets/people/${i}.svg')">
          <span class="cast-light" aria-hidden="true"></span>
          <span class="cast-figure"><img loading="lazy" decoding="async" draggable="false" src="assets/people/${i}.webp" alt=""></span>
        </button>`).join('')}
      </div>
      <div class="cast-label">
        <button type="button" aria-label="Предыдущий участник" class="cast-prev"><svg viewBox="0 0 36 16" aria-hidden="true"><path d="M35 8H2L9 1M2 8l7 7"/></svg></button>
        <div class="cast-text" aria-live="polite" aria-atomic="true"></div>
        <button type="button" aria-label="Следующий участник" class="cast-next"><svg viewBox="0 0 36 16" aria-hidden="true"><path d="M1 8H34L27 1M34 8l-7 7"/></svg></button>
      </div>
    </div>`;
  const stage = section.querySelector('.cast-stage');
  const actors = [...stage.children], scene=section.firstElementChild;
  const caption=section.querySelector('.cast-text');
  let active=-1, frame=0;
  function select(i){
    if (active===i) return;
    active=i;
    actors.forEach((button,n)=>button.setAttribute('aria-pressed',String(n===i)));
    stage.style.setProperty('--pan', (1.5-i)*25+'%');
    caption.innerHTML='<strong>'+people[i][0]+'</strong><span>'+people[i][1]+'</span>';
  }
  function sync(){
    frame=0;
    if (motion.matches) return;
    const rect=section.getBoundingClientRect(), height=scene.offsetHeight;
    if (rect.bottom<0 || rect.top>height) return;
    const pct=Math.min(1,Math.max(0,-rect.top/Math.max(1,rect.height-height)));
    const depth=Math.max(0, Math.min(1,1-rect.top/height));
    scene.style.setProperty('--depth',depth);
    select(Math.min(3,Math.floor(pct*4)));
  }
  function choose(i){
    select(i);
    if (!motion.matches){
      const rect=section.getBoundingClientRect();
      const travel=rect.height-scene.offsetHeight;
      scrollTo({top:scrollY+rect.top+travel*(i+.5)/4,behavior:'instant'});
    }
  }
  actors.forEach((button,i)=>{
    button.addEventListener('click',()=>choose(i));
    button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))choose(i)});
  });
  section.querySelector('.cast-prev').addEventListener('click',()=>choose((active+3)%4));
  section.querySelector('.cast-next').addEventListener('click',()=>choose((active+1)%4));
  section.addEventListener('keydown',event=>{
    if (!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    const i=(active+(event.key==='ArrowLeft'?3:1))%4;
    choose(i);
    if (stage.contains(event.target))actors[i].focus({preventScroll:true});
  });
  const queue=()=>{if(!frame)frame=requestAnimationFrame(sync)};
  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',queue);
  motion.addEventListener('change',queue);
  select(0);
  sync();
})();
