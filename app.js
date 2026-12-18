import {Chess} from './chess.js';
import {GAMBITS} from './gambits.js';
import {scanPosition,scanOpenings,placementFromChess,placementToFen,placementFromFen} from './scan.js';
let game=new Chess(),flipped=false,selected=null,practice=null;
let player=null;
let mode='play',placement=placementFromChess(game),setupTurn='w',tray={},held=null;
let tab='gambits',OPENINGS=null,openingsPromise=null;
function loadOpenings(){if(OPENINGS)return Promise.resolve(OPENINGS);
  if(!openingsPromise)openingsPromise=import('./openings.js').then(m=>OPENINGS=m.OPENINGS);
  return openingsPromise;}
const $=s=>document.querySelector(s),GLYPH={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'},keyOf=p=>p.color+p.type;
const curPlacement=()=>player?placementFromChess(player.game):mode==='setup'?placement:placementFromChess(game);
const curTurn=()=>player?player.game.turn():mode==='setup'?setupTurn:game.turn();
function render(){
  const b=$('#board');b.innerHTML='';const pos=curPlacement();
  const ranks=flipped?[1,2,3,4,5,6,7,8]:[8,7,6,5,4,3,2,1],files=flipped?'hgfedcba':'abcdefgh';
  const legal=(mode==='play'&&selected)?game.moves({square:selected,verbose:true}).map(m=>m.to):[];
  for(const r of ranks)for(const f of files){
    const sq=f+r,cell=pos[sq],d=document.createElement('div');
    const sel=mode==='setup'?(held&&held.from==='board'&&held.sq===sq):selected===sq;
    d.className='sq '+(((r+f.charCodeAt(0))%2)?'light':'dark')+(sel?' sel':'')+(legal.includes(sq)?' hint':'')
      +(player&&player.last&&player.last.from===sq?' lastFrom':'')
      +(player&&player.last&&player.last.to===sq?' lastTo':'');
    d.textContent=cell?GLYPH[cell.type]:'';
    d.style.color=cell&&cell.color==='w'?'#fff':'#111';
    d.style.textShadow=cell&&cell.color==='w'?'0 0 3px #000':'0 0 2px #fff';
    d.draggable=!!cell;d.onclick=()=>tap(sq);
    d.ondragstart=e=>{dragStart(sq);e.dataTransfer.setData('text/plain',sq);};
    d.ondragover=e=>e.preventDefault();d.ondrop=e=>{e.preventDefault();tap(sq);};
    b.appendChild(d);
  }
  renderTray();
  $('#modePlay').classList.toggle('on',mode==='play');
  $('#modeSetup').classList.toggle('on',mode==='setup');
  $('#setupTools').style.display=mode==='setup'?'':'none';
  $('#trayWrap').style.display=mode==='setup'?'':'none';
  if(mode==='setup'){
    $('#status').textContent='Setup: tap/drag any piece anywhere; tray holds spares/captured. '+(setupTurn==='w'?'White':'Black')+' to move. Press SCAN.';
    $('#fen').value=placementToFen(placement,setupTurn);
  }else if(!practice){
    $('#status').textContent=(game.turn()==='w'?'White':'Black')+' to move'+(game.isCheckmate()?' — checkmate':game.isCheck()?' — check':'');
    $('#fen').value=game.fen();
  }
  $('#moves').textContent=mode==='play'?game.history().join(' '):'';
  if(mode==='play'&&!player&&tab==='gambits')renderMatches();
  renderPlayerBar();
}
function pieceSpan(key,label,cls,onclick,draggable){
  const d=document.createElement('span');
  d.className='trayPiece '+cls;d.textContent=label;
  d.style.color=key[0]==='w'?'#fff':'#111';
  d.style.textShadow=key[0]==='w'?'0 0 3px #000':'0 0 2px #fff';
  d.onclick=onclick;d.draggable=!!draggable;
  d.ondragstart=()=>{held={from:'tray',key};};
  return d;
}
function renderTray(){
  for(const color of['w','b']){
    const el=$('#tray-'+color);el.innerHTML='';
    for(const type of'kqrbnp'){
      const key=color+type,n=tray[key]||0;
      el.appendChild(pieceSpan(key,GLYPH[type]+(n>1?'×'+n:''),
        (held&&held.from==='tray'&&held.key===key?'sel':'')+(n?'':' empty'),
        ()=>trayTap(key),n>0));
    }
  }
  const pal=$('#palette');pal.innerHTML='';
  for(const color of['w','b'])for(const type of'kqrbnp'){
    const key=color+type;
    pal.appendChild(pieceSpan(key,GLYPH[type],
      held&&held.from==='palette'&&held.key===key?'sel':'',
      ()=>{held=held&&held.from==='palette'&&held.key===key?null:{from:'palette',key};render();}));
  }
  const er=document.createElement('span');
  er.className='trayPiece'+(held&&held.from==='eraser'?' sel':'');er.textContent='⌫';
  er.title='Remove piece to tray';
  er.onclick=()=>{held=held&&held.from==='eraser'?null:{from:'eraser'};render();};
  pal.appendChild(er);
}
function trayTap(key){
  if(held&&held.from==='board'){
    const p=placement[held.sq];
    if(p){tray[keyOf(p)]=(tray[keyOf(p)]||0)+1;delete placement[held.sq];}
    held=null;render();return;
  }
  if((tray[key]||0)>0)held=held&&held.from==='tray'&&held.key===key?null:{from:'tray',key};
  render();
}
function dragStart(sq){
  if(mode==='setup'){if(placement[sq])held={from:'board',sq};}
  else{const c=game.get(sq);selected=c&&c.color===game.turn()?sq:null;}
}
function setupTap(sq){
  if(held){
    if(held.from==='eraser'){
      const p=placement[sq];
      if(p){tray[keyOf(p)]=(tray[keyOf(p)]||0)+1;delete placement[sq];}
      render();return;
    }
    if(held.from==='board'&&held.sq===sq){held=null;render();return;}
    let piece;
    if(held.from==='board'){piece=placement[held.sq];delete placement[held.sq];}
    else if(held.from==='tray'){
      if(!(tray[held.key]>0)){held=null;render();return;}
      tray[held.key]--;piece={color:held.key[0],type:held.key[1]};
    }else piece={color:held.key[0],type:held.key[1]};
    const cap=placement[sq];
    if(cap)tray[keyOf(cap)]=(tray[keyOf(cap)]||0)+1;
    placement[sq]=piece;
    if(held.from!=='palette')held=null;
    render();return;
  }
  if(placement[sq])held={from:'board',sq};
  render();
}
function tap(sq){
  if(player)return;
  if(mode==='setup')return setupTap(sq);
  if(practice)return practiceTap(sq);
  if(selected){
    const m=game.move({from:selected,to:sq,promotion:'q'});selected=null;
    if(m){render();return;}
  }
  const c=game.get(sq);selected=c&&c.color===game.turn()?sq:null;render();
}
function setMode(m){
  if(m===mode)return;
  if(m==='setup'){placement=placementFromChess(game);setupTurn=game.turn();practice=null;selected=null;}
  else{
    try{game=new Chess(placementToFen(placement,setupTurn));}
    catch(e){$('#status').textContent='Not a legal chess position yet (kings/side to move?) — fix it, or SCAN from Setup.';return;}
    held=null;
  }
  mode=m;render();
}

// ---- AI ranking layer (optional; closeness sort is the base) ----
const SB_URL='https://xwekulsnfarjibawqqih.supabase.co';
const SB_KEY='sb_publishable_EIBE-riBIT2UCrfP0X0HmA_gUSRTGpD';
let aiToken=localStorage.getItem('gm_token')||'';
function aiState(){$('#aiState').textContent=aiToken?'Signed in — SCAN will AI-rank.':'Not signed in — closeness ranking only.';}
async function aiSignIn(){
  const r=await fetch(SB_URL+'/auth/v1/token?grant_type=password',{method:'POST',
    headers:{apikey:SB_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({email:$('#aiEmail').value.trim(),password:$('#aiPass').value})});
  const j=await r.json().catch(()=>({}));
  if(r.ok&&j.access_token){aiToken=j.access_token;localStorage.setItem('gm_token',aiToken);$('#aiPass').value='';}
  else{$('#aiState').textContent='Sign-in failed: '+(j.error_description||j.msg||r.status);}
  aiState();
}
async function aiRank(results,fen){
  if(!aiToken)return null;
  try{
    const r=await fetch(SB_URL+'/functions/v1/debate',{method:'POST',
      headers:{apikey:SB_KEY,Authorization:'Bearer '+aiToken,'Content-Type':'application/json'},
      body:JSON.stringify({mode:'gambit-rank',fen,candidates:results.slice(0,15).map(x=>({
        name:x.g.name,side:x.g.side,sound:x.g.sound,exact:x.exact,diff:x.diff,rest:x.rest.join(' ')}))})});
    if(!r.ok)return null;
    const j=await r.json();
    if(!Array.isArray(j.ranking)||!j.ranking.length)return null;
    const byName=new Map(results.map(x=>[x.g.name,x])),out=[];
    for(const item of j.ranking){
      const hit=byName.get(item.name);
      if(hit&&!out.includes(hit)){hit.aiReason=String(item.reason||'');out.push(hit);}
    }
    for(const x of results)if(!out.includes(x))out.push(x);
    return out.length?out:null;
  }catch(e){return null;}
}

async function doScan(){
  let results=scanPosition(curPlacement(),curTurn(),20);
  const fen=placementToFen(curPlacement(),curTurn());
  $('#matches').innerHTML='<p>Scanning by closeness'+(aiToken?' + AI ranking…':'…')+'</p>';
  const ranked=await aiRank(results,fen);
  const aiUsed=!!ranked; if(ranked)results=ranked;
  const exact=results.filter(r=>r.exact);
  $('#matches').innerHTML='<p><b>'+(exact.length
    ?'Exact position in '+exact.length+' gambit line(s) — best first:'
    :'No exact catalogued position. Closest gambits — best first:')+'</b> '+(aiUsed?'🤖 AI-ranked from top 15 by closeness.':'Closeness + soundness ranking (AI off).')+'</p>'
    +results.map((r,i)=>`<article class="card"><h3>${i+1}. ${r.g.name} <small>(${r.g.side==='W'?'White':'Black'} gambit · soundness ${r.g.sound}/5 · ${r.kind} line)</small></h3>
    <p>${r.exact?'✓ Exact match after '+r.depth+' moves. Next: <b>'+r.next+'</b>'
      :r.diff+' piece difference(s) from its position after '+r.depth+' moves ('+(r.turn==='w'?'White':'Black')+' to move there).'}</p>
    <p>${r.g.idea}</p>${r.aiReason?'<p>🤖 '+r.aiReason+'</p>':''}<p><b>Play out:</b> ${r.rest.join(' ')}</p>
    <button data-watch="${r.g.name}">▶ Play</button> <button data-play="${r.g.name}">Load line</button> <button data-practice="${r.g.name}">Practice</button></article>`).join('');
  wire($('#matches'));
  if($('#includeOpenings').checked){
    $('#matches').innerHTML+='<p id="openScanNote">Scanning 3,865 openings…</p>';
    const ops=await loadOpenings();
    const ores=scanOpenings(curPlacement(),curTurn(),ops,20);
    const note=$('#openScanNote');if(note)note.remove();
    const oexact=ores.filter(r=>r.exact);
    $('#matches').innerHTML+='<h3>📖 Openings — '+(oexact.length
      ?oexact.length+' exact position match(es), best first:'
      :'no exact match, closest first:')+'</h3>'
      +ores.map((r,i)=>`<article class="card"><h3>${i+1}. ${r.eco} ${r.name} ${r.gambit===2?'<span class="badge">♞♞ gambit catalog</span>':r.gambit===1?'<span class="badge">♞ gambit</span>':''}</h3>
      <p>${r.exact?'✓ Exact match after '+r.depth+' moves.'+(r.next?' Next: <b>'+r.next+'</b>':' End of named line.')
        :r.diff+' piece difference(s) from its position after '+r.depth+' moves.'}</p>
      <p><b>Line:</b> ${r.moves.join(' ')}</p>${r.rest.length?'<p><b>Play out:</b> '+r.rest.join(' ')+'</p>':''}
      <button data-owatch="${r.idx}">▶ Play</button> <button data-oload="${r.idx}">Load line</button></article>`).join('');
    wire($('#matches'));
  }
  $('#matches').scrollIntoView({behavior:'smooth'});
}
function matchGambits(h){
  const out=[];
  for(const g of GAMBITS)for(const[kind,line]of[['main',g.line],['trap',g.trap],['decline',g.decline]]){
    if(h.length<line.length&&line.slice(0,h.length).join(' ')===h.join(' ')){
      out.push({g,kind,rest:line.slice(h.length)});break;
    }
  }
  return out.sort((a,b)=>b.g.sound-a.g.sound);
}
function wire(root){
  root.querySelectorAll('[data-watch]').forEach(b=>b.onclick=()=>startPlayer(b.dataset.watch));
  root.querySelectorAll('[data-play]').forEach(b=>b.onclick=()=>loadLine(b.dataset.play));
  root.querySelectorAll('[data-practice]').forEach(b=>b.onclick=()=>startPractice(b.dataset.practice));
  root.querySelectorAll('[data-owatch]').forEach(b=>b.onclick=()=>startOpeningPlayer(+b.dataset.owatch));
  root.querySelectorAll('[data-oload]').forEach(b=>b.onclick=()=>loadOpening(+b.dataset.oload));
}
function renderMatches(){
  const ms=matchGambits(game.history()).slice(0,20);
  $('#matches').innerHTML=ms.length?ms.map(({g,kind,rest})=>
    `<article class="card"><h3>${g.name} <small>(${g.side==='W'?'White':'Black'} · ${g.sound}/5 · ${kind})</small></h3>
     <p>${g.idea}</p><p><b>Play:</b> ${rest.join(' ')}</p>
     <button data-watch="${g.name}">▶ Play</button> <button data-play="${g.name}">Load line</button> <button data-practice="${g.name}">Practice</button></article>`).join('')
    :'<p>No line matches this move order. Press SCAN for closest positions.</p>';
  wire($('#matches'));
}
function loadLine(name){
  const g=GAMBITS.find(x=>x.name===name);mode='play';practice=null;game=new Chess();
  g.line.forEach(m=>game.move(m));render();
}
function startPractice(name){
  const g=GAMBITS.find(x=>x.name===name)||GAMBITS[Math.floor(Math.random()*GAMBITS.length)];
  mode='play';practice={g,idx:0};game=new Chess();selected=null;render();
  $('#status').textContent='Practice: '+g.name+' — play '+(g.side==='W'?'White':'Black')+' moves from memory';
  autoPractice();
}
function autoPractice(){
  if(!practice)return;const{g,idx}=practice;
  if(idx>=g.line.length){$('#status').textContent='Practice complete: '+g.name;practice=null;return;}
  if((g.side==='W')!==(idx%2===0)){game.move(g.line[idx]);practice.idx++;render();autoPractice();}
}
function practiceTap(sq){
  if(selected){
    const t=new Chess(game.fen()),m=t.move({from:selected,to:sq,promotion:'q'});selected=null;
    if(m){
      if(m.san===practice.g.line[practice.idx]){game.move(m.san);practice.idx++;render();autoPractice();}
      else{render();$('#status').textContent='Not the line — expected '+practice.g.line[practice.idx];}
      return;
    }
  }
  const c=game.get(sq);selected=c&&c.color===game.turn()?sq:null;render();
}
async function renderOpenings(q=''){
  $('#catalog').innerHTML='<p>Loading 3,865 openings…</p>';
  const ops=await loadOpenings();
  const needle=q.toLowerCase();
  const list=ops.map((o,idx)=>({o,idx})).filter(({o})=>
    !needle||o[1].toLowerCase().includes(needle)||o[0].toLowerCase()===needle).slice(0,200);
  $('#count').textContent=ops.length;
  $('#catalog').innerHTML=list.map(({o,idx})=>
    `<article class="card"><h3>${o[0]} ${o[1]} ${o[3]===2?'<span class="badge">♞♞ gambit catalog</span>':o[3]===1?'<span class="badge">♞ gambit</span>':''}</h3>
     <p><b>Line:</b> ${o[2]}</p>
     <button data-owatch="${idx}">▶ Play</button> <button data-oload="${idx}">Load</button></article>`).join('')
    +(list.length>=200?'<p>Showing 200 — search by name or ECO (e.g. C50) to narrow.</p>':'')
    +(list.length===0?'<p>No opening matches that search.</p>':'');
  wire($('#catalog'));
}
async function loadOpening(idx){
  const ops=await loadOpenings(),o=ops[idx];if(!o)return;
  mode='play';practice=null;game=new Chess();
  o[2].split(' ').forEach(m=>game.move(m));render();
  $('#status').textContent=o[0]+' '+o[1];
}
async function startOpeningPlayer(idx){
  const ops=await loadOpenings(),o=ops[idx];if(!o)return;
  const moves=o[2].split(' ');
  if(!player)player={saved:{mode,placement:JSON.parse(JSON.stringify(placement)),setupTurn,
    history:game.history(),tray:JSON.parse(JSON.stringify(tray))}};
  stopTimer();
  Object.assign(player,{g:{name:o[0]+' '+o[1],line:moves,trap:moves,decline:moves},
    kind:'line',idx:0,game:new Chess(),last:null,playing:false,isOpening:true});
  $('#plKind').style.display='none';
  render();$('#board').scrollIntoView({behavior:'smooth',block:'center'});
  playTimer();
}
function renderCatalog(q=''){
  const list=GAMBITS.filter(g=>g.name.toLowerCase().includes(q.toLowerCase())).slice(0,200);
  $('#count').textContent=GAMBITS.length;
  $('#catalog').innerHTML=list.map(g=>
    `<article class="card"><h3>${g.name} <small>${g.side==='W'?'White':'Black'} · ${g.sound}/5</small></h3>
     <p>${g.idea}</p><p><b>Main:</b> ${g.line.join(' ')}</p><p><b>Trap:</b> ${g.trap.join(' ')}</p>
     <p><b>If declined:</b> ${g.decline.join(' ')}</p>
     <button data-watch="${g.name}">▶ Play</button> <button data-play="${g.name}">Load</button> <button data-practice="${g.name}">Practice</button></article>`).join('')
    +(list.length>=200?'<p>Showing 200 — search to narrow.</p>':'');
  wire($('#catalog'));
}

// ---- animated playthrough player ----
function startPlayer(name,kind='line'){
  const g=GAMBITS.find(x=>x.name===name);if(!g)return;
  if(!player)player={saved:{mode,placement:JSON.parse(JSON.stringify(placement)),setupTurn,
    history:game.history(),tray:JSON.parse(JSON.stringify(tray))}};
  stopTimer();
  Object.assign(player,{g,kind,idx:0,game:new Chess(),last:null,playing:false});
  player.isOpening=false;$('#plKind').style.display='';$('#plKind').value=kind;
  render();$('#board').scrollIntoView({behavior:'smooth',block:'center'});
  playTimer();
}
function playerLine(){return player.g[player.kind];}
function playerGo(idx){
  const line=playerLine();
  idx=Math.max(0,Math.min(line.length,idx));
  player.game=new Chess();player.last=null;
  for(let i=0;i<idx;i++)player.game.move(line[i]);
  // chess.js move returns move object; ensure last has from/to
  const hist=player.game.history({verbose:true});
  player.last=hist.length?hist[hist.length-1]:null;
  player.idx=idx;render();
}
function stopTimer(){if(player&&player.timer){clearInterval(player.timer);player.timer=null;player.playing=false;}}
function playTimer(){
  if(!player)return;stopTimer();player.playing=true;
  const speed=+$('#plSpeed').value;
  player.timer=setInterval(()=>{
    if(player.idx>=playerLine().length){stopTimer();renderPlayerBar();return;}
    playerGo(player.idx+1);
    if(player.idx>=playerLine().length){stopTimer();renderPlayerBar();}
  },speed);
  renderPlayerBar();
}
function renderPlayerBar(){
  const bar=$('#playerBar');if(!bar)return;
  bar.style.display=player?'':'none';
  if(!player)return;
  $('#plTitle').innerHTML='<b>▶ '+player.g.name+'</b> — '+
    (player.isOpening?'Opening line':player.kind==='line'?'Main line':player.kind==='trap'?'Trap line':'If declined')+
    ' · move '+player.idx+'/'+playerLine().length;
  $('#plMoves').innerHTML=playerLine().map((m,i)=>
    '<span class="'+(i===player.idx-1?'cur':'')+'">'+m+'</span>').join(' ');
  $('#plPlay').textContent=player.playing?'⏸ Pause':'▶ Play';
}
function closePlayer(){
  if(!player)return;stopTimer();
  const sv=player.saved;player=null;
  mode=sv.mode;placement=sv.placement;setupTurn=sv.setupTurn;tray=sv.tray;held=null;selected=null;
  game=new Chess();sv.history.forEach(m=>{try{game.move(m);}catch(e){}});
  render();
}
$('#plPlay').onclick=()=>{if(!player)return;
  if(player.playing){stopTimer();renderPlayerBar();}
  else{if(player.idx>=playerLine().length)playerGo(0);playTimer();}};
$('#plNext').onclick=()=>{if(player){stopTimer();playerGo(player.idx+1);}};
$('#plPrev').onclick=()=>{if(player){stopTimer();playerGo(player.idx-1);}};
$('#plBack').onclick=()=>{if(player){stopTimer();playerGo(0);}};
$('#plSpeed').onchange=()=>{if(player&&player.playing)playTimer();};
$('#plKind').onchange=e=>{if(player&&!player.isOpening)startPlayer(player.g.name,e.target.value);};
$('#plClose').onclick=closePlayer;

$('#modePlay').onclick=()=>setMode('play');
$('#modeSetup').onclick=()=>setMode('setup');
$('#scan').onclick=doScan;
$('#aiSignIn').onclick=aiSignIn;aiState();
$('#undo').onclick=()=>{practice=null;if(mode==='play')game.undo();render();};
$('#reset').onclick=()=>{practice=null;held=null;tray={};game=new Chess();placement=placementFromChess(game);setupTurn='w';render();};
$('#flip').onclick=()=>{flipped=!flipped;render();};
$('#clearBoard').onclick=()=>{for(const sq in placement)tray[keyOf(placement[sq])]=(tray[keyOf(placement[sq])]||0)+1;placement={};held=null;render();};
$('#emptyTray').onclick=()=>{tray={};held=null;render();};
$('#sideToggle').onclick=()=>{setupTurn=setupTurn==='w'?'b':'w';render();};
$('#trayWrap').onclick=e=>{if(e.target.id==='trayWrap')trayTap(null);};
$('#loadFen').onclick=()=>{try{const r=placementFromFen($('#fen').value);placement=r.placement;setupTurn=r.turn;mode='setup';practice=null;render();}catch(e){alert('Bad FEN');}};
$('#search').oninput=e=>tab==='openings'?renderOpenings(e.target.value):renderCatalog(e.target.value);
function setTab(t){
  tab=t;
  $('#tabGambits').classList.toggle('on',t==='gambits');
  $('#tabOpenings').classList.toggle('on',t==='openings');
  $('#credit').style.display=t==='openings'?'':'none';
  $('#catalogTitle').firstChild.textContent=t==='openings'?'Openings catalog (':'Gambit catalog (';
  $('#search').placeholder=t==='openings'?'Search openings by name or ECO…':'Search gambits…';
  $('#search').value='';
  if(t==='openings')renderOpenings();else renderCatalog();
}
$('#tabGambits').onclick=()=>setTab('gambits');
$('#tabOpenings').onclick=()=>setTab('openings');
$('#includeOpenings').onchange=e=>{if(e.target.checked)loadOpenings();};
$('#practiceBtn').onclick=()=>startPractice();
renderCatalog();render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
let deferredInstall=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;const b=$('#installBtn');if(b)b.style.display='';});
const ib=$('#installBtn');if(ib)ib.onclick=async()=>{if(!deferredInstall)return;deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;ib.style.display='none';};
window.addEventListener('appinstalled',()=>{const b=$('#installBtn');if(b)b.style.display='none';});
