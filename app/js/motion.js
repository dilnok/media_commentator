// Эффекты не управляют записью или навигацией. Данные и области нажатия
// обновляются сразу, даже когда анимации отключены.
const motion = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const enabled = () => !reduced.matches && !document.hidden;
  const ease = 'cubic-bezier(.2,.8,.2,1)';
  const running = new Set();
  function play(el,frames,duration=200,options={}) {
    if (!el || !enabled()) return;
    const a = el.animate(frames,{duration,easing:ease,...options});
    running.add(a);
    const done = () => running.delete(a);
    a.onfinish = a.oncancel = done;
    return a;
  }
  reduced.addEventListener('change',()=>{
    if (reduced.matches) for (const a of running) a.cancel();
  });
  function temp(parent,cls) {
    const node = document.createElement('span');
    node.className = cls;
    node.setAttribute('aria-hidden','true');
    parent.append(node);
    return node;
  }
  function cleanup(node,a) {
    if (!a) return node.remove();
    const remove = ()=>{ node.remove(); node.replaceChildren(); };
    a.addEventListener('finish',remove);
    a.addEventListener('cancel',remove);
  }
  const checkSvg = '<svg aria-hidden="true" viewBox="0 0 24 24"><path pathLength="1" d="M4 12l5 5L20 6"/></svg>';
  function drawCheck(node,reverse=false) {
    const path = node.querySelector('path');
    path.setAttribute('pathLength','1');
    play(path,[{strokeDasharray:'1',strokeDashoffset:reverse?'0':'1'},
      {strokeDasharray:'1',strokeDashoffset:reverse?'1':'0'}],reverse?180:260);
  }
  function rock(icon) {
    play(icon,[0,-17,12,-7,4,0].map(deg=>({rotate:deg+'deg',transformOrigin:'50% 24%'})),400,{easing:'ease-in-out'});
  }
  function status(button,active,flag=false) {
    if (!button || !enabled() || !button.offsetWidth) return;
    button.querySelector('.status-ring')?.remove();
    if (active) {
      const ring = temp(button,'status-ring');
      ring.style.color = flag ? '#ff0032' : '#139b67';
      cleanup(ring,ring.getAnimations()[0]);
    }
    const svg = button.querySelector('svg');
    if (flag) rock(svg);
    else {
      drawCheck(button,!active);
      if (!active) {
        play(svg,[{opacity:1,color:'#13805d'},{opacity:0}],180);
        play(button,[{scale:1},{scale:.8},{scale:1}],200);
      }
    }
  }
  function count(el,value) {
    const text=String(value);
    if (text===el.textContent) return;
    const old=el.textContent;
    el.textContent=text;
    if (text && enabled() && el.offsetWidth) {
      const y=Number(text)>Number(old)?6:-6;
      play(el,[{translate:'0 '+y+'px',opacity:.25},{translate:'0 0',opacity:1}],170);
    }
  }
  function pulse(el) {
    play(el,[{scale:1},{scale:1.22},{scale:1}],360,{iterations:2,easing:'ease-in-out'});
  }
  function wave(el) {
    if (!enabled() || !el.offsetWidth) return;
    el.querySelector('.replacement-wave')?.remove();
    const light=temp(el,'replacement-wave');
    cleanup(light,play(light,[{backgroundPosition:'100% 0'},{backgroundPosition:'0% 0'}],650,{easing:'ease-in-out'}));
  }
  function appear(el,ms=150) {
    play(el,[{opacity:0},{opacity:1}],ms);
  }
  const shifts = new WeakMap();
  function shift(from,to) {
    if (from===to) return;
    shifts.get(from)?.cancel();
    if (!enabled() || !from || !to || !from.offsetWidth || !to.offsetWidth) return;
    const x=from.offsetLeft-to.offsetLeft, y=from.offsetTop-to.offsetTop;
    if (Math.abs(y)>innerHeight) return;
    const a=play(to,[
      {translate:x+'px '+y+'px',scale:'1 '+from.offsetHeight/to.offsetHeight},
      {translate:'0 0',scale:'1 1'}
    ],220,{pseudoElement:'::before'});
    shifts.set(to,a);
  }
  function shake() {
    play(commentInput,[0,-4,4,-3,2,0].map(x=>({translate:x+'px 0'})),250,{easing:'ease-out'});
  }
  function flash(el,color='#ff0032',duration=900) {
    if (!el || !enabled()) return;
    const tint = 'color-mix(in srgb,'+(CSS.supports('color',color)?color:'#ff0032')+' 15%, transparent)';
    play(el,[{backgroundColor:tint},{backgroundColor:'transparent'}],duration);
  }
  function sent(comment,origin) {
    if (!enabled()) return;
    sendCommentButton.querySelector('.sent')?.remove();
    const mark=temp(sendCommentButton,'sent');
    mark.innerHTML=checkSvg;
    drawCheck(mark);
    cleanup(mark,play(mark,[{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.78},{opacity:0}],700));
    if (!origin?.width) return;
    const bar=markerItems.get(comment);
    if (!bar) return;
    const rail=markerRail.parentElement;
    if (bar.offsetTop<rail.scrollTop || bar.offsetTop+bar.offsetHeight>rail.scrollTop+rail.clientHeight)
      rail.scrollTop=bar.offsetTop;
    const dest=bar.getBoundingClientRect(), box=toolbar.getBoundingClientRect();
    if (!dest.width) return;
    const copy=bar.cloneNode(true);
    copy.inert=true;
    copy.setAttribute('aria-hidden','true');
    Object.assign(copy.style,{left:dest.left-box.left+'px',top:dest.top-box.top+'px',width:dest.width+'px',
      zIndex:4,pointerEvents:'none'});
    copy.style.setProperty('--ink','currentColor');
    toolbar.append(copy);
    play(bar,[{opacity:0},{opacity:0,offset:.8},{opacity:1}],300);
    cleanup(copy,play(copy,[
      {translate:(origin.left-dest.left)+'px '+(origin.top-dest.top)+'px',color:'#ffbe50'},
      {translate:'0 0',color:getComputedStyle(bar).color}
    ],300));
  }

  // Измеряем только при изменениях списка. Уходящие строки не получают клики.
  const leaving=new WeakMap();
  function rows(container,entries) {
    leaving.get(container)?.remove();
    if (!enabled() || !container.clientHeight) return;
    const rect=container.getBoundingClientRect();
    const visible=new Map();
    for (const [id,el] of entries) {
      if (el.hidden) continue;
      const r=el.getBoundingClientRect();
      if (r.bottom>rect.top && r.top<rect.bottom) visible.set(id,{el,r});
    }
    return {visible,rect,container};
  }
  function rearrange(before,entries,notes=false) {
    if (!before || !enabled()) return;
    const {visible,rect}=before;
    const current=[];
    for (const [id,el] of entries) {
      if (el.hidden) continue;
      const prev=visible.get(id);
      visible.delete(id);
      const r=el.getBoundingClientRect();
      if (r.bottom>rect.top && r.top<rect.bottom) current.push({el,r,prev});
    }
    for (const {el,r,prev} of current) {
      if (!prev) {
        play(el,[{opacity:0,translate:'0 9px'},{opacity:1,translate:'0 0'}],200);
        if (notes) flash(el,el.querySelector('strong').style.getPropertyValue('--author'),1500);
        continue;
      }
      const dy=prev.r.top-r.top;
      if (Math.abs(dy)>1) play(el,[{translate:'0 '+dy+'px'},{translate:'0 0'}],250);
      if (notes) for (const type of ['flag','check']) {
        const selector='.'+type+'-button';
        const button=el.querySelector(selector);
        if (button.getAttribute('aria-pressed')!==prev.el.querySelector(selector).getAttribute('aria-pressed'))
          status(button,button.getAttribute('aria-pressed')==='true',type==='flag');
      }
    }
    if (!visible.size) return;
    const layer=temp(document.body,'leaving-items');
    leaving.set(before.container,layer);
    Object.assign(layer.style,{position:'fixed',overflow:'hidden',pointerEvents:'none',zIndex:5,
      left:rect.x+'px',top:rect.y+'px',width:rect.width+'px',height:rect.height+'px'});
    layer.inert=true;
    for (const {el,r} of visible.values()) {
      const row=el.cloneNode(true);
      row.hidden=false;
      Object.assign(row.style,{position:'absolute',margin:0,top:r.y-rect.y+'px',left:r.x-rect.x+'px',width:r.width+'px'});
      layer.append(row);
    }
    cleanup(layer,play(layer,[{opacity:1},{opacity:0,translate:notes?'-15px 0':'0 -4px'}],notes?200:145));
  }
  function notes() {
    return Array.from(commentItems,([c,el])=>[commentKey(c),el]);
  }
  function files() { return mediaFiles.map(m=>[m.name,m.item]); }

  // Кадр и холст получают одно и то же преобразование.
  let viewAnimations=[];
  function stopView() {
    for (const a of viewAnimations) a?.cancel();
    viewAnimations=[];
    mediaContainer.classList.remove('returning');
  }
  function viewBefore() {
    stopView();
    if (!enabled() || !mediaReady) return;
    const panel=mediaContainer.getBoundingClientRect();
    const frame=commentCanvas.getBoundingClientRect();
    const list=overlayActive()?null:rows(commentsList,notes());
    return {frame,panel,list};
  }
  function viewAfter(before,expanded) {
    if (!before || !enabled()) return;
    const {frame,panel}=before, target=commentCanvas.getBoundingClientRect();
    if (!target.width || !frame.width) return;
    const dx=frame.x+frame.width/2-target.x-target.width/2;
    const dy=frame.y+frame.height/2-target.y-target.height/2;
    const frames=[{translate:dx+'px '+dy+'px',scale:frame.width/target.width},{translate:'0 0',scale:1}];
    for (const el of [isVideo()?videoPlayer:imageViewer,commentCanvas]) viewAnimations.push(play(el,frames,300));
    const side=[{translate:'-100% 0'},{translate:'0 0'}];
    viewAnimations.push(play(sidebar,expanded?side.reverse():side,285));
    const comments=document.querySelector('.comments-section');
    viewAnimations.push(play(comments,[{translate:'0 '+(expanded?18:70)+'px',opacity:0},{translate:'0 0',opacity:1}],260));
    const next=mediaContainer.getBoundingClientRect();
    const reveal=[
      {clipPath:'inset(0 0 '+(next.bottom-panel.bottom)+'px '+(panel.left-next.left)+'px)'},
      {clipPath:'inset(0 0 0px 0px)'}
    ];
    if (expanded) {
      // Панель обсуждения скрывается сразу. На выезде показываем только
      // видимые строки без интерактивных элементов и повторяющихся id.
      if (before.list) {
        const {visible,rect}=before.list;
        const layer=temp(document.body,'outgoing-discussion');
        layer.inert=true;
        Object.assign(layer.style,{top:panel.bottom+'px',left:panel.left+'px'});
        for (const {el,r} of visible.values()) {
          const note=el.cloneNode(true);
          Object.assign(note.style,{position:'absolute',top:r.y-panel.bottom+'px',
            left:r.x-rect.left+'px',margin:0,width:r.width+'px'});
          layer.append(note);
        }
        const slide=play(layer,[{translate:'0 0'},{translate:'0 90px',opacity:0}],260);
        cleanup(layer,slide);
        viewAnimations.push(slide);
      }
      viewAnimations.push(play(viewer,reveal,300));
    } else {
      mediaContainer.classList.add('returning');
      const slide=play(mediaContainer,reveal,300);
      const reset=()=>{ if (viewAnimations.includes(slide)) mediaContainer.classList.remove('returning'); };
      slide.addEventListener('cancel',reset);
      slide.addEventListener('finish',reset);
      viewAnimations.push(slide);
    }
  }
  return {enabled,play,appear,checkSvg,status,rock,count,pulse,wave,shift,shake,flash,sent,
    rows,rearrange,notes,files,viewBefore,viewAfter,stopView};
})();
