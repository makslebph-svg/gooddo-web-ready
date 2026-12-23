(()=>{
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
const clamp=(n,max=1)=>Math.max(0,Math.min(max,n))
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const bar=$('#bar'),burger=$('#burger')
function menu(on){bar.classList.toggle('open',on);burger.setAttribute('aria-expanded',String(on))}
burger.onclick=()=>menu(!bar.classList.contains('open'))
document.addEventListener('click',e=>{if(!burger.contains(e.target))menu(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
all('[data-reel]').forEach(b=>b.onclick=()=>window.openWork(-1))
$('.dial').innerHTML=Array.from({length:100},(_,i)=>'<path transform="rotate('+i*3.6+' 80 80)" d="M80 1V'+(i%5===0?24:15)+'"/>').join('')
// Every frame has an absolute scroll position. Keep compressed sources, decode only the immediate neighborhood.
const home=$('#home'),stage=$('.cinema'),canvas=$('#movie'),ctx=canvas.getContext('2d',{alpha:false})
const mobile=matchMedia('(max-aspect-ratio: 8/9)')
let target=0,last=-1,dir=1,epoch=0,decoding=0,loading=0
const frames=new Map(),blobs=new Map(),requests=new Set(),decodes=new Set(),errors=new Set()
function paint(){
 const best=Array.from(frames.keys()).sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0]
 if(best===undefined||best===last||Math.abs(target-best)>Math.abs(target-last)&&last>=0)return
 const img=frames.get(best)
 if(canvas.width!==img.width){canvas.width=img.width;canvas.height=img.height}
 ctx.drawImage(img,0,0);last=best
}
function warm(){
 if(reduce.matches)return
 const e=epoch
 const order=[]
 for(let n=0;n<=130;n++){
   if(target+dir*n>=0&&target+dir*n<=130)order.push(target+dir*n)
   if(n&&target-dir*n>=0&&target-dir*n<=130)order.push(target-dir*n)
 }
 const near=order.slice(0,mobile.matches?13:17)
 for(const [i,img] of frames)if(!near.includes(i)&&i!==last){img.close?.();frames.delete(i)}
 for(const i of near){
   if(decoding>=3)break
   if(!blobs.has(i)||decodes.has(i)||frames.has(i)||errors.has(i))continue
   decoding++;decodes.add(i)
   const decode=async()=>{
     const blob=blobs.get(i)
     if(window.createImageBitmap){try{return await createImageBitmap(blob)}catch{}}
     const img=new Image();img.src=URL.createObjectURL(blob)
     try{await img.decode();return img}finally{URL.revokeObjectURL(img.src)}
   }
   decode().then(img=>{if(e!==epoch){img.close?.();return}frames.set(i,img);paint()}).catch(()=>{if(e===epoch)errors.add(i)}).finally(()=>{decoding--;decodes.delete(i);warm()})
 }
 for(const i of order){
  if(loading>=5)break
  if(blobs.has(i)||requests.has(i)||errors.has(i))continue
  if(navigator.connection?.saveData&&Math.abs(target-i)>10)continue
  requests.add(i);loading++
  fetch('assets/'+(mobile.matches?'phone/':'flight/')+String(i).padStart(3,'0')+'.webp').then(r=>{if(!r.ok)throw Error();return r.blob()}).then(b=>{if(e===epoch)blobs.set(i,b)}).catch(()=>{if(e===epoch)errors.add(i)}).finally(()=>{loading--;requests.delete(i);warm()})
 }
}
function reset(){
 epoch++;last=-1
 frames.forEach(b=>b.close?.());frames.clear();blobs.clear();errors.clear()
 canvas.width=0;warm();queue()
}
const collection=$('#cases'),wall=$('.showroom'),rail=$('#rail'),items=window.works
const two=n=>String(n).padStart(2,'0')
let selected=-1,x=0,range=0,start=0,flight=0,width=0,anchors=[]
const tabs=[]
const cards=items.map((w,i)=>{
 if(!i||items[i-1].group!==w.group){
  const b=document.createElement('button')
  b.textContent=({show:'Ивенты',ai:'Графика и AI',film:'Постановка',reportage:'Репортажи'})[w.group]
  b.onclick=()=>move(i);$('#categories').append(b);tabs.push([b,w.group])
 }
 const art=document.createElement('button');art.className='exhibit';art.setAttribute('aria-label','Смотреть '+w.title)
 art.innerHTML='<img draggable="false" decoding="async" loading="lazy" alt=""><span><svg><use href="#tri"/></svg></span>'
 art.querySelector('img').src=w.poster
 const echo=document.createElement('i');echo.className='echo';art.append(echo)
 art.querySelector('img').onload=()=>echo.style.backgroundImage='url("'+w.poster+'")'
 art.onclick=()=>{if(!dragged)i===selected?window.openWork(i):move(i)}
 rail.append(art);$('.marks').append(document.createElement('i'))
 return art
})
function measure(){
 start=collection.offsetTop;range=collection.offsetHeight-wall.offsetHeight
 flight=home.offsetHeight-stage.offsetHeight;width=cards[0].offsetWidth
 anchors=all('#nav a').map(a=>[a,$(a.hash).offsetTop])
 queue()
}
function move(i,animate=true){
 i=clamp(i,items.length-1)
 if(reduce.matches){layout(i);return}
 if(Math.abs(scrollY-(start+range*i/(items.length-1)))<1){follow(i);return}
 scrollTo({top:start+range*i/(items.length-1),behavior:animate?'smooth':'instant'})
}
const before=$('.galleryFoot .prev'),after=$('.galleryFoot .next')
before.onclick=()=>move(selected-1);after.onclick=()=>move(selected+1)
let settle=0,snap=0,goal=0
// The wall catches up to the wheel and centers on release without moving the document.
function approach(){
 if(!snap)snap=requestAnimationFrame(function step(){
   snap=0
   const gap=goal-x
   if(Math.abs(gap)<.002){layout(goal);return}
   layout(x+gap*.29)
   approach()
 })
}
function follow(v){
 clearTimeout(settle)
 goal=v
 if(dragged&&pointer||Math.abs(v-x)>2.4){
   cancelAnimationFrame(snap);snap=0;layout(v)
 }else approach()
 if(!pointer)settle=setTimeout(()=>{goal=Math.round(v);approach()},185)
}
function layout(v){
 x=v
 const current=Math.round(v)
 if(current!==selected){
  selected=current;const w=items[current]
  $('#title').textContent=w.title
  $('#counter').textContent=two(current+1)+' / '+two(items.length)
  tabs.forEach(([b,g])=>b.setAttribute('aria-current',String(w.group===g)))
  all('.marks i').forEach((el,i)=>el.classList.toggle('on',i===current))
  before.disabled=!current;after.disabled=current===items.length-1
 }
 cards.forEach((art,i)=>{
  const d=i-v,k=Math.min(1,Math.abs(d))
  art.hidden=Math.abs(d)>2
  if(art.hidden)return
  art.tabIndex=i===current?0:-1
  art.style.zIndex=String(100-Math.round(30*Math.abs(d)))
  art.style.transform='translate(-50%,-50%) translate3d('+d*width*1.105+'px,0,'+(-k*width*.14)+'px) rotateY('+(-d*13)+'deg)'
  art.style.opacity=1-.46*k
  art.firstElementChild.nextElementSibling.style.opacity=1-k
 })
}
let pointer=null,dragged=false
rail.addEventListener('pointerdown',e=>{dragged=false;pointer={x:e.clientX,y:e.clientY,origin:x,id:e.pointerId}})
rail.addEventListener('pointermove',e=>{
 if(!pointer||e.pointerId!==pointer.id)return
 const dx=e.clientX-pointer.x
 if(!dragged&&(Math.abs(dx)<8||Math.abs(dx)<Math.abs(e.clientY-pointer.y)))return
 if(!dragged)rail.setPointerCapture(e.pointerId)
 dragged=true;move(pointer.origin-dx/width,false)
})
function drop(e){
 if(!pointer)return
 if(dragged){
 const delta=(pointer.x-e.clientX)/width
 move(clamp(Math.round(pointer.origin)+(Math.abs(delta)>.1?Math.sign(delta)*Math.max(1,Math.round(Math.abs(delta))):0),items.length-1))
 }
 pointer=null
}
addEventListener('pointerup',drop);addEventListener('pointercancel',()=>{pointer=null})
rail.addEventListener('click',e=>{if(e.detail===0)dragged=false},true)
wall.addEventListener('wheel',e=>{
 if(e.ctrlKey||Math.abs(e.deltaX)<=Math.abs(e.deltaY))return
 if((x<=0&&e.deltaX<0)||(x>=items.length-1&&e.deltaX>0))return
 e.preventDefault();move(x+e.deltaX/width,false)
},{passive:false})
addEventListener('keydown',e=>{
 if($('dialog[open]')||e.altKey||e.ctrlKey||!['ArrowLeft','ArrowRight'].includes(e.key))return
 const r=wall.getBoundingClientRect()
 if(r.top>innerHeight*.25||r.bottom<innerHeight*.75)return
 e.preventDefault();move(selected+(e.key==='ArrowLeft'?-1:1))
})
let raf=0
function queue(){if(!raf)raf=requestAnimationFrame(update)}
function update(){
 raf=0
 const y=scrollY,p=reduce.matches?0:clamp(y/flight),n=Math.round(130*p)
 if(n!==target){dir=Math.sign(n-target);target=n;paint();warm()}
 const caption=clamp((p-.55)/.28)
 stage.style.setProperty('--intro',clamp(1-p/.115))
 stage.style.setProperty('--dy',-clamp(p/.115)*55+'px')
 stage.style.setProperty('--shade',Math.max(1-p*6,.19,caption))
 stage.style.setProperty('--inside',caption)
 stage.style.setProperty('--progress',p*100+'%')
 $('.intro').inert=p>.11;$('.inside').inert=caption<.65
 $('#time').textContent='00:'+two(Math.floor(n/30))+':'+two(n%30)

 bar.classList.toggle('solid',y>home.offsetHeight-bar.offsetHeight)
 let active=anchors.filter(a=>a[1]<=y+innerHeight*.28).at(-1)
 for(const [a] of anchors)a.classList.toggle('active',a===active?.[0])
 if(!reduce.matches&&y>start-innerHeight*1.6&&y<start+range+innerHeight*1.6)follow(clamp((y-start)/range)*(items.length-1))
}
let review=0
function quote(delta){
 review=(review+delta+reviews.length)%reviews.length
 const r=reviews[review]
 $('.quote blockquote').textContent=r.text;$('.author b').textContent=r.name;$('.author span').textContent=r.role
 $('.author img').src='../v61/assets/review-portraits/'+portraits[review]+'.webp'
}
$('.controls .next').onclick=()=>quote(1);$('.controls .prev').onclick=()=>quote(-1)
let finger
$('.quote').ontouchstart=e=>finger=e.touches[0].clientX
$('.quote').ontouchend=e=>{const diff=finger-e.changedTouches[0].clientX;if(Math.abs(diff)>55)quote(Math.sign(diff))}
logos.forEach(([name,path])=>{const img=new Image();img.alt=name;img.src='../v61/assets/clients/'+path.split('.')[0]+'-light.png';$('#logos').append(img)})
quote(0)
const form=$('#contacts form')
form.Phone.oninput=()=>form.Phone.setCustomValidity('')
form.onsubmit=async e=>{
 e.preventDefault()
 const data=Object.fromEntries(new FormData(form)),status=form.querySelector('p'),send=form.querySelector('button')
 data.Phone='+7'+data.Phone.replace(/\D/g,'').replace(/^[78](?=\d{10}$)/,'')
 if(!/^\+7\d{10}$/.test(data.Phone)){form.Phone.setCustomValidity('Введите 10 цифр после +7');form.Phone.reportValidity();return}
 const body=['Здравствуйте! Хочу обсудить проект с GoodDo.',data.name,data.Phone,data.email].filter(Boolean).join('\n')
 status.textContent='Отправьте письмо в почтовом приложении. Если оно не открылось, напишите на gooddoprod@gmail.com'
 location.href='mailto:gooddoprod@gmail.com?subject='+encodeURIComponent('Расчёт проекта GoodDo')+'&body='+encodeURIComponent(body)
}
addEventListener('resize',measure);addEventListener('scroll',queue,{passive:true})
mobile.addEventListener('change',reset);reduce.addEventListener('change',()=>{clearTimeout(settle);cancelAnimationFrame(snap);snap=0;reset();measure();layout(0)})
new ResizeObserver(measure).observe(document.body)
// A click on the scroll cue travels linearly to the final interior frame.
let trip=0
function interrupt(){cancelAnimationFrame(trip);trip=0}
for(const event of ['pointerdown','wheel','touchstart','keydown'])addEventListener(event,interrupt,{passive:true})
$('.bottom a').onclick=e=>{
 if(reduce.matches||scrollY>=flight*.94)return
 e.preventDefault()
 const from=scrollY,t=performance.now(),duration=3500*(1-from/flight)
 function fly(now){
   const p=clamp((now-t)/duration)
   scrollTo({top:from+(flight-from)*p,behavior:'instant'})
   if(p<1)trip=requestAnimationFrame(fly)
 }
 trip=requestAnimationFrame(fly)
}
measure();layout(0);update();warm()
})()
