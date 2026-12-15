(() => {
  const room = document.querySelector('#team-room');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.createElement('div');
  layer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2';
  layer.setAttribute('aria-hidden','true');
  room.append(layer);
  const canvas = document.createElement('canvas');
  layer.append(canvas);
  const c = canvas.getContext('2d');
  const pi=Math.PI, tau=2*pi, clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const gold='#ffc26a', ice='#8ef6ff', white='#fff9de';
  const cards=[];
  let current=-1, raf, serial=0, minX, maxX, minY, maxY, scale;
  function glow(x,y,r,color,alpha,aspect=1){
    c.save(); c.translate(x,y); c.scale(1,aspect);
    c.globalCompositeOperation='lighter'; c.globalAlpha*=clamp(alpha);
    const g=c.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,white);g.addColorStop(.13,color);g.addColorStop(1,color+'00');
    c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore();
  }
  function path(points,color,w=.6){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.lineWidth=w;c.strokeStyle=color;c.stroke();
  }
  function ring(x,y,r,ratio,color,w=.6,a=0,b=tau){
    c.beginPath();c.ellipse(x,y,r,r*ratio,0,a,b);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function ripple(x,y,r,alpha,color){
    c.save();c.globalAlpha*=alpha;
    for(let i=0;i<3;i++){
      const radius=r*(1-i*.072);
      ring(x,y,radius,.175,color,.65);
      ring(x,y,radius,.175,color+'36',4);
      c.globalAlpha*=.5;
    }
    c.restore();
  }
  // Source coordinates are in the 624 x 351 reference plane, before object-fit cropping.
  const logo = new Path2D('M310 168 C272 101 180 148 182 214 C184 302 323 308 318 179 L238 201 L245 222 L294 209 C285 272 205 254 207 208 C208 171 247 144 287 176 Z M401 138 L438 138 C530 139 530 278 439 278 H401Z M427 162 V254 C499 255 499 162 427 162Z');
  for(const y of [167,246])for(const r of [32,14]){logo.moveTo(358+r,y);logo.arc(358,y,r,0,tau)}
  function founder(t){
    const q=1-(1-t)**2, x=201+350*t;
    glow(207,158,62,gold,1.2*(1-smooth(t*2.3)));
    glow(207,158,128,white,1-smooth(t*2),.033);
    c.save();
    c.clip(logo,'evenodd');
    c.globalCompositeOperation='lighter';
    const g=c.createLinearGradient(x-120,0,x+40,0);
    for(const [p,col] of [[0,'#ffab3100'],[.5,'#ffb84467'],[.73,'#fffbe9'],[.77,'#ffbf57'],[1,'#fff00000']])g.addColorStop(p,col);
    c.fillStyle=g;c.fillRect(170,126,360,164);
    c.lineWidth=2;c.strokeStyle='#fff5c4ca';c.stroke(logo);
    c.restore();
    glow(x,202,48,gold,.55,1.85);
    if(maxX<330){
      const sweep=1-smooth((t-.62)/.36);
      const edge=207-23*Math.sin(t*pi);
      glow(edge,158+122*t,32,gold,sweep);
      glow(edge,158+122*t,84,white,sweep*.72,.045);
      ring(207,158,185*t,.84,'#ffdc9aaf',.8,-1,2.5);
    }
    glow(x,284,48,gold,.75,.21);
    ripple(238,278,400*smooth((t-.12)/.88),.9,white);
    c.save();c.globalCompositeOperation='lighter';
    for(let i=0;i<90;i++){
      const a=i*2.4,r=q*(46+(i*39%310));
      const u=207+Math.cos(a)*r,v=158+Math.sin(a)*r*.71;
      if(u<195&&v<220)continue;
      c.fillStyle=i%3?gold:white;c.fillRect(u,v,.9,.9);
    }
    ring(207,158,390*q,.8,'#ffdb8677',.75,-.8,1.47);
    c.restore();
  }
  function camera(t){
    const lock=smooth((t-.05)/.39), r=38+34*(1-lock);
    const x=451,y=177;
    const flash=Math.exp(-(((t-.64)*20)**2));
    c.fillStyle='#08132240';c.fillRect(minX,minY,maxX-minX,maxY-minY);
    c.save();c.translate(x,y);c.rotate((1-lock)*-.35);
    const tint=lock>.98?gold:white;
    for(let i=0;i<4;i++){
      c.rotate(pi/2);
      path([[r-12,r],[r,r],[r,r-12]],tint,1.1);
      ring(0,0,r+6,1,tint,.45,.17,1.1);
    }
    c.rotate(t*1.3);
    for(let i=0;i<80;i++){
      c.rotate(tau/80);
      path([[r+9,0],[r+(i%10?10.4:13),0]],'#fff9e6bc',.38);
    }
    c.restore();
    for(const s of [-1,1]){
      const a=s===1?maxX-14:minX+14;
      for(const b of [minY+42,maxY-18])path([[a-s*15,b],[a,b],[a,b+(b<175?12:-12)]],white,.7);
    }
    const lens=392;
    ring(lens,248,11+14*(1-lock),.91,ice,.8);
    glow(lens,248,28,ice,.65+flash);
    glow(lens,248,200,ice,flash,.043);
    glow(lens,248,270,white,flash*.68);
    for(let i=1;i<=4;i++)ring(lens-i*44,248+i*12,i*4,1,'#adf7ff6a',1);
  }
  function prepareCards(){
    if(cards.length)return;
    for(const name of ['tenet','garden','t-bank-cipr-2026']){
      const el=new Image();
      el.src='assets/case-library/'+name+'.webp';
      el.style.cssText='position:absolute;left:0;top:0;border:1px solid #fff9df;border-radius:6px;box-shadow:0 0 14px #9fe7ff75,0 10px 24px #0c192b66;object-fit:cover;opacity:0';
      layer.append(el);cards.push(el);
    }
  }
  function producer(t){
    const narrow=maxX-minX<350;
    const w=Math.min(129,(maxX-minX)*.42,narrow?77:129);
    cards.forEach((el,i)=>{
      const f=smooth((t-i*.065)/.34)*(1-smooth((t-.67-i*.04)/.25));
      const tx=narrow?Math.min(maxX-w*.51,246+i*14):292+i*99;
      const ty=narrow?166+i*31:Math.max(minY+58,109)-Math.sin(i*pi/2)*27+i*7;
      const x=226+f*(tx-226),y=167+f*(ty-167);
      const px=canvas.clientWidth/(maxX-minX);
      el.style.width=w*px+'px';el.style.height=w*px*.58+'px';
      el.style.opacity=f;
      el.style.transform='translate('+((x-minX)*px)+'px,'+((y-minY)*px)+'px) translate(-50%,-50%) perspective(650px) rotateY('+((1-i)*23+45*(1-f))+'deg) rotateX('+(30*(1-f))+'deg) scale('+f+')';
      path([[226,168],[x,y]],'#affaff87',.65);
      glow(x,y,46,ice,f*.62);
    });
    glow(226,169,32,ice,.8);
    glow(226,169,89,white,.85,.045);
  }
  // Perspective lattice on the floor, walls and skylight. The pulse expands
  // from the crossed arms, leaving the original photograph behind it.
  const mesh=[];
  for(let side=0;side<4;side++){
    const point=(i,j)=>{
      const z=1/(1-.048*j), u=i/16;
      const x=side<2?220+180*u:side===2?220:400;
      const y=side<2?side===0?196:138:138+58*u;
      return [310+(x-310)*z,164+(y-164)*z];
    };
    for(let j=0;j<18;j++)for(let i=0;i<16;i++){
      const a=point(i,j),b=point(i+1,j),d=point(i,j+1),e=point(i+1,j+1);
      for(const pts of [[a,b,d],[d,b,e]]){
        const [x,y]=pts[0];
        mesh.push({pts,dist:Math.hypot(x-440,y-145),alpha:.1+.22*Math.sin(i*71+j*3)**2});
      }
    }
  }
  function artist(t){
    const wave=610*t;
    c.save();
    const mask=new Path2D();
    mask.rect(0,0,624,351);
    mask.addPath(new Path2D('M410 166 L425 125 L439 117 L442 85 L464 78 L478 92 L479 117 L494 130 L498 191 L493 203 L494 301 Q499 317 491 324 L477 324 L471 304 L453 241 L444 309 L448 317 L441 324 L408 324 Q400 317 426 304 L430 237 L429 193Z'));
    c.clip(mask,'evenodd');
    for(const {pts,dist,alpha} of mesh){
      const d=wave-dist;
      if(d<0||d>305) continue;
      c.globalAlpha=clamp(d/38)*clamp((305-d)/120);
      c.fillStyle='rgba(3,22,44,'+(.55+alpha)+')';
      path([...pts,pts[0]],d<65?white:ice,.52);
      c.fill();
      c.fillStyle=ice;c.fillRect(pts[0][0]-1,pts[0][1]-1,2,2);
    }
    c.restore();
    glow(430,146,65,ice,1-smooth(t*2));
    ripple(451,313,460*t,1,ice);
    const r=30+19*Math.sin(pi*t);
    c.save();c.translate(392,146);c.rotate(t*2);
    for(let i=0;i<6;i++){
      c.rotate(pi/3);
      ring(0,0,r,.31,ice,.55);
      glow(r,0,4,white,1);
    }
    c.restore();
  }
  const effects=[founder,camera,producer,artist];
  function fit(image){
    const W=room.clientWidth,H=room.clientHeight;
    const zoom=Math.max(W/624,H/351);
    const pixel=Math.min(devicePixelRatio,1536/Math.max(W,H));
    canvas.width=Math.round(W*pixel);canvas.height=Math.round(H*pixel);
    canvas.style.cssText='width:100%;height:100%;display:block';
    scale=zoom*pixel;
    const crop=parseFloat(image.style.objectPosition)/100;
    minX=(624-W/zoom)*crop; maxX=minX+W/zoom;
    minY=(351-H/zoom)/2; maxY=351-minY;
    c.setTransform(scale,0,0,scale,-minX*scale,-minY*scale);
  }
  function hide(){
    cancelAnimationFrame(raf);
    layer.hidden=true;
    cards.forEach(el=>el.style.opacity=0);
  }
  layer.hidden=true;
  window.teamReveal=index=>{
    if(index===current)return;
    current=index;
    const id=++serial;
    hide();
    if(index<0 || !c || reduced.matches)return;
    if(index===2)prepareCards();
    const image=room.querySelectorAll('.team-still')[index];
    function begin(){
      if(id!==serial||document.hidden||reduced.matches)return;
      layer.hidden=false;
      fit(image);
      const start=performance.now();
      let last=-100;
      function draw(now){
        const t=Math.max(0,now-start)/1500;
        if(t>=1 || document.hidden || reduced.matches){hide();return;}
        raf=requestAnimationFrame(draw);
        if(now-last<22)return;
        last=now;
        c.clearRect(-2,-2,629,355);
        c.save();
        const alpha=smooth(t/.12)*smooth((1-t)/.22);
        layer.style.opacity=alpha;
        effects[index](t);
        c.restore();
      }
      raf=requestAnimationFrame(draw);
    }
    if(image.naturalWidth)begin();
    else image.addEventListener('load',begin,{once:true});
  };
  new ResizeObserver(()=>{if(!layer.hidden&&current>=0)fit(room.querySelectorAll('.team-still')[current]);}).observe(room);
})();