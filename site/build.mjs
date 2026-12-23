import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read=f=>readFileSync(f,'utf8').replace(/^\uFEFF/,'').replaceAll('\r','');
const src=f=>read('Презентация/'+f);
const save=(f,s)=>writeFileSync('docs/'+f,s);
const changes=read('CHANGELOG.md');
const version=changes.match(/^## \[([\d.]+)\]/m)[1];
const zip='media-commentator-'+version+'.zip';
const repo='https://github.com/dilnok/media_commentator';
const dict=Object.entries(JSON.parse(read('site/en.json'))).sort(([a],[b])=>b.length-a.length);
function translate(text){
 for(const [ru,en] of dict) text=text.replaceAll(ru,en);
 return text.replaceAll('А','A').replaceAll('М','M');
}
mkdirSync('docs/HyperFrames/assets',{recursive:true});
save('.nojekyll','');
for(const f of ['index.html','css','js'])cpSync('app/'+f,'docs/app/'+f,{recursive:true});
for(const f of ['scene.css','assets/gsap.min.js'])cpSync('Презентация/HyperFrames/'+f,'docs/HyperFrames/'+f);
save('page.css',src('page.css')+'\n'+read('site/site.css'));
const summaries=[
'Choose Russian or English in your profile. The app opens in the language of the site.',
'Subtle animations and smoother corners throughout the interface.',
'Switch files in full-tab and fullscreen modes with Page Up and Page Down.',
'Range markers distinguish drawings from text. Toggle sound alerts with the bell.',
'Audio cues for replaced files and a fading player notice.',
'Background checks for replaced files and new activity indicators.',
'Search and filters, threaded replies, drawing tools and automatic updates.',
'Resize the viewer and keep the comment box visible in expanded views.',
'Edit time ranges and delete your comments in one click.',
'Playback controls, frame navigation, arrows and freehand drawing.',
'Author controls, safer saves and unsent comment warnings.',
'Progress indicator while opening a folder.',
'Local author profiles and separate JSON files replace APITable.',
'Remember the selected folder and store comments in APITable.',
'Open a folder, zoom in and leave comments in a shared JSON file.'
];
const entries=[...changes.matchAll(/^## \[([\d.]+)\]\n([\s\S]*?)(?=^## \[|(?![\s\S]))/gm)];
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for(const en of [false,true]){
 const tr=(ru,eng)=>en?eng:ru;
 const lang=tr('ru','en'), suffix=tr('','-en');
 let html=src('index.html').replace('lang="ru"','lang="'+lang+'"');
 if(en)html=translate(html.replace(/<section class="sr">.*?<\/section>/,'<section class="sr">Review video and images locally. Drag a range, draw over the frame and reply to teammates. Press T for full-tab viewing.</section>'));
 for(const f of ['HyperFrames/scene','HyperFrames/film','page']){
   const js=src(f+'.js');
   save(f+suffix+'.js',en?translate(js):js);
   html=html.replace('src="'+f+'.js"','src="'+f+suffix+'.js"');
 }
 const links='<a href="'+repo+'" target="_blank" rel="noopener">GitHub ↗</a>'+
 '<button id="historyBtn">'+tr('История изменений','Changelog')+'</button>'+
 '<a href="'+zip+'" download>'+tr('Скачать','Download')+' ↓</a>';
 const rows=entries.map(([,v,body],i)=>{
   const content=en?'<p>'+summaries[i-(entries.length-summaries.length)]+'</p>':
    body.trim().split('\n').filter(Boolean).map(line=>line.startsWith('### ')?'<h4>'+escape(line.slice(4))+'</h4>':'<p>'+escape(line.replace(/^- /,'')).replaceAll('`','')+'</p>').join('');
   if(content.includes('undefined')) throw Error('Add English release notes');
   return '<details '+(!i?'open':'')+'><summary>v'+v+'</summary>'+content+'</details>';
 }).join('');
 const panel=(id,title,content)=>'<dialog id="'+id+'" aria-labelledby="'+id+'Title"><form method="dialog"><button aria-label="'+tr('Закрыть','Close')+'">×</button></form><h3 id="'+id+'Title">'+title+'</h3>'+content+'</dialog>';
 const help=tr('Для доступа к папке откройте сайт в Chrome или Edge на компьютере. Вы также можете скачать программу и открыть index.html в одном из этих браузеров.','Open this site in desktop Chrome or Edge to access a folder. You can also download the app and open index.html in either browser.');
 html=html.replace('<button id="watch">','<div class="actions"><button id="menu" aria-label="'+tr('Меню','Menu')+'" aria-expanded="false" aria-controls="links">☰</button><div id="links">'+links+'</div><a id="language" hreflang="'+tr('en','ru')+'" href="'+tr('en.html','index.html')+'">'+tr('EN','RU')+'</a><button id="watch">')
 .replace('</header>','<a id="try" href="app/index.html?lang='+lang+'" target="_blank" rel="noopener" title="'+tr('Открыть в Chrome или Edge на компьютере','Launch the app in desktop Chrome or Edge')+'">'+tr('Попробовать','Try it')+'</a></div></header>')
 .replace('</body>',panel('releases',tr('История изменений','Release notes'),rows)+panel('support',tr('Выбор папки','Folder access'),'<p>'+help+'</p><a href="'+zip+'" download>'+tr('Скачать','Download')+' ZIP · '+version+'</a>')+'<script src="site.js"></script></body>');
 save(tr('index.html','en.html'),html);
}
save('site.js',read('site/site.js'));
execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',`
 $ErrorActionPreference='Stop'
 Add-Type -AssemblyName System.IO.Compression,System.IO.Compression.FileSystem
 $base=(Resolve-Path 'app').Path
 $stream=[IO.File]::Create((Join-Path (Resolve-Path docs).Path '${zip}'))
 $archive=[IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Create)
 try {
   foreach($file in Get-ChildItem "$base/index.html","$base/css","$base/js" -File -Recurse){
     $name=$file.FullName.Substring($base.Length+1).Replace('\\','/')
     $null=[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$file.FullName,$name)
   }
 }finally{$archive.Dispose();$stream.Dispose()}
`],{stdio:'inherit'});


