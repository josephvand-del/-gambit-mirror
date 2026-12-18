// Position scan: match a piece placement (from free setup or legal play)
// against every prefix position of every catalogued gambit line.
// Pure module — used by app.js in browser and test.mjs in Node.
import { Chess } from './chess.js';
import { GAMBITS } from './gambits.js';

// placement: {e4:{type:'p',color:'w'}, ...} -> canonical key + side to move
export function placementKey(placement, turn) {
  const parts = [];
  for (let r = 8; r >= 1; r--) for (const f of 'abcdefgh') {
    const p = placement[f + r];
    parts.push(p ? (p.color === 'w' ? p.type.toUpperCase() : p.type) : '.');
  }
  return parts.join('') + ' ' + turn;
}
export function placementFromChess(game) {
  const out = {}, pos = game.board();
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const c = pos[r][f];
    if (c) out['abcdefgh'[f] + (8 - r)] = { type: c.type, color: c.color };
  }
  return out;
}
export function placementToFen(placement, turn) {
  const rows = [];
  for (let r = 8; r >= 1; r--) {
    let row = '', empty = 0;
    for (const f of 'abcdefgh') {
      const p = placement[f + r];
      if (!p) { empty++; continue; }
      if (empty) { row += empty; empty = 0; }
      row += p.color === 'w' ? p.type.toUpperCase() : p.type;
    }
    if (empty) row += empty;
    rows.push(row || '8');
  }
  return rows.join('/') + ' ' + turn + ' - - 0 1';
}
export function placementFromFen(fen) {
  const [board, turn = 'w'] = fen.trim().split(/\s+/);
  const out = {}, rows = board.split('/');
  if (rows.length !== 8) throw new Error('Bad FEN');
  rows.forEach((row, i) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += +ch;
      else {
        out['abcdefgh'[f] + (8 - i)] = { type: ch.toLowerCase(), color: ch === ch.toUpperCase() ? 'w' : 'b' };
        f++;
      }
    }
  });
  return { placement: out, turn };
}

// Index built once: every prefix of main/trap/decline lines.
let INDEX = null;
export function buildIndex() {
  if (INDEX) return INDEX;
  INDEX = [];
  for (const g of GAMBITS) for (const kind of ['line', 'trap', 'decline']) {
    const line = g[kind], game = new Chess();
    for (let depth = 0; depth < line.length; depth++) {
      const placement = placementFromChess(game);
      INDEX.push({
        g, kind, depth, turn: game.turn(), placement,
        key: placementKey(placement, game.turn()),
        rest: line.slice(depth), next: line[depth],
      });
      try{game.move(line[depth]);}catch(e){break;}
    }
  }
  return INDEX;
}
function diffCount(a, b) { // squares whose occupant differs
  let d = 0;
  for (let r = 1; r <= 8; r++) for (const f of 'abcdefgh') {
    const x = a[f + r], y = b[f + r];
    if (!x && !y) continue;
    if (!x || !y || x.type !== y.type || x.color !== y.color) d++;
  }
  return d;
}
// Returns ranked results, best first. Exact position matches first
// (deepest line prefix, then soundness), then nearest by piece differences.
export function scanPosition(placement, turn, limit = 15) {
  const key = placementKey(placement, turn);
  const bestByGambit = new Map();
  for (const e of buildIndex()) {
    const exact = e.key === key;
    const diff = exact ? 0 : diffCount(placement, e.placement) + (e.turn === turn ? 0 : 1);
    const cand = { ...e, exact, diff };
    const cur = bestByGambit.get(e.g.name);
    const better = !cur ||
      (cand.exact && !cur.exact) ||
      (cand.exact === cur.exact && cand.diff < cur.diff) ||
      (cand.exact === cur.exact && cand.diff === cur.diff && cand.depth > cur.depth);
    if (better) bestByGambit.set(e.g.name, cand);
  }
  return [...bestByGambit.values()]
    .sort((a, b) =>
      (b.exact - a.exact) ||
      (a.diff - b.diff) ||
      (b.depth - a.depth) ||
      (b.g.sound - a.g.sound))
    .slice(0, limit);
}
