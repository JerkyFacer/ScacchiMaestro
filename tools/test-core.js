// Test del motore: perft (conteggio mosse) su posizioni di riferimento, notazione e ricerca.
const C = require('../js/core.js')();
function perft(pos, d) {
  if (d === 0) return 1;
  const ms = pos.gen([], false), us = pos.turn;
  let n = 0;
  for (const m of ms) {
    pos.make(m);
    if (!pos.inCheck(us)) n += d === 1 ? 1 : perft(pos, d - 1);
    pos.unmake();
  }
  return n;
}
const tests = [
  [C.START_FEN, 4, 197281],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674624],
  ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 4, 422333],
  ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
  ['r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', 3, 89890],
];
let ok = true;
for (const [fen, d, exp] of tests) {
  const p = new C.Position(fen);
  const h0 = p.lo;
  const t = Date.now();
  const n = perft(p, d);
  const pass = n === exp && p.lo === h0 && p.fen() === new C.Position(fen).fen();
  if (!pass) ok = false;
  console.log(pass ? 'OK ' : 'ERR', d, n, exp, (Date.now() - t) + 'ms');
}
// hash incrementale corretto?
{
  const p = new C.Position();
  const line = ['e4', 'd5', 'exd5', 'c5', 'dxc6', 'Nf6', 'cxb7', 'e6', 'bxa8=Q', 'Bc5', 'Nf3', 'O-O'];
  for (const s of line) { p.moveSan(s); const q = new C.Position(p.fen()); if (q.lo !== p.lo || q.hi !== p.hi) { ok = false; console.log('hash ERR after', s); } }
  console.log('fen', p.fen());
}
// PGN
const pgn = C.parsePgn('1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0');
const pp = new C.Position(); for (const s of pgn.moves) pp.moveSan(s);
console.log('opera', pp.status(), pgn.moves.length);
// ricerca
const s = new C.Searcher();
for (const [fen, t] of [[C.START_FEN, 2000], ['r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 1000], ['6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 500], ['8/8/8/4k3/8/8/8/4K2Q w - - 0 1', 2000]]) {
  const p = new C.Position(fen);
  const r = s.search(p, { timeMs: t });
  console.log('search', p.san(r.move), r.score, 'd' + r.depth, r.nodes, r.time + 'ms', Math.round(r.nodes / r.time) + 'kn/s', r.pv.map(m => p.uci(m)).join(' '));
}
console.log(ok ? 'TUTTO OK' : 'ERRORI');
