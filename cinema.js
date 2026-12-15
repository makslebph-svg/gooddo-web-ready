(() => {
  const stage = document.querySelector('.stage');
  const room = document.querySelector('#team-room');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 760px), (pointer: coarse)');

  function layer(id, parent) {
    const canvas = document.createElement('canvas');
    canvas.id = id;
    canvas.className = 'cinema-layer';
    canvas.setAttribute('aria-hidden', 'true');
    parent.append(canvas);
    return canvas;
  }
  const dust = layer('sun-dust', stage);
  const trails = layer('speed-trails', stage);
  let water = layer('water-light', room);
  trails.hidden = true;
  const blur = trails.getContext('2d');
  const sample = document.createElement('canvas');
  const frame = sample.getContext('2d', {alpha:false});

  function dimensions(limit) {
    const factor = Math.min(1, limit / Math.max(stage.clientWidth, stage.clientHeight));
    const w = Math.round(stage.clientWidth * factor);
    const h = Math.round(stage.clientHeight * factor);
    return {width:w,height:h};
  }
  function fit(canvas, limit) {
    const {width:w,height:h} = dimensions(limit);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  // Distances are in camera space. Project the same motes in reverse on the way back.
  let particles = [];
  let routeTime = 0;
  let ambientStart = 0;
  let restingDrift = 0;
  let dustFrame = 0;
  let lastDraw = 0;
  const ctx = dust.getContext('2d');
  const palette = [
    [0,194,194,190], [7,216,211,203], [12,196,194,191],
    [17,186,193,200], [23,203,199,193], [31,211,204,193],
    [36,192,200,202], [48,187,199,202], [53,194,194,190]
  ];
  function prepareDust() {
    if (reduced.matches || !ctx) return;
    fit(dust, mobile.matches ? 900 : 1440);
    let seed = 58;
    function random() {
      seed = seed * 16807 % 2147483647;
      return seed / 2147483647;
    }
    const count = Math.min(1250,Math.round(dust.width*dust.height/1670)+50);
    particles = Array.from({length:count}, () => ({
      x: random()*2-1, y: random()*2-1, depth: random()*2.6,
      radius: .34 + random()**2*.75, phase: random()*6.283
    }));
    wakeDust();
  }
  function wakeDust() {
    if (reduced.matches || !ctx || document.hidden) return;
    if (!dustFrame) {
      ambientStart = performance.now();
      dustFrame = requestAnimationFrame(renderDust);
    }
  }
  function move(time) {
    if (Math.abs(time-routeTime) < .0001) return;
    routeTime = time;
    wakeDust();
  }
  function renderDust(now) {
    dustFrame = 0;
    if (reduced.matches || document.hidden || document.fullscreenElement) return;
    const elapsed = Math.max(0,(now-ambientStart)/1000);
    // The projector already supplies the dust in its beams.
    if (lastScene?.kind === 'showreel' && !stage.parentElement.classList.contains('is-menu-flying')) {
      ctx.clearRect(0,0,dust.width,dust.height);
      return;
    }
    if (elapsed < 26) dustFrame = requestAnimationFrame(renderDust);
    const moving = document.body.classList.contains('route-flight') ||
      stage.parentElement.classList.contains('is-menu-flying');
    if (dustFrame && now-lastDraw < (moving ? 15 : 40)) return;
    lastDraw = now;
    const next = palette.findIndex(stop=>stop[0]>routeTime);
    const a = palette[next<0 ? palette.length-1 : Math.max(0,next-1)];
    const b = next<0 ? a : palette[next];
    const blend = (routeTime-a[0])/(b[0]-a[0] || 1);
    const color = a.slice(1).map((value,i)=>Math.round(value+(b[i+1]-value)*blend));
    const {width,height} = dust;
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle = 'rgb('+color.join(',')+')';
    const lift = .11*(Math.min(routeTime,4)-Math.max(0,routeTime-48));
    const drift = restingDrift + (1-Math.exp(-elapsed/16))*16;
    if (!dustFrame) restingDrift = drift;
    for (const point of particles) {
      const depth = (point.depth+13-routeTime*.19)%2.6;
      if (depth < .32) continue;
      const x = .5+(point.x+.013*Math.sin(point.phase+drift*.24))/depth;
      const y = .48+(point.y-lift+.21+.068*Math.cos(point.phase+drift*.072))/depth;
      if (x<0 || x>1 || y<0 || y>1) continue;
      const sun = .52+.48*Math.cos(9*x+4*y+routeTime*.24)**2;
      const fade = Math.min(1,(depth-.32)*3,(2.6-depth)*2);
      ctx.globalAlpha = fade*sun*(.55+.12*Math.cos(point.phase+drift*.4));
      ctx.beginPath();
      ctx.arc(x*width,y*height,Math.min(1.32,point.radius/Math.sqrt(depth)),0,Math.PI*2);
      ctx.fill();
    }
  }

  // Composite the current decoded frame at several shutter positions.
  let previousBlurFrame = -1;
  function streak(video, strength, vertical, crop) {
    if (!blur || !frame || reduced.matches || strength < .02 || video.readyState < 2) {
      trails.hidden = true;
      return;
    }
    const videoFrame = Math.floor(video.currentTime * window.GOODDO_MENU_FLIGHT.fps);
    if (!trails.hidden && previousBlurFrame === videoFrame) return;
    previousBlurFrame = videoFrame;
    fit(trails, mobile.matches ? 600 : 960);
    const {width, height} = trails;
    if (sample.width !== width || sample.height !== height) {
      sample.width = width;
      sample.height = height;
    }
    const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
    const w = video.videoWidth * scale;
    const h = video.videoHeight * scale;
    frame.drawImage(video, (width-w)*crop, (height-h)/2, w, h);
    const count = mobile.matches ? 5 : 7;
    const travel = strength * (mobile.matches ? .046 : .069);
    blur.clearRect(0, 0, width, height);
    for (let i = 0; i < count; i++) {
      const shift = travel * i / (count-1);
      const zoom = shift * (1 - .88 * vertical);
      const lift = shift * vertical * height * .42;
      blur.globalAlpha = 1 / (i+1);
      blur.drawImage(sample, -width*zoom*.5, -height*zoom*.47-lift,
                     width*(1+zoom), height*(1+zoom)+lift);
    }
    trails.style.opacity = String(.91 * strength);
    trails.hidden = false;
  }

  let drawWater, timer, current = '';
  let worker, generation = 0;
  let canTransfer = Boolean(window.Worker &&
    window.OffscreenCanvas && water.transferControlToOffscreen && window.isSecureContext);
  function animateWater(index) {
    const id = ++generation;
    clearTimeout(timer);
    worker?.postMessage({stop:true});
    water.classList.remove('shining','soft-light');
    if (index < 0 || reduced.matches || document.hidden || document.fullscreenElement) return;
    const image = room.querySelectorAll('.team-still')[index];
    const interval = mobile.matches ? 55 : 41;
    const size = dimensions(mobile.matches ? 680 : 1100);
    const crop = parseFloat(image.style.objectPosition || '50%')/100;
    function fallback() {
      canTransfer = false;
      worker?.terminate();
      worker = null;
      // A transferred surface cannot be reclaimed by the main thread.
      const fresh = water.cloneNode(false);
      water.replaceWith(fresh);
      water = fresh;
      drawWater = undefined;
      if (id === generation) start();
    }
    function start() {
      if (id !== generation || document.hidden || !image.naturalWidth) return;
      if (canTransfer && image.lightSource) {
        try {
          let canvas;
          if (!worker) {
            worker = new Worker('water-light.js?v=58.5');

            canvas = water.transferControlToOffscreen();
          }
          worker.onmessage = ({data}) => {
            if (data.id !== generation) return;
            if (data.error) fallback();
            else water.classList.add('shining');
          };
          worker.onerror = e => { e.preventDefault(); fallback(); };
          worker.postMessage({id,index,blob:image.lightSource,canvas,interval,crop,...size}, canvas ? [canvas] : []);
        } catch { fallback(); }
        return;
      }
      if (worker) { fallback(); return; }
      fit(water, mobile.matches ? 680 : 1100);
      const started = performance.now();
      function paint() {
        const elapsed = performance.now()-started;
        if (id !== generation || elapsed > 24000 || document.hidden) return;
        try {
          if (drawWater === undefined) drawWater = window.createWaterLight?.(water);
          if (!drawWater) { water.classList.add('soft-light','shining'); return; }
          drawWater(image,index,elapsed,crop);
          water.classList.add('shining');
          timer = setTimeout(paint, interval);
        } catch {
          water.classList.add('soft-light','shining');
        }
      }
      paint();
    }
    timer = setTimeout(() => {
      if (image.complete && image.naturalWidth) start();
      else image.addEventListener('load',start,{once:true});
    },150);
  }
  let lastScene;
  function scene(segment, moving) {
    lastScene = segment;
    const key = segment.kind + ':' + segment.teamIndex + ':' + moving;
    if (key === current) return;
    current = key;
    const host = segment.kind === 'team-hold' ? room : stage;
    if (dust.parentNode !== host) host.append(dust);
    wakeDust();
    animateWater(!moving && segment.kind === 'team-hold' ? segment.teamIndex : -1);
  }
  function refresh() {
    current = '';
    prepareDust();
    if (lastScene) scene(lastScene,document.body.classList.contains('route-flight'));
  }
  addEventListener('resize',refresh);
  document.addEventListener('visibilitychange',refresh);
  document.addEventListener('fullscreenchange', refresh);
  reduced.addEventListener('change',refresh);
  prepareDust();
  window.galleryCinema = {scene,move,streak,clear:()=>{trails.hidden=true;}};
})();
