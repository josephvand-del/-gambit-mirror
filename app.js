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

// Crisp Staunton-style SVG pieces (own paths, viewBox 45x45). White = light fill/dark detail, black = dark fill/light detail.
function pieceSVG(color,type){
  const f=color==='w'?'#fafafa':'#151515',d=color==='w'?'#151515':'#f2f2f2',st='stroke="#0a0a0a" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';
  const base=`<path d="M11 40h23l-2.2-4.5H13.2z" fill="${f}" ${st}/>`;
  const B={
   p:`<circle cx="22.5" cy="12" r="5.8" fill="${f}" ${st}/><path d="M17 19.5h11l2.6 6.5H14.4z" fill="${f}" ${st}/><path d="M14.5 35.5c1-5 4-7.5 8-7.5s7 2.5 8 7.5z" fill="${f}" ${st}/><path d="M15.5 31h14" stroke="${d}" stroke-width="1.8" fill="none"/>${base}`,
   r:`<path d="M12 9h5v5h3V9h5v5h3V9h5v11l-3 2.5V35H15V22.5L12 20z" fill="${f}" ${st}/><path d="M15 27h15M15 31.5h15" stroke="${d}" stroke-width="1.8" fill="none"/>${base}`,
   n:`<path d="M14 40v-7.5c0-4.8 2.4-7 5-10.2L15.4 16c-1.3-2.6.2-5.6 3-5.9L23 6.2l1.3 5.4c5.2 2 9.2 6.6 10.2 12.4l.7 4.8-7.4 1c-1.7-2.9-4.6-4.2-7-2.6V40z" fill="${f}" ${st}/><circle cx="21.5" cy="15.5" r="1.7" fill="${d}"/><path d="M16.5 21.5c3.5-1 6.5-.4 9 1.8M25 11.5c-2 4.5-2 9 .2 13" stroke="${d}" stroke-width="1.7" fill="none"/>${base}`,
   b:`<circle cx="22.5" cy="6.5" r="2.6" fill="${f}" ${st}/><path d="M22.5 8.5c5.5 6 9.5 10.6 9.5 16.2 0 5.4-4.2 8.8-9.5 8.8s-9.5-3.4-9.5-8.8c0-5.6 4-10.2 9.5-16.2z" fill="${f}" ${st}/><path d="M18 26l9-9M16 30.5h13" stroke="${d}" stroke-width="2.6" fill="none"/>${base}`,
   q:`<circle cx="9.5" cy="11" r="2.7" fill="${f}" ${st}/><circle cx="22.5" cy="7.5" r="2.9" fill="${f}" ${st}/><circle cx="35.5" cy="11" r="2.7" fill="${f}" ${st}/><path d="M9 33L7.5 14.5 16 23l6.5-12L29 23l8.5-8.5L36 33z" fill="${f}" ${st}/><path d="M13 29h19" stroke="${d}" stroke-width="1.8" fill="none"/><circle cx="22.5" cy="25" r="2.2" fill="${d}"/>${base}`,
   k:`<path d="M22.5 3.5L22.5 14.5M18 7.5L27 7.5" stroke="${color==='w'?'#151515':'#f2f2f2'}" stroke-width="3.4" stroke-linecap="round"/><path d="M12.5 40l1-15c.3-5.5 2.5-9 5-10.5 1.2 1.8 6.8 1.8 8 0 2.5 1.5 4.7 5 5 10.5l1 15z" fill="${f}" ${st}/><path d="M17.5 24c1.8 2.4 8.2 2.4 10 0M16.5 31h12" stroke="${d}" stroke-width="1.8" fill="none"/>${base}`};
  return `<svg viewBox="0 0 45 45" aria-hidden="true">${B[type]||B.p}</svg>`;
}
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
    d.dataset.sq=sq;d.setAttribute('role','button');
    d.setAttribute('aria-label',sq+(cell?' '+(cell.color==='w'?'white ':'black ')+cell.type:''));
    d.innerHTML=cell?pieceSVG(cell.color,cell.type):'';
    attachPointer(d,cell?{kind:'board',sq,piece:cell}:null,()=>tap(sq));
    b.appendChild(d);
  }
  renderTray();
  $('#modePlay').classList.toggle('on',mode==='play');
  $('#modeSetup').classList.toggle('on',mode==='setup');
  $('#setupTools').style.display=mode==='setup'?'':'none';
  $('#trayWrap').style.display=''; // tray always under board
  $('#paletteWrap').style.display=mode==='setup'?'':'none';
  $('#trayTitle').textContent=mode==='setup'
    ?'Tray — drag pieces here to take them off, drag from tray/palette onto the board'
    :'Tray — captured pieces (switch to Setup to drag pieces on/off)';
  if(mode==='setup'){
    $('#status').textContent='Setup: drag any piece anywhere — board, tray, palette — or tap-tap. '+(setupTurn==='w'?'White':'Black')+' to move. Press SCAN.';
    $('#fen').value=placementToFen(placement,setupTurn);
  }else if(!practice){
    $('#status').textContent=(game.turn()==='w'?'White':'Black')+' to move'+(game.isCheckmate()?' — checkmate':game.isCheck()?' — check':'');
    $('#fen').value=game.fen();
  }
  $('#moves').textContent=mode==='play'?game.history().join(' '):'';
  if(mode==='play'&&!player&&tab==='gambits')renderMatches();
  renderPlayerBar();
}
function pieceSpan(key,count,cls,onTap,dragSource){
  const d=document.createElement('span');
  d.className='trayPiece '+cls;d.dataset.key=key;
  d.innerHTML=pieceSVG(key[0],key[1])+(count>1?'<span class="cnt">×'+count+'</span>':'');
  attachPointer(d,dragSource,onTap);
  return d;
}
function capturedCounts(){
  const start={k:1,q:1,r:2,b:2,n:2,p:8},on={w:{},b:{}},pos=curPlacement();
  for(const sq in pos){const c=pos[sq];on[c.color][c.type]=(on[c.color][c.type]||0)+1;}
  const out={};
  for(const color of['w','b'])for(const t of'kqrbnp')
    out[color+t]=Math.max(0,start[t]-(on[color][t]||0));
  return out;
}
function renderTray(){
  const counts=mode==='setup'?tray:capturedCounts();
  for(const color of['w','b']){
    const el=$('#tray-'+color);el.innerHTML='';
    for(const type of'kqrbnp'){
      const key=color+type,n=counts[key]||0;
      el.appendChild(pieceSpan(key,n,
        (held&&held.from==='tray'&&held.key===key?'sel':'')+(n?'':' empty'),
        ()=>trayTap(key),
        mode==='setup'&&n>0?{kind:'tray',key,piece:{color,type}}:null));
    }
  }
  const pal=$('#palette');pal.innerHTML='';
  for(const color of['w','b'])for(const type of'kqrbnp'){
    const key=color+type;
    pal.appendChild(pieceSpan(key,0,
      held&&held.from==='palette'&&held.key===key?'sel':'',
      ()=>{held=held&&held.from==='palette'&&held.key===key?null:{from:'palette',key};render();},
      {kind:'palette',key,piece:{color,type}}));
  }
  const er=document.createElement('span');
  er.className='trayPiece'+(held&&held.from==='eraser'?' sel':'');er.textContent='⌫';
  er.style.fontSize='1.8rem';er.title='Remove piece to tray';
  er.onclick=()=>{held=held&&held.from==='eraser'?null:{from:'eraser'};render();};
  pal.appendChild(er);
}
function trayTap(key){
  if(mode!=='setup')return;
  if(held&&held.from==='board'){
    const p=placement[held.sq];
    if(p){tray[keyOf(p)]=(tray[keyOf(p)]||0)+1;delete placement[held.sq];}
    held=null;render();return;
  }
  if((tray[key]||0)>0)held=held&&held.from==='tray'&&held.key===key?null:{from:'tray',key};
  render();
}
// ---- pointer drag & drop (touch + mouse); tap remains as fallback ----
let drag=null;
function dropTargetAt(x,y){
  const el=document.elementFromPoint(x,y);if(!el)return null;
  const sq=el.closest?el.closest('[data-sq]'):null;
  if(sq)return{type:'sq',sq:sq.dataset.sq,el:sq};
  const tw=el.closest?el.closest('#trayWrap'):null;
  if(tw)return{type:'tray',el:$('#trayWrap')};
  return null;
}
function clearDropHi(){document.querySelectorAll('.dropTarget').forEach(e=>e.classList.remove('dropTarget'));}
function endDragVisual(){
  clearDropHi();
  const g=$('#dragGhost');if(g)g.remove();
  document.querySelectorAll('.dragSource').forEach(e=>e.classList.remove('dragSource'));
}
function attachPointer(el,source,onTap){
  el.addEventListener('pointerdown',e=>{
    if(player)return;
    if(e.pointerType==='mouse'&&e.button!==0)return;
    drag={source,onTap,x0:e.clientX,y0:e.clientY,active:false,id:e.pointerId,el};
    try{el.setPointerCapture(e.pointerId);}catch(err){}
  });
  el.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(!drag.active){
      if(!drag.source)return;
      if(Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)<7)return;
      drag.active=true;
      const size=Math.max(52,Math.min(84,($('#board').clientWidth||360)/8));
      const g=document.createElement('div');g.id='dragGhost';
      g.style.width=size+'px';g.style.height=size+'px';
      g.innerHTML=pieceSVG(drag.source.piece.color,drag.source.piece.type);
      document.body.appendChild(g);
      el.classList.add('dragSource');
    }
    e.preventDefault();
    const g=$('#dragGhost');
    if(g){g.style.left=e.clientX+'px';g.style.top=e.clientY+'px';}
    clearDropHi();
    const t=dropTargetAt(e.clientX,e.clientY);
    if(t)t.el.classList.add('dropTarget');
  });
  const finish=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const wasActive=drag.active,src=drag.source,tapFn=drag.onTap;
    const t=wasActive?dropTargetAt(e.clientX,e.clientY):null;
    drag=null;endDragVisual();
    if(wasActive){dropPiece(src,t);}
    else if(tapFn)tapFn();
  };
  el.addEventListener('pointerup',finish);
  el.addEventListener('pointercancel',e=>{
    if(drag&&e.pointerId===drag.id){drag=null;endDragVisual();}
  });
  el.addEventListener('contextmenu',e=>e.preventDefault());
}
function dropPiece(src,t){
  if(!src||!t){render();return;} // dropped nowhere: piece returns
  if(src.kind==='board'){
    if(mode==='setup'){
      if(t.type==='tray'){
        const p=placement[src.sq];
        if(p){tray[keyOf(p)]=(tray[keyOf(p)]||0)+1;delete placement[src.sq];}
        held=null;render();return;
      }
      if(t.sq===src.sq){render();return;}
      held={from:'board',sq:src.sq};setupTap(t.sq);return;
    }
    // play / practice: legal moves only, illegal drop returns piece
    if(t.type!=='sq'||t.sq===src.sq){
      render();
      if(t.type==='tray')$('#status').textContent='Play mode: legal moves only — switch to Setup to drag pieces into the tray.';
      return;
    }
    if(practice){
      const trial=new Chess(game.fen());
      let m=null;try{m=trial.move({from:src.sq,to:t.sq,promotion:'q'});}catch(err){}
      if(m&&m.san===practice.g.line[practice.idx]){
        game.move(m.san);practice.idx++;selected=null;render();autoPractice();
      }else{selected=null;render();$('#status').textContent='Not the line — expected '+practice.g.line[practice.idx];}
      return;
    }
    let m=null;try{m=game.move({from:src.sq,to:t.sq,promotion:'q'});}catch(err){}
    selected=null;render();
    if(!m)$('#status').textContent='Illegal move — piece returned. '+(game.turn()==='w'?'White':'Black')+' to move.';
    return;
  }
  if(src.kind==='tray'||src.kind==='palette'){
    if(mode!=='setup'||t.type!=='sq'){render();return;}
    held={from:src.kind,key:src.key};setupTap(t.sq);
    if(src.kind==='palette'){held=null;render();}
    return;
  }
  render();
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
