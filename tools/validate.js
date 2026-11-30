// Verifica automatica di lezioni e puzzle: posizioni valide, mosse legali, matti reali,
// e controllo con il motore che le soluzioni siano le mosse migliori.
global.window = {};
const ChessCore = require('../js/core.js');
const C = ChessCore();
window.Chess = C;
require('../js/data-lessons.js');
require('../js/data-puzzles.js');
const S = new C.Searcher();
const quick = process.argv.includes('--quick');
const T = quick ? 250 : 900;
let errors = 0, warns = 0;
const err = (...a) => { errors++; console.log('ERRORE', ...a); };
const warn = (...a) => { warns++; console.log('avviso', ...a); };
const alts = s => String(s).split('|');

function scoreOfMove(pos, m) {
  pos.make(m);
  let s;
  const st = pos.status();
  if (st === 'checkmate') s = C.MATE;
  else if (st !== 'ongoing') s = 0;
  else { const r = S.search(pos, { timeMs: T }); s = -r.score; }
  pos.unmake();
  return s;
}

function checkLine(where, fen, line, opts) {
  opts = opts || {};
  let pos;
  try { pos = new C.Position(fen); } catch (e) { err(where, 'FEN non valida', fen, e.message); return; }
  for (let i = 0; i < line.length; i++) {
    const user = i % 2 === 0;
    const list = alts(line[i]);
    let main = 0;
    for (const a of list) {
      const m = pos.parseMove(a);
      if (!m) { err(where, 'mossa illegale', a, 'in', pos.fen()); return; }
      if (!main) main = m;
      if (user && opts.engine) {
        const best = S.search(pos, { timeMs: T });
        const sb = best.score, sm = scoreOfMove(pos, m);
        const bothMate = C.isMateScore(sb) && C.isMateScore(sm) && sm > 0 && sb > 0;
        if (!bothMate && sb - sm > 120) warn(where, 'mossa', a, 'valuta', sm, 'ma il motore preferisce', pos.san(best.move), sb, '| fen', pos.fen());
      }
    }
    const isLast = i === line.length - 1;
    const san = pos.san(main);
    pos.make(main);
    if (isLast && (san.endsWith('#') || opts.mate)) {
      if (pos.status() !== 'checkmate') err(where, 'la mossa finale', san, 'non dà matto', pos.fen());
    }
    if (!isLast && pos.status() !== 'ongoing') err(where, 'partita finita prima della fine della linea dopo', san);
    if (!user && opts.engine && !isLast) {
      // la risposta automatica dovrebbe essere ragionevole (non serve sia la migliore)
    }
  }
  return pos;
}

// ------------------------------------------------ lezioni
const ids = new Set();
for (const lv of window.LESSONS) {
  for (const ls of lv.lessons) {
    if (ids.has(ls.id)) err('id duplicato', ls.id);
    ids.add(ls.id);
    ls.steps.forEach((st, k) => {
      const where = ls.id + '#' + (k + 1) + '(' + st.t + ')';
      if (st.fen) { try { new C.Position(st.fen); } catch (e) { err(where, 'FEN', st.fen, e.message); return; } }
      if (st.t === 'move') {
        if (!st.fen) return err(where, 'manca fen');
        checkLine(where, st.fen, st.line, { engine: true, mate: st.anyMate });
      } else if (st.t === 'demo') {
        checkLine(where, st.fen, st.moves, {});
        if (st.comments && st.comments.length > st.moves.length) warn(where, 'più commenti che mosse');
      } else if (st.t === 'quiz') {
        if (!(st.answer >= 0 && st.answer < st.options.length)) err(where, 'risposta non valida');
      } else if (st.t === 'select') {
        for (const q of st.squares) if (!/^[a-h][1-8]$/.test(q)) err(where, 'casa non valida', q);
      } else if (st.t === 'play') {
        const p = new C.Position(st.fen);
        const r = S.search(p, { timeMs: 1500 });
        if (r.score < 300) warn(where, 'la posizione da giocare non sembra vincente', r.score);
      }
    });
    for (const d of (ls.notes && ls.notes.diagrams) || []) { try { new C.Position(d.fen); } catch (e) { err(ls.id, 'diagramma FEN', d.fen); } }
  }
}
console.log('Lezioni controllate:', ids.size);

// ------------------------------------------------ puzzle
const pids = new Set();
for (const p of window.PUZZLES) {
  if (pids.has(p.id)) err('puzzle id duplicato', p.id);
  pids.add(p.id);
  const mate = p.themes.some(t => /mate/.test(t));
  checkLine('puzzle ' + p.id, p.fen, p.line, { engine: true, mate });
  // la prima mossa dovrebbe essere chiaramente la migliore
  const pos = new C.Position(p.fen);
  const r = S.search(pos, { timeMs: quick ? 400 : 1500, maxDepth: 6, multi: true });
  if (r && r.scores && r.scores.length > 1) {
    const order = r.scores.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]);
    const firstOk = alts(p.line[0]).map(a => pos.parseMove(a));
    const bestM = r.legal[order[0][1]];
    const second = order.find(o => firstOk.indexOf(r.legal[o[1]]) < 0);
    if (firstOk.indexOf(bestM) < 0) warn('puzzle', p.id, 'il motore (multi) preferisce', pos.san(bestM), order[0][0]);
    else if (second && order[0][0] - second[0] < 150 && !(C.isMateScore(order[0][0]) && !C.isMateScore(second[0]))) warn('puzzle', p.id, 'esiste un\'alternativa quasi equivalente:', pos.san(r.legal[second[1]]), second[0], 'contro', order[0][0]);
  }
}
console.log('Puzzle controllati:', pids.size);
console.log(errors ? errors + ' errori' : 'Nessun errore', '·', warns + ' avvisi');
process.exit(errors ? 1 : 0);
