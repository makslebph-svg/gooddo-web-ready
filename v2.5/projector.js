(() => {
  const scene = document.getElementById('glass-scene');
  const canvas = scene.querySelector('.projection');
  const video = scene.querySelector('video');
  const cover = scene.querySelector('.gd-reel-cover');
  const screen = scene.querySelector('.gd-screen');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('projector58.css?v=light3', document.currentScript.src);
  document.head.append(style);
  const loader = document.getElementById('loading');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sample = document.createElement('canvas');
  sample.width = 3;
  sample.height = 1;
  const reflection = sample.getContext('2d', {willReadFrequently:true});
  let ambientColors;
  let active = false, frame = 0, started = 0, last = 0, sampled = -1;
  let width, height, left, right, top, bottom, base, aperture, radius;
  let seed = 97;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  const rays = Array.from({length: 22}, () => ({
    offset: random(), span: .01 + random() ** 2 * .22,
    phase: random()*Math.PI*2, rate: .18+random()*.36
  }));
  const motes = Array.from({length: 72}, () => ({
    x: random(), y: random(), speed: .015+random()*.038, size: .3+random()*.9
  }));
  // Use the same vector as the loader, including the two gold rings.
  const buildStart = 1.65, buildDuration = 2;
  const buildEnd = buildStart + buildDuration;
  const shell = screen.parentElement;
  // Use a full-resolution vector while the logo rests. Particle samples
  // along a stroke cannot fill the outside corners of G and D.
  const mark = document.querySelector('#loading svg').cloneNode(true);
  mark.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none;opacity:0;color:#fffaec';
  mark.querySelectorAll('circle').forEach(c => c.setAttribute('stroke','#ffce84'));
  const g = mark.querySelector('path');
  g.setAttribute('stroke','none');
  g.setAttribute('fill','currentColor');
  g.setAttribute('d','M58.94 18.8 A30 30 0 1 0 61.58 27 H31 V37 H51.365 A20 20 0 1 1 49.96 23.2 Z');
  canvas.after(mark);
  let sparks;
  // Each point leaves a stroke of the logo and settles on a specific piece
  // of the cover. The mask grows only where the corresponding point lands.
  const plate = document.createElement('canvas');
  const ink = plate.getContext('2d');
  let grains;
  function samplePicture() {
    const cols = Math.max(64,Math.min(136,Math.round((right-left)/5)));
    const rows = Math.round(cols*9/16);
    plate.width = cols*6;
    plate.height = rows*6;
    const points = [];
    for(let j=0;j<rows;j++) for(let i=0;i<cols;i++){
      const u=(i+.5)/cols, v=(j+.5)/rows;
      const source=sparks[Math.floor(random()*sparks.length)];
      const distance=Math.hypot(u-.5,(v-.5)*.64);
      const start=random()*.19;
      const land=.27+distance*.65+random()*.19;
      points.push({u,v,source,start,land,bend:random()-.5});
    }
    points.span = right-left;
    return points;
  }
  function buildPicture(progress,span,unit) {
    grains ??= samplePicture();
    const h=bottom-top;
    ink.clearRect(0,0,plate.width,plate.height);
    ink.fillStyle='#fff';
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(const grain of grains){
      const {u,v,source,start,land,bend}=grain;
      const travel=ease((progress-start)/(land-start));
      const settled=ease((progress-land)/.16);
      if(travel===1){
        const d=1+2*settled;
        ink.fillRect(Math.round(u*plate.width)-d,Math.round(v*plate.height)-d,2*d,2*d);
      }
      if(settled===1) continue;
      const arc=4*travel*(1-travel);
      const x=width/2+source.x*unit*(1-travel)+(u-.5)*span*travel+bend*span*.13*arc;
      const y=height/2+source.y*unit*(1-travel)+(top+v*h-height/2)*travel-h*.13*arc;
      const size=Math.max(.9,span/485)*source.size*.72;
      ctx.globalAlpha=(1-settled)*(.22+.56*travel);
      ctx.fillStyle=source.tint;
      ctx.fillRect(x-size/2,y-size/2,size,size);
    }
    ctx.restore();
    if(cover.naturalWidth){
      ink.globalCompositeOperation='source-in';
      ink.drawImage(cover,0,0,plate.width,plate.height);
      ink.globalCompositeOperation='source-over';
      ctx.save();
      ctx.globalCompositeOperation='source-over';
      ctx.drawImage(plate,left,top,span,h);
      ctx.restore();
    }
  }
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
            tint: gold ? '#f2bf6f' : ['#fffaf0','#ffe7bd','#dba461','#ad7042','#86502f'][points.length % 5], start: random()*.21, u: random()-.5, v: random()-.5,
            drift: random()-.5, size: 1.45+.76*random()
          });
        }
      }
    }
    return points;
  }
  function assemble(t,span) {
    if (t >= buildEnd || t <= .18) return;
    sparks ??= sampleMark();
    const unit = Math.max(.8,span*.34/142);
    const build = Math.max(0,(t-buildStart)/buildDuration);
    const solid = ease((t-.69)/.15)*(1-ease(build/.08));
    mark.style.opacity = solid;
    if (solid === 1) return;
    if (build>0) {
      buildPicture(build,span,unit);
      return;
    }
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    for (const p of sparks) {
      const progress = ease((t-.18-p.start)/.45);
      if (!progress) continue;
      const k = 1-progress;
      const x = width/2+p.x*unit+p.drift*span*k*(1-k)*.44;
      const y = height/2+p.y*unit+k*(base-height*.5);
      const d = 2.2*unit;
      ctx.globalAlpha = progress*(1-solid);
      ctx.fillStyle = p.tint;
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
    mark.style.width = Math.max(142*.8,half*.68)/scale+'px';
    left = width/2-half;
    right = width/2+half;
    const center = shell.offsetTop*scale;
    top = center-screen.offsetHeight*scale/2;
    bottom = center+screen.offsetHeight*scale/2;
    if (grains && grains.span !== half*2) grains = null;
    const filmWidth = Math.max(width,height*16/9);
    // The original plate has a stone block at 48.65%, 73.3% of the 16:9 frame.
    // Keep the round emitter registered to its top, even when object-fit crops.
    radius = Math.min(filmWidth*.109, height*.26, width*.44);
    if (scene.clientWidth > scene.clientHeight && scene.clientHeight <= 540) {
      radius = Math.min(radius,height*.17);
      base = Math.min(height-radius*.48,bottom+height*.077);
    } else {
      base = Math.min(height-radius*.46, height*.5+filmWidth*.133);
    }
    aperture = width*.5;
    floor.style.top = ((base+radius*.24)/height*100) + '%';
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
    glow.addColorStop(1,'rgba(149,87,45,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  function pedestal(rise,light) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = rise;
    ctx.translate(aperture,base+radius*.19*(1-rise));
    ctx.scale(radius,radius);
    function ring(w,h,y=0) {
      ctx.beginPath();
      ctx.ellipse(0,y,w,h,0,0,2*Math.PI);
    }
    halo(0,.26,1.42,.22,'rgba(0,5,10,.94)');
    const casing = ctx.createLinearGradient(-1,0,1,0);
    ['#24313b','#101e28','#030a10','#102533','#08151e','#03070c','#24303a']
      .forEach((c,i) => casing.addColorStop(i/6,c));
    ctx.fillStyle = casing;
    ctx.beginPath();
    ctx.ellipse(0,.245,1,.092,0,0,Math.PI);
    ctx.lineTo(-1,0);
    ctx.lineTo(1,0);
    ctx.fill();
    ring(1,.094);
    ctx.fillStyle = '#10202a';
    ctx.fill();
    ctx.strokeStyle = '#74868c';
    ctx.lineWidth = .008;
    ctx.stroke();
    ctx.globalAlpha = light;
    halo(0,.01,1,.145,'#c48a50bb');
    for (const k of [.85,.43,.25]) {
      ring(k,k*.095);
      ctx.lineWidth = k*.01;
      ctx.strokeStyle = '#f2cb89';
      ctx.stroke();
    }
    halo(0,.56,.98,.27,'#b66d366b');
    halo(0,.6,.19,.29,'#e6aa5fab');
    halo(0,.54,.045,.17,'#fff1c7c9');
    ctx.restore();
  }
  // Optical density and grain are fixed in projector space. Prepare the
  // texture once on demand, then stretch it between the lens and scan line.
  let scatter;
  function coneTexture() {
    const plate = document.createElement('canvas');
    const w = plate.width = 480, h = plate.height = 180;
    const brush = plate.getContext('2d');
    const image = brush.createImageData(w,h);
    let grain = 127;
    for (let row=0; row<h; row++) {
      const p = 1-row/h;
      const strength = (1-ease((p-.56)/.44)) * (1-.71*p);
      for (let col=0; col<w; col++) {
        const axis = (2*col/w-1)/(.09+.91*p);
        if (Math.abs(axis)>=1) continue;
        const density = (1-axis*axis)**1.6;
        const offset = (row*w+col)*4;
        grain = grain*16807 % 2147483647;
        image.data[offset] = 255;
        image.data[offset+1] = 226-47*p;
        image.data[offset+2] = 176-65*p;
        image.data[offset+3] = density*strength*(97+grain/2147483647*21);
      }
    }
    brush.putImageData(image,0,0);
    return plate;
  }

  // A passing pointer stirs the dust for less than a second. Hold the
  // underlying still at its final time so waking it cannot jump the image.
  const rest = buildEnd+.45;
  let impulse = -Infinity, cursorX = 0, cursorY = 0;
  window.addEventListener('pointermove', event => {
    if (!active || reduced.matches || !video.paused || event.pointerType !== 'mouse' ||
        document.hidden || document.fullscreenElement || document.querySelector('dialog[open]')) return;
    const x = event.clientX * width / innerWidth;
    const y = event.clientY * height / innerHeight;
    if (Math.abs(x-aperture)>(right-left)*.56 || y<height*.43 || y>base+height*.1) return;
    cursorX = x;
    cursorY = y;
    impulse = performance.now();
    if (!frame) frame = requestAnimationFrame(draw);
  },{passive:true});
  function shafts(t,arrival,phaseTime,fold=0,swirl=0) {
    const span = right-left;
    const progress = Math.max(0,(phaseTime-buildStart)/buildDuration);
    const open = ease(progress/.72);
    const markEdge = height/2+Math.max(.8,span*.34/142)*22;
    // Once the image rises, keep the cone just behind its lower edge.

    const endY = markEdge*(1-open)+(bottom-span*.026)*open;
    const tip = endY*(1-fold)+base*fold;
    const edge = span*(.38+.66*open)*(1-fold);
    const depth = tip-base;
    if (edge>1 && depth < -1) {
      scatter ??= coneTexture();
      ctx.globalAlpha = arrival;
      ctx.drawImage(scatter,aperture-edge*.59,tip,edge*1.18,-depth);
    }
    const beam = ctx.createLinearGradient(0,base,0,tip);
    beam.addColorStop(0,'#fff4dd');
    beam.addColorStop(.45,'#dca45fb0');
    beam.addColorStop(.92,'#94583185');
    beam.addColorStop(1,'#94583100');
    ctx.fillStyle = beam;
    for (const ray of rays) {
      const phase = t*ray.rate+ray.phase;
      const u = .87*(ray.offset-.5)+.052*Math.sin(phase);
      const end = width*.5+u*edge;
      const spread = ray.span*edge*.24;
      ctx.globalAlpha = arrival*.2*(.7+.3*Math.cos(phase*1.37));
      ctx.beginPath();
      ctx.moveTo(aperture,base);
      ctx.lineTo(end+spread,tip);
      ctx.lineTo(end-spread,tip);
      ctx.fill();
      ctx.globalAlpha = arrival*(.28+.16*Math.sin(phase*2));
      ctx.lineWidth = .65;
      ctx.beginPath();
      ctx.moveTo(aperture,base);
      ctx.lineTo(end,tip);
      ctx.strokeStyle = beam;
      ctx.stroke();
    }
    const reach = Math.min(span*.29,156);
    for (const mote of motes) {
      const p = (mote.y+t*mote.speed*4)%1;
      const u = .93*(mote.x-.5)+.032*Math.sin(t*.48+mote.y*82);
      let x = aperture+(width*.5-aperture+u*edge)*p;
      let y = base+p*depth;
      if (swirl) {
        const dx = x-cursorX, dy = y-cursorY;
        const force = swirl*Math.max(0,1-(dx*dx+dy*dy)/(reach*reach))**2;
        x += force*(dx*.15-dy*.6);
        y += force*(dy*.15+dx*.6);
      }
      ctx.fillStyle = mote.size>.99 ? '#ffebc6' : '#e5a563';
      ctx.globalAlpha = arrival*Math.sin(Math.PI*p)*.84;
      ctx.beginPath();
      ctx.arc(x,y,mote.size,0,Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha = arrival*(.91+.09*Math.sin(t*2.4));
    halo(aperture,base,radius*.62,radius*.25,'#e6aa5f99');
    halo(aperture,base,radius*.49,radius*.08,'#ffe2ac');
    halo(aperture,base,radius*.09,radius*.16,'#fff');
    ctx.globalAlpha = 1;
  }
  function reflect(now) {
    const playing = video.readyState >= 2 && video.currentTime > 0;
    if (!playing && !cover?.naturalWidth) return;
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
  function draw(now,closingPhase,from,fold) {
    frame = 0;
    if (document.hidden) return;
    const elapsed = Math.max(0,(now-started)/1000);
    const closing = closingPhase !== undefined;
    const t = closing ? closingPhase : reduced.matches ? buildEnd : elapsed;
    const swirl = !closing && !reduced.matches ? 1-ease((now-impulse)/780) : 0;
    if (active && !reduced.matches && (t < rest || !video.paused || swirl>0)) frame = requestAnimationFrame(draw);
    const interval = !video.paused ? 62 : 15;
    if (frame && now-last < interval) return;
    last = now;
    ctx.clearRect(0,0,width,height);
    ctx.globalCompositeOperation = 'lighter';
    const span = right-left;
    const rise = ease(t/.55);
    const fade = ease((t-.28)/.6);
    if (fade > 0) {
      ctx.globalAlpha = fade*.6;
      reflect(now);
      ctx.globalAlpha = 1;
    }
    pedestal(rise,fade);
    const opticalTime = closing ? elapsed : t;
    if (fade > 0) shafts(video.paused ? Math.min(opticalTime,rest) : opticalTime,fade,closing ? from : t,fold,swirl);
    if (!closing) {
      if (t < buildEnd) assemble(t,span);
      else if (mark.style.opacity !== '0') mark.style.opacity = 0;
      if (shell.inert && t >= buildEnd) {
        shell.inert = false;
        scene.classList.remove('forming');
      }
    }
  }
  function resume() {
    cancelAnimationFrame(frame);
    if (!active || started === null || document.hidden || document.querySelector('dialog[open]') || document.fullscreenElement || video.webkitDisplayingFullscreen) return;
    last = -Infinity;
    fit();
    draw(performance.now());
  }
  // Wind the reveal back from its actual progress. The moving rays keep their
  // own clock so the light never jumps when a long viewing session ends.
  window.retractProjection = () => {
    cancelAnimationFrame(frame);
    active = false;
    const start = performance.now();
    const atExit = started === null ? 0 : Math.max(0,(start-started)/1000);
    const phase = Math.min(1.6, atExit);
    const from = Math.min(atExit,buildEnd);
    scene.style.setProperty('--light-delay', Math.max(0,(phase-.88)*550)+'ms');
    return new Promise(resolve => {
      function fold(now) {
        const t = reduced.matches ? 0 : Math.max(0, phase-Math.max(0,now-start)/550);
        draw(now,t,from,ease((now-start-110)/430));
        mark.style.transform = 'translate(-50%,-50%) scaleY('+ease(1-(now-start)/370)+')';
        if (t > 0 && atExit < buildEnd && now-start < 370 && !document.hidden) {
          ctx.save();
          ctx.translate(width/2,height/2);
          ctx.scale(1,ease(1-(now-start)/370));
          ctx.translate(-width/2,-height/2);
          assemble(atExit,right-left);
          ctx.restore();
        }
        if (t > 0) requestAnimationFrame(fold);
        else resolve();
      }
      requestAnimationFrame(fold);
    });
  };
  window.showProjection = (visible, direct = false) => {
    impulse = -Infinity;
    active = visible;
    mark.style.opacity = 0;
    mark.style.transform = 'translate(-50%,-50%)';
    const instant = direct || reduced.matches;
    scene.classList.toggle('forming',visible && !instant);
    shell.inert = visible && !instant;
    // A bookmarked hall can mount before the route video has decoded.
    started = visible && !instant && !loader.classList.contains('is-ready')
      ? null : performance.now() - (instant ? buildEnd * 1000 : 0);
    sampled = -1;
    resume();
  };
  const opening = new MutationObserver(() => {
    if (!loader.classList.contains('is-ready')) return;
    opening.disconnect();
    if (active && started === null) {
      started = performance.now() + (parseFloat(loader.style.getPropertyValue('--logo-wait')) || 0);
      resume();
    }
  });
  opening.observe(loader,{attributes:true,attributeFilter:['class']});
  const resize = new ResizeObserver(resume);
  resize.observe(screen);
  resize.observe(scene);
  cover.addEventListener('load',resume);
  const modalState = new MutationObserver(resume);
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('dialog').forEach(dialog => {
      modalState.observe(dialog, {attributes:true, attributeFilter:['open']});
    });
  }, {once:true});
  document.addEventListener('visibilitychange',resume);
  document.addEventListener('fullscreenchange',resume);
  video.addEventListener('play',resume);
  video.addEventListener('pause',resume);
  video.addEventListener('webkitbeginfullscreen',resume);
  video.addEventListener('webkitendfullscreen',resume);
  reduced.addEventListener('change',resume);
})();
