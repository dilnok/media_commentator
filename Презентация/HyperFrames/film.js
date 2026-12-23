const el=id=>document.getElementById(id);
const icon=d=>'<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
el('folder').insertAdjacentHTML('afterbegin',icon('M2 19V5h7l3 3h10v11z M2 11h20'));
el('files').innerHTML=['Орбита · Тизер','Орбита · Финал','Крупный план','Титры','Обложка'].map((n,i)=>
 '<div class="row '+(!i?'active':'')+'">'+icon('M3 5h18v14H3z M10 9l5 3-5 3z')+'<span>'+n+(i===4?'.png':'.mp4')+'<small>1920 × 1080'+(i===4?'':'　·　00:15')+'</small></span>'+(i===2?'<b class="ok">✓</b>':'<b></b>')+'</div>').join('');
el('ruler').innerHTML=Array.from({length:11},(_,i)=>'<span>'+'00:'+(i*1.5).toFixed(1).padStart(4,'0')+'</span>').join('');
const pause='M8 5v14 M16 5v14',play='M6 4v16l13-8z';
el('buttons').innerHTML=icon('M5 5v14M19 5L9 12l10 7z')+'<div id="play">'+icon(pause)+'</div>'+icon('M19 5v14M5 5l10 7-10 7z')+'<span id="clock"></span>'+icon('M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14')+'<div class="pill">1×</div><div class="pill">25 fps</div><div class="spacer"></div>−　 1:1　 + <div class="pill">Вписать</div><div class="pill">На всю вкладку</div>'+icon('M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6');
el('reply').innerHTML=icon('M10 5 3 12l7 7v-5c5 0 8 1 11 5-1-8-4-10-11-10z');
el('tools').innerHTML=[icon('M3 5h18v14H3z'),icon('M4 20 20 4M8 4h12v12'),icon('M4 15 16 3l5 5L9 20l-7 2zM13 6l5 5')].join('　');

