(()=>{
 const id=s=>document.getElementById(s);
 const menu=id('menu');
 const toggle=open=>menu.setAttribute('aria-expanded',String(open));
 menu.onclick=()=>toggle(menu.getAttribute('aria-expanded')!=='true');
 document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false)});
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape')toggle(false);
   if(document.querySelector('dialog[open]'))e.stopImmediatePropagation();
 },true);
 function show(name){
   if(id('watch').classList.contains('running'))id('watch').click();
   id(name).showModal();
 }
 id('historyBtn').onclick=()=>show('releases');
 id('try').onclick=e=>{
   if(!window.showDirectoryPicker){
     e.preventDefault();show('support');
   }
 };
 const language=id('language');
 language.onclick=()=>{
   try{sessionStorage.setItem('mcScene',window.__timelines.main.time())}catch{}
 };
 try{
   const position=sessionStorage.getItem('mcScene');
   sessionStorage.removeItem('mcScene');
   if(position!==null){
     const y=Number(position)/window.__timelines.main.duration()*(document.documentElement.scrollHeight-innerHeight);
     scrollTo(0,y);
     window.dispatchEvent(new Event('scroll'));
   }
 }catch{}
})();
