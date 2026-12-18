import {Chess} from './chess.js';
import {GAMBITS} from './gambits.js';
import {scanPosition,placementFromChess,placementToFen,placementFromFen} from './scan.js';
let pass=0,fail=0;const ok=(c,m)=>c?pass++:(fail++,console.log('FAIL',m));
ok(GAMBITS.length>=300,'catalog >=300: '+GAMBITS.length);
const names=new Set();
for(const g of GAMBITS){
  ok(!names.has(g.name.toLowerCase()),'dup '+g.name);names.add(g.name.toLowerCase());
  ok(g.idea&&g.idea.length>20,g.name+' idea');
  for(const k of['line','trap','decline']){
    const c=new Chess();let good=Array.isArray(g[k])&&g[k].length>=2;
    if(good)for(const m of g[k]){try{if(!c.move(m))good=false}catch{good=false}}
    ok(good,g.name+' '+k+' legal: '+(g[k]||[]).join(' '));
  }
}
// exact scan: after 1.d4, Englund available exact
let c=new Chess();c.move('d4');
let r=scanPosition(placementFromChess(c),c.turn(),400);
ok(r[0].exact,'scan d4 exact top');
ok(r.some(x=>x.exact&&x.g.name==='Englund Gambit'),'scan d4 Englund exact');
// exact deeper: Stafford position
c=new Chess();['e4','e5','Nf3','Nf6','Nxe5'].forEach(m=>c.move(m));
r=scanPosition(placementFromChess(c),c.turn(),400);
ok(r.some(x=>x.exact&&x.g.name==='Stafford Gambit'),'scan Stafford exact');
// free placement: move pieces anywhere, FEN roundtrip
const {placement,turn}=placementFromFen('8/8/8/3k4/8/3K4/8/4Q3 w - - 0 1');
ok(placement.d5.type==='k'&&placement.d5.color==='b','free placement parse');
ok(placementToFen(placement,turn).startsWith('8/8/8/3k4/8/3K4/8/4Q3 w'),'fen roundtrip');
// near scan: start position minus one pawn -> no exact, nearest small diff, ranked
c=new Chess();const p=placementFromChess(c);delete p.a2;
r=scanPosition(p,'w');
ok(r.length>0&&r[0].diff<=2,'near scan diff small: '+(r[0]&&r[0].diff));
ok(r.every((x,i)=>i===0||r[i-1].diff<=x.diff||r[i-1].exact),'near scan ranked');
// arbitrary nonsense position still returns ranked closest, no crash
r=scanPosition({e4:{type:'q',color:'w'}},'b');
ok(r.length===15,'nonsense scan returns 15');
// board sanity
ok(new Chess().moves().length===20,'20 opening moves');
// PWA installability: manifest + icons + SW registration
import {readFileSync,existsSync} from 'node:fs';
const man=JSON.parse(readFileSync(new URL('./manifest.webmanifest',import.meta.url),'utf8'));
ok(man.name&&man.short_name,'manifest name');
ok(man.start_url==='./'&&man.scope==='./'&&man.id==='./','manifest relative start/scope/id for subpath');
ok(['standalone','fullscreen','minimal-ui'].includes(man.display),'manifest display');
const anyIcons=man.icons.filter(i=>(i.purpose||'any').split(' ').includes('any'));
ok(anyIcons.some(i=>i.sizes==='any'||parseInt(i.sizes)>=144),'installable any icon >=144 or any');
ok(anyIcons.some(i=>i.sizes.includes('192x192'))&&anyIcons.some(i=>i.sizes.includes('512x512')),'192+512 declared');
ok(man.icons.some(i=>i.purpose==='maskable'),'maskable icon');
for(const i of man.icons){ok(existsSync(new URL('./'+i.src,import.meta.url)),'icon file exists '+i.src);
  const svg=readFileSync(new URL('./'+i.src,import.meta.url),'utf8');
  ok(svg.includes('viewBox="0 0 512 512"'),'icon square 512 '+i.src);}
const idx=readFileSync(new URL('./index.html',import.meta.url),'utf8');
ok(idx.includes('rel="manifest"'),'index links manifest');
ok(idx.includes('rel="icon"'),'index favicon');
const app=readFileSync(new URL('./app.js',import.meta.url),'utf8');
ok(app.includes("serviceWorker.register('sw.js')"),'SW registered');
ok(app.includes('beforeinstallprompt'),'install prompt wired');
const sw=readFileSync(new URL('./sw.js',import.meta.url),'utf8');
ok(sw.includes('icon.svg')&&sw.includes('icon-maskable.svg')&&sw.includes('manifest.webmanifest'),'SW caches icons+manifest');
console.log(`PWA checks done`);


