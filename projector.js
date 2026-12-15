(() => {
  const scene = document.getElementById('glass-scene');
  const canvas = scene.querySelector('.projection');
  const video = scene.querySelector('video');
  const cover = scene.querySelector('.gd-reel-cover');
  const screen = scene.querySelector('.gd-screen');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sample = document.createElement('canvas');
  sample.width = 3;
  sample.height = 1;
  const reflection = sample.getContext('2d', {willReadFrequently:true});
  let ambientColors;
  let active = false, frame = 0, started = 0, last = 0, sampled = -1;
  let width, height, left, right, top, bottom, base, aperture;
  let seed = 97;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  const rays = Array.from({length: 48}, () => ({
    offset: random(), span: .01 + random() ** 2 * .22,
    phase: random()*Math.PI*2, rate: .18+random()*.36
  }));
  const motes = Array.from({length: 160}, () => ({
    x: random(), y: random(), speed: .015+random()*.038, size: .3+random()*.9
  }));
  // Use the same vector as the loader, including the two gold rings.
  let sparks;
  function sampleMark() {
    const points = [];
    for (const line of document.querySelectorAll('#loading svg > *')) {
      const length = line.getTotalLength();
      const gold = line.localName === 'circle';
      for (let i = 0; i < length; i += 1.55) {
        const a = line.getPointAtLength(i), b = line.getPointAtLength(i + .25);
        const scale = 1 / Math.max(.01, Math.hypot(b.x-a.x, b.y-a.y));
        for (let j = -4; j <= 4; j += 2) {
          points.push({
            x: a.x-71+(b.y-a.y)*scale*j, y: a.y-32-(b.x-a.x)*scale*j,
            gold, start: random()*.21, fromTop: random()<.5,
            drift: random()-.5, size: 1.45+.76*random()
          });
        }
      }
    }
    return points;
  }
  function assemble(t,span) {
    if (t >= 1.24 || t <= 0) return;
    sparks ??= sampleMark();
    const unit = Math.max(.8,span*.34/142);
    const release = ease((t-.81)/.43);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    for (const p of sparks) {
      const progress = ease((t-p.start)/.45);
      if (!progress) continue;
      const k = 1-progress;
      const x = width/2+p.x*unit*(1+release*1.8)+k*p.drift*span*.62;
      const y = height/2+p.y*unit*(1-release)+k*(p.fromTop ? -height*.5 : base-height*.5);
      const d = p.size*unit;
      ctx.globalAlpha = progress*(1-release);
      ctx.fillStyle = p.gold ? '#ffcc75' : '#fffaec';
      ctx.fillRect(x-d/2,y-d/2,d,d);
    }
    ctx.restore();
  }
  const floor = scene.querySelector('.floor-image');
  floor.width = 112;
  floor.height = 42;
  const mirror = floor.getContext('2d');
  // Read the decoded video only once, even when the reflection needs many strips.
  const thumbnail = document.createElement('canvas');
  thumbnail.width = floor.width;
  thumbnail.height = floor.height;
  const scaled = thumbnail.getContext('2d', {willReadFrequently:true});
  let sampledTime;
  function mirrorFrame(source) {
    if (!mirror) return;
    // Reflect the lower edge nearest the plinth, widening towards the camera.
    mirror.clearRect(0,0,floor.width,floor.height);
    const srcW = source.width;
    const srcH = source.height;
    const line = srcH/floor.height;
    for (let row=0; row<floor.height; row++) {
      const inset = 16*(1-row/floor.height);
      mirror.drawImage(source,0,srcH-(row+1)*line,srcW,line,inset,row,floor.width-2*inset,1);
    }
  }
  function fit() {
    const scale = Math.min(1, (scene.clientWidth < 760 ? 800 : 1200) / Math.max(scene.clientWidth,scene.clientHeight));
    width = canvas.width = Math.round(scene.clientWidth*scale);
    height = canvas.height = Math.round(scene.clientHeight*scale);
    const half = screen.offsetWidth*scale/2;
    left = width/2-half;
    right = width/2+half;
    top = height/2-screen.offsetHeight*scale/2;
    bottom = height-top;
    const filmWidth = Math.max(width,height*16/9);
    base = Math.min(height*.97,height*.5+filmWidth*.131);
    floor.style.top = (base/height*100 + 4.5) + "%";
    aperture = width*.5-filmWidth*.0135;
  }
  const ease = p => {
    const x = Math.min(1,Math.max(0,p));
    return x*x*(3-2*x);
  };
  function halo(x,y,w,h,color) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(w,h);
    const glow = ctx.createRadialGradient(0,0,0,0,0,1);
    glow.addColorStop(0,color);
    glow.addColorStop(1,'rgba(255,213,155,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  function shafts(upper,t,arrival) {
    const span = right-left;
    const sourceX = upper ? width*.5 : aperture;
    const sourceY = upper ? -height*.08 : base;
    const mouth = upper ? span*.23 : Math.min(span*.33,width*.123);
    // As the panel opens, draw both cones into its interior. Each ray
    // stays inside the cone even at its widest point in the animation.
    const open = ease((t-.85)/.57);
    const overlap = (bottom-top)*(.5 - open*(upper ? .31 : .38));
    const endY = upper ? top+overlap : bottom-overlap;
    const edge = span*(.42+.55*open);
    const depth = endY-sourceY;
    const beam = ctx.createLinearGradient(0,sourceY,0,endY);
    beam.addColorStop(0,upper ? '#fff3d1' : '#ffdb95');
    beam.addColorStop(.68,upper ? '#ffe4be99' : '#fff4df99');
    beam.addColorStop(.88,upper ? '#ffedcd52' : '#e2f6ff60');
    beam.addColorStop(1,'#ffedcd00');
    ctx.fillStyle = beam;
    for (const ray of rays) {
      const phase = t*ray.rate+ray.phase;
      const spread = ray.span*(upper ? 1.03 : .85);
      const u = (.5-spread)*(.9*(2*ray.offset-1)+.097*Math.sin(phase));
      const start = sourceX+u*mouth;
      const end = width*.5+u*edge;
      ctx.globalAlpha = arrival*(upper ? .085 : .07)*(.72+.28*Math.cos(phase*1.37));
      ctx.beginPath();
      ctx.moveTo(start-mouth*spread,sourceY);
      ctx.lineTo(start+mouth*spread,sourceY);
      ctx.lineTo(end+edge*spread,endY);
      ctx.lineTo(end-edge*spread,endY);
      ctx.fill();
    }
    ctx.fillStyle = '#fff7db';
    for (const mote of motes) {
      const p = (mote.y+t*mote.speed)%1;
      const u = .93*(mote.x-.5)+.032*Math.sin(t*.48+mote.y*82);
      const x = sourceX+(width*.5-sourceX)*p+u*(mouth+(edge-mouth)*p);
      ctx.globalAlpha = arrival*Math.sin(Math.PI*p)*(upper ? .59 : .42);
      ctx.beginPath();
      ctx.arc(x,sourceY+p*depth,mote.size,0,Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function reflect(now) {
    const playing = video.readyState >= 2 && video.currentTime > 0;
    if (!playing && !cover.naturalWidth) return;
    const time = playing ? video.currentTime : -1;
    if (sampled < 0 || (now-sampled>120 && time !== sampledTime)) {
      const source = playing ? video : cover;
      scaled.drawImage(source,0,0,thumbnail.width,thumbnail.height);
      mirrorFrame(thumbnail);
      sampledTime = time;
      reflection.drawImage(thumbnail,0,0,3,1);
      ambientColors = reflection.getImageData(0,0,3,1).data;
      sampled = now;
    }
    const span = right-left;
    for (let i=0; i<3; i++) {
      const [r,g,b] = ambientColors.subarray(i*4,i*4+3);
      const x = width*.5+(i-1)*span*.38;
      halo(x,base+height*.14,span*.42,height*.18,'rgba('+r+','+g+','+b+',.35)');
      if (i !== 1) {
        halo(width*i/2,height*.5,width*.36,height*.56,'rgba('+r+','+g+','+b+',.26)');
      }
    }
  }
  function draw(now) {
    frame = 0;
    if (document.hidden) return;
    const elapsed = (now-started)/1000;
    const t = reduced.matches ? 2 : elapsed;
    if (active && !reduced.matches) frame = requestAnimationFrame(draw);
    const interval = !video.paused ? 62 : width<720 ? 38 : 30;
    if (frame && now-last < interval) return;
    last = now;
    ctx.clearRect(0,0,width,height);
    ctx.globalCompositeOperation = 'lighter';
    const span = right-left;
    const rise = ease(t/.55);
    const fade = ease((t-.28)/.6);
    ctx.globalAlpha = fade;
    halo(width*.5,top,span*.73,height*.19,'#dfedff45');
    halo(width*.5,bottom,span*.65,height*.13,'#ffd69960');
    ctx.globalAlpha = 1;
    if (fade > 0) reflect(now);
    shafts(true,t,rise);
    shafts(false,t,rise);
    ctx.globalAlpha = rise*(.9+.09*Math.sin(t*1.42));
    const mouth = Math.min(span*.33,width*.123);
    halo(aperture,base,mouth*1.14,height*.062,'#ffbf6de6');
    halo(aperture,base,mouth*.72,height*.016,'#fffce8');
    halo(aperture,base+height*.11,mouth*1.25,height*.098,'#ffdf9b4d');
    ctx.fillStyle = '#fffbed';
    ctx.fillRect(aperture-mouth*.5,base-1,mouth,2);
    ctx.globalAlpha = 1;
    assemble(t,span);
  }
  function resume() {
    cancelAnimationFrame(frame);
    if (!active || document.hidden || document.querySelector('dialog[open]') || document.fullscreenElement || video.webkitDisplayingFullscreen) return;
    last = -Infinity;
    fit();
    draw(performance.now());
  }
  window.showProjection = visible => {
    active = visible;
    started = performance.now();
    sampled = -1;
    resume();
  };
  new ResizeObserver(resume).observe(screen);
  const modalState = new MutationObserver(resume);
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('dialog').forEach(dialog => {
      modalState.observe(dialog, {attributes:true, attributeFilter:['open']});
    });
  }, {once:true});
  document.addEventListener('visibilitychange',resume);
  document.addEventListener('fullscreenchange',resume);
  video.addEventListener('webkitbeginfullscreen',resume);
  video.addEventListener('webkitendfullscreen',resume);
  reduced.addEventListener('change',resume);
})();