// The atrium holds at rest; the first scroll begins a gradual descent.
const film = document.getElementById('scroll-film');
const journey = document.getElementById('journey');
const stage = journey.querySelector('.stage');
const loading = document.getElementById('loading');
const portfolio = document.getElementById('demo');
const heroCopy = document.getElementById('hero-copy');
const finalScene = document.getElementById('final-scene');
const chapters = [...document.querySelectorAll('[data-progress]')];
const chapterNav = document.querySelector('.route-nav');
const clientsNavButton = chapterNav.querySelector('[data-route="clients"]');
let currentNavButton = chapterNav.querySelector('[aria-current="step"]');

const titles = [...document.querySelectorAll('.story-title')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = n => Math.max(0,Math.min(1,n));
const clips = window.GOODDO_VIDEO_CLIPS;
const teamConfig=window.GOODDO_TEAM;
const segments = [];
let total = 0;
function add(kind, start, end, weight, hall = -1) {
  const segment = {kind,start,end,weight,hall,offset:total};
  segments.push(segment); total += weight;
  return segment;
}
const holds=[];
let titleSegment, approachSegment, reelSegment;
// The stops and transitions share one seekable media timeline.
const frame=1/window.GOODDO_ROUTE_MEDIA.fps;
const lastFrame=clip=>clip.end-frame;
const descentEnd=clips[0].start+1.25;
add('hero',clips[0].start,descentEnd,4);
add('travel',descentEnd,lastFrame(clips[0]),clips[0].end-descentEnd);
titleSegment=add('titles',lastFrame(clips[0]),lastFrame(clips[0]),4);
const reelPoint=window.GOODDO_ROUTE_MEDIA.showreelTime;
approachSegment=add('approach',titleSegment.end,reelPoint,3);
reelSegment=add('showreel',reelPoint,reelPoint,6);
add('portal',reelPoint,lastFrame(clips[1]),clips[1].end-reelPoint,0);
holds.push(add('hall',lastFrame(clips[1]),lastFrame(clips[1]),4,0));
for(let i=2;i<=4;i++){
  // The staged hall holds on the new first frame, with the correct view inside its painting.
  const arrival=i===3?clips[4].start:lastFrame(clips[i]);
  add('travel',clips[i].start,arrival,clips[i].end-clips[i].start,i-1);
  holds.push(add('hall',arrival,arrival,4,i-1));
}
const atriumFrame=lastFrame(clips.at(-1));
const clientsEntry=clips[5];
const clientFrame=lastFrame(clientsEntry);
add('clients-entry',clientsEntry.start,clientFrame,clientsEntry.end-clientsEntry.start);
const clientsHold=add('clients',clientFrame,clientFrame,4);
const teamArrival=clips[6];
add('team-entry',teamArrival.start,teamConfig.people[0].time,teamArrival.end-teamArrival.start);
const teamHolds=[];
teamConfig.people.forEach((person,index)=>{
  const hold=add('team-hold',person.time,person.time,3.2);
  hold.teamIndex=index;teamHolds.push(hold);
  if(index<teamConfig.people.length-1){
    const clip=clips[7+index];
    const travel=add('team-travel',person.time,teamConfig.people[index+1].time,clip.end-clip.start);
    travel.teamIndex=index;travel.teamFrom=person.time;travel.teamTo=teamConfig.people[index+1].time;
  }
});
const teamExit=add('team-exit',teamConfig.people.at(-1).time,atriumFrame,clips.at(-1).end-clips.at(-1).start);
const finale=add('final',atriumFrame,atriumFrame,6);
const stagePositions=[
  0,
  titleSegment.offset+titleSegment.weight*.5,
  reelSegment.offset+reelSegment.weight*.5,
  ...holds.map(hold=>hold.offset+hold.weight*.68),
  clientsHold.offset+clientsHold.weight*.5,
  ...teamHolds.map(hold=>hold.offset+hold.weight*.68),
  finale.offset+finale.weight*.42
];
const chapterPositions=[0,titleSegment.offset+titleSegment.weight*.5,reelSegment.offset+reelSegment.weight*.5,holds[0].offset+holds[0].weight*.68,teamHolds[0].offset+teamHolds[0].weight*.68,finale.offset+finale.weight*.42];
let ready=false, targetTime=0, request=0, lastSeek=0;
let lastRoutePosition=0;
film.poster='../v61/assets/route-v27/hero.webp';
const connection = navigator.connection;
const lightweightRoute = connection?.saveData || ['slow-2g','2g','3g'].includes(connection?.effectiveType);
const routeMedia = window.GOODDO_ROUTE_MEDIA;
const normalSource = matchMedia('(max-width:760px)').matches ? routeMedia.mobile : routeMedia.desktop;
// The opening WebP is the exact first frame. Assigning video.src (even with
// metadata preload) starts range requests in Chrome before the visitor moves.
let staticRoute = false, routeWatchdog = 0;
function startRouteMedia() {
  if (staticRoute || film.hasAttribute('src')) return;
  film.src = lightweightRoute ? '../assets/route-v27/route-lite-v56.mp4' : normalSource;
  routeWatchdog = setTimeout(useStaticRoute, 15000);
}
function useStaticRoute() {
  if (staticRoute) return;
  staticRoute = true;
  ready = false;
  clearTimeout(routeWatchdog);
  journey.classList.add('static-route');
  film.classList.remove('ready');
  const target = flightTarget;
  if (flight) stopFlight();
  else clearMenuPlayback();
  if (target >= 0) scrollTo({top:routeTop(target), behavior:'instant'});
  syncScroll();
  showGallery();
}
film.muted=true;

const menuFlightData=window.GOODDO_MENU_FLIGHT;
const menuFlightTracks={};
// Neighboring moves are finite, pre-retimed 60 fps clips.
const stops=[segments[0],titleSegment,reelSegment,...holds,clientsHold,...teamHolds,finale];
const moveFrames=[288,126,174,192,192,174,192,180,162,162,168,252];
const neighbors=new Map();
function prepareHallTrack(i,j){
  if(staticRoute || reducedMotion.matches || j<0 || j>=stops.length)return;
  const size=lightweightRoute || matchMedia('(max-width:760px)').matches?'mobile':'desktop';
  const n=Math.min(i,j);
  const name=n===3?'halls':'move'+String(n).padStart(2,'0');
  const key=name+'-'+size+(i<j?'-next':'-back');
  if(!neighbors.has(key)){
    const video=document.createElement('video');
    video.className='menu-flight-video hall-track';
    video.muted=true;
    video.playsInline=true;
    video.preload=connection?.saveData?'metadata':'auto';
    video.setAttribute('aria-hidden','true');
    video.src='../v63/assets/route-v27/'+key+'.mp4?v=63';
    film.after(video);
    neighbors.set(key,video);
  }
  return neighbors.get(key);
}
function warmNeighbors(i){
  if(staticRoute || i<0 || !film.hasAttribute('src'))return;
  const keep=[prepareHallTrack(i,i+1),prepareHallTrack(i,i-1),menuPlayback?.video];
  for(const [key,video] of neighbors){
    if(keep.includes(video))continue;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
    neighbors.delete(key);
  }
}
function hallInterval(from,to){
  const which=p=>stops.findIndex(h=>p>=h.offset && p<h.offset+h.weight);
  const i=which(from),j=which(to);
  if(i<0 || j<0 || Math.abs(i-j)!==1)return null;
  const track=prepareHallTrack(i,j);
  if(!track || track.error)return null;
  const frames=moveFrames[Math.min(i,j)];
  return {i,j,track,start:0,end:(frames-1)/60,duration:frames*1000/60,arrival:stops[j].start};
}
function prepareMenuTrack(direction) {
  if (staticRoute || !menuFlightData || reducedMotion.matches || menuFlightTracks[direction]) return;
  const video = document.createElement('video');
  video.className = 'menu-flight-video';
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.setAttribute('aria-hidden', 'true');
  video.src = menuFlightData[direction];
  film.after(video);
  menuFlightTracks[direction] = video;
}
// Preload only the direction the visitor is about to use.
journey.addEventListener('pointerdown', event => {
  const button = event.target.closest('[data-progress],button[data-hall],[data-route="clients"]');
  if (!button || (button.id === 'cases-nav-trigger' && !matchMedia('(max-width:960px)').matches)) return;
  let target = chapterPositions[chapters.indexOf(button)];
  if (button.hasAttribute('data-hall')) target = holds[Number(button.dataset.hall)].offset;
  if (button === clientsNavButton) target = clientsHold.offset;
  if (Math.abs(target - lastRoutePosition) > 3) {
    if (hallInterval(lastRoutePosition,target)) return;
    prepareMenuTrack(target > lastRoutePosition ? 'forward' : 'reverse');
  }
});
function schedule(){if(!request)request=requestAnimationFrame(render);}
// Seeking to an exact frame boundary can decode the previous shot after
// timestamp rounding (especially at the cuts into the reel and the third hall).
function routeSeekTime(time){
  const start=Math.round(time/frame)*frame;
  return Math.max(0,Math.min(start,film.duration-frame)+frame*.35);
}
function render(now){
  request=0;
  if(!ready||document.hidden||directMenuFlight&&menuPlayback)return;
  if(film.seeking&&now-lastSeek<450)return;
  // Many displays refresh several times per frame of the 24 fps route.
  const time=routeSeekTime(targetTime);
  if(Math.abs(film.currentTime-time)>frame*.49){lastSeek=now;film.currentTime=time;}
}
const routeScrollableHeight=()=>Math.max(1,journey.offsetHeight-stage.offsetHeight);
const routeTop=position=>journey.offsetTop+position/total*routeScrollableHeight();
const routePosition=()=>clamp((scrollY-journey.offsetTop)/routeScrollableHeight())*total;
let flight=0,flightTarget=-1,lastFlightEnd=-Infinity;
let directMenuFlight=false;
let menuPlayback=null;
function updateMenuFlightBlur(playback, progress, sourceTime) {
  const {video, start, end} = playback;
  // Fade over the first and last 140 ms, with shorter ramps on short jumps.
  const edge = Math.min(.3, .14 / (end - start));
  const ramp = clamp(Math.min(progress, 1 - progress) / edge);
  const strength = ramp * ramp * (3 - 2 * ramp);
  const vertical = Math.max(clamp((4.5 - sourceTime) / 1.5), clamp((sourceTime - (atriumFrame - 2.5)) / 1.5));
  const crop = parseFloat(video.style.objectPosition) / 100;
  window.galleryCinema?.streak(video, strength, vertical, crop);
}
let frozenTrack=null;
function releaseFrozenTrack(){
  frozenTrack?.classList.remove('is-visible');
  frozenTrack=null;
}
function clearMenuPlayback(){
  releaseFrozenTrack();
  window.galleryCinema?.clear();
  if(!menuPlayback)return;
  menuPlayback.video.pause();
  menuPlayback.video.classList.remove('is-visible');

  menuPlayback=null;
  if(!flight && !directMenuFlight && previousSegment)warmNeighbors(stops.indexOf(previousSegment));
}
// Keep the camera on its hold until the optical effect is fully gone.
let reelDeparture = null;
function waitForReel(position, proceed) {
  const stay = position >= reelSegment.offset && position < reelSegment.offset + reelSegment.weight;
  if (reelDeparture) {
    // Coalesce wheel inertia, but honour a new menu choice or reversal.
    reelDeparture.next = stay ? null : proceed;
    return true;
  }
  if (stay || staticRoute || reducedMotion.matches || !document.querySelector('#glass-scene.projecting')) return false;
  stopFlight();
  reelDeparture = {next:proceed};
  window.retractGlassScene().then(() => {
    const next = reelDeparture.next;
    reelDeparture = null;
    if (next) next();
    else window.updateGlassScene(0);
  });
  return true;
}
function stopFlight(){
  if (reelDeparture) reelDeparture.next = null;
  const wasPlayingMenuFlight=directMenuFlight&&menuPlayback;
  if(flight)cancelAnimationFrame(flight);
  flight=0;
  flightTarget=-1;
  directMenuFlight=false;
  journey.classList.remove('is-menu-flying');
  clearMenuPlayback();
  if(wasPlayingMenuFlight){
    scrollTo({top:routeTop(lastRoutePosition),behavior:'instant'});
    syncScroll();
  }
  window.stopStudioSequence?.();
}
function menuVideoTime(sourceTime){
  const {sourceTimes,fps}=menuFlightData;
  let low=0, high=sourceTimes.length-1;
  if(sourceTime<=sourceTimes[low])return 0;
  if(sourceTime>=sourceTimes[high])return high/fps;
  while(high-low>1){
    const mid=(low+high)>>1;
    if(sourceTimes[mid]<sourceTime)low=mid;
    else high=mid;
  }
  const fraction=(sourceTime-sourceTimes[low])/(sourceTimes[high]-sourceTimes[low]);
  return (low+fraction)/fps;
}
function menuSourceTime(interval,fraction){
  const {sourceTimes,fps}=menuFlightData;
  const trackTime=interval.start+(interval.end-interval.start)*fraction;
  const forwardFrame=interval.direction==='reverse'?sourceTimes.length-1-trackTime*fps:trackTime*fps;
  const index=Math.max(0,Math.min(sourceTimes.length-1,forwardFrame));
  const first=Math.floor(index),second=Math.min(first+1,sourceTimes.length-1);
  return sourceTimes[first]+(sourceTimes[second]-sourceTimes[first])*(index-first);
}
function menuInterval(origin,destination){
  if(!menuFlightData)return null;
  const reverse=origin>destination;
  const first=menuVideoTime(origin), last=menuVideoTime(destination);
  const endTime=(menuFlightData.sourceTimes.length-1)/menuFlightData.fps;
  const start=reverse?endTime-first:first;
  const end=reverse?endTime-last:last;
  return {start,end,duration:(end-start)*1000,direction:reverse?'reverse':'forward'};
}
function startMenuPlayback(interval,destinationTime){
  if(!interval)return;
  if (!interval.track) prepareMenuTrack(interval.direction);
  const video=interval.track || menuFlightTracks[interval.direction];
  if(!video || video.error)return;
  const playback={video,start:interval.start,end:interval.end,destinationTime,visible:false,landingPrimed:false};
  try{
    if (video.currentTime!==interval.start) video.currentTime=interval.start;
    menuPlayback=playback;
    video.play().catch(()=>{if(menuPlayback===playback)clearMenuPlayback();});
  }catch{
    if(menuPlayback===playback)clearMenuPlayback();
  }
}
function releaseArrivalFrame(){
  if(directMenuFlight||!menuPlayback)return;
  if(!menuPlayback.visible||(!film.seeking&&film.readyState>=2&&Math.abs(film.currentTime-routeSeekTime(targetTime))<frame*.49)){
    clearMenuPlayback();
  }
}
function revealArrival(){
  if(!menuPlayback)return;
  menuPlayback.video.pause();
  // The seek may have finished while the flight was still on top.
  decodedFrame();
}
function flyTo(position,options={}){
  if (waitForReel(position, () => flyTo(position,options))) return;
  const destination = stops.find(s => position >= s.offset && position < s.offset+s.weight);
  if (destination?.kind === 'hall') window.preparePortfolioHall?.(destination.hall);
  if (destination?.kind === 'team-hold') window.prepareTeamStill?.(destination.teamIndex);
  if (destination === clientsHold) window.GooddoClients?.prepare();
  const reverse=options.reverse;
  if(reverse){
    cancelAnimationFrame(flight);
    frozenTrack=menuPlayback.video;
    frozenTrack.pause();
    menuPlayback=null;
  }else stopFlight();
  const from=scrollY,to=routeTop(position),distance=Math.abs(to-from);
  if(!reverse&&(staticRoute||reducedMotion.matches||distance<2)){scrollTo({top:to,behavior:'instant'});options.onComplete?.();return;}
  const current=reverse?stagePositions[reverse.j]:routePosition();
  const originTime=reverse?stops[reverse.j].start:targetTime;
  const hall=reverse?.interval || hallInterval(current,position);
  if(reverse)hall.start=reverse.time;
  const interval=hall || (options.directMenu?menuInterval(originTime,options.destinationTime):null);
  if(hall) options={...options,directMenu:true,destinationTime:hall.arrival};
  if(interval&&interval.duration<35){
    scrollTo({top:to,behavior:'instant'});
    options.onComplete?.();
    return;
  }
  // Allocate motion time by footage travelled, not by the scroll height of a hold.
  // This avoids spending half a gesture on a still showreel/hall before moving.
  const low=Math.min(current,position),high=Math.max(current,position);
  let pieces=segments.filter(s=>s.offset<high&&s.offset+s.weight>low).map(s=>{
    const a=Math.max(low,s.offset),b=Math.min(high,s.offset+s.weight),fraction=(b-a)/s.weight;
    const footage=Math.abs(s.end-s.start);
    // Direct menu jumps skip stationary frames entirely.
    const seconds=options.directMenu?footage:s.kind==='approach'?5:footage;
    const cost=options.directMenu?seconds*fraction:Math.max(.06,(seconds||.22)*fraction);
    return {a,b,cost};
  }).filter(piece=>piece.cost>0);
  if(position<current)pieces=pieces.reverse().map(s=>({...s,a:s.b,b:s.a}));
  const motionCost=pieces.reduce((sum,s)=>sum+s.cost,0);
  if(!motionCost){
    scrollTo({top:to,behavior:'instant'});
    options.onComplete?.();
    return;
  }
  let duration=options.directMenu ? (interval?.duration ?? Math.min(2600,motionCost/atriumFrame*2600))
    : Math.min(6500,Math.max(850,motionCost*1000))*(low>=titleSegment.offset?.5:1);
  if (!hall && options.touch && low >= titleSegment.offset) {
    duration = Math.min(3800, Math.max(1150, motionCost * 630));
  }
  const positionAt=fraction=>{
    let remaining=fraction*motionCost;
    for(const piece of pieces){if(remaining<=piece.cost)return piece.a+(piece.b-piece.a)*remaining/piece.cost;remaining-=piece.cost}
    return position;
  };
  let started=performance.now(), lastTick=started, lastVideoTime=-1;
  flightTarget=position;
  directMenuFlight=Boolean(options.directMenu);
  if(directMenuFlight){
    if(!hall)journey.classList.add('is-menu-flying');
    window.galleryCinema?.scene({kind:'travel'},true);
    previousSegment = null;
    window.updateGlassScene?.(-1);
    startMenuPlayback(interval,options.destinationTime);
    if(menuPlayback)menuPlayback.move=hall;
  }
  // Request the short foreground clip before its destination background.
  startRouteMedia();
  const renderFlight=now=>{
    let p=clamp((now-started)/duration);
    const playback=menuPlayback;
    if(playback){
      const {video,start,end}=playback;
      if(hall && video.currentTime!==lastVideoTime){
        lastTick=now;
        lastVideoTime=video.currentTime;
      }
      if(playback.visible||(!video.paused&&video.readyState>=2&&!video.seeking)){
        // Give the compositor a paint with the flight layer on top before
        // seeking the background. Otherwise the destination can flash at takeoff.
        if(playback.visible&&!playback.landingPrimed&&ready){
          playback.landingPrimed=true;
          film.currentTime=routeSeekTime(playback.destinationTime);
        }
        if(!playback.visible){
          journey.classList.add('is-menu-flying');
          video.classList.add('is-visible');
          releaseFrozenTrack();
          playback.visible=true;
        }
        p=hall?clamp(video.currentTime/end):clamp((video.currentTime-start)/(end-start));
      }else if(!playback.visible&&now-started>(hall?1800:220)){
        clearMenuPlayback();
      }else if(!playback.visible){
        p=0;
      }
      if(hall){
        if(video.ended)p=1;
        else if(video.error || now-lastTick>2400)clearMenuPlayback();
      }else if(now-started>=2820)p=1;
    }
    if(hall && !menuPlayback && directMenuFlight){
      releaseFrozenTrack();
      // If playback is unavailable, continue on the original scroll timeline.
      directMenuFlight=false;
      journey.classList.remove('is-menu-flying');
      started=now-duration*clamp(lastVideoTime/hall.end);
      p=clamp(lastVideoTime/hall.end);
      syncScroll();
    }
    const eased=p*p*(3-2*p);
    const sourceTime=hall?originTime+(hall.arrival-originTime)*eased:interval?menuSourceTime(interval,p):null;
    if(menuPlayback){
      menuPlayback.video.style.objectPosition=window.teamObjectPosition(sourceTime);
      if (!hall && menuPlayback.visible) updateMenuFlightBlur(menuPlayback, p, sourceTime);
    }
    if (interval) window.galleryCinema?.move(sourceTime);
    const progress=interval && !hall?clamp((sourceTime-originTime)/(options.destinationTime-originTime)):eased;
    const currentPosition=p<1?positionAt(progress):position;
    if(menuPlayback&&p<1){
      // The native video runs independently of browser scrolling and scene layout.
      lastRoutePosition=currentPosition;
      document.getElementById('journey-progress').style.transform=`scaleX(${currentPosition/total})`;
    }else{
      scrollTo({top:routeTop(currentPosition),behavior:'instant'});
    }
    if(p<1){
      flight=requestAnimationFrame(renderFlight);
    }else{
      flight=0;
      flightTarget=-1;
      directMenuFlight=false;
      lastFlightEnd=performance.now();
      journey.classList.remove('is-menu-flying');
      syncScroll();
      revealArrival();
      options.onComplete?.();
    }
  };
  flight=requestAnimationFrame(renderFlight);
}
function goTo(position){
  const segment=segments.find(s=>position<s.offset+s.weight)||segments.at(-1);
  const progress=clamp((position-segment.offset)/segment.weight);
  const destinationTime=segment.start+(segment.end-segment.start)*progress;
  recordSection(segment, true);
  flyTo(position,{directMenu:true,destinationTime});
}
function goToHall(index){
  const hall=holds[index];
  goTo(hall.offset+hall.weight*.68);
}
document.querySelector('#hero-showreel').addEventListener('click',()=>{
  // Keep video.play() inside the original user gesture, including on iOS.
  stopFlight();
  recordSection(reelSegment,true);
  scrollTo({top:routeTop(chapterPositions[2]),behavior:'instant'});
  syncScroll({playReel:true});
});
document.querySelector('#hero-scroll').addEventListener('click',()=>advanceStage(1));
function advanceStage(direction, touch = false){
  if(flight){
    // Trackpad inertia cannot skip a scene, but an opposite gesture reverses it.
    const moving=Math.sign(flightTarget-(directMenuFlight?lastRoutePosition:routePosition()));
    if(direction===moving)return;
    const move=menuPlayback?.move;
    if(move && frozenTrack)return;
    if(move && !menuPlayback.visible){
      // Reversing before the first frame should leave us at the departure stop.
      stopFlight();
      return;
    }
    if(move && menuPlayback.visible && !reducedMotion.matches){
      // Reverse at the corresponding frame, retaining the last image during decoding.
      const interval=hallInterval(stagePositions[move.j],stagePositions[move.i]);
      if(interval){
        const time=Math.min(interval.end-1/60,Math.max(0,move.end-menuPlayback.video.currentTime));
        flyTo(stagePositions[move.i],{touch,reverse:{j:move.j,time,interval}});
        return;
      }
    }
    stopFlight();
  }
  const position=routePosition();
  const tolerance=Math.max(.02,total*.0005);
  const next=direction>0
    ?stagePositions.findIndex(stop=>stop>position+tolerance)
    :stagePositions.findLastIndex(stop=>stop<position-tolerance);
  if(next<0)return;
  flyTo(stagePositions[next], {touch});
}
function routeInputAllowed(target){
  return !document.querySelector('dialog[open]')
    && !document.fullscreenElement
    && !(target instanceof Element&&target.closest('input,textarea,select,[contenteditable],.route-nav,#cases-subnav'));
}
function innerScrollAvailable(target,direction){
  let area=target instanceof Element?target.closest('[data-route-scroll]'):null;
  while(area){
    if(direction>0?area.scrollTop+area.clientHeight<area.scrollHeight-2:area.scrollTop>2)return true;
    area=area.parentElement?.closest('[data-route-scroll]');
  }
  return false;
}
let lastWheelEvent=-Infinity;
addEventListener('wheel',event=>{
  if(event.defaultPrevented||event.ctrlKey||!routeInputAllowed(event.target)||Math.abs(event.deltaY)<2||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
  if(innerScrollAvailable(event.target,Math.sign(event.deltaY)))return;
  if(scrollY<journey.offsetTop-2||scrollY>journey.offsetTop+routeScrollableHeight()+2)return;
  event.preventDefault();
  const now=performance.now(),newGesture=now-lastWheelEvent>130;lastWheelEvent=now;
  if(!flight&&!newGesture&&(reelDeparture||now-lastFlightEnd<180))return;
  advanceStage(Math.sign(event.deltaY));
},{passive:false});
addEventListener('keydown',event=>{
  if(event.defaultPrevented||!routeInputAllowed(event.target)||event.altKey||event.ctrlKey||event.metaKey)return;
  if(event.key===' '&&event.target.closest?.('button,a,summary'))return;
  const direction=['ArrowDown','PageDown',' '].includes(event.key)?1:['ArrowUp','PageUp'].includes(event.key)?-1:0;
  if(!direction)return;
  if(innerScrollAvailable(event.target,direction))return;
  event.preventDefault();
  advanceStage(direction);
});
function advanceTouchRoute(direction) {
  if (journey.dataset.segment !== 'hall' || flight) {
    advanceStage(direction, true);
    return;
  }
  const next = holds[Number(portfolio.dataset.hallIndex) + direction];
  const destination = next || (direction < 0 ? reelSegment : clientsHold);
  recordSection(destination, true);
  flyTo(destination.offset + destination.weight * (next ? .68 : .5), {touch: true});
}
let touchStart=null;
addEventListener('touchstart',event=>{
  if(event.touches.length!==1||!routeInputAllowed(event.target)||scrollY<journey.offsetTop-2||scrollY>journey.offsetTop+routeScrollableHeight()+2){touchStart=null;return;}
  const {identifier,clientX:x,clientY:y}=event.touches[0];
  const caseCard=event.target instanceof Element&&Boolean(event.target.closest('#project-cards .art'));
  const review=event.target instanceof Element && Boolean(event.target.closest('.reviews-carousel'));
  touchStart={identifier,x,y,target:event.target,caseCard,review,moved:false,native:false};
},{passive:true});
addEventListener('touchmove',event=>{
  if(!touchStart||event.touches.length!==1)return;
  const touch=event.touches[0];
  if(touch.identifier!==touchStart.identifier)return;
  const dx=touch.clientX-touchStart.x,dy=touch.clientY-touchStart.y;
  if(Math.max(Math.abs(dx),Math.abs(dy))<=7 || touchStart.native)return;
  if(Math.abs(dy)>Math.abs(dx) && innerScrollAvailable(touchStart.target,dy<0?1:-1)){
    touchStart.native=true;
    return;
  }
  if(touchStart.caseCard||touchStart.review||Math.abs(dy)>Math.abs(dx)){
    touchStart.moved=true;
    if(event.cancelable)event.preventDefault();
  }
},{passive:false});
addEventListener('touchend',event=>{
  if(!touchStart)return;
  const gesture=touchStart;
  const touch=Array.from(event.changedTouches).find(item=>item.identifier===gesture.identifier);
  if(!touch)return;
  touchStart=null;
  if(gesture.native)return;
  const dx=touch.clientX-gesture.x,dy=touch.clientY-gesture.y;
  const horizontal=Math.abs(dx)>28&&Math.abs(dx)>Math.abs(dy)*1.15;
  const vertical=Math.abs(dy)>32&&Math.abs(dy)>Math.abs(dx)*1.15;
  if(gesture.review && horizontal){
    window.GooddoClients?.step(dx<0?1:-1);
    return;
  }
  if(gesture.caseCard&&(gesture.moved||horizontal||vertical)){
    if(event.cancelable)event.preventDefault();
    window.finishCaseGesture?.(horizontal?(dx<0?1:-1):0);
  }
  if(vertical)advanceTouchRoute(dy<0?1:-1);
},{passive:false});
addEventListener('touchcancel',()=>{touchStart=null;},{passive:true});
let previousSegment, previousMotion;
function syncScroll({playReel=false}={}){
  const progress=clamp((scrollY-journey.offsetTop)/routeScrollableHeight());
  const position=progress*total;
  // Scrollbar drags and native PageDown over the menu bypass the gesture handlers.
  // Restore our last stable scroll position before changing the film time.
  if (!flight && !staticRoute && previousSegment === reelSegment && !reducedMotion.matches &&
      (reelDeparture || document.querySelector('#glass-scene.projecting')) &&
      (position < reelSegment.offset || position >= reelSegment.offset + reelSegment.weight)) {
    scrollTo({top:routeTop(lastRoutePosition),behavior:'instant'});
    waitForReel(position, () => flyTo(position));
    return;
  }
  lastRoutePosition=position;
  const s=segments.find(s=>position<s.offset+s.weight)||segments.at(-1);
  const p=clamp((position-s.offset)/s.weight);
  document.body.classList.toggle('route-flight',!!flight);
  document.body.classList.toggle('in-cases',s.kind==='hall');
  targetTime=s.start+(s.end-s.start)*p;
  // Hash navigation and reduced-motion jumps may bypass flyTo entirely.
  if(targetTime>0)startRouteMedia();
  if(directMenuFlight){
    document.getElementById('journey-progress').style.transform=`scaleX(${progress})`;
    schedule();
    return;
  }
  window.galleryCinema?.move(targetTime);
  const changed = previousSegment !== s;
  previousSegment = s;
  if (changed || s.kind.startsWith('team-')) window.updateTeamRoute?.(s,p);
  window.galleryCinema?.scene(s,Boolean(flight));
  window.GooddoClients?.render(s.kind==='clients'?1:0);
  if ((changed || previousMotion !== !!flight) && window.updateCasesNavigation) {
    previousMotion = !!flight;
    window.updateCasesNavigation(s,previousMotion);
  }
  if (changed) {
    const hallVisible=s.kind==='hall';
    if(!flight)warmNeighbors(stops.indexOf(s));
    portfolio.style.opacity=hallVisible?1:0;
    portfolio.style.transform='none';
    portfolio.inert=!hallVisible;
    portfolio.setAttribute('aria-hidden',String(!hallVisible));
    window.updateHallWalk?.(s.hall,hallVisible);
    const finalVisible=s.kind==='final';
    finalScene.style.visibility=finalVisible?'visible':'hidden';
    finalScene.inert=!finalVisible;
    finalScene.setAttribute('aria-hidden',String(!finalVisible));
    film.style.opacity=1;
  }
  if(changed || s.kind==='hero'){
    const heroOpacity=s.kind==='hero'?1-clamp((p-.1)/.75):0;
    heroCopy.style.opacity=heroOpacity;
    heroCopy.inert=heroOpacity<.1;
  }
  if(changed || s.kind==='titles' || s.kind==='approach'){
    const factsOpacity=s.kind==='titles'?clamp(p/.18)*clamp((1-p)/.15):s.kind==='approach'?1-clamp(p/.12):0;
    const facts=document.getElementById('story-titles');
    facts.style.setProperty('--studio-wash','0');
    facts.style.setProperty('--facts-opacity',factsOpacity);
    facts.inert=factsOpacity<.1;facts.setAttribute('aria-hidden',String(factsOpacity<.1));
    titles.forEach((title,i)=>{
      const opacity=factsOpacity;
      title.style.opacity=opacity;
      title.style.visibility=opacity>0?'visible':'hidden';
      title.style.transform=`translateY(${(1-opacity)*18}px)`;
    });
  }
  if (changed) {
    const services=document.getElementById('services-copy');
    services.style.opacity=0;services.inert=true;
    window.updateGlassScene?.(s.kind==='showreel'?p:-1,playReel);
  }
  document.getElementById('journey-progress').style.transform=`scaleX(${progress})`;
  journey.dataset.progress=progress.toFixed(4);
  journey.dataset.targetTime=targetTime.toFixed(3);
  journey.dataset.segment=s.kind;
  if (historyReady && !flight && !document.getElementById('project').open) recordSection(s, false);
  const chapter=s.kind==='final'?5:s.kind.startsWith('team-')?4:position>=holds[0].offset?3:position>=approachSegment.offset?2:position>=titleSegment.offset?1:0;
  const activeButton = s.kind === 'clients' ? clientsNavButton : chapters[chapter];
  if (activeButton !== currentNavButton) {
    currentNavButton?.removeAttribute('aria-current');
    activeButton.setAttribute('aria-current', 'step');
    currentNavButton = activeButton;
    if (chapterNav.scrollWidth > chapterNav.clientWidth) {
      const navBounds = chapterNav.getBoundingClientRect();
      const buttonBounds = activeButton.getBoundingClientRect();
      if (buttonBounds.left < navBounds.left) chapterNav.scrollLeft += buttonBounds.left - navBounds.left;
      else if (buttonBounds.right > navBounds.right) chapterNav.scrollLeft += buttonBounds.right - navBounds.right;
    }
  }
  schedule();
}
function showGallery() {
  if (loading.classList.contains('is-ready')) return;
  // Only wait for the unfinished part of the logo trace.
  const trace = loading.querySelector('svg path')?.getAnimations?.()[0];
  const wait = trace ? Math.max(0,650-trace.currentTime) : 0;
  loading.style.setProperty('--logo-wait', wait+'ms');
  loading.classList.add('is-ready');
}
film.addEventListener('loadedmetadata',()=>{
  if (staticRoute) return;
  loading.classList.add('has-metadata');
  ready=true;
  schedule();
});
// The opening still is the first frame. Do not block the home page on video buffering.
const opening = new Image();
opening.onload = opening.onerror = () => {
  if (!targetTime || staticRoute) showGallery();
};
opening.src = film.poster;
function decodedFrame() {
  if (staticRoute) return;
  if (!film.seeking && film.readyState>=2 && Math.abs(film.currentTime-routeSeekTime(targetTime))<frame*.49) {
    clearTimeout(routeWatchdog);
    film.classList.add('ready');
    showGallery();
  }
  schedule();
  releaseArrivalFrame();
}
film.addEventListener('loadeddata', decodedFrame);
film.addEventListener('seeked', decodedFrame);
film.addEventListener('error',useStaticRoute);
film.addEventListener('play',()=>film.pause());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncScroll();});
addEventListener('scroll',syncScroll,{passive:true});
let stageWidth=stage.offsetWidth,stageHeight=stage.offsetHeight;
function updateRouteViewport(){
  const width=stage.offsetWidth,height=stage.offsetHeight;
  if(width===stageWidth&&height===stageHeight)return;
  const widthChanged=width!==stageWidth;
  stageWidth=width;
  stageHeight=height;
  if(widthChanged)stopFlight();
  if(!flight){
    scrollTo({top:routeTop(lastRoutePosition),behavior:'instant'});
    syncScroll();
  }
}
new ResizeObserver(updateRouteViewport).observe(stage);
chapters.forEach((button,i)=>{if(button.id!=='cases-nav-trigger')button.addEventListener('click',()=>goTo(chapterPositions[i]))});
document.querySelectorAll('[data-hall]').forEach(button=>button.addEventListener('click',()=>{
  goToHall(Number(button.dataset.hall));
}));
document.querySelectorAll('[data-walk]').forEach(button=>button.addEventListener('click',()=>goTo(holds[Number(portfolio.dataset.hallIndex||0)].offset+holds[0].weight*.68)));
let historyReady = false;
history.scrollRestoration = 'manual';
const routeNames = new Map([
  [segments[0], 'home'], [titleSegment, 'studio'], [reelSegment, 'showreel'],
  [clientsHold, 'clients'], [finale, 'contacts'],
  ...holds.map((segment, index) => [segment, 'cases/' + window.GOODDO_HALLS[index].id]),
  ...teamHolds.map((segment, index) => [segment, index ? 'team/' + teamConfig.people[index].id : 'team'])
]);
function recordSection(segment, push) {
  const name = routeNames.get(segment);
  if (!name || (location.hash.slice(1) || 'home') === name) return;
  history[push ? 'pushState' : 'replaceState']({}, '', '#' + name);
}
function restoreRouteSection() {
  let key = location.hash.slice(1) || 'home';
  if (key === 'portfolio' || key === 'cases') key = routeNames.get(holds[0]);
  const parts = key.split('/');
  const projectId = parts[0] === 'cases' ? parts[2] : null;
  const section = projectId ? parts.slice(0, 2).join('/') : key;
  const segment = segments.find(item => routeNames.get(item) === section) || segments[0];
  const position = stagePositions.find(stop => stop >= segment.offset && stop < segment.offset + segment.weight);
  if (waitForReel(position, restoreRouteSection)) return;
  historyReady = false;
  stopFlight();
  scrollTo({top: routeTop(position), behavior:'instant'});
  syncScroll();
  window.restorePortfolio(segment.kind === 'hall' ? projectId : null, history.state?.card);
  historyReady = true;
}
restoreRouteSection();
addEventListener('popstate', restoreRouteSection);
