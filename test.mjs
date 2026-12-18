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
console.log(`ALL ${fail?'FAIL':'PASS'} ${pass} checks, ${GAMBITS.length} gambits`);
process.exit(fail?1:0);
