document.getElementById('root').innerHTML = `
<div id="light"></div><div id="stage">
<div id="rail"><div id="ticks"></div><div class="dot"><i id="pulse"></i></div><div id="tip" class="dot"></div></div>
<h1>Feedback.</h1><h2>Frame by frame.</h2>
<div id="name">Media Commentator</div><div id="tag">Review videos and images together</div>
<div id="app"><aside>
<div class="brand"><svg viewBox="0 0 32 32" stroke="none" style="stroke:none"><path d="M7 10a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-6l-6 4v-4a3 3 0 0 1-3-3z" fill="#fff"/><path d="m14 11 6 3.5-6 3.5z" fill="#ff0032"/></svg>Media Commentator</div>
<div class="folder" id="folder">Orbit</div><div class="search">Search files</div>
<div id="files"></div><div class="person"><div class="avatar">A</div>Anna</div>
</aside><main>
<div id="film"><canvas id="art" width="2180" height="1680"></canvas><em>COLLECTION 01</em><strong>ORBIT</strong></div>
<div id="timeline"><div id="ruler"></div><div id="scale"></div><div id="track"><div class="range" style="left:75px;width:168px"></div><div class="range dashed" style="left:846px;width:161px;color:#56e3bf"></div><div class="range dashed" id="new"></div></div>
<div id="seek"><div id="played"></div><div id="thumb"></div></div>
<div class="buttons" id="buttons"></div></div>
<div class="note"><div class="avatar" style="background:#356996">M</div><div><b id="author">Michael</b><span id="time" class="code">00:01.000 – 00:03.200</span><small id="text">Keep this angle</small></div><div class="spacer"></div><div id="reply"></div></div>
<div class="composer"><span id="mode">Range</span><span style="color:#aaaabb">Entire video</span><div id="tools"></div><div id="entry">Add a comment…</div><div id="send">Send</div></div>
</main><svg id="pointer" viewBox="0 0 24 29"><path d="M2 2L22 17L13 18L9 27Z" style="fill:white;stroke:#0b0c14;stroke-width:1.6"/></svg>
<div id="caption"><b>00:06.625 — 00:10.747</b>Move the title up</div>
<div id="pixels"></div>
</div>
<div id="when">Set a range.</div>
</div><div id="grain"></div>
`;

document.getElementById('stage').insertAdjacentHTML('beforeend',`
<div id="viewer">
  <canvas id="orb" width="2180" height="1680"></canvas>
  <div id="orbTitle"><em>C O L L E C T I O N　0 1</em>ORBIT</div>
  <svg id="ink" viewBox="0 0 1440 810">
    <path pathLength="1" d="M518 317 C419 280 172 295 85 364 S97 539 286 527 C439 526 625 476 601 386 Q592 351 552 340"/>
    <path pathLength="1" d="M330 308 Q316 241 341 134"/>
    <path pathLength="1" d="M288 184 L341 134 377 198"/>
  </svg>
  <div id="pens"></div>
  <div id="notice">Orbit · Teaser.mp4　 <b>File replaced</b></div>
  <div id="quick"><span>Add a comment…</span><b>Send</b></div>
</div>
<div id="thread">
  <div class="comment"><div class="avatar">A</div><div><b>Anna</b><time>00:06.625 – 00:10.747</time><p>Move the title up</p></div><div id="done"><i></i>✓</div></div>
  <div class="comment" id="answer"><div class="avatar">M</div><div><b>Michael</b><p id="typing"></p></div></div>
</div>
<div id="hotkey">T</div>
<div class="headline" id="drawTitle">Show <b>where.</b></div>
<div class="headline" id="talkTitle">Talk it <b>through.</b></div>
<div class="headline" id="updateTitle">New file.<br><b>Same conversation.</b></div>
<div class="headline" id="viewTitle">Fill the <b>tab.</b></div>
<div id="local">
 <div id="directory"><div id="back"></div>
 <div id="sheet"><span>Orbit · Teaser.mp4</span><canvas id="mini" width="872" height="672"></canvas></div>
 <div id="paper"><div class="avatar">A</div>Move the title up</div>
 <div id="cover"></div></div>
 <div class="headline" id="localTitle">Locally, <b>in your folder.</b></div>
</div>
<div id="outro"><div id="mark"></div><div>Media Commentator</div><small>Feedback. <b>Frame by frame.</b></small></div>
`);
document.getElementById('mark').innerHTML=document.querySelector('#app .brand svg').outerHTML;
