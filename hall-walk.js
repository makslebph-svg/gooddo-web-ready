(() => {
  const demo = document.getElementById('demo');
  const deck = document.getElementById('deck');
  const hint = document.getElementById('hint');
  const caption = document.getElementById('walk-instruction');
  const shortcut = document.getElementById('walk-to-art');
  let previousAvailable, displayedHall = -1;

  // Background imagery comes from the route video. Mount cards only on arrival.
  window.updateHallWalk = (hallIndex, available) => {
    if (previousAvailable === available && (!available || hallIndex === displayedHall)) return;
    if (available && hallIndex !== displayedHall) {
      const hall = window.GOODDO_HALLS[hallIndex];
      caption.textContent = hall.caption;
      demo.dataset.hallIndex = String(hallIndex);
      window.leavePortfolio?.();
      window.setPortfolioHall(hallIndex);
      displayedHall = hallIndex;
      demo.dataset.hall = hall.id;
      demo.setAttribute('aria-label', hall.title);
      document.querySelector('.gallery-kicker').textContent = 'GOODDO / КЕЙСЫ';
      document.getElementById('deck-heading').textContent = hall.title;
    }
    if (previousAvailable && !available) window.leavePortfolio?.();
    previousAvailable = available;
    demo.classList.toggle('show-cases', available);
    deck.style.opacity = available ? 1 : 0;
    deck.inert = !available;
    hint.style.opacity = available ? 1 : 0;
    hint.setAttribute('aria-hidden', String(!available));
    shortcut.hidden = available;
  };
})();

