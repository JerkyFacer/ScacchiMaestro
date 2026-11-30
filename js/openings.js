/*
 * Libro delle aperture: nomi italiani delle aperture e mosse di repertorio
 * usate dalla CPU per variare il gioco nelle prime mosse.
 * Il simbolo "|" indica da quale mossa in poi vale il nome della linea.
 */
(function () {
  'use strict';
  const LINES = [
    ['Apertura di pedone di Re', 'e4 |'],
    ['Apertura di pedone di Donna', 'd4 |'],
    ['Partita Inglese', 'c4 | e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6'],
    ['Apertura Réti', 'Nf3 | d5 g3 Nf6 Bg2 e6 O-O Be7 d3 O-O'],
    ['Partita aperta', 'e4 e5 |'],
    ['Partita dei due cavalli', 'e4 e5 Nf3 Nc6 |'],
    ['Partita Italiana', 'e4 e5 Nf3 Nc6 Bc4 | Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5'],
    ['Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 | Nf6 c3 d6 O-O O-O Re1 a6'],
    ['Difesa dei due cavalli', 'e4 e5 Nf3 Nc6 Bc4 Nf6 | d3 Be7 O-O O-O Re1 d6 c3'],
    ['Partita Spagnola', 'e4 e5 Nf3 Nc6 Bb5 | a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3'],
    ['Spagnola, difesa Berlinese', 'e4 e5 Nf3 Nc6 Bb5 Nf6 | O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5'],
    ['Partita Scozzese', 'e4 e5 Nf3 Nc6 d4 | exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7'],
    ['Difesa Petroff', 'e4 e5 Nf3 Nf6 | Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3'],
    ['Difesa Philidor', 'e4 e5 Nf3 d6 | d4 Nf6 Nc3 Nbd7 Bc4 Be7'],
    ['Gambetto di Re', 'e4 e5 f4 | exf4 Nf3 g5 h4 g4 Ne5'],
    ['Partita Viennese', 'e4 e5 Nc3 | Nf6 f4 d5 fxe5 Nxe4 Nf3'],
    ['Difesa Siciliana', 'e4 c5 |'],
    ['Siciliana, variante Najdorf', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 | Be3 e5 Nb3 Be6'],
    ['Siciliana, variante del Dragone', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 | Be3 Bg7 f3 O-O Qd2 Nc6'],
    ['Siciliana, variante Taimanov', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 | Nc3 Qc7 Be3 a6'],
    ['Siciliana Alapin', 'e4 c5 c3 | Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6'],
    ['Siciliana Rossolimo', 'e4 c5 Nf3 Nc6 Bb5 | g6 O-O Bg7 Re1 Nf6'],
    ['Difesa Francese', 'e4 e6 | d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7'],
    ['Francese, variante di spinta', 'e4 e6 d4 d5 e5 | c5 c3 Nc6 Nf3 Qb6 a3'],
    ['Francese, variante Winawer', 'e4 e6 d4 d5 Nc3 Bb4 | e5 c5 a3 Bxc3+ bxc3 Ne7'],
    ['Difesa Caro-Kann', 'e4 c6 | d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6'],
    ['Caro-Kann, variante di spinta', 'e4 c6 d4 d5 e5 | Bf5 Nf3 e6 Be2 c5 O-O'],
    ['Difesa Scandinava', 'e4 d5 | exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5'],
    ['Difesa Pirc', 'e4 d6 | d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6'],
    ['Difesa Alekhine', 'e4 Nf6 | e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6'],
    ['Gambetto di Donna', 'd4 d5 c4 |'],
    ['Gambetto di Donna rifiutato', 'd4 d5 c4 e6 | Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6'],
    ['Gambetto di Donna accettato', 'd4 d5 c4 dxc4 | Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6'],
    ['Difesa Slava', 'd4 d5 c4 c6 | Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6'],
    ['Sistema Londra', 'd4 d5 Bf4 | Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O'],
    ['Sistema Londra', 'd4 Nf6 Bf4 | g6 e3 Bg7 Nf3 O-O Be2 d6 h3'],
    ['Sistema Londra', 'd4 Nf6 Nf3 d5 Bf4 | e6 e3 c5 c3 Nc6 Nbd2 Bd6'],
    ['Difesa Nimzo-Indiana', 'd4 Nf6 c4 e6 Nc3 Bb4 | e3 O-O Bd3 d5 Nf3 c5'],
    ['Difesa Ovest-Indiana', 'd4 Nf6 c4 e6 Nf3 b6 | g3 Ba6 b3 Bb4+ Bd2 Be7'],
    ['Difesa Est-Indiana', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 | Nf3 O-O Be2 e5 O-O Nc6'],
    ['Difesa Grünfeld', 'd4 Nf6 c4 g6 Nc3 d5 | cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5'],
    ['Apertura Catalana', 'd4 Nf6 c4 e6 g3 | d5 Bg2 Be7 Nf3 O-O O-O dxc4'],
    ['Difesa Benoni', 'd4 Nf6 c4 c5 d5 | e6 Nc3 exd5 cxd5 d6 e4 g6'],
    ['Difesa Olandese', 'd4 f5 | g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6']
  ];

  let book = null, names = null;

  function build() {
    if (book) return;
    const C = window.Chess;
    book = {}; names = {};
    for (const [name, line] of LINES) {
      const toks = line.split(/\s+/).filter(Boolean);
      const pos = new C.Position();
      let named = false;
      for (const t of toks) {
        if (t === '|') { named = true; names[pos.key()] = name; continue; }
        const key = pos.key();
        const m = pos.parseMove(t);
        if (!m) { console.warn('Libro: mossa non valida', name, t); break; }
        const san = pos.san(m);
        book[key] = book[key] || {};
        book[key][san] = (book[key][san] || 0) + 1;
        pos.make(m);
        if (named) names[pos.key()] = name;
      }
    }
  }

  window.Openings = {
    // mossa casuale (pesata) dal libro, oppure null
    bookMove(pos) {
      build();
      const entry = book[pos.key()];
      if (!entry) return null;
      const list = Object.keys(entry);
      let tot = 0; for (const s of list) tot += entry[s];
      let r = Math.random() * tot;
      for (const s of list) { r -= entry[s]; if (r <= 0) return s; }
      return list[0];
    },
    // nome dell'apertura giocata (la più specifica trovata)
    name(startFen, sans) {
      build();
      const C = window.Chess;
      if (startFen && startFen !== C.START_FEN) return '';
      const pos = new C.Position();
      let found = '';
      for (const s of sans) {
        const m = pos.parseMove(s); if (!m) break;
        pos.make(m);
        if (names[pos.key()]) found = names[pos.key()];
      }
      return found;
    },
    LINES
  };
})();