// Стеклянные сечения на пространственной кривой. Геометрия детерминирована.
function sculpture(){
 const c=el('art').getContext('2d'); c.scale(2,2);
 const stops=[[0,'#1b102d'],[.12,'#7489ff'],[.22,'#f8e9ff'],[.29,'#4747ad'],[.46,'#100d29'],[.6,'#980c45'],[.73,'#ff334d'],[.78,'#ffc4b4'],[.9,'#ff1645'],[1,'#340b28']];
 for(let i=0;i<442;i++){
  const t=i/441*Math.PI*2+.2,a=t-.55;
  const x=565+271*Math.cos(a)+54*Math.sin(2*t),y=437+154*Math.sin(a)-105*Math.cos(2*t);
  const w=168+61*Math.sin(t*2+.65),h=91+55*Math.cos(t*3);
  c.save();c.translate(x,y);c.rotate(t*1.55+.45);
  const g=c.createLinearGradient(-w,0,w,0);
  stops.forEach(([s,v])=>g.addColorStop(s,v));
  c.beginPath();c.ellipse(0,0,w,h,0,0,Math.PI*2);
  c.fillStyle=g;c.globalAlpha=.88;c.fill();c.globalAlpha=.75;c.strokeStyle=i%3?'#100921':'#ffe6fd';c.lineWidth=i%3?2.1:.7;c.stroke();
  c.restore();
 }
}
sculpture();
let seed=924;function random(){seed=seed*16807%2147483647;return seed/2147483647}
const noise=document.createElement('canvas');noise.width=noise.height=200;
const ctx=noise.getContext('2d'),im=ctx.createImageData(200,200);
for(let i=0;i<im.data.length;i+=4){im.data[i]=im.data[i+1]=im.data[i+2]=random()*255;im.data[i+3]=255}
ctx.putImageData(im,0,0);el('grain').style.backgroundImage='url('+noise.toDataURL()+')';
for(const e of document.querySelectorAll('h1,h2,#name,#when')) e.innerHTML=e.textContent.split(' ').map(w=>'<span class="word">'+w+'</span>').join(' ');
const tl=gsap.timeline({paused:true,defaults:{ease:'power4.out'}});
window.__timelines=window.__timelines||{};window.__timelines.main=tl;
const cut='expo.inOut',swift='expo.out',focus='blur(0px)';
function words(sel,at,d=.7){
 tl.fromTo(sel+' .word',{opacity:0,yPercent:40,rotationX:-62,filter:'blur(20px)'},{opacity:1,yPercent:0,rotationX:0,filter:focus,duration:d,stagger:.075},at);
}
tl.fromTo('#light',{x:-85,y:70},{x:100,y:-50,duration:72,ease:'none'},0);
// 01. Начальная точка близко к объективу, дальняя уходит вправо.
tl.fromTo('#rail',{x:-520,y:235,z:720,rotationY:68,rotationZ:-26,width:0,opacity:0},{opacity:1,duration:.32},0)
.to('#rail',{width:1820,duration:1.44,ease:'power3.inOut'},.45)
.to('#rail',{x:-335,y:105,z:500,rotationY:58,rotationZ:-12,duration:1.57,ease:'power2.inOut'},.32)
.to('#rail',{x:0,y:0,z:0,rotationY:0,rotationZ:0,width:812,duration:1.45,ease:cut},1.89)
.fromTo('#pulse',{scale:.8,opacity:1},{scale:3.4,opacity:0,duration:1.04},.22)
.to('#ticks',{opacity:0,duration:.55},2.3);
words('h1',2.66);
tl.to('#rail',{scaleY:.1,filter:'blur(13px)',opacity:0,duration:.4,ease:'power2.in'},3.41);
words('h2',3.65,.63);
tl.to('h1,h2',{z:57,duration:1.4,ease:'none'},4.14)
.to('h1,h2',{rotationX:86,y:-58,filter:'blur(18px)',opacity:0,stagger:.035,duration:.52,ease:'power3.in'},5.47);
// 02. На обратной стороне титра — окно продукта.
tl.fromTo('#app',{opacity:0,rotationX:-80,rotationY:-14,rotationZ:4,y:123,z:-260,filter:'blur(12px)'},{opacity:1,rotationX:5,rotationY:-9,rotationZ:1.3,y:-11,z:-105,filter:focus,duration:1.29,ease:swift},5.93)
.to('#app',{rotationX:0,rotationY:0,rotationZ:0,z:0,y:0,duration:5.14,ease:'power1.inOut'},7.22);
words('#name',6.42);
tl.fromTo('#tag',{opacity:0,y:28,filter:'blur(8px)'},{opacity:1,y:0,filter:focus,duration:.7},6.96)
.fromTo('#art',{rotation:-24,scale:1.12,x:75},{rotation:16,scale:.91,x:-12,duration:9.55,ease:'sine.inOut'},5.93)
.to('#name,#tag',{opacity:0,y:-65,filter:'blur(11px)',duration:.52,stagger:.06,ease:'power3.in'},12.06)
.to('#app',{opacity:0,z:-460,rotationX:22,filter:'blur(24px)',duration:.59,ease:'power3.in'},12.36);
// 03. Макроплан шкалы, непрерывный проезд вдоль диапазона.
words('#when',12.91,.56);
tl.fromTo('#when',{scale:.86,opacity:0},{scale:1,opacity:1,duration:1.26,ease:'power2.out'},12.9)
.to('#when',{scale:1.44,filter:'blur(24px)',opacity:0,duration:.48,ease:'power3.in'},14.16)
.set('#film strong,#film em,.composer,#author,#time,#text,.note .avatar,#reply',{opacity:0},14.56)
.set('#app',{rotationY:-14,rotationX:13,rotationZ:-5,x:130,y:-140,scale:1.34,z:0,filter:'blur(15px)'},14.56)
.to('#app',{opacity:1,filter:focus,scale:2.17,duration:.92,ease:swift},14.56)
.to('#app',{x:-344,rotationY:5,rotationZ:-2,rotationX:7,duration:7.13,ease:'none'},14.56)
.to('#app',{scale:2.36,duration:6.52,ease:'none'},15.48);
const clock={x:22};
tl.to(clock,{x:390,duration:9.55,ease:'none'},5.93)
.to(clock,{x:500,duration:.95,ease:'power3.inOut'},18.25)
.fromTo('#pointer',{opacity:0,x:112,y:68},{opacity:1,x:0,y:0,duration:.48},15.15)
.fromTo('#new',{opacity:0,width:0},{opacity:1,width:168,duration:.39},15.77)
.to('#pointer',{x:168,y:-20,duration:.55,ease:'power3.inOut'},16.2)
.to('#new',{width:311,duration:.87,ease:'power3.inOut'},16.92)
.to('#pointer',{x:311,duration:.87,ease:'power3.inOut'},16.92)
.to('#pointer',{x:155,y:-20,duration:.4,ease:'power2.inOut'},17.83)
.to('#new',{x:110,duration:.95,ease:'power3.inOut'},18.25)
.to('#pointer',{x:265,duration:.95,ease:'power3.inOut'},18.25)
.to('#pointer',{opacity:0,x:318,y:33,duration:.35},19.25)
.to('#new',{y:-21,color:'#ff0032',duration:.41},20.32)
.fromTo('#caption',{opacity:0,y:14},{opacity:1,y:0,duration:.52},20.32)
.fromTo('.note',{y:15,opacity:0},{y:0,opacity:1,duration:.48,immediateRender:false},20.32);
// 04–09. Те же материалы и обсуждение остаются в кадре при смене ракурса.
for(const id of ['orb','mini']){
 const c=el(id);c.getContext('2d').drawImage(el('art'),0,0,c.width,c.height);
}
el('pens').innerHTML=Array.from(el('tools').children).reverse().slice(0,2).map(s=>s.outerHTML).join('');
function headline(id,start,end){
 const sel='#'+id;
 tl.fromTo(sel,{opacity:0,rotationX:-58,filter:'blur(24px)',scale:.78},
   {opacity:1,rotationX:0,filter:focus,scale:1,duration:.72},start)
 .fromTo(sel+' b',{opacity:0},{opacity:1,duration:.54},start+.3)
 .to(sel,{scale:1.13,opacity:0,filter:'blur(18px)',ease:'power3.in',duration:.43},end-.43);
}
headline('drawTitle',22.16,24.13);
headline('talkTitle',32.1,34.03);
headline('updateTitle',42.12,44.54);
headline('viewTitle',50.12,52.07);
tl.to('#app',{y:540,rotationX:-23,opacity:0,filter:'blur(19px)',ease:'power3.in',duration:.57},21.69)
.fromTo('#viewer',{opacity:0,rotationY:29,x:210,z:-321,rotationZ:-6,filter:'blur(25px)'},{opacity:1,rotationY:-7,x:0,z:30,rotationZ:1,filter:focus,duration:1.12,ease:swift},24)
.to('#viewer',{rotationY:4,rotationZ:-1,x:116,z:205,duration:6.44,ease:'sine.inOut'},25.12)
.fromTo('#pens svg:first-child',{backgroundColor:'#ffffff00'},{backgroundColor:'#ff0032',duration:.22},25)
.to('#pens svg:first-child',{backgroundColor:'#ffffff00',duration:.18},28.1)
.to('#pens svg:last-child',{backgroundColor:'#ff0032',duration:.18},28.1)
.to('#ink path:first-child',{strokeDashoffset:0,duration:1.82,ease:'power1.inOut'},25.52)
.to('#ink path:nth-child(2)',{strokeDashoffset:0,duration:.64,ease:'power1.inOut'},28.55)
.to('#ink path:last-child',{strokeDashoffset:0,duration:.34},29.15)
.fromTo('#pens',{y:0,xPercent:-50},{xPercent:-50,y:30,opacity:0,duration:.4},30)
.to('#viewer',{rotationY:-74,opacity:0,filter:'blur(19px)',duration:.56,ease:'power3.in'},31.64)
.set('#viewer',{rotationY:19,x:-292,z:-456,rotationZ:-4,filter:focus},33.84)
.to('#viewer',{rotationY:9,opacity:1,z:-223,rotationZ:-2,duration:1.05},33.9)
.to('#viewer',{rotationY:1,x:-237,z:-106,duration:6.74,ease:'none'},34.95)
.fromTo('#thread',{opacity:0,x:260,y:38,rotationY:-36,filter:'blur(16px)'},{opacity:1,x:0,y:0,rotationY:-6,filter:focus,duration:.84},34.54)
.to('#thread',{z:128,rotationY:2,duration:6.28,ease:'sine.inOut'},35.38)
.fromTo('#answer',{opacity:0,y:50},{opacity:1,y:0,duration:.62},36.79)
.to('#thread,#viewer',{opacity:0,y:-166,filter:'blur(22px)',duration:.5,ease:'power3.in'},41.73)
.set('#viewer',{x:-189,y:0,z:-122,rotationZ:0,rotationY:6,filter:focus},44.38)
.set('#thread',{x:52,y:84,z:-68,rotationY:-8,filter:focus},44.38)
.to('#viewer,#thread',{opacity:1,duration:.62},44.39)
.to('#viewer',{z:0,rotationY:0,duration:4.7,ease:'none'},45)
.to('#ink',{opacity:0,duration:.18},45.89)
.to('#orbTitle',{y:-172,duration:.72,ease:cut},45.94)
.fromTo('#notice',{opacity:0,y:42},{opacity:1,y:0,duration:.51},46.16)
.to('#notice',{opacity:0,duration:.2},48.01)
.to('#done',{backgroundColor:'#30bf90',color:'#ffffff',duration:.22},48.14)
.fromTo('#done i',{opacity:0,scale:.82},{opacity:1,scale:1,duration:.13},48.08)
.to('#done i',{opacity:0,scale:2.9,duration:.83,ease:'power2.out'},48.21)
.to('#thread,#viewer',{opacity:0,z:-523,filter:'blur(22px)',duration:.52,ease:'power3.in'},49.65);
// Возврат к окну приложения. Клавиша T раскрывает один и тот же кадр.
tl.set('#app',{x:0,y:-94,z:0,rotationX:0,rotationY:0,rotationZ:0,scale:1,filter:focus},51.95)
.set('#film strong,#film em,.composer,#author,#time,#text,.note .avatar,#reply',{opacity:1},51.95)
.set('#film strong,#film em',{y:-101},51.95)
.set('#caption',{opacity:0},51.95)
.set('#new',{background:'#ff0032'},51.95)
.to('#app',{opacity:1,duration:.52},51.96)
.fromTo('#hotkey',{opacity:0,z:424,rotationX:38},{opacity:1,z:0,rotationX:0,duration:.57},52.58)
.to('#hotkey',{scale:.86,y:9,duration:.15,ease:'power2.in'},53.43)
.to('#hotkey',{scale:1.14,opacity:0,duration:.32},53.58)
.to('#app',{scale:1.36,x:-219,y:171,opacity:0,duration:.76,ease:cut},53.56)
.set('#viewer',{x:156,y:-168,z:0,scale:.84,filter:focus},53.56)
.to('#viewer',{x:0,y:0,scale:1.334,opacity:1,duration:.76,ease:cut},53.56)
.fromTo('#quick',{opacity:0,y:75},{opacity:1,y:0,duration:.55},54.23)
.to('#orb',{rotation:22,scale:1.12,duration:3.85,ease:'sine.inOut'},53.65)
.to('#viewer',{scale:.32,rotationX:60,y:92,filter:'blur(19px)',opacity:0,duration:.68,ease:'power3.in'},57.51);
tl.fromTo('#local',{opacity:0},{opacity:1,duration:.54},58)
.fromTo('#directory',{rotationY:-38,rotationX:16,y:95,scale:.72},{rotationY:9,rotationX:2,y:-66,scale:1,duration:2.81,ease:'power3.out'},58)
.fromTo('#cover',{rotationX:0},{rotationX:-38,duration:.8},58.43)
.fromTo('#sheet',{y:-330,opacity:0,rotation:-12},{y:-154,opacity:1,rotation:-5,duration:.92},58.81)
.fromTo('#paper',{y:-258,x:195,opacity:0,rotation:11},{y:-50,x:37,opacity:1,rotation:5,duration:.84},59.51)
.to('#sheet,#paper',{y:-9,rotation:0,x:0,duration:.94,stagger:.13,ease:cut},60.76)
.to('#cover',{rotationX:-9,duration:.75},61.57)
.to('#directory',{rotationY:-8,y:-92,duration:4.75,ease:'sine.inOut'},60.82)
.fromTo('#localTitle',{opacity:0,filter:'blur(19px)',scale:.9},{opacity:1,filter:focus,scale:1,duration:.85},61.94)
.fromTo('#localTitle b',{opacity:0},{opacity:1,duration:.68},62.42)
.to('#local',{opacity:0,filter:'blur(22px)',scale:1.26,duration:.63,ease:'power3.in'},65.53)
.fromTo('#outro',{opacity:0,scale:.86},{opacity:1,scale:1,duration:1.1},66.04)
.fromTo('#mark',{rotationY:-180,scale:.5},{rotationY:0,scale:1,duration:1.17},66.04)
.fromTo('#outro div:nth-child(2),#outro small',{opacity:0,y:54,filter:'blur(22px)'},{opacity:1,y:0,filter:focus,stagger:.43,duration:.89},66.62)
.to('#outro',{scale:1.045,duration:3.98,ease:'none'},68.02);
const msg='Сдвинуть заголовок выше';
function paint(){
 const t=tl.time(),x=clock.x;
 const answer='Подниму до стрелки.';
 el('typing').textContent=t<37.54?'•••':answer.slice(0,Math.ceil((t-37.54)*14));
 el('thumb').style.left=(x-8)+'px';el('played').style.width=x+'px';
 el('clock').textContent='00:'+ (x/1132*15).toFixed(3).padStart(6,'0')+' / 00:15.000';
 el('play').firstChild.firstChild.setAttribute('d',t<15.48?pause:play);
 // Матрица закреплена на плоскости экрана и движется вместе с ним.
 const zoom=Number(gsap.getProperty('#app','scaleX'));
 const near=Math.max(0,Math.min(1,(zoom-1.42)/.92));
 el('pixels').style.opacity=near*near*(3-2*near)*.40;
 const sent=t>=20.32;
 el('entry').textContent=t<15.77||sent?'Введите комментарий…':msg.slice(0,Math.ceil((t-15.77)*14))+'│';
 el('author').textContent=sent?'Анна':'Михаил';
 el('time').textContent=sent?'00:06.625 – 00:10.747':'00:01.000 – 00:03.200';
 el('text').textContent=sent?msg:'Оставим этот ракурс';
 document.querySelector('.note .avatar').textContent=sent?'А':'М';
 document.querySelector('.note .avatar').style.background=sent?'#ff0032':'#356996';
}
tl.eventCallback('onUpdate',paint);
const seekTimeline=tl.seek.bind(tl);
tl.seek=(t,suppress)=>{seekTimeline(t,suppress);paint();return tl};
tl.seek(0);
