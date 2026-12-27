(() => {
  const config=window.GOODDO_TEAM;
  const room=document.getElementById('team-room');
  const media=document.getElementById('scroll-film');
  const stills = config.people.map(person => {
    const image = new Image();
    image.alt = '';
    image.className = 'team-still';
    image.decoding = 'async';
    room.append(image);
    return image;
  });
  function prepareStill(index) {
    const image = stills[index];
    if (!image || image.dataset.requested) return;
    image.dataset.requested = 'true';
    const src = '../v61/assets/route-v27/' + config.people[index].id + '.webp';
    if (!window.OffscreenCanvas || !window.Worker || !window.isSecureContext) {
      image.src = src;
      return;
    }
    // Use one compressed download for the still and its lighting texture.
    fetch(src).then(response => {
      if (!response.ok) throw Error('Missing team photo');
      return response.blob();
    }).then(blob => {
      image.lightSource = blob;
      const url = URL.createObjectURL(blob);
      image.addEventListener('load', () => URL.revokeObjectURL(url), {once:true});
      image.addEventListener('error', () => {
        URL.revokeObjectURL(url);
        image.src = src;
      }, {once:true});
      image.src = url;
    }).catch(() => { image.src = src; });
  }
  window.prepareTeamStill = prepareStill;
  const clamp=p=>Math.max(0,Math.min(1,p));
  const captions=config.people.map(person=>{
    const article=document.createElement('article');
    article.className='team-caption';article.dataset.person=person.id;
    if (person.caption.align) article.dataset.align = person.caption.align;
    const name=document.createElement('h2');name.textContent=person.name;
    const role=document.createElement('p');role.textContent=person.role;
    article.append(name,role);room.append(article);return article;
  });
  function placeCaption(caption,person){
    const width = innerWidth;
    const height = innerHeight;
    const menuBottom = document.querySelector('.route-hud').getBoundingClientRect().bottom;
    const anchor = person.caption;
    const mobile = width <= 760;

    // Desktop anchors use the uncropped video frame. Phone anchors use its visible crop.
    const scale = Math.max(width / 1920, height / 1080);
    const filmWidth = 1920 * scale;
    const filmHeight = 1080 * scale;
    const captionWidth = mobile ? width - 36 : Math.min(430, anchor.w * filmWidth, width - 40);
    caption.style.maxWidth = captionWidth + 'px';
    // Anchor the text edge nearest the subject, including after font loading.
    const rightAligned = anchor.align === 'right';
    const actualWidth = caption.offsetWidth;
    const x = mobile ? (rightAligned ? width - actualWidth - 18 : 18)
      : anchor.x * filmWidth - (filmWidth - width) / 2 - (rightAligned ? actualWidth : 0);
    const y = mobile ? height * anchor.mobileY : anchor.y * filmHeight - (filmHeight - height) / 2;
    Object.assign(caption.style, {
      left: Math.max(mobile ? 18 : 20, Math.min(width - actualWidth - 18, x)) + 'px',
      right: 'auto',
      top: Math.max(menuBottom + 12, Math.min(height - caption.offsetHeight - 20, y)) + 'px',
      bottom: 'auto'
    });
  }
  const clips = window.GOODDO_VIDEO_CLIPS;
  const cropStops = [
    {time:clips[5].hold, crop:50},
    ...config.people,
    {time:clips.at(-1).hold, crop:50}
  ];
  window.teamObjectPosition = time => {
    if (innerWidth > 760 || time <= cropStops[0].time) return '50% 50%';
    const nextIndex = cropStops.findIndex(stop => stop.time >= time);
    if (nextIndex < 1) return '50% 50%';
    const previous = cropStops[nextIndex - 1], next = cropStops[nextIndex];
    const fraction = (time - previous.time) / (next.time - previous.time);
    return (previous.crop + (next.crop - previous.crop) * fraction) + '% 50%';
  };
  window.updateTeamRoute=(segment,p)=>{
    const active=segment.kind.startsWith('team-');
    const index=segment.teamIndex||0;
    media.style.objectPosition=window.teamObjectPosition(segment.start+(segment.end-segment.start)*p);
    room.style.opacity=active?'1':'0';room.style.visibility=active?'visible':'hidden';
    room.inert=!active;room.setAttribute('aria-hidden',String(!active));
    const hold=segment.kind==='team-hold';
    if (segment.kind === 'clients' || segment.kind === 'team-entry') prepareStill(0);
    if (segment.kind === 'team-exit' || segment.kind === 'final') prepareStill(stills.length - 1);
    if (segment.kind === 'team-travel') {
      prepareStill(index);
      prepareStill(index + 1);
    }
    if (hold) [index,index+1,index-1].forEach(prepareStill);
    stills.forEach((image, i) => {
      const show = hold && i === index;
      if (show) image.style.objectPosition = media.style.objectPosition;
      image.classList.toggle('is-current', show);
    });
    const holdOpacity=hold?clamp(p/.16)*clamp((1-p)/.12):0;
    room.style.setProperty('--team-caption-opacity', String(holdOpacity));
    captions.forEach((caption,i)=>{
      const visible=hold&&i===index;
      const opacity=visible?holdOpacity:0;
      caption.style.opacity=String(opacity);caption.style.visibility=opacity>0?'visible':'hidden';
      caption.setAttribute('aria-hidden',String(opacity<.5));
      caption.classList.toggle("is-revealing",opacity>0);
      if (visible) placeCaption(caption, config.people[i]);
    });
    room.dataset.person=segment.kind==='team-hold'?config.people[index].id:'';
    room.dataset.transition=segment.kind;
    room.dataset.targetTime=(segment.start+(segment.end-segment.start)*p).toFixed(3);
  };
})();