// ---- Lichess openings expansion ----
import {OPENINGS} from './openings.js';
import {scanOpenings,buildOpeningIndex} from './scan.js';
ok(OPENINGS.length===3865,'openings count 3865: '+OPENINGS.length);
let legal=0,gambitFlagged=0,inCatalog=0;
for(const o of OPENINGS){
  ok(/^[A-E]\d\d$/.test(o[0]),'eco '+o[0]+' '+o[1]);
  ok(o[1]&&o[1].length>2,'opening name '+o[1]);
  const c=new Chess();let good=true;
  for(const m of o[2].split(' ')){try{if(!c.move(m))good=false}catch{good=false}}
  if(good)legal++; else ok(false,'opening legal '+o[0]+' '+o[1]+' '+o[2]);
  if(o[3])gambitFlagged++; if(o[3]===2)inCatalog++;
}
ok(legal===3865,'all opening lines legal: '+legal);
ok(gambitFlagged===1416,'gambit-flagged 1416: '+gambitFlagged);
ok(inCatalog===468,'also in gambit catalog 468: '+inCatalog);
ok(buildOpeningIndex(OPENINGS).length>30000,'opening prefix index built');
// exact opening scan: Italian position
c=new Chess();['e4','e5','Nf3','Nc6','Bc4'].forEach(m=>c.move(m));
let ores=scanOpenings(placementFromChess(c),c.turn(),OPENINGS,20);
ok(ores[0].exact,'opening scan exact top');
ok(ores.some(x=>x.exact&&/Italian Game/.test(x.name)),'opening scan Italian exact: '+ores.slice(0,3).map(x=>x.name).join('|'));
// start position exact, nonsense still ranked
ores=scanOpenings(placementFromChess(new Chess()),'w',OPENINGS,20);
ok(ores.length===20&&ores[0].exact,'opening scan start exact');
ores=scanOpenings({e4:{type:'q',color:'w'}},'b',OPENINGS,20);
ok(ores.length===20,'opening nonsense scan returns 20');
// UI wiring: tabs, toggle default off, lazy load, credit
ok(idx.includes('id="tabOpenings"')&&idx.includes('id="tabGambits"'),'tabs present');
ok(idx.includes('id="includeOpenings"')&&!idx.includes('id="includeOpenings" checked'),'scan toggle default off');
ok(app.includes("import('./openings.js')"),'openings lazy-loaded');
ok(!app.includes("from './openings.js'"),'openings not statically imported');
ok(idx.includes('CC0'),'CC0 credit in UI');
ok(sw.includes('openings.js'),'SW caches openings for offline');
console.log(`Openings checks done: ${OPENINGS.length} openings, ${legal} legal, ${gambitFlagged} gambit-flagged`);

// ---- v5 board UI: SVG pieces, fixed squares, pointer drag, tray ----
const css=readFileSync(new URL('./styles.css',import.meta.url),'utf8');
ok(idx.includes('id="version">v5<'),'visible version v5');
ok(idx.includes('styles.css?v=5')&&idx.includes('app.js?v=5'),'cache-bust v5');
ok(sw.includes("gambit-v5")&&sw.includes('app.js?v=5'),'SW cache v5');
ok(app.includes('function pieceSVG'),'SVG pieces');
for(const t of['p','r','n','b','q','k'])ok(app.includes(t+':`'), 'svg path '+t);
ok(!app.includes('d.textContent=cell?GLYPH'),'board not unicode glyph');
ok(css.includes('grid-template-rows:repeat(8,minmax(0,1fr))'),'fixed board rows');
ok(css.includes('grid-template-columns:repeat(8,minmax(0,1fr))'),'fixed board cols');
ok(css.includes('aspect-ratio:1/1'),'square aspect ratio');
ok(css.includes('max-width:520px'),'board width capped stable');
ok(css.includes('#dragGhost')&&css.includes('position:fixed'),'drag ghost fixed, no layout shift');
ok(css.includes('.dropTarget'),'drop highlight');
ok(css.includes('touch-action:none'),'touch drag no scroll fight');
for(const ev of['pointerdown','pointermove','pointerup','pointercancel','setPointerCapture','elementFromPoint'])
  ok(app.includes(ev),'pointer drag '+ev);
ok(!app.includes('ondragstart')&&!app.includes('draggable'),'no HTML5 drag (broken on touch)');
ok(app.includes("kind:'board'")&&app.includes("kind:'tray'")&&app.includes("kind:'palette'"),'drag sources board/tray/palette');
ok(app.includes("t.type==='tray'"),'drop into tray');
ok(app.includes('capturedCounts'),'play tray shows captured');
ok(idx.includes('id="trayWrap"')&&idx.includes('id="paletteWrap"'),'tray under board + palette');
ok(app.includes("$('#trayWrap').style.display='';"),'tray always visible');
ok(app.includes('Illegal move — piece returned'),'illegal drop returns');
console.log('v5 UI checks done');
console.log(`ALL ${fail?'FAIL':'PASS'} ${pass} checks, ${GAMBITS.length} gambits, ${OPENINGS.length} openings`);
process.exit(fail?1:0);
