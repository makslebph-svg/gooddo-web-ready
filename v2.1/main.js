(()=>{
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n))
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const bar=$('#bar'),burger=$('#burger')
function menu(on){bar.classList.toggle('open',on);burger.setAttribute('aria-expanded',String(on))}
burger.onclick=()=>menu(!bar.classList.contains('open'))
document.addEventListener('click',e=>{if(!burger.contains(e.target))menu(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
all('[data-reel]').forEach(b=>b.onclick=()=>window.openWork(-1))
$('.dial').innerHTML=Array.from({length:100},(_,i)=>'<path transform="rotate('+i*3.6+' 80 80)" d="M80 1V'+(i%5===0?24:15)+'"/>').join('')

/* ===== HERO SCROLL CINEMA (60fps inertial lerp + 3-pass progressive stride) ===== */
const home=$('#home'),stage=$('.cinema'),canvas=$('#movie'),poster=$('#poster'),posterPic=poster?.parentElement
const ctx=canvas.getContext('2d',{alpha:false})
const introEl=$('.intro'),insideEl=$('.inside'),shadeEl=$('.shade'),tickFill=$('.ticks i'),timeEl=$('#time')
const mobile=matchMedia('(max-aspect-ratio: 8/9)')
let target=0,last=-1,dir=1,epoch=0,decoding=0,loading=0,flight=1,anchors=[]
let rawP=0,smoothP=0,scrollingUntil=0
const frames=new Map(),blobs=new Map(),requests=new Set(),decodes=new Set(),errors=new Set()

// Precomputed 3-pass stride order for instant full-route coverage: stride 4 -> stride 2 -> stride 1
const strideOrder=[]
for(let i=0;i<=130;i+=4)strideOrder.push(i)
if(!strideOrder.includes(130))strideOrder.push(130)
for(let i=2;i<=130;i+=4)strideOrder.push(i)
for(let i=1;i<=130;i+=2)strideOrder.push(i)

function decodeSize(){
  if(mobile.matches){
    const w=Math.min(800,Math.max(480,Math.round(innerWidth*Math.min(devicePixelRatio||1,1.6))))
    return {resizeWidth:w,resizeHeight:Math.round(w*9/8),resizeQuality:'medium'}
  }
  const w=Math.min(1920,Math.max(960,Math.round(innerWidth*Math.min(devicePixelRatio||1,1.25))))
  return {resizeWidth:w,resizeHeight:Math.round(w*9/16),resizeQuality:'medium'}
}

function drawFrame(img,idx){
  if(canvas.width!==img.width||canvas.height!==img.height){
    canvas.width=img.width;canvas.height=img.height
  }
  ctx.drawImage(img,0,0)
  last=idx
  if(posterPic&&!posterPic.classList.contains('hidden'))posterPic.classList.add('hidden')
}

function primePoster(){
  if(!poster||!poster.complete||!poster.naturalWidth||last>=0)return
  const sz=decodeSize()
  canvas.width=sz.resizeWidth;canvas.height=sz.resizeHeight
  ctx.drawImage(poster,0,0,canvas.width,canvas.height)
  last=0
  if(posterPic)posterPic.classList.add('hidden')
}
if(poster){
  if(poster.complete)primePoster()
  else poster.addEventListener('load',primePoster,{once:true})
}

function findNearest(t){
  if(frames.has(t))return t
  for(let d=1;d<=130;d++){
    const a=t+dir*d,b=t-dir*d
    if(a>=0&&a<=130&&frames.has(a))return a
    if(b>=0&&b<=130&&frames.has(b))return b
  }
  return undefined
}
function paint(){
  const best=findNearest(target)
  if(best===undefined||best===last)return
  if(last>=0&&Math.abs(target-best)>Math.abs(target-last))return
  drawFrame(frames.get(best),best)
}

let warmScheduled=false
function scheduleWarm(){
  if(warmScheduled)return
  warmScheduled=true
  requestAnimationFrame(()=>{warmScheduled=false;warm()})
}
function warm(){
  if(reduce.matches)return
  const e=epoch
  const isMob=mobile.matches
  const activeScroll=performance.now()<scrollingUntil
  const win=isMob?44:52
  const maxDecode=activeScroll?1:(isMob?2:3)
  const maxFetch=isMob?8:10

  // Priority decode list: immediate neighborhood first, then Pass-1 keyframes (every 4th frame)
  const near=[]
  for(let n=0;n<win;n++){
    const f=target+dir*n
    if(f>=0&&f<=130)near.push(f)
    if(n&&near.length<win){
      const b=target-dir*n
      if(b>=0&&b<=130)near.push(b)
    }
  }
  const nearSet=new Set(near)
  // Evict only non-keyframe frames outside the sliding window to keep VRAM safe while preserving instant full-route scrubbing
  const maxCache=isMob?76:88
  if(frames.size>maxCache){
    for(const [i,img] of frames){
      if(frames.size<=maxCache)break
      if(!nearSet.has(i)&&i!==last&&i%4!==0){img.close?.();frames.delete(i)}
    }
  }

  const decodeQueue=near.concat(strideOrder.slice(0,34))
  const opts=decodeSize()
  for(const i of decodeQueue){
    if(decoding>=maxDecode)break
    if(!blobs.has(i)||decodes.has(i)||frames.has(i)||errors.has(i))continue
    decoding++;decodes.add(i)
    const decode=async()=>{
      const blob=blobs.get(i)
      if(window.createImageBitmap){
        try{return await createImageBitmap(blob,opts)}catch{}
        try{return await createImageBitmap(blob)}catch{}
      }
      const img=new Image();img.src=URL.createObjectURL(blob)
      try{await img.decode();return img}finally{URL.revokeObjectURL(img.src)}
    }
    decode().then(img=>{
      if(e!==epoch){img.close?.();return}
      frames.set(i,img);paint()
    }).catch(()=>{if(e===epoch)errors.add(i)}).finally(()=>{decoding--;decodes.delete(i);scheduleWarm()})
  }

  // Priority fetch list: immediate 10 frames ahead of target, then 3-pass stride order
  const folder=isMob?'phone/':'flight/'
  const fetchQueue=[]
  for(let n=0;n<=10;n++){
    const f=target+dir*n
    if(f>=0&&f<=130)fetchQueue.push(f)
  }
  for(const i of strideOrder)fetchQueue.push(i)

  for(const i of fetchQueue){
    if(loading>=maxFetch)break
    if(blobs.has(i)||requests.has(i)||errors.has(i))continue
    if(navigator.connection?.saveData&&Math.abs(target-i)>16&&i%4!==0)continue
    requests.add(i);loading++
    fetch('../v2.0/assets/'+folder+String(i).padStart(3,'0')+'.webp')
      .then(r=>{if(!r.ok)throw Error();return r.blob()})
      .then(b=>{if(e===epoch)blobs.set(i,b)})
      .catch(()=>{if(e===epoch)errors.add(i)})
      .finally(()=>{loading--;requests.delete(i);scheduleWarm()})
  }
}
function resetHero(){
  epoch++;last=-1
  frames.forEach(b=>b.close?.());frames.clear();blobs.clear();errors.clear()
  if(posterPic)posterPic.classList.remove('hidden')
  canvas.width=0;primePoster();warm();queue()
}

/* ===== CASES: 2D SCROLL + 3D 3/4 RACK + SPRING PHYSICS CATEGORY SWITCH ===== */
const wall=$('.showroom'),rail=$('#rail'),items=window.works
const two=n=>String(n).padStart(2,'0')
const groupMeta=[
  ['show','Ивенты'],
  ['ai','Графика и AI'],
  ['film','Постановка'],
  ['reportage','Репортажи']
]
const groups=groupMeta.map(([key,label])=>({
  key,label,
  works:items.map((w,index)=>({...w,globalIndex:index})).filter(w=>w.group===key)
}))

let activeGroup=groups[0]
let shelfX=0,shelfGoal=0,shelfVel=0
let selectedIdx=0
let cardEntries=[] // {el, work, offsetX, velX, entering, exiting, delay}
let shelfRaf=0
let cardWidth=520

const tabButtons=groups.map(g=>{
  const b=document.createElement('button')
  b.type='button'
  b.setAttribute('role','tab')
  b.setAttribute('aria-selected','false')
  b.innerHTML=g.label+' <small>'+g.works.length+'</small>'
  b.onclick=()=>switchGroup(g.key)
  $('#categories').append(b)
  return [b,g.key]
})

function makeCard(work,localIdx){
  const art=document.createElement('button')
  art.type='button'
  art.className='exhibit'
  art.setAttribute('aria-label','Смотреть '+work.title)
  art.innerHTML='<img draggable="false" decoding="async" loading="lazy" alt=""><span class="playBadge"><svg><use href="#tri"/></svg></span><span class="cardTag">'+work.duration+'</span><i class="echo" aria-hidden="true"></i>'
  const img=art.querySelector('img'),echo=art.querySelector('.echo')
  img.src=work.poster
  img.onload=()=>{echo.style.backgroundImage='url("'+work.poster+'")'}
  art.addEventListener('mousedown',e=>e.preventDefault())
  art.onclick=()=>{
    if(dragged)return
    if(localIdx===selectedIdx){
      art.classList.add('pulling')
      const gx=work.globalIndex
      setTimeout(()=>{
        art.classList.remove('pulling')
        window.openWork(gx,activeGroup.works.map(w=>w.globalIndex))
      },reduce.matches?0:130)
    }else{
      goToCard(localIdx)
    }
  }
  return art
}

function buildMarks(){
  const box=$('.marks')
  box.replaceChildren()
  activeGroup.works.forEach((w,i)=>{
    const b=document.createElement('button')
    b.type='button'
    b.setAttribute('aria-label',w.title)
    b.onclick=()=>goToCard(i)
    box.append(b)
  })
}

function updateMeta(idx){
  const w=activeGroup.works[idx]
  if(!w)return
  $('#counter').textContent=two(idx+1)+' / '+two(activeGroup.works.length)
  $('#format').textContent=w.format||w.category
  $('#title').textContent=w.title
  all('.marks button').forEach((el,i)=>el.classList.toggle('on',i===idx))
  $('.galleryFoot .prev').disabled=idx<=0
  $('.galleryFoot .next').disabled=idx>=activeGroup.works.length-1
}

function switchGroup(key,instant=false){
  const nextGroup=groups.find(g=>g.key===key)
  if(!nextGroup)return
  if(nextGroup===activeGroup&&cardEntries.length)return
  activeGroup=nextGroup
  tabButtons.forEach(([b,k])=>b.setAttribute('aria-selected',String(k===key)))

  // Launch existing cards out to the left with physical stagger
  const now=performance.now()
  if(cardEntries.length&&!instant&&!reduce.matches){
    const old=cardEntries.filter(c=>!c.exiting)
    old.forEach((c,i)=>{
      c.exiting=true
      c.exitStart=now+i*32
      c.el.style.pointerEvents='none'
    })
  }else{
    cardEntries.forEach(c=>c.el.remove())
    cardEntries=[]
  }

  shelfX=0;shelfGoal=0;shelfVel=0;selectedIdx=0
  buildMarks()
  updateMeta(0)

  const spawnX=Math.max(innerWidth*0.92,900)
  const fresh=activeGroup.works.map((work,i)=>{
    const el=makeCard(work,i)
    rail.append(el)
    return {
      el,work,localIdx:i,
      offsetX:(instant||reduce.matches)?0:spawnX+i*140,
      velX:0,
      enterDelay:(instant||reduce.matches)?0:now+65+i*58,
      exiting:false
    }
  })
  cardEntries=cardEntries.concat(fresh)
  measureCards()
  startShelfLoop()
}

function goToCard(i,animate=true){
  const max=activeGroup.works.length-1
  const clamped=clamp(Math.round(i),0,max)
  shelfGoal=clamped
  if(!animate||reduce.matches){
    shelfX=clamped;shelfVel=0
  }
  if(clamped!==selectedIdx){
    selectedIdx=clamped
    updateMeta(selectedIdx)
  }
  startShelfLoop()
}

$('.galleryFoot .prev').onclick=()=>goToCard(selectedIdx-1)
$('.galleryFoot .next').onclick=()=>goToCard(selectedIdx+1)

function startShelfLoop(){
  if(!shelfRaf)shelfRaf=requestAnimationFrame(tickShelf)
}

function tickShelf(now){
  shelfRaf=0
  let moving=false
  const isMob=innerWidth<=760
  // Spring for shelf horizontal position
  if(!pointer||!dragged){
    const force=(shelfGoal-shelfX)*0.16
    shelfVel=(shelfVel+force)*0.74
    if(Math.abs(shelfGoal-shelfX)>0.0015||Math.abs(shelfVel)>0.0015){
      shelfX+=shelfVel
      moving=true
    }else{
      shelfX=shelfGoal;shelfVel=0
    }
  }
  const nearest=clamp(Math.round(shelfX),0,activeGroup.works.length-1)
  if(nearest!==selectedIdx){
    selectedIdx=nearest
    updateMeta(selectedIdx)
  }

  const w=cardWidth||520
  const stepX=isMob?w*0.84:w*0.58
  const keep=[]
  for(const c of cardEntries){
    if(c.exiting){
      const elapsed=now-c.exitStart
      if(elapsed>0){
        c.velX-=isMob?5.2:7.4
        c.offsetX+=c.velX
      }
      const prog=clamp(Math.abs(c.offsetX)/(innerWidth*1.05),0,1)
      if(prog>=1){
        c.el.remove()
        continue
      }
      const d=c.localIdx-shelfX
      const tx=d*stepX+c.offsetX
      const rot=clamp(-d*26-prog*28,-58,58)
      const tz=-Math.abs(d)*95-prog*220
      c.el.style.transform=`translate(-50%,-50%) translate3d(${tx.toFixed(1)}px,${(prog*22).toFixed(1)}px,${tz.toFixed(1)}px) rotateY(${rot.toFixed(2)}deg)`
      c.el.style.opacity=String(Math.max(0,1-prog*1.25))
      keep.push(c)
      moving=true
      continue
    }

    // Incoming spring physics (fly in from right & settle with slight overshoot)
    if(Math.abs(c.offsetX)>0.4||Math.abs(c.velX)>0.4){
      if(now>=c.enterDelay){
        const springF=-c.offsetX*0.135
        c.velX=(c.velX+springF)*0.76
        c.offsetX+=c.velX
      }
      moving=true
    }else{
      c.offsetX=0;c.velX=0
    }

    const d=c.localIdx-shelfX
    const ad=Math.abs(d)
    const k=Math.min(1,ad)
    const isActive=c.localIdx===selectedIdx&&Math.abs(c.offsetX)<40
    c.el.classList.toggle('active',isActive)
    c.el.tabIndex=isActive?0:-1

    // 3D 3/4 rack positioning (discarchive-inspired angled gallery shelf)
    const tx=d*stepX+c.offsetX
    const ty=ad*(isMob?4:12)
    const tz=(isActive?72:0)-ad*(isMob?90:135)-Math.min(260,Math.abs(c.offsetX)*0.22)
    const baseAngle=isMob?clamp(-d*26,-40,40):clamp(-d*36-5,-48,40)
    const flyTilt=clamp(-c.velX*0.14,-18,18)
    const rotY=baseAngle+flyTilt
    const scale=isActive?1.04:Math.max(0.74,1-ad*0.09)
    const alpha=ad>3.2?0:Math.max(0.22,1-ad*0.26)*(1-clamp(c.offsetX/(innerWidth*1.2),0,1))

    c.el.style.zIndex=String(100-Math.round(ad*20))
    c.el.style.transform=`translate(-50%,-50%) translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,${tz.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`
    c.el.style.opacity=alpha.toFixed(3)
    c.el.style.pointerEvents=alpha<0.08?'none':''

    const badge=c.el.querySelector('.playBadge')
    if(badge)badge.style.opacity=String(clamp(1-k*1.35,0,1))
    const tag=c.el.querySelector('.cardTag')
    if(tag)tag.style.opacity=String(clamp(1-k*1.5,0,1))

    keep.push(c)
  }
  cardEntries=keep
  if(moving)startShelfLoop()
}

// Drag / Swipe on 3D rack (axis-locked to eliminate vertical page jitter)
let pointer=null,dragged=false,touchAxis=null,touchStartX=0,touchStartY=0
rail.addEventListener('touchstart',e=>{
  if(e.touches.length!==1)return
  touchAxis=null
  touchStartX=e.touches[0].clientX
  touchStartY=e.touches[0].clientY
},{passive:true})
rail.addEventListener('touchmove',e=>{
  if(e.touches.length!==1)return
  const dx=e.touches[0].clientX-touchStartX
  const dy=e.touches[0].clientY-touchStartY
  if(!touchAxis&&(Math.abs(dx)>6||Math.abs(dy)>6)){
    touchAxis=Math.abs(dx)>=Math.abs(dy)?'x':'y'
  }
  if(touchAxis==='x')e.preventDefault()
},{passive:false})
rail.addEventListener('touchend',()=>{touchAxis=null},{passive:true})
rail.addEventListener('touchcancel',()=>{touchAxis=null},{passive:true})

rail.addEventListener('pointerdown',e=>{
  dragged=false
  pointer={x:e.clientX,y:e.clientY,origin:shelfX,id:e.pointerId}
})
rail.addEventListener('pointermove',e=>{
  if(!pointer||e.pointerId!==pointer.id)return
  const dx=e.clientX-pointer.x
  const dy=e.clientY-pointer.y
  if(!dragged&&(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy)*1.05))return
  if(!dragged)rail.setPointerCapture(e.pointerId)
  dragged=true
  const max=activeGroup.works.length-1
  shelfX=clamp(pointer.origin-dx/(cardWidth*0.72),-0.25,max+0.25)
  shelfGoal=shelfX
  startShelfLoop()
})
function dropPointer(e){
  if(!pointer)return
  if(dragged){
    const delta=(pointer.x-e.clientX)/(cardWidth*0.72)
    const step=Math.abs(delta)>0.12?Math.sign(delta)*Math.max(1,Math.round(Math.abs(delta))):0
    goToCard(Math.round(pointer.origin)+step)
  }
  pointer=null
}
addEventListener('pointerup',dropPointer)
addEventListener('pointercancel',()=>{pointer=null;goToCard(selectedIdx)})
rail.addEventListener('click',e=>{if(e.detail===0)dragged=false},true)

// Horizontal trackpad wheel only — suppress diagonal vertical jitter during horizontal swipe
let wheelLock=0,horizGestureUntil=0
wall.addEventListener('wheel',e=>{
  if(e.ctrlKey)return
  const now=performance.now()
  const ax=Math.abs(e.deltaX),ay=Math.abs(e.deltaY)
  const isHoriz=ax>4&&(ax>=ay*0.8||now<horizGestureUntil)
  if(!isHoriz)return
  horizGestureUntil=now+300
  e.preventDefault()
  if((selectedIdx<=0&&e.deltaX<0)||(selectedIdx>=activeGroup.works.length-1&&e.deltaX>0))return
  if(now-wheelLock<240)return
  wheelLock=now
  goToCard(selectedIdx+Math.sign(e.deltaX))
},{passive:false})

window.syncShelfToWork=globalIndex=>{
  const local=activeGroup.works.findIndex(w=>w.globalIndex===globalIndex)
  if(local>=0&&local!==selectedIdx)goToCard(local,false)
}

addEventListener('keydown',e=>{
  if($('dialog[open]')||e.altKey||e.ctrlKey||!['ArrowLeft','ArrowRight'].includes(e.key))return
  const r=wall.getBoundingClientRect()
  if(r.top>innerHeight*0.4||r.bottom<innerHeight*0.6)return
  e.preventDefault()
  goToCard(selectedIdx+(e.key==='ArrowLeft'?-1:1))
})

/* ===== MEASURE & HERO SCROLL LOOP ===== */
function measureCards(){
  const first=cardEntries.find(c=>!c.exiting)?.el
  if(first)cardWidth=first.offsetWidth||520
}
function measure(){
  flight=Math.max(1,home.offsetHeight-stage.offsetHeight)
  measureCards()
  anchors=all('#nav a').map(a=>[a,$(a.hash).offsetTop])
  queue()
  startShelfLoop()
}

let raf=0,lastTimeText='',lastIntroInert=false,lastInsideInert=true
function queue(){
  scrollingUntil=performance.now()+140
  if(!raf)raf=requestAnimationFrame(update)
}
function update(){
  raf=0
  const y=scrollY
  rawP=reduce.matches?0:clamp(y/flight,0,1)
  if(reduce.matches||Math.abs(rawP-smoothP)>0.38){
    smoothP=rawP
  }else if(Math.abs(rawP-smoothP)>0.0005){
    smoothP+=(rawP-smoothP)*0.24
    raf=requestAnimationFrame(update)
  }else{
    smoothP=rawP
  }

  const p=smoothP
  const n=Math.round(130*p)
  if(n!==target){
    dir=Math.sign(n-target)||1
    target=n
    paint()
    scheduleWarm()
  }
  if(!reduce.matches){
    const introAlpha=clamp(1-p/0.115,0,1)
    const dy=-clamp(p/0.115,0,1)*48
    const caption=clamp((p-0.55)/0.28,0,1)
    const shadeAlpha=Math.max(1-p*6,0.18,caption)

    introEl.style.opacity=introAlpha.toFixed(3)
    introEl.style.transform=`translate3d(0,${dy.toFixed(1)}px,0)`
    shadeEl.style.opacity=shadeAlpha.toFixed(3)
    insideEl.style.opacity=caption.toFixed(3)
    insideEl.style.pointerEvents=caption>0.65?'auto':'none'
    tickFill.style.transform=`scaleX(${p.toFixed(4)})`

    const iInert=p>0.11
    if(iInert!==lastIntroInert){introEl.inert=iInert;lastIntroInert=iInert}
    const cInert=caption<0.65
    if(cInert!==lastInsideInert){insideEl.inert=cInert;lastInsideInert=cInert}
    const tt='00:'+two(Math.floor(n/30))+':'+two(n%30)
    if(tt!==lastTimeText){timeEl.textContent=tt;lastTimeText=tt}
  }
  bar.classList.toggle('solid',y>home.offsetHeight-bar.offsetHeight)
  const active=anchors.filter(a=>a[1]<=y+innerHeight*0.32).at(-1)
  for(const [a] of anchors)a.classList.toggle('active',a===active?.[0])
}

/* ===== CLIENTS (НАШИ ЦЕНИТЕЛИ) ===== */
let review=0,quoteTimer=0
const quoteBox=$('.quote')
function renderQuote(){
  const r=reviews[review]
  $('.quote blockquote').textContent=r.text
  $('.author b').textContent=r.name
  $('.author span').textContent=r.role
  $('.author img').src='../v61/assets/review-portraits/'+portraits[review]+'.webp'
  $('#review-count').textContent=two(review+1)+' / '+two(reviews.length)
}
function quote(delta){
  review=(review+delta+reviews.length)%reviews.length
  if(!delta||reduce.matches){renderQuote();return}
  clearTimeout(quoteTimer)
  quoteBox.classList.add('fading')
  quoteTimer=setTimeout(()=>{
    renderQuote()
    quoteBox.classList.remove('fading')
  },160)
}
$('.controls .next').onclick=()=>quote(1)
$('.controls .prev').onclick=()=>quote(-1)
let finger
quoteBox.ontouchstart=e=>{finger=e.touches[0].clientX}
quoteBox.ontouchend=e=>{const diff=finger-e.changedTouches[0].clientX;if(Math.abs(diff)>55)quote(Math.sign(diff))}

logos.forEach(([name,path])=>{
  const plaque=document.createElement('div')
  plaque.className='plaque'
  const img=new Image()
  img.alt=name
  img.loading='lazy'
  img.src='../v61/assets/clients/'+path.split('.')[0]+'-light.png'
  plaque.append(img)
  $('#logos').append(plaque)
})
quote(0)

/* ===== CONTACT FORM ===== */
const form=$('#contacts form')
form.Phone.oninput=()=>form.Phone.setCustomValidity('')
form.onsubmit=async e=>{
  e.preventDefault()
  const data=Object.fromEntries(new FormData(form)),status=form.querySelector('p'),send=form.querySelector('button[type=submit]')
  data.Phone='+7'+data.Phone.replace(/\D/g,'').replace(/^[78](?=\d{10}$)/,'')
  if(!/^\+7\d{10}$/.test(data.Phone)){form.Phone.setCustomValidity('Введите 10 цифр после +7');form.Phone.reportValidity();return}
  const body=['Здравствуйте! Хочу обсудить проект с GoodDo.',data.name,data.Phone,data.email].filter(Boolean).join('\n')
  status.textContent='Отправьте письмо в почтовом приложении или напишите нам в Telegram'
  location.href='mailto:gooddoprod@gmail.com?subject='+encodeURIComponent('Расчёт проекта GoodDo')+'&body='+encodeURIComponent(body)
}

addEventListener('resize',measure)
addEventListener('scroll',queue,{passive:true})
mobile.addEventListener('change',resetHero)
reduce.addEventListener('change',()=>{resetHero();measure();startShelfLoop()})
document.fonts?.ready.then(measure)

// Smooth fly-in on clicking "Листайте вниз"
let trip=0
function interrupt(){cancelAnimationFrame(trip);trip=0}
for(const event of ['pointerdown','wheel','touchstart','keydown'])addEventListener(event,interrupt,{passive:true})
$('.bottom a').onclick=e=>{
  if(reduce.matches||scrollY>=flight*0.94)return
  e.preventDefault()
  const from=scrollY,t=performance.now(),duration=3200*(1-from/flight)
  function fly(now){
    const p=clamp((now-t)/duration,0,1)
    scrollTo({top:from+(flight-from)*p,behavior:'instant'})
    if(p<1)trip=requestAnimationFrame(fly)
  }
  trip=requestAnimationFrame(fly)
}

switchGroup('show',true)
measure()
update()
warm()
})()
