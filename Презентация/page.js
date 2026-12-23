(()=>{
 const movie=window.__timelines.main, length=movie.duration(), stops=[4.8,10,21.5,30.8,40.5,47.55,56.6,64.5,72];
 const chapterAt=v=>[6,12.93,22,32,42,50,58,66].filter(edge=>v>=edge).length;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const tabs=[...document.querySelectorAll('nav button')],watch=document.querySelector('#watch'),next=document.querySelector('#next');
 const root=document.querySelector('#root'),progress=document.querySelector('#progress');
 let t=0,target=0,mode='',last=0,frame=0,anchor=0,start=0,chapter=0,idle;
 const extent=()=>document.documentElement.scrollHeight-innerHeight;
 function draw(v){
   t=Math.max(0,Math.min(length,v));
   movie.seek(t);
   const part=Math.max(0,Math.min(1,(t-14.56)/.96,(22.2-t)/.55));
   root.style.setProperty('--close',1+.56*part*part*(3-2*part));
   chapter=chapterAt(t);
   root.classList.toggle('discussion',t>=33.81&&t<42.25||t>=44.36&&t<50.18);
   tabs.forEach((b,i)=>i===chapter?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
   progress.style.setProperty('--fraction',t/length);
   next.querySelector('span').textContent=t>length-.05?'В начало':'Листайте';
   next.querySelector('svg').style.transform=t>length-.05?'rotate(180deg)':'';
   watch.querySelector('time').textContent=formatTime(mode==='play'?Math.ceil(length-t):length);
 }
 function formatTime(s){return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
 function sync(){window.scrollTo(0,Math.round(t/length*extent()))}
 function state(m){
   mode=m;
   watch.classList.toggle('running',mode==='play');
   watch.querySelector('span').textContent=m==='play'?'Пауза':m==='pause'?'Продолжить':'Смотреть';
 }
 function tick(now){
   frame=0;
   if(mode==='play'||mode==='intro'){
     const end=mode==='intro'?stops[0]:length;
     draw(Math.min(end,start+(now-anchor)/1000*(mode==='intro'?1.45:1)));
     sync();
     if(t>=end){state('');target=t;draw(t);return}
   }else if(mode==='jump'){
     const f=Math.min(1,Math.max(0,(now-anchor)/1150));
     draw(start+(target-start)*(.5-.5*Math.cos(Math.PI*f)));sync();
     if(f===1){state('');return}
   }else{
     draw(Math.abs(target-t)<.004?target:t+(target-t)*(1-Math.exp(-Math.max(1,now-last)/73)));
     if(t===target)return;
   }
   last=now;run();
 }
 function run(){if(!frame)frame=requestAnimationFrame(tick)}
 function stop(){clearTimeout(idle);state('');target=t;cancelAnimationFrame(frame);frame=0}
 function go(to,m='jump'){
   stop();start=t;target=to;anchor=last=performance.now();
   if(m==='jump'&&reduced.matches){draw(to);sync();return}
   state(m);run();
 }
 tabs.forEach((b,i)=>b.onclick=()=>go(stops[i]));
 next.onclick=()=>go(t>length-.05?stops[0]:stops[Math.min(chapter+1,stops.length-1)]);
 watch.onclick=()=>{
   if(mode==='play'){stop();state('pause');return}
   if(mode!=='pause'){draw(0);sync()}
   go(length,'play');
 };
 function manual(){
   if(Math.abs(scrollY-Math.round(t/length*extent()))<1)return;
   stop();
   target=Math.min(length,Math.max(0,scrollY/extent()*length));
   if(reduced.matches){draw(stops[chapterAt(target)]);return}
   last=performance.now();run();
   // Не оставляем зрителя на пустом кадре между сценами.
   idle=setTimeout(()=>{
     for(const [a,b] of [[0,4.6],[5.53,7.25],[12.15,13.74],[14.19,15.52],[21.72,23.1],[23.74,24.94],[31.68,33.05],[33.62,34.98],[41.78,43.18],[44.12,45.07],[49.69,51.14],[51.67,52.51],[57.56,59.7],[65.59,68.12]]){
       if(target>=a&&target<b){go(a===0||target>(a+b)/2?b:a-.08);break}
     }
   },350);
 }
 window.addEventListener('scroll',manual,{passive:true});
 function fit(){
   const scale=Math.min(innerWidth/1920,Math.max(100,innerHeight-126)/1080);
   root.style.setProperty('--fit',scale);
   const tile=Math.max(3,Math.round(5.5/(scale*devicePixelRatio*2.35*(innerWidth<=innerHeight?1.56:1))));
   document.querySelector('#pixels').style.backgroundSize=tile+'px '+tile+'px';
   sync();
 }
 window.addEventListener('resize',fit);
 window.addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return;
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
     e.preventDefault();go(stops[Math.max(0,Math.min(stops.length-1,chapter+(e.key==='ArrowRight'?1:-1)))]);
   }
 });
 t=scrollY/extent()*length;fit();
 if(t>0)draw(t);
 else if(reduced.matches)go(stops[0]);
 else go(stops[0],'intro');
})();
