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

// ---- Lichess openings (3,865 lines, lazy-loaded data passed in) ----
// Index of every prefix position, keyed by placement string for fast diff.
// Built once per openings array; ~40k prefixes, built in well under a second.
let OPEN_INDEX = null, OPEN_SRC = null;
export function buildOpeningIndex(openings) {
  if (OPEN_INDEX && OPEN_SRC === openings) return OPEN_INDEX;
  OPEN_SRC = openings; OPEN_INDEX = [];
  // Trie of move sequences: shared prefixes replayed once (~15k unique
  // prefixes vs 41k line-prefixes), each node carries its opening entries.
  const root = { children: new Map(), entries: [] };
  openings.forEach((o, idx) => {
    const moves = o[2].split(' ');
    let node = root;
    node.entries.push({ idx, depth: 0 });
    moves.forEach((m, i) => {
      if (!node.children.has(m)) node.children.set(m, { children: new Map(), entries: [] });
      node = node.children.get(m);
      node.entries.push({ idx, depth: i + 1 });
    });
  });
  const game = new Chess();
  (function walk(node) {
    const key = keyFromFen(game.fen()), turn = game.turn();
    for (const { idx, depth } of node.entries) {
      const o = openings[idx], moves = o[2].split(' ');
      OPEN_INDEX.push({
        idx, eco: o[0], name: o[1], moves, gambit: o[3] || 0,
        depth, turn, key, rest: moves.slice(depth), next: moves[depth] || null,
      });
    }
    for (const [m, child] of node.children) {
      try { game.move(m); } catch (e) { continue; }
      walk(child);
      game.undo();
    }
  })(root);
  return OPEN_INDEX;
}
function keyFromFen(fen) { // expand FEN board to 64-char key + turn
  const [board, turn] = fen.split(' ');
  let key = '';
  for (const ch of board) {
    if (ch === '/') continue;
    if (ch >= '1' && ch <= '8') key += '.'.repeat(+ch);
    else key += ch;
  }
  return key + ' ' + turn;
}
function keyDiff(a, b) { // a,b placementKeys: 64 squares + ' ' + turn
  let d = 0;
  for (let i = 0; i < 64; i++) if (a[i] !== b[i]) d++;
  if (a[65] !== b[65]) d++;
  return d;
}
// Ranked opening matches, best first: exact (deepest first), then nearest.
export function scanOpenings(placement, turn, openings, limit = 20) {
  const key = placementKey(placement, turn);
  const best = new Map();
  for (const e of buildOpeningIndex(openings)) {
    const exact = e.key === key;
    const diff = exact ? 0 : keyDiff(key, e.key);
    // Skip far-away non-exact prefixes early once we have exact hits is
    // unsafe for ranking completeness; 40k keyDiffs is cheap, keep all.
    const cand = { ...e, exact, diff };
    const cur = best.get(e.idx);
    const better = !cur ||
      (cand.exact && !cur.exact) ||
      (cand.exact === cur.exact && cand.diff < cur.diff) ||
      (cand.exact === cur.exact && cand.diff === cur.diff && cand.depth > cur.depth);
    if (better) best.set(e.idx, cand);
  }
  return [...best.values()]
    .sort((a, b) =>
      (b.exact - a.exact) ||
      (a.diff - b.diff) ||
      (b.depth - a.depth) ||
      (a.name < b.name ? -1 : 1))
    .slice(0, limit);
}
