/*
 * Contenuti della Scuola di scacchi.
 * Posizioni: B('pezzi bianchi', 'pezzi neri', 'tratto', 'arrocchi') oppure A('mosse dalla posizione iniziale').
 * Nei testi: [[Nf3]] = mossa (mostrata in notazione italiana), {{termine}} = voce del glossario, **testo** = grassetto.
 * Tipi di passo: info, demo (mosse commentate), move (esercizio), quiz, select (tocca le case), play (gioca contro la CPU).
 */
(function () {
  'use strict';
  const C = window.Chess;
  function B(white, black, turn, castle) {
    const grid = new Array(64).fill('');
    const put = (list, isW) => list.trim().split(/\s+/).filter(Boolean).forEach(tok => {
      const p = tok[0], sq = tok.slice(1);
      grid[(+sq[1] - 1) * 8 + (sq.charCodeAt(0) - 97)] = isW ? p : p.toLowerCase();
    });
    put(white, true); put(black || '', false);
    let fen = '';
    for (let r = 7; r >= 0; r--) {
      let e = 0;
      for (let f = 0; f < 8; f++) { const p = grid[r * 8 + f]; if (!p) { e++; continue; } if (e) { fen += e; e = 0; } fen += p; }
      if (e) fen += e;
      if (r) fen += '/';
    }
    return fen + ' ' + (turn || 'w') + ' ' + (castle || '-') + ' - 0 1';
  }
  function A(moves) {
    const p = new C.Position();
    moves.split(/\s+/).filter(Boolean).forEach(s => p.moveSan(s));
    return p.fen();
  }
  // evidenzia un rettangolo di case
  function area(a, b, kind) {
    const out = {};
    const f1 = Math.min(a.charCodeAt(0), b.charCodeAt(0)), f2 = Math.max(a.charCodeAt(0), b.charCodeAt(0));
    const r1 = Math.min(+a[1], +b[1]), r2 = Math.max(+a[1], +b[1]);
    for (let f = f1; f <= f2; f++) for (let r = r1; r <= r2; r++) out[String.fromCharCode(f) + r] = kind || 'mark';
    return out;
  }
  function marks(list, kind) { const o = {}; list.split(/\s+/).forEach(s => { if (s) o[s] = kind || 'mark'; }); return o; }
  const START = C.START_FEN;

  window.LESSONS = [
    // =================================================================== LIVELLO 1
    {
      id: 'l1', title: 'Le basi', desc: 'Scacchiera, pezzi e regole fondamentali',
      lessons: [
        {
          id: 'scacchiera', title: 'La scacchiera e le coordinate',
          desc: 'Come è fatta la scacchiera e come si chiama ogni casa.',
          steps: [
            { t: 'info', text: 'Benvenuto alla scuola di scacchi! Iniziamo dalla scacchiera: ha **64 case**, alternate chiare e scure. Si posiziona sempre con la **casa chiara in basso a destra**.' },
            { t: 'info', text: 'Le righe verticali si chiamano **colonne** e hanno le lettere da a ad h. Le righe orizzontali si chiamano **traverse** e hanno i numeri da 1 a 8. Ogni casa ha un nome: lettera + numero. La casa evidenziata è **e4**.', marks: { e4: 'mark' } },
            { t: 'select', text: 'Prova tu: tocca la casa **d4**.', squares: ['d4'], success: 'Giusto, quella è d4: colonna d, traversa 4.' },
            { t: 'select', text: 'Ora tocca la casa **f7**.', squares: ['f7'], success: 'Perfetto! Ricordati di f7: nelle prossime lezioni scoprirai che è una casa molto delicata per il Nero.' },
            { t: 'select', text: 'Le quattro case in mezzo alla scacchiera formano il **centro**: e4, d4, e5 e d5. Toccale tutte e quattro.', squares: ['e4', 'd4', 'e5', 'd5'], success: 'Ottimo! Chi controlla il {{centro}} ha più spazio e i suoi pezzi si muovono meglio.' },
            { t: 'info', fen: START, text: 'Questa è la **posizione iniziale**. Il Bianco ha i pezzi sulle traverse 1 e 2, il Nero sulle traverse 7 e 8. In prima fila ci sono i pedoni; dietro, da sinistra: torre, cavallo, alfiere, donna, re, alfiere, cavallo, torre. **Muove sempre per primo il Bianco.**' },
            { t: 'quiz', final: true, text: 'Come si chiama la casa nell\'angolo in basso a destra, dal lato del Bianco?', options: ['h1', 'a1', 'h8', 'a8'], answer: 0, explain: 'È h1, ed è sempre una casa chiara.' },
            { t: 'quiz', final: true, fen: START, text: 'All\'inizio la donna sta sulla casa del suo colore. Dove si trova la donna bianca?', options: ['d1', 'e1', 'd8', 'c1'], answer: 0, explain: 'Donna bianca su casa bianca (d1), donna nera su casa nera (d8).' }
          ],
          notes: {
            points: ['La scacchiera ha 64 case e si mette con la casa chiara in basso a destra (h1).', 'Colonne: lettere da a ad h. Traverse: numeri da 1 a 8.', 'Il nome di una casa è lettera + numero: e4, d5, f7…', 'Il {{centro}} è formato dalle case e4, d4, e5, d5.', 'All\'inizio la donna sta sul suo colore: d1 per il Bianco, d8 per il Nero.', 'Muove sempre per primo il Bianco.'],
            diagrams: [{ fen: START, caption: 'La posizione iniziale.' }]
          }
        },
        {
          id: 'pezzi', title: 'Come si muovono i pezzi',
          desc: 'Torre, alfiere, donna, re, cavallo e pedone.',
          steps: [
            { t: 'info', fen: B('Kh1 Rd4', 'Ka8'), arrows: [['d4', 'd8'], ['d4', 'd1'], ['d4', 'a4'], ['d4', 'h4']], text: 'La **torre** si muove in linea retta, in verticale o in orizzontale, di quante case vuole, senza scavalcare altri pezzi.' },
            { t: 'move', fen: B('Kh1 Rd4', 'Ka8'), line: ['Rh4'], text: 'Muovi la torre fino alla casa **h4**.', success: 'Bene! La torre si sposta lungo la traversa.' },
            { t: 'info', fen: B('Kh1 Bd4', 'Ka8'), arrows: [['d4', 'a7'], ['d4', 'h8'], ['d4', 'a1'], ['d4', 'g1']], text: 'L\'**alfiere** si muove in diagonale di quante case vuole. Resta sempre sulle case del suo colore: ogni giocatore ha un alfiere "chiaro" e uno "scuro".' },
            { t: 'info', fen: B('Kh1 Qd4', 'Ka8'), arrows: [['d4', 'd8'], ['d4', 'h8'], ['d4', 'h4'], ['d4', 'g1'], ['d4', 'd1'], ['d4', 'a1'], ['d4', 'a4'], ['d4', 'a7']], text: 'La **donna** unisce le mosse della torre e dell\'alfiere: si muove in tutte le direzioni. È il pezzo più forte.' },
            { t: 'info', fen: B('Ke4', 'Ka8'), marks: marks('d3 d4 d5 e3 e5 f3 f4 f5', 'good'), text: 'Il **re** si muove di una sola casa in qualsiasi direzione. Non può mai andare su una casa attaccata da un pezzo avversario.' },
            { t: 'select', fen: B('Kh1 Nd4', 'Ka8'), squares: ['c6', 'e6', 'f5', 'f3', 'e2', 'c2', 'b3', 'b5'], text: 'Il **cavallo** salta a forma di **L**: due case in una direzione e una di lato. È l\'unico pezzo che può scavalcare gli altri. Tocca tutte le case dove può andare il cavallo in d4.', success: 'Perfetto, sono 8 case! Nota che il cavallo cambia sempre colore della casa a ogni salto.' },
            { t: 'info', fen: B('Kh1 Pe2 Pd5', 'Ka8 Pe6'), arrows: [['e2', 'e4'], ['d5', 'e6', 'red']], text: 'Il **pedone** avanza dritto di una casa (di due, se è ancora sulla casa di partenza), ma **cattura in diagonale**, una casa in avanti. Non torna mai indietro.' },
            { t: 'move', fen: B('Kh1 Pd4', 'Ka8 Pe5 Pd5'), line: ['dxe5'], text: 'Il pedone bianco in d4 è bloccato dal pedone in d5, ma può catturare in diagonale. Prendi il pedone nero!', success: 'Esatto: il pedone cattura in diagonale.' },
            { t: 'quiz', final: true, text: 'Quale pezzo può scavalcare gli altri pezzi?', options: ['Il cavallo', 'L\'alfiere', 'La donna', 'La torre'], answer: 0, explain: 'Solo il cavallo salta.' },
            { t: 'move', final: true, fen: B('Kh1 Qb2', 'Ka8 Rg7'), line: ['Qxg7'], text: 'Con la donna cattura la torre nera.', success: 'Brava donna: ha catturato in diagonale.' }
          ],
          notes: {
            points: ['**Torre**: in linea retta, in verticale o orizzontale.', '**Alfiere**: in diagonale, sempre sullo stesso colore.', '**Donna**: in tutte le direzioni, come torre + alfiere.', '**Re**: una casa in ogni direzione, mai su case attaccate.', '**Cavallo**: salto a L, l\'unico che scavalca.', '**Pedone**: avanza dritto (due case dalla posizione iniziale), cattura in diagonale, non torna indietro.'],
            diagrams: [{ fen: B('Kh1 Nd4', 'Ka8'), marks: marks('c6 e6 f5 f3 e2 c2 b3 b5', 'good'), caption: 'Le 8 case del cavallo in d4.' }]
          }
        },
        {
          id: 'valore', title: 'Valore dei pezzi, scacco e matto',
          desc: 'Quanto vale ogni pezzo e come si vince la partita.',
          steps: [
            { t: 'info', fen: START, text: 'Ogni pezzo ha un valore indicativo, misurato in pedoni: **pedone 1**, **cavallo 3**, **alfiere 3**, **torre 5**, **donna 9**. Il re non ha prezzo: se lo perdi, perdi la partita.' },
            { t: 'quiz', text: 'Conviene cedere una torre per prendere un cavallo?', options: ['No, la torre vale di più (5 contro 3)', 'Sì, valgono uguale', 'Sì, il cavallo vale di più'], answer: 0, explain: 'Perderesti due punti di materiale.' },
            { t: 'move', fen: B('Kg1 Nd4', 'Kg8 Rf5 Bb5'), line: ['Nxf5'], text: 'Il tuo cavallo può catturare due pezzi diversi. Prendi quello che vale di più.', success: 'Giusto: la torre (5) vale più dell\'alfiere (3).' },
            { t: 'info', fen: B('Kg1 Re1', 'Ke8', 'b'), arrows: [['e1', 'e8', 'red']], text: 'Lo **scacco** è un attacco al re. Qui il re nero è attaccato dalla torre. Chi è sotto scacco deve pararlo subito, in uno di tre modi: **muovere il re**, **catturare il pezzo** che dà scacco oppure **mettere un pezzo in mezzo**.' },
            { t: 'move', fen: B('Kg1 Bd2', 'Kh8 Rg5'), line: ['Bxg5'], text: 'Il tuo re è sotto scacco dalla torre in g5. Para lo scacco catturando la torre!', success: 'Ottimo: hai parato lo scacco e guadagnato una torre.' },
            { t: 'info', fen: B('Kg1 Rd8', 'Kg8 Pf7 Pg7 Ph7', 'b'), arrows: [['d8', 'g8', 'red']], text: '**Scacco matto!** Il re nero è sotto scacco e non ha difese: non può scappare (i suoi pedoni gli bloccano la strada), non può catturare la torre e nessun pezzo può mettersi in mezzo. La partita è finita.' },
            { t: 'move', fen: B('Kg1 Ra1', 'Kg8 Pf7 Pg7 Ph7'), line: ['Ra8#'], text: 'Tocca a te: dai **scacco matto** in una mossa.', success: 'Scacco matto! Hai vinto la partita.' },
            { t: 'info', fen: B('Kf7 Qg6', 'Kh8', 'b'), text: 'Attenzione allo **stallo**: il Nero deve muovere, il suo re non è sotto scacco ma non ha mosse legali. In questo caso la partita è **patta**! Quando sei in vantaggio, controlla sempre di lasciare almeno una mossa all\'avversario.' },
            { t: 'quiz', final: true, text: 'Qual è la differenza fra scacco matto e stallo?', options: ['Nel matto il re è sotto scacco, nello stallo no', 'Non c\'è differenza', 'Nello stallo vince chi ha più pezzi'], answer: 0, explain: 'Il matto fa vincere, lo stallo è patta.' },
            { t: 'move', final: true, fen: B('Kg6 Qe1', 'Kh8'), line: ['Qe8#'], anyMate: true, text: 'Dai scacco matto con la donna (aiutata dal re).', success: 'Matto! Il re bianco toglie le case di fuga e la donna dà scacco.' }
          ],
          notes: {
            points: ['Valori: pedone 1, cavallo 3, alfiere 3, torre 5, donna 9. Il re è insostituibile.', '{{Scacco}}: attacco al re. Si para muovendo il re, catturando l\'attaccante o mettendosi in mezzo.', '{{Scacco matto}}: scacco senza difesa, la partita finisce.', '{{Stallo}}: chi muove non è sotto scacco ma non ha mosse legali. È patta!', 'Prima di catturare, confronta il valore di ciò che prendi con quello che rischi.'],
            diagrams: [{ fen: B('Kg1 Rd8', 'Kg8 Pf7 Pg7 Ph7', 'b'), caption: 'Scacco matto: il re è chiuso dai suoi pedoni.' }, { fen: B('Kf7 Qg6', 'Kh8', 'b'), caption: 'Stallo: muove il Nero e non ha mosse. Patta.' }]
          }
        },
        {
          id: 'speciali', title: 'Mosse speciali: arrocco, en passant, promozione',
          desc: 'Le tre regole speciali da conoscere.',
          steps: [
            { t: 'info', fen: A('e4 e5 Nf3 Nc6 Bc4 Bc5'), arrows: [['e1', 'g1'], ['h1', 'f1', 'blue']], text: 'L\'**arrocco** è una mossa doppia di re e torre: il re si sposta di **due case** verso la torre e la torre lo scavalca. Si può fare solo se re e torre non si sono mai mossi, se tra loro non ci sono pezzi, e se il re non è sotto scacco né attraversa case attaccate.' },
            { t: 'move', fen: A('e4 e5 Nf3 Nc6 Bc4 Bc5'), line: ['O-O'], text: 'Fai l\'**arrocco corto**: sposta il re di due case verso destra (da e1 a g1). La torre si muove da sola.', success: 'Perfetto! Il re è al sicuro dietro i pedoni e la torre è pronta a giocare.' },
            { t: 'move', fen: B('Ke1 Ra1 Rh1 Pa2 Pb2 Pc2 Pf2 Pg2 Ph2', 'Ke8 Ra8 Rh8 Pa7 Pb7 Pc7 Pf7 Pg7 Ph7', 'w', 'KQkq'), line: ['O-O-O'], text: 'Ora l\'**arrocco lungo**, verso la torre in a1: il re va in c1 e la torre in d1.', success: 'Esatto: arrocco lungo. La torre arriva subito sulla colonna d.' },
            { t: 'quiz', text: 'Puoi arroccare quando il tuo re è sotto scacco?', options: ['No, mai', 'Sì, sempre', 'Solo l\'arrocco lungo'], answer: 0, explain: 'L\'arrocco non serve a scappare da uno scacco.' },
            { t: 'demo', fen: B('Kg1 Pe5', 'Kg8 Pd7', 'b'), moves: ['d5'], comments: ['Il pedone nero avanza di due case e si ferma proprio accanto al pedone bianco.'], text: 'Vediamo l\'**en passant** ("al passaggio"). Premi Avanti.' },
            { t: 'move', fen: '6k1/8/8/3pP3/8/8/8/6K1 w - d6 0 1', line: ['exd6'], text: 'Ora puoi catturare **en passant**: il pedone in e5 prende in d6, come se il pedone nero fosse avanzato di una sola casa. Muovi il pedone in d6.', success: 'Esatto! La presa {{en passant}} si può fare solo alla mossa immediatamente successiva.' },
            { t: 'move', fen: B('Kc1 Pb7', 'Kh7'), line: ['b8=Q'], text: 'La **promozione**: quando un pedone arriva in fondo alla scacchiera diventa un altro pezzo a scelta. Porta il pedone in b8 e scegli la donna.', success: 'Il pedone è diventato una donna! Puoi scegliere anche torre, alfiere o cavallo.' },
            { t: 'quiz', final: true, text: 'Quando si può catturare en passant?', options: ['Solo subito dopo che il pedone avversario è avanzato di due case fermandosi accanto al tuo', 'In qualsiasi momento della partita', 'Solo con il re'], answer: 0, explain: 'Se aspetti anche una sola mossa, il diritto si perde.' },
            { t: 'move', final: true, fen: B('Kg6 Pe7', 'Kh8'), line: ['e8=Q#'], anyMate: true, text: 'Promuovi il pedone dando scacco matto.', success: 'Promozione con scacco matto: bellissimo!' }
          ],
          notes: {
            points: ['{{Arrocco}} corto: re da e1 a g1, torre da h1 a f1. Lungo: re in c1, torre in d1.', 'Non si arrocca se re o torre si sono già mossi, se ci sono pezzi in mezzo, se il re è sotto scacco o attraversa case attaccate.', '{{En passant}}: si cattura il pedone che è avanzato di due case come se fosse avanzato di una. Solo alla mossa successiva.', '{{Promozione}}: il pedone che arriva all\'ultima traversa diventa donna, torre, alfiere o cavallo.'],
            diagrams: [{ fen: A('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O'), caption: 'Il Bianco ha arroccato corto.' }, { fen: '6k1/8/8/3pP3/8/8/8/6K1 w - d6 0 1', marks: { d6: 'good' }, caption: 'Il pedone in e5 può prendere en passant in d6.' }]
          }
        }
      ]
    },

    // =================================================================== LIVELLO 2
    {
      id: 'l2', title: 'Matti elementari', desc: 'I matti che ogni giocatore deve saper dare',
      lessons: [
        {
          id: 'matto-corridoio', title: 'Il matto del corridoio',
          desc: 'Il matto più comune nelle partite fra principianti.',
          steps: [
            { t: 'info', fen: B('Kg1 Re8 Pf2 Pg2 Ph2', 'Kg8 Pf7 Pg7 Ph7', 'b'), arrows: [['e8', 'g8', 'red']], text: 'Il **matto del corridoio**: il re è chiuso dai suoi stessi pedoni e una torre (o la donna) dà scacco sull\'ultima traversa. Non ci sono vie di fuga.' },
            { t: 'move', fen: B('Kg1 Rd1 Pf2 Pg2 Ph2', 'Kg8 Pf7 Pg7 Ph7'), line: ['Rd8#'], text: 'Dai il matto del corridoio con la torre.', success: 'Matto! Il re nero è prigioniero dei suoi pedoni.' },
            { t: 'move', fen: B('Kh1 Qe4 Pg2 Ph2', 'Kg8 Ra7 Pf7 Pg7 Ph7'), line: ['Qe8#'], text: 'Anche la donna può dare questo matto. Trovalo!', success: 'Esatto: la torre nera in a7 non può intervenire.' },
            { t: 'info', fen: B('Kg1 Pf2 Pg2 Ph3', 'Kg8 Pf7 Pg7 Ph6'), arrows: [['g1', 'h2', 'blue'], ['g8', 'h7', 'blue']], text: 'Come ci si difende? Si apre una **finestra** per il re, spostando di una casa un pedone davanti a lui (per esempio [[h3]] o [[h6]]). Così il re ha una via di fuga.' },
            { t: 'move', fen: B('Kg1 Rc7 Pf2 Pg2 Ph2', 'Kg8 Re8 Pf7 Pg7 Ph7'), line: ['h3|h4|g3|g4|f3|f4'], text: 'Il Nero minaccia [[Re1#]]! Difenditi aprendo una via di fuga per il tuo re.', hint: 'Sposta uno dei pedoni davanti al re.', success: 'Bene: ora il re ha una casa di fuga e il matto non funziona più.' },
            { t: 'quiz', final: true, text: 'Perché il matto del corridoio funziona?', options: ['Il re è bloccato dai suoi pedoni sulla prima o ultima traversa', 'Perché la torre è più forte del re', 'Perché il re è al centro'], answer: 0 },
            { t: 'move', final: true, fen: B('Kg1 Re2 Pf2 Pg2 Ph2', 'Kh8 Qa5 Pf7 Pg7 Ph7'), line: ['Re8#'], text: 'Trova il matto in una mossa.', success: 'Matto del corridoio!' }
          ],
          notes: {
            points: ['Il {{matto del corridoio}} si dà con torre o donna sull\'ultima traversa contro un re chiuso dai suoi pedoni.', 'Per evitarlo crea una "finestra": [[h3]] o [[g3]] per il Bianco, [[h6]] o [[g6]] per il Nero.', 'Controlla sempre se la tua prima traversa è difesa prima di spostare le torri.'],
            diagrams: [{ fen: B('Kg1 Re8 Pf2 Pg2 Ph2', 'Kg8 Pf7 Pg7 Ph7', 'b'), caption: 'Matto del corridoio.' }]
          }
        },
        {
          id: 'matto-donna', title: 'Re e donna contro re',
          desc: 'Il metodo sicuro per dare matto con la donna.',
          steps: [
            { t: 'info', fen: B('Ke1 Qd1', 'Ke5'), text: 'Con **re e donna** si vince sempre contro il re rimasto solo. Il metodo ha tre fasi: 1) con la donna **restringi lo spazio** del re avversario; 2) **avvicina il tuo re**; 3) dai **matto sul bordo**.' },
            { t: 'info', fen: B('Kc2 Qf5', 'Kd4'), arrows: [['f5', 'f1'], ['f5', 'a5'], ['f5', 'f8']], text: 'Una tecnica utile: metti la donna a una **mossa di cavallo** dal re avversario. Così il re resta chiuso in una "scatola" sempre più piccola.' },
            { t: 'info', fen: B('Kf7 Qg6', 'Kh8', 'b'), text: 'Il pericolo più grande è lo **stallo**: qui il Nero non ha mosse e la partita è patta. Quando il re avversario è sull\'angolo, lasciagli sempre una casa libera finché il tuo re non arriva.' },
            { t: 'move', fen: B('Kg6 Qa1', 'Kg8'), line: ['Qa8#'], anyMate: true, text: 'Il re bianco è arrivato. Dai matto!', success: 'Matto sul bordo!' },
            { t: 'move', fen: B('Kf6 Qg5', 'Kh7'), line: ['Qg7#'], anyMate: true, text: 'Un altro matto: la donna dà scacco ed è protetta dal re.', success: 'Perfetto: la donna in g7 è protetta dal re in f6.' },
            { t: 'play', fen: B('Ke1 Qd1', 'Ke5'), goal: 'mate', maxMoves: 20, text: 'Ora gioca tu contro la CPU: **dai scacco matto in al massimo 20 mosse**. Usa il metodo: scatola, re vicino, matto sul bordo. Attento allo stallo!' },
            { t: 'quiz', final: true, text: 'Qual è il pericolo principale quando si dà matto con la donna?', options: ['Lo stallo', 'Perdere la donna', 'Non c\'è nessun pericolo'], answer: 0, explain: 'Con la donna è facile togliere tutte le mosse al re avversario senza dargli scacco.' }
          ],
          notes: {
            points: ['Re e donna contro re: si vince sempre.', 'Fase 1: la donna chiude il re in una "scatola" (a distanza di cavallo).', 'Fase 2: il tuo re si avvicina.', 'Fase 3: matto sul bordo, con la donna protetta dal re o con il re davanti.', 'Attento allo {{stallo}}: lascia sempre almeno una mossa all\'avversario.'],
            diagrams: [{ fen: B('Kg6 Qa8', 'Kg8', 'b'), caption: 'Matto sul bordo con donna e re.' }]
          }
        },
        {
          id: 'matto-torre', title: 'Re e torre contro re',
          desc: 'Un matto che richiede pazienza e precisione.',
          steps: [
            { t: 'info', fen: B('Ke1 Ra1', 'Ke5'), text: 'Anche con **re e torre** si vince sempre. La torre **taglia** il re avversario lungo una colonna o una traversa, il tuo re si avvicina e la torre dà scacco quando i re sono uno di fronte all\'altro.' },
            { t: 'info', fen: B('Ke6 Rh8', 'Ke8', 'b'), arrows: [['h8', 'e8', 'red']], text: 'Ecco il matto finale: i re sono **uno di fronte all\'altro** (in {{opposizione}}), il re bianco toglie le case della settima traversa e la torre dà scacco sull\'ultima.' },
            { t: 'move', fen: B('Kd6 Rh1', 'Kd8'), line: ['Rh8#'], text: 'Dai il matto con la torre.', success: 'Matto: re contro re e la torre chiude il corridoio.' },
            { t: 'move', fen: B('Kg6 Ra2', 'Kh8'), line: ['Ra8#'], text: 'Un altro matto in una mossa.', success: 'Esatto!' },
            { t: 'play', fen: B('Kc3 Rh1', 'Ke5'), goal: 'mate', maxMoves: 30, text: 'Ora prova contro la CPU: **matto con re e torre in al massimo 30 mosse**. Taglia il re con la torre, avvicina il tuo re e dai scacco quando i re si fronteggiano.' },
            { t: 'quiz', final: true, text: 'Nel matto di re e torre, dove si trovano di solito i due re al momento del matto?', options: ['Uno di fronte all\'altro, con una casa in mezzo', 'Uno accanto all\'altro', 'Agli angoli opposti'], answer: 0 }
          ],
          notes: {
            points: ['Re e torre contro re: si vince sempre.', 'La torre taglia il re su una colonna o traversa e lo spinge verso il bordo.', 'Il tuo re si mette di fronte al re avversario ({{opposizione}}), poi la torre dà scacco.', 'Quando la torre viene attaccata, allontanala lungo la stessa linea.'],
            diagrams: [{ fen: B('Ke6 Rh8', 'Ke8', 'b'), caption: 'Il matto tipico di re e torre.' }]
          }
        },
        {
          id: 'matti-classici', title: 'Matto del barbiere, affogato e altri',
          desc: 'I matti famosi da conoscere (e da evitare).',
          steps: [
            { t: 'demo', fen: START, moves: ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'], comments: ['', '', 'L\'alfiere punta subito la casa f7.', '', 'Anche la donna attacca f7, e il pedone e5.', 'Errore! Il Nero attacca la donna ma non difende f7.', 'Matto del barbiere: f7 è difesa solo dal re.'], text: 'Il **matto del barbiere** (o matto dello studente). Premi Avanti per vederlo.' },
            { t: 'move', fen: A('e4 e5 Bc4 Nc6 Qh5'), line: ['g6|Qe7|Qf6'], text: 'Ora sei il Nero, nella stessa posizione: il Bianco minaccia [[Qxf7#]]. Difendi la casa f7!', hint: 'Puoi mettere la donna a difesa di f7, oppure chiudere la diagonale della donna bianca con un pedone.', success: 'Giusto! f7 è difesa e il matto non c\'è più.' },
            { t: 'demo', fen: START, moves: ['f3', 'e5', 'g4', 'Qh4#'], comments: ['Brutta mossa: indebolisce il re.', '', 'Un altro errore: la diagonale e1-h4 è aperta.', 'Il matto più veloce possibile: il {{matto dell\'imbecille}}, in due mosse.'], text: 'Il matto più rapido della storia. Premi Avanti.' },
            { t: 'info', fen: B('Kg1 Nf7', 'Kh8 Rg8 Pg7 Ph7', 'b'), text: 'Il **matto affogato**: il re è circondato dai suoi pezzi e un cavallo gli dà scacco. Nessuna via di fuga!' },
            { t: 'move', fen: B('Kb1 Ng5', 'Kh8 Rg8 Pg7 Ph7'), line: ['Nf7#'], text: 'Dai il matto affogato.', success: 'Matto affogato: il re è soffocato dai suoi stessi pezzi.' },
            { t: 'quiz', final: true, text: 'Qual è la casa più debole del Nero all\'inizio della partita?', options: ['f7', 'e5', 'd5', 'a7'], answer: 0, explain: 'All\'inizio f7 è difesa soltanto dal re.' },
            { t: 'move', final: true, fen: B('Kb1 Rb7 Nf6', 'Kh8'), line: ['Rh7#'], text: 'Il **matto arabo**: torre e cavallo collaborano. Dai matto!', success: 'Matto arabo: il cavallo protegge la torre e controlla g8.' }
          ],
          notes: {
            points: ['Matto del barbiere: [[Bc4]] e [[Qh5]] contro f7. Si para con [[g6]] o [[Qe7]].', 'All\'inizio le case deboli sono f7 (per il Nero) e f2 (per il Bianco).', 'Matto dell\'imbecille: non indebolire il re con [[f3]] e [[g4]].', '{{Matto affogato}}: il cavallo dà matto a un re circondato dai suoi pezzi.', 'Matto arabo: torre e cavallo contro il re in un angolo.'],
            diagrams: [{ fen: A('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#'), caption: 'Matto del barbiere.' }, { fen: B('Kg1 Nf7', 'Kh8 Rg8 Pg7 Ph7', 'b'), caption: 'Matto affogato.' }]
          }
        }
      ]
    },

    // =================================================================== LIVELLO 3
    {
      id: 'l3', title: 'Le aperture', desc: 'Principi e aperture più giocate',
      lessons: [
        {
          id: 'principi', title: 'I principi dell\'apertura',
          desc: 'Le regole d\'oro delle prime mosse.',
          steps: [
            { t: 'info', fen: START, text: 'Nelle prime mosse segui tre regole d\'oro: 1) **controlla il centro** con i pedoni; 2) **sviluppa i pezzi** (prima i cavalli, poi gli alfieri); 3) **arrocca presto** per mettere il re al sicuro. E inoltre: non muovere due volte lo stesso pezzo e non far uscire la donna troppo presto.' },
            { t: 'move', fen: START, line: ['e4|d4'], text: 'Gioca una buona prima mossa che occupi il centro con un pedone.', success: 'Ottimo inizio: il pedone occupa il centro e libera la strada ad alfiere e donna.' },
            { t: 'quiz', fen: A('e4 e5'), text: 'Dopo [[e4]] [[e5]], qual è la mossa più sensata per il Bianco?', options: ['[[Nf3]]: sviluppa e attacca il pedone e5', '[[h4]]: avanza il pedone di torre', '[[Qh5]]: fa uscire subito la donna', '[[Ke2]]: muove il re'], answer: 0, explain: 'Il cavallo si sviluppa verso il centro con una minaccia.' },
            { t: 'move', fen: A('e4 e5 Nf3 Nc6'), line: ['Bc4|Bb5'], text: 'Sviluppa l\'alfiere su una casa attiva.', success: 'Bene: l\'alfiere è uscito e ora puoi arroccare.' },
            { t: 'move', fen: A('e4 e5 Nf3 Nc6 Bc4 Bc5'), line: ['O-O'], text: 'Hai sviluppato cavallo e alfiere sul lato di re. Metti il re al sicuro!', success: 'Arrocco! Il re è protetto e la torre entra in gioco.' },
            { t: 'demo', fen: START, moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O'], comments: ['Centro.', 'Il Nero risponde al centro.', 'Sviluppo con attacco al pedone e5.', 'Il Nero difende e si sviluppa.', 'L\'alfiere guarda verso f7.', 'Il Nero fa lo stesso verso f2.', 'Prepara la spinta [[d4]].', 'Sviluppo e attacco a e4.', 'Difende e4 e apre la strada all\'alfiere c1.', 'Il Nero fa la stessa cosa.', 'Arrocco.', 'Entrambi i re sono al sicuro: un\'apertura giocata secondo le regole.'], text: 'Guarda un\'apertura giocata da manuale. Premi Avanti per ogni mossa.' },
            { t: 'quiz', final: true, text: 'Quale di queste NON è una buona regola d\'apertura?', options: ['Muovere molte volte la donna all\'inizio', 'Sviluppare i cavalli', 'Arroccare presto', 'Controllare il centro'], answer: 0, explain: 'La donna uscita presto viene attaccata dai pezzi avversari che si sviluppano guadagnando {{tempo}}.' }
          ],
          notes: {
            points: ['Controlla il {{centro}} con i pedoni ([[e4]], [[d4]]).', 'Sviluppa prima i cavalli, poi gli alfieri, verso il centro.', 'Arrocca entro le prime 10 mosse.', 'Non muovere due volte lo stesso pezzo senza motivo.', 'Non far uscire la donna troppo presto: perderesti {{tempo}}.', 'Collega le torri: dopo l\'arrocco portale al centro.'],
            diagrams: [{ fen: A('e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O'), caption: 'Sviluppo completato e re al sicuro.' }]
          }
        },
        {
          id: 'aperte', title: 'Partita Italiana e Spagnola',
          desc: 'Le due aperture classiche dopo 1.e4 e5.',
          steps: [
            { t: 'demo', fen: START, moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Bd2', 'Bxd2+', 'Nbxd2', 'd5'], comments: ['', '', '', '', 'La **Partita Italiana**: l\'alfiere punta f7.', 'Il Nero risponde in modo simmetrico (Giuoco Piano).', 'Prepara [[d4]] per costruire un grande centro.', '', 'Il Bianco occupa il centro.', '', 'Il Bianco ha due pedoni centrali.', 'Scacco: il Nero sviluppa con tempo.', 'Il Bianco para lo scacco sviluppando.', '', '', 'Il Nero rompe il centro bianco: posizione equilibrata.'], text: 'La **Partita Italiana**, una delle aperture più antiche. Premi Avanti.' },
            { t: 'quiz', fen: A('e4 e5 Nf3 Nc6 Bc4'), text: 'Nella Partita Italiana, quale casa punta l\'alfiere in c4?', options: ['f7', 'd5', 'a6', 'h7'], answer: 0, explain: 'È la casa debole del Nero, difesa solo dal re.' },
            { t: 'demo', fen: START, moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3', 'O-O'], comments: ['', '', '', '', 'La **Partita Spagnola**: l\'alfiere attacca il cavallo che difende e5.', 'Il Nero chiede all\'alfiere cosa vuole fare.', 'L\'alfiere si ritira ma mantiene la pressione.', '', 'Il Bianco arrocca subito.', '', 'La torre difende e4.', 'Il Nero guadagna spazio sul lato di donna.', '', '', 'Prepara [[d4]].', 'Una delle posizioni più studiate della storia degli scacchi.'], text: 'La **Partita Spagnola** (o Ruy Lopez), la preferita dai campioni del mondo. Premi Avanti.' },
            { t: 'move', fen: A('e4 e5 Nf3 Nc6 Bb5 a6'), line: ['Ba4|Bxc6'], text: 'Il pedone a6 attacca il tuo alfiere. Cosa fai? Ritiralo mantenendo la pressione, oppure cambialo con il cavallo.', success: 'Bene! [[Ba4]] è la linea principale; [[Bxc6]] è la "variante di cambio".' },
            { t: 'quiz', text: 'Perché nella Spagnola l\'alfiere va in b5?', options: ['Attacca il cavallo che difende il pedone e5', 'Per dare scacco al re', 'Per difendere il proprio re'], answer: 0, explain: 'È una pressione indiretta sul centro del Nero.' },
            { t: 'move', final: true, fen: A('e4 e5 Nf3 Nc6 Bc4 Nf6'), line: ['Ng5'], text: 'Difesa dei due cavalli: il Nero attacca e4. Rispondi in modo aggressivo attaccando f7 con il cavallo!', success: 'Esatto: [[Ng5]] attacca f7 insieme all\'alfiere. Il Nero dovrà giocare con precisione.' }
          ],
          notes: {
            points: ['Partita Italiana: [[e4]] [[e5]] [[Nf3]] [[Nc6]] [[Bc4]]. L\'alfiere punta f7.', 'Giuoco Piano: [[Bc5]], piano tranquillo con [[c3]] e [[d4]] o [[d3]].', 'Partita Spagnola: [[e4]] [[e5]] [[Nf3]] [[Nc6]] [[Bb5]]. Pressione sul cavallo che difende e5.', 'Dopo [[a6]] la linea principale è [[Ba4]]; [[Bxc6]] è la variante di cambio.', 'Difesa dei due cavalli: dopo [[Nf6]] il Bianco può giocare l\'aggressivo [[Ng5]].'],
            diagrams: [{ fen: A('e4 e5 Nf3 Nc6 Bc4'), caption: 'Partita Italiana.' }, { fen: A('e4 e5 Nf3 Nc6 Bb5'), caption: 'Partita Spagnola.' }]
          }
        },
        {
          id: 'semiaperte', title: 'Siciliana, Francese e Caro-Kann',
          desc: 'Le difese più popolari contro 1.e4.',
          steps: [
            { t: 'info', fen: A('e4'), text: 'Contro [[e4]] il Nero non è obbligato a rispondere [[e5]]. Le difese con un\'altra prima mossa si chiamano **semiaperte**: sono più asimmetriche e combattive.' },
            { t: 'demo', fen: START, moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'], comments: ['', 'La **Difesa Siciliana**: il Nero lotta per d4 da un lato.', '', '', 'Il Bianco apre il centro.', 'Il Nero cambia un pedone laterale per uno centrale: avrà la maggioranza al centro.', '', 'Attacca e4.', '', 'La variante **Najdorf**, giocata da Fischer e Kasparov.'], text: 'La **Siciliana**, la difesa più giocata ad alto livello. Premi Avanti.' },
            { t: 'move', fen: A('e4 c5 Nf3 d6 d4 cxd4'), line: ['Nxd4|Qxd4'], text: 'Il Nero ha catturato in d4. Riprendi il pedone.', success: 'Giusto: di solito si riprende con il cavallo, che si centralizza.' },
            { t: 'demo', fen: START, moves: ['e4', 'e6', 'd4', 'd5', 'e5', 'c5', 'c3', 'Nc6', 'Nf3', 'Qb6'], comments: ['', 'La **Difesa Francese**.', '', 'Il Nero attacca subito il centro.', 'Variante di spinta: si forma una {{catena di pedoni}} (d4-e5).', 'Il Nero attacca la **base** della catena.', 'Il Bianco difende d4.', 'Altra pressione su d4.', '', 'Tre pezzi neri attaccano d4: piano tipico della Francese.'], text: 'La **Francese**: solida ma con un difetto. Premi Avanti.' },
            { t: 'quiz', fen: A('e4 e6 d4 d5 e5'), text: 'Qual è il punto debole tipico della Difesa Francese?', options: ['L\'alfiere campochiaro del Nero chiuso dai suoi pedoni', 'Il re nero non può arroccare', 'Il Nero non ha pedoni al centro'], answer: 0, explain: 'I pedoni neri su e6 e d5 stanno su case chiare: l\'alfiere c8 fatica a uscire. È un {{alfiere cattivo}}.' },
            { t: 'demo', fen: START, moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3', 'Bg6'], comments: ['', 'La **Caro-Kann** prepara [[d5]].', '', 'Il Nero attacca e4.', '', '', '', 'Ecco il vantaggio rispetto alla Francese: l\'alfiere c8 esce prima di [[e6]].', 'Il cavallo attacca l\'alfiere.', 'L\'alfiere resta attivo sulla diagonale.'], text: 'La **Caro-Kann**: solida come la Francese ma senza alfiere cattivo. Premi Avanti.' },
            { t: 'quiz', final: true, text: 'Con quale prima mossa il Nero gioca la Difesa Siciliana?', options: ['[[c5]]', '[[e6]]', '[[c6]]', '[[d5]]'], answer: 0 },
            { t: 'quiz', final: true, text: 'Nella Francese con [[e5]], dove attacca il Nero la catena di pedoni bianca?', options: ['Alla base, con [[c5]]', 'In punta, con [[f6]] subito', 'Non la attacca mai'], answer: 0, explain: 'Una catena si attacca alla base: il pedone d4.' }
          ],
          notes: {
            points: ['Difesa Siciliana: [[e4]] [[c5]]. Asimmetrica e combattiva (Najdorf, Dragone, Taimanov…).', 'Difesa Francese: [[e4]] [[e6]] e poi [[d5]]. Solida; il Nero attacca la catena di pedoni bianca alla base con [[c5]].', 'Nella Francese l\'alfiere c8 del Nero è spesso un {{alfiere cattivo}}.', 'Caro-Kann: [[e4]] [[c6]] e poi [[d5]]. L\'alfiere c8 esce prima di chiudere con [[e6]].'],
            diagrams: [{ fen: A('e4 c5'), caption: 'Difesa Siciliana.' }, { fen: A('e4 e6 d4 d5 e5 c5'), caption: 'Francese: il Nero attacca la base della catena.' }]
          }
        },
        {
          id: 'chiuse', title: 'Gambetto di Donna e Sistema Londra',
          desc: 'Le aperture di pedone di donna.',
          steps: [
            { t: 'info', fen: A('d4 d5 c4'), text: 'Il **Gambetto di Donna**: il Bianco offre il pedone c4 per allontanare il pedone d5 dal centro. Non è un vero sacrificio, perché il pedone di solito si riprende. Un {{gambetto}} è un\'apertura in cui si offre materiale per ottenere vantaggi.' },
            { t: 'demo', fen: START, moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'Nbd7'], comments: ['', '', '', 'Gambetto di Donna **rifiutato**: il Nero difende d5 con un pedone.', '', '', 'L\'alfiere inchioda il cavallo alla donna ({{inchiodatura}} relativa).', 'Il Nero rompe l\'inchiodatura.', '', '', '', 'Una posizione classica, giocata in centinaia di partite mondiali.'], text: 'Il Gambetto di Donna rifiutato. Premi Avanti.' },
            { t: 'move', fen: A('d4 d5 c4 dxc4'), line: ['Nf3|e3|e4|Nc3'], text: 'Il Nero ha accettato il gambetto. Non avere fretta: sviluppa un pezzo o prepara la ripresa del pedone.', success: 'Bene: il pedone c4 si riprenderà presto con l\'alfiere.' },
            { t: 'demo', fen: START, moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'e6', 'Nf3', 'c5', 'c3', 'Nc6', 'Nbd2', 'Bd6', 'Bg3', 'O-O'], comments: ['', '', 'Il **Sistema Londra**: l\'alfiere esce subito in f4, prima di chiudere con [[e3]].', '', 'Struttura solida.', '', '', '', 'Il "triangolo" di pedoni c3-d4-e3.', '', '', 'Il Nero propone il cambio degli alfieri.', 'L\'alfiere si ritira mantenendo la diagonale.', 'Un sistema semplice da imparare: si gioca quasi sempre allo stesso modo.'], text: 'Il **Sistema Londra**, perfetto per chi vuole un\'apertura facile e solida. Premi Avanti.' },
            { t: 'quiz', text: 'Nel Sistema Londra, dove va l\'alfiere campo scuro del Bianco?', options: ['f4', 'g5', 'e3', 'b2'], answer: 0 },
            { t: 'info', fen: A('d4 Nf6 c4 g6 Nc3 Bg7 e4 d6'), text: 'Contro [[d4]] il Nero può giocare anche le difese **indiane** con [[Nf6]]: per esempio la **Est-Indiana** (qui sopra), dove il Nero lascia il centro al Bianco per attaccarlo più tardi, o la **Nimzo-Indiana** con [[Bb4]].' },
            { t: 'move', final: true, fen: A('d4 d5'), line: ['c4'], text: 'Gioca il Gambetto di Donna.', success: 'Ecco il Gambetto di Donna: [[c4]] attacca subito il pedone d5.' },
            { t: 'quiz', final: true, text: 'Perché il Gambetto di Donna non è un vero sacrificio?', options: ['Il pedone c4 di solito si riprende facilmente', 'Perché il Bianco vince subito un pezzo', 'Perché il Nero non può catturarlo'], answer: 0 }
          ],
          notes: {
            points: ['Gambetto di Donna: [[d4]] [[d5]] [[c4]]. Rifiutato con [[e6]] o [[c6]] (Slava), accettato con [[dxc4]].', 'Contro il gambetto accettato: sviluppa con calma, il pedone si riprende con l\'alfiere.', 'Sistema Londra: [[d4]], [[Bf4]], [[e3]], [[Nf3]], [[c3]], [[Nbd2]]: sempre la stessa struttura.', 'Difese indiane contro [[d4]]: Est-Indiana, Nimzo-Indiana, Grünfeld.'],
            diagrams: [{ fen: A('d4 d5 c4'), caption: 'Gambetto di Donna.' }, { fen: A('d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3'), caption: 'La struttura del Sistema Londra.' }]
          }
        }
      ]
    },

    // =================================================================== LIVELLO 4
    {
      id: 'l4', title: 'La tattica', desc: 'I colpi che decidono le partite',
      lessons: [
        {
          id: 'forchetta', title: 'La forchetta',
          desc: 'Attaccare due pezzi con una sola mossa.',
          steps: [
            { t: 'info', fen: B('Kg1 Nc7', 'Ke8 Ra8', 'b'), arrows: [['c7', 'e8', 'red'], ['c7', 'a8', 'red']], text: 'La **forchetta** (o attacco doppio): un pezzo attacca due pezzi avversari nello stesso momento. L\'avversario può salvarne solo uno. Qui il cavallo dà scacco al re e attacca la torre.' },
            { t: 'move', fen: B('Kg1 Nb5', 'Ke8 Ra8 Pf7 Pg7 Ph7'), line: ['Nc7+', 'Kd8', 'Nxa8'], text: 'Fai una forchetta con il cavallo e vinci la torre.', hint: 'Cerca una casa da cui il cavallo attacchi sia il re sia la torre.', success: 'Forchetta reale! Il re deve muoversi e la torre cade.' },
            { t: 'move', fen: B('Kg1 Pe4 Pd4', 'Kg8 Nd6 Bf6'), line: ['e5'], text: 'Anche i pedoni fanno forchette. Attacca due pezzi neri con una spinta di pedone.', success: 'Il pedone attacca cavallo e alfiere: uno dei due è perso.' },
            { t: 'move', fen: B('Kg1 Qd1 Pf2 Pg2 Ph2', 'Kg8 Ra8 Pg7 Ph7'), line: ['Qd5+', 'Kh8', 'Qxa8+'], text: 'Ora una forchetta di donna: dai scacco e attacca la torre.', success: 'La donna dà scacco e poi cattura la torre indifesa.' },
            { t: 'quiz', text: 'Quale pezzo è il "re delle forchette", perché attacca in modo difficile da vedere?', options: ['Il cavallo', 'La torre', 'Il re', 'Il pedone'], answer: 0 },
            { t: 'move', final: true, fen: B('Kg1 Ne4 Pf2 Pg2 Ph2', 'Kg8 Qd7 Pf7 Ph7 Pa7'), line: ['Nf6+', 'Kg7', 'Nxd7'], text: 'Trova la forchetta che vince la donna!', success: 'Il cavallo dà scacco e attacca la donna: forchetta vincente.' }
          ],
          notes: {
            points: ['{{Forchetta}}: un pezzo attacca due (o più) pezzi avversari insieme.', 'Le forchette più forti includono uno scacco: l\'avversario deve pensare prima al re.', 'Il cavallo è il pezzo ideale, ma anche pedoni, donna e alfieri fanno forchette.', 'Prima di muovere controlla: i miei pezzi sono su case dove possono essere "forchettati"?'],
            diagrams: [{ fen: B('Kg1 Nc7', 'Ke8 Ra8', 'b'), caption: 'Forchetta di cavallo su re e torre.' }]
          }
        },
        {
          id: 'inchiodatura', title: 'Inchiodatura e infilata',
          desc: 'Attacchi lungo le linee.',
          steps: [
            { t: 'info', fen: B('Kg1 Bb5', 'Ke8 Nc6', 'b'), arrows: [['b5', 'e8', 'red']], text: 'L\'**inchiodatura**: il cavallo nero non può muoversi, perché lascerebbe il re sotto scacco. Quando dietro c\'è il re si parla di inchiodatura **assoluta**; se dietro c\'è un altro pezzo, di inchiodatura **relativa**.' },
            { t: 'move', fen: B('Kg1 Bb5 Pd4', 'Ke8 Nc6 Pa7 Pb7'), line: ['d5'], text: 'Il cavallo nero è inchiodato. Attaccalo con un pedone: non potrà scappare!', success: 'Il cavallo inchiodato non può muoversi e verrà catturato.' },
            { t: 'move', fen: B('Kg1 Bf1 Nc3', 'Ke8 Qd7 Pa7'), line: ['Bb5', 'Qxb5', 'Nxb5'], text: 'Inchioda la donna nera al re e vincila.', hint: 'Cerca una diagonale che passi per la donna e arrivi al re.', success: 'La donna inchiodata può solo catturare l\'alfiere, ma il cavallo la riprende.' },
            { t: 'info', fen: B('Kg1 Re1', 'Kd5 Qe8'), arrows: [['e1', 'e8', 'red']], text: 'L\'**infilata** è il contrario dell\'inchiodatura: si attacca un pezzo prezioso che sta **davanti**; quando si sposta, resta scoperto il pezzo dietro.' },
            { t: 'move', fen: B('Kg1 Rb1', 'Ke5 Qe8'), line: ['Re1+', 'Kd5', 'Rxe8'], text: 'Fai un\'infilata: dai scacco al re e cattura la donna dietro di lui.', success: 'Infilata! Il re si sposta e la donna cade.' },
            { t: 'quiz', text: 'Che differenza c\'è tra inchiodatura e infilata?', options: ['Nell\'infilata il pezzo più prezioso sta davanti', 'Nessuna', 'L\'infilata si fa solo con il cavallo'], answer: 0 },
            { t: 'move', final: true, fen: B('Kg1 Bf2 Pc3', 'Kh8 Qe5 Pg6 Ph7'), line: ['Bd4', 'Qxd4', 'cxd4'], text: 'Inchioda la donna nera al suo re e guadagnala.', success: 'L\'alfiere protetto dal pedone inchioda la donna: il Nero deve cederla.' }
          ],
          notes: {
            points: ['{{Inchiodatura}}: un pezzo non può muoversi perché dietro c\'è un pezzo più prezioso.', 'Assoluta (dietro c\'è il re): il pezzo inchiodato non può proprio muoversi.', 'Attacca il pezzo inchiodato con un pezzo di valore minore (spesso un pedone).', '{{Infilata}}: si attacca il pezzo prezioso che sta davanti; quando si sposta, si cattura quello dietro.', 'Solo alfiere, torre e donna possono inchiodare o infilare.'],
            diagrams: [{ fen: B('Kg1 Bb5', 'Ke8 Nc6', 'b'), caption: 'Inchiodatura assoluta del cavallo c6.' }, { fen: B('Kg1 Re1', 'Kd5 Qe8'), caption: 'Infilata: re davanti, donna dietro.' }]
          }
        },
        {
          id: 'scoperta', title: 'Attacco di scoperta e scacco doppio',
          desc: 'Quando un pezzo si sposta e ne libera un altro.',
          steps: [
            { t: 'info', fen: B('Kg1 Rd1 Bd3', 'Kg8 Qd7 Pf7 Pg7'), arrows: [['d1', 'd7', 'red']], text: 'L\'**attacco di scoperta**: un pezzo si sposta e "scopre" la linea di un altro pezzo che attacca. Qui l\'alfiere copre la torre: se l\'alfiere si muove, la torre attacca la donna.' },
            { t: 'move', fen: B('Kg1 Rd1 Bd3', 'Kg8 Qd7 Pf7 Pg7'), line: ['Bh7+', 'Kxh7', 'Rxd7'], text: 'Muovi l\'alfiere dando scacco: la torre scoprirà l\'attacco alla donna.', success: 'Attacco di scoperta: il Nero deve rispondere allo scacco e perde la donna.' },
            { t: 'info', fen: B('Kg1 Re1 Ne4', 'Ke8 Qb7'), text: 'Lo **scacco doppio** è la forma più potente: il pezzo che si sposta dà scacco e lo dà anche il pezzo scoperto. Contro uno scacco doppio l\'unica difesa è **muovere il re**.' },
            { t: 'move', fen: B('Kg1 Re1 Ne4', 'Ke8 Qb7'), line: ['Nd6+', 'Kd8', 'Nxb7+'], hint: 'Il cavallo deve dare scacco al re e attaccare b7 nello stesso momento.', text: 'Sposta il cavallo in modo che diano scacco sia lui sia la torre, e che attacchi anche la donna.', success: 'Scacco di scoperta: il re deve muoversi e la donna è persa.' },
            { t: 'move', fen: B('Kg1 Re1 Ne4', 'Ke8 Qd8 Rf8 Pd7 Pf7'), line: ['Nd6#'], anyMate: true, text: 'Dai scacco matto con uno scacco doppio!', success: 'Scacco doppio e matto: il re non può muoversi.' },
            { t: 'quiz', final: true, text: 'Qual è l\'unica difesa contro uno scacco doppio?', options: ['Muovere il re', 'Catturare uno dei due pezzi', 'Mettere un pezzo in mezzo'], answer: 0, explain: 'Catturando o interponendo si para solo uno dei due scacchi.' }
          ],
          notes: {
            points: ['{{Attacco di scoperta}}: si muove un pezzo che copriva la linea di un altro.', 'È fortissimo quando il pezzo che si muove crea una seconda minaccia (scacco o cattura).', '{{Scacco doppio}}: due pezzi danno scacco insieme. Si può solo muovere il re.', 'Cerca le "batterie": due pezzi tuoi allineati verso un bersaglio avversario.'],
            diagrams: [{ fen: B('Kg1 Rd1 Bd3', 'Kg8 Qd7 Pf7 Pg7'), caption: 'La torre è pronta per l\'attacco di scoperta.' }]
          }
        },
        {
          id: 'sacrificio', title: 'Difensore sovraccarico, deviazione e sacrificio',
          desc: 'Colpi più avanzati per vincere materiale o dare matto.',
          steps: [
            { t: 'info', text: 'Alcuni temi tattici avanzati: **eliminazione del difensore** (catturi il pezzo che difende qualcosa), **deviazione** (costringi un pezzo ad abbandonare il suo compito), **adescamento** (attiri un pezzo avversario su una casa sfortunata) e **sacrificio** (cedi materiale per un vantaggio più grande).' },
            { t: 'move', fen: B('Kg1 Re1 Bb5', 'Kg8 Be5 Nc6 Pb7 Pf7 Pg7 Ph7'), line: ['Bxc6', 'bxc6', 'Rxe5'], text: 'L\'alfiere nero in e5 è difeso solo dal cavallo. **Elimina il difensore** e poi cattura l\'alfiere.', success: 'Eliminazione del difensore: hai vinto un pezzo.' },
            { t: 'move', fen: B('Kg1 Qe3 Re1 Pf2 Pg2 Ph2', 'Kg8 Re8 Qd7 Pf7 Pg7 Ph7'), line: ['Qxe8+', 'Qxe8', 'Rxe8#'], text: 'La torre nera in e8 è difesa solo dalla donna, che però deve anche difendere l\'ultima traversa: è **sovraccarica**. Approfittane!', hint: 'Sacrifica la donna in e8: dopo la ripresa, la torre dà matto.', success: 'Il difensore non poteva fare due lavori insieme: matto del corridoio!' },
            { t: 'move', fen: B('Kg1 Qh4 Bd3 Bg5 Pf2 Pg2 Ph2', 'Kg8 Rf8 Nf6 Pf7 Pg7 Ph7 Pa7'), line: ['Bxf6', 'gxf6', 'Qxh7#'], text: 'Il cavallo in f6 difende h7 dal matto. Toglilo di mezzo!', success: 'Eliminato il difensore, la donna dà matto in h7.' },
            { t: 'quiz', text: 'Cosa significa "eliminare il difensore"?', options: ['Catturare o allontanare il pezzo che protegge qualcosa di importante', 'Difendere il proprio re', 'Cambiare le donne'], answer: 0 },
            { t: 'quiz', final: true, text: 'Un sacrificio è corretto quando…', options: ['Il vantaggio che ottieni vale più del materiale che cedi', 'Perdi un pezzo per errore', 'Lo fa l\'avversario'], answer: 0, explain: 'Matto, materiale recuperato con gli interessi o un attacco decisivo: devi calcolarlo!' },
            { t: 'move', final: true, fen: B('Kg1 Rc1 Pb7 Pf2 Pg2 Ph2', 'Kg8 Rb8 Pf7 Pg7 Ph7'), line: ['Rc8+', 'Rxc8', 'bxc8=Q#'], text: 'La torre nera blocca il tuo pedone. **Deviala** e promuovi con matto!', success: 'Deviazione e promozione con matto!' }
          ],
          notes: {
            points: ['{{Eliminazione del difensore}}: cattura il pezzo che protegge il tuo bersaglio.', 'Pezzo sovraccarico: un pezzo che deve difendere due cose insieme. Attacca una delle due.', '{{Deviazione}}: costringi un pezzo a lasciare la casa o la linea che difende.', '{{Adescamento}}: attira un pezzo (spesso il re) su una casa dove funziona una tattica.', '{{Sacrificio}}: cedi materiale solo se hai calcolato che ne ottieni di più.'],
            diagrams: [{ fen: B('Kg1 Qe3 Re1 Pf2 Pg2 Ph2', 'Kg8 Re8 Qd7 Pf7 Pg7 Ph7'), caption: 'La donna nera è sovraccarica.' }]
          }
        }
      ]
    },

    // =================================================================== LIVELLO 5
    {
      id: 'l5', title: 'La strategia', desc: 'Come pensano i grandi giocatori',
      lessons: [
        {
          id: 'struttura', title: 'La struttura pedonale',
          desc: 'Pedoni isolati, doppiati e passati.',
          steps: [
            { t: 'info', fen: B('Kg1 Pa2 Pb2 Pd4 Pf2 Pg2 Ph2', 'Kg8 Pa7 Pb7 Pe6 Pf7 Pg7 Ph7'), marks: { d4: 'bad' }, text: 'I pedoni sono "l\'anima degli scacchi" (Philidor). Un **pedone isolato** non ha pedoni amici sulle colonne vicine: nessun pedone può difenderlo. Qui il pedone d4 è isolato.' },
            { t: 'select', fen: B('Kg1 Pa2 Pc3 Pd4 Pg2 Ph2', 'Kg8 Pa7 Pb7 Pf7 Pg7 Ph7'), squares: ['a2'], text: 'Tocca il pedone **isolato** del Bianco.', success: 'Giusto: a2 non ha pedoni bianchi sulla colonna b.' },
            { t: 'info', fen: B('Kg1 Pa2 Pb2 Pc2 Pf2 Pg2 Ph2', 'Kg8 Pa7 Pb7 Pf7 Pf6 Ph7'), marks: { f7: 'bad', f6: 'bad' }, text: 'I **pedoni doppiati** stanno sulla stessa colonna: si ostacolano a vicenda e sono più difficili da difendere.' },
            { t: 'select', fen: B('Kg1 Pc2 Pc3 Pf2 Pg2 Ph2', 'Kg8 Pa7 Pb7 Pf7 Pg7 Ph7'), squares: ['c2', 'c3'], text: 'Tocca i due pedoni **doppiati** del Bianco.', success: 'Esatto, c2 e c3 sono doppiati.' },
            { t: 'info', fen: B('Kg1 Pa4 Pf2 Pg2 Ph2', 'Kg8 Pf7 Pg7 Ph7'), marks: { a4: 'good' }, arrows: [['a4', 'a8', 'green']], text: 'Un **pedone passato** non ha pedoni avversari davanti a sé né sulle colonne vicine: nessun pedone può fermarlo. "I pedoni passati vanno spinti!"' },
            { t: 'select', fen: B('Kg1 Pb5 Pe4 Pf3 Pg2', 'Kg8 Pe5 Pf6 Pg7 Ph6'), squares: ['b5'], text: 'Tocca il pedone **passato** del Bianco.', success: 'Giusto: nessun pedone nero può fermare il pedone b5.' },
            { t: 'move', fen: B('Kg1 Pb5 Pf2 Pg2', 'Kg8 Pf7 Pg7'), line: ['b6'], text: 'Spingi il pedone passato verso la promozione.', success: 'Avanti tutta: ogni passo avvicina la promozione.' },
            { t: 'quiz', final: true, text: 'Perché un pedone isolato è una debolezza?', options: ['Non può essere difeso da altri pedoni', 'Perché non può muoversi', 'Perché vale meno punti'], answer: 0, explain: 'Deve essere difeso dai pezzi, che così diventano passivi.' }
          ],
          notes: {
            points: ['{{Pedone isolato}}: senza pedoni amici sulle colonne vicine. La casa davanti a lui è ottima per i pezzi avversari.', '{{Pedoni doppiati}}: due pedoni sulla stessa colonna, di solito deboli.', '{{Pedone passato}}: nessun pedone avversario può fermarlo. Va spinto e sostenuto.', 'Ogni mossa di pedone è definitiva: i pedoni non tornano indietro.'],
            diagrams: [{ fen: B('Kg1 Pb5 Pe4 Pf3 Pg2', 'Kg8 Pe5 Pf6 Pg7 Ph6'), marks: { b5: 'good' }, caption: 'Il pedone b5 è passato.' }]
          }
        },
        {
          id: 'pezzi-attivi', title: 'Case deboli, avamposti, alfieri e colonne',
          desc: 'Come rendere i pezzi più forti di quelli avversari.',
          steps: [
            { t: 'info', fen: B('Kg1 Nd5 Pc4 Pe4', 'Kg8 Pd6 Pe5 Pf7 Pg7 Ph7'), marks: { d5: 'good' }, text: 'Un **avamposto** è una casa avanzata, protetta da un tuo pedone, che nessun pedone avversario può attaccare. È la casa ideale per un cavallo. Qui d5 è un avamposto perfetto.' },
            { t: 'move', fen: B('Kg1 Nc3 Pc4 Pe4 Pg2 Ph2', 'Kg8 Be7 Pa6 Pd6 Pe5 Pf7 Pg7 Ph7'), line: ['Nd5'], text: 'Porta il cavallo nell\'avamposto.', success: 'Il cavallo in d5 è fortissimo: nessun pedone nero può cacciarlo.' },
            { t: 'info', fen: B('Kg1 Bd3 Pe4 Pd5 Pc4', 'Kg8 Bc8 Pd6 Pe5 Pc5'), marks: marks('c4 d5 e4', 'bad'), text: 'Un **alfiere cattivo** è bloccato dai suoi pedoni, piazzati su case del suo stesso colore. Qui l\'alfiere bianco in d3 è cattivo: i pedoni c4, d5 ed e4 stanno su case chiare come lui. L\'alfiere nero in c8 invece è **buono**: i pedoni neri sono su case scure.' },
            { t: 'quiz', text: 'Un alfiere è "cattivo" quando…', options: ['I suoi pedoni sono sulle case del suo stesso colore', 'È stato catturato', 'Sta sul bordo della scacchiera'], answer: 0 },
            { t: 'info', fen: B('Kg1 Rd1 Pa2 Pb2 Pf2 Pg2 Ph2', 'Kg8 Rf8 Pa7 Pb7 Pf7 Pg7 Ph7'), arrows: [['d1', 'd7', 'green']], text: 'Le torri amano le **colonne aperte** (senza pedoni) e la **settima traversa**, dove attaccano i pedoni avversari e chiudono il re.' },
            { t: 'move', fen: B('Kg1 Ra1 Rf1 Pa2 Pb2 Pf2 Pg2 Ph2', 'Kg8 Ra8 Pa7 Pb7 Pf7 Pg7 Ph7'), line: ['Rad1|Rac1|Rae1|Rfd1|Rfc1|Rfe1'], text: 'Le colonne c, d ed e sono aperte. Porta una torre su una colonna aperta.', success: 'Bene: la torre controlla la colonna aperta e può arrivare in settima.' },
            { t: 'quiz', final: true, text: 'Cos\'è un avamposto?', options: ['Una casa avanzata protetta da un tuo pedone e non attaccabile dai pedoni avversari', 'La casa iniziale del re', 'Una casa sul bordo'], answer: 0 }
          ],
          notes: {
            points: ['{{Avamposto}}: casa avanzata protetta da un pedone e non attaccabile da pedoni avversari. Ideale per il cavallo.', '{{Casa debole}}: casa che l\'avversario non può più difendere con i pedoni.', '{{Alfiere cattivo}}: bloccato dai propri pedoni sullo stesso colore. {{Alfiere buono}}: libero.', 'Le torri vanno sulle {{colonna aperta}} e sulla {{settima traversa}}.', 'Il pezzo peggiore va migliorato: chiediti sempre "quale dei miei pezzi lavora meno?"'],
            diagrams: [{ fen: B('Kg1 Nd5 Pc4 Pe4', 'Kg8 Pd6 Pe5 Pf7 Pg7 Ph7'), marks: { d5: 'good' }, caption: 'Cavallo nell\'avamposto d5.' }]
          }
        },
        {
          id: 'piani', title: 'Come fare un piano',
          desc: 'Valutare la posizione e scegliere cosa fare.',
          steps: [
            { t: 'info', fen: A('e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3'), text: 'Per fare un piano segui quattro passi: 1) **valuta la posizione**: materiale, sicurezza dei re, struttura pedonale, attività dei pezzi; 2) **trova i punti deboli** dell\'avversario; 3) **migliora il tuo pezzo peggiore**; 4) **attacca dove sei più forte**.' },
            { t: 'info', fen: A('e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3'), arrows: [['e5', 'g7', 'blue'], ['c5', 'd4', 'red']], text: 'La **struttura pedonale** suggerisce il piano: i pedoni puntano verso il lato dove attaccare. Qui la catena bianca (d4-e5) punta verso il lato di re: il Bianco attacca lì. Il Nero attacca la base della catena con [[c5]] e i pezzi su d4.' },
            { t: 'quiz', fen: A('e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3'), text: 'Dove deve concentrare il gioco il Nero in questa struttura?', options: ['Sul lato di donna, contro d4', 'Sul lato di re, contro e5', 'Da nessuna parte: deve aspettare'], answer: 0 },
            { t: 'info', fen: B('Kc1 Qd2 Rd1 Rh1 Pa2 Pb2 Pc2 Pe4 Pf3 Pg4 Ph4', 'Kg8 Qa5 Rf8 Ra8 Pa7 Pb7 Pd6 Pf7 Pg7 Ph7'), text: 'Quando i re sono **arroccati da lati opposti**, si attacca con i pedoni il re avversario: avanzare i pedoni davanti al proprio re sarebbe pericoloso, ma qui sono lontani. Chi arriva prima, vince.' },
            { t: 'move', fen: B('Kg1 Na3 Pc3 Pd3 Pe4 Pf2 Pg2 Ph2', 'Kg8 Pc6 Pd6 Pe5 Pf7 Pg7 Ph7'), line: ['Nc4|Nc2'], text: 'Il cavallo sul bordo è il tuo pezzo peggiore. Miglioralo!', success: 'Il cavallo torna verso il centro: "cavallo sul bordo, cavallo balordo".' },
            { t: 'quiz', final: true, text: 'Qual è il primo passo per fare un piano?', options: ['Valutare la posizione', 'Attaccare subito il re', 'Muovere la donna'], answer: 0 }
          ],
          notes: {
            points: ['1) Valuta: materiale, sicurezza dei re, struttura pedonale, attività dei pezzi.', '2) Trova le debolezze avversarie: pedoni isolati, case deboli, re poco protetto.', '3) Migliora il pezzo peggiore.', '4) Attacca dove sei più forte: dove puntano i tuoi pedoni.', 'Con arrocchi opposti si attacca con i pedoni il re avversario.', 'Una {{catena di pedoni}} si attacca alla base.'],
            diagrams: [{ fen: A('e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3'), caption: 'La struttura indica dove attaccare.' }]
          }
        },
        {
          id: 'scambi', title: 'Quando cambiare i pezzi',
          desc: 'Scambi buoni e scambi cattivi.',
          steps: [
            { t: 'info', text: 'Cambiare i pezzi non è mai neutro. Regole utili: se sei **in vantaggio di materiale**, cambia i pezzi (non i pedoni): il vantaggio diventa più grande. Se sei **in svantaggio**, evita i cambi. Cambia i tuoi pezzi cattivi con quelli buoni dell\'avversario, e i pezzi che attaccano il tuo re.' },
            { t: 'quiz', text: 'Sei in vantaggio di un pezzo. Cosa conviene fare?', options: ['Cambiare i pezzi rimasti', 'Evitare tutti i cambi', 'Sacrificare il pezzo in più'], answer: 0, explain: 'Con meno pezzi sulla scacchiera, un pezzo in più pesa molto di più.' },
            { t: 'quiz', text: 'Hai un alfiere cattivo e l\'avversario un cavallo fortissimo in un avamposto. Cosa fai?', options: ['Cerco di cambiare l\'alfiere con il cavallo', 'Tengo l\'alfiere a ogni costo', 'Cambio le torri'], answer: 0, explain: 'Il cambio elimina il miglior pezzo avversario e il tuo peggiore.' },
            { t: 'move', fen: B('Kg1 Rd1 Rd2 Pa2 Pb2 Pf2 Pg2 Ph2 Nc3', 'Kg8 Rd8 Pa7 Pb7 Pf7 Pg7 Ph7'), line: ['Rxd8+'], text: 'Sei in vantaggio di un cavallo e l\'avversario controlla con la torre la colonna d. Semplifica la posizione!', success: 'Con il cambio delle torri il finale con un pezzo in più è facile da vincere.' },
            { t: 'quiz', final: true, text: 'Sei sotto di materiale. Cosa conviene fare?', options: ['Evitare i cambi e cercare complicazioni', 'Cambiare tutti i pezzi', 'Proporre di cambiare le donne'], answer: 0 }
          ],
          notes: {
            points: ['In vantaggio di materiale: cambia i pezzi, non i pedoni.', 'In svantaggio: evita i cambi e cerca attività.', 'Cambia i tuoi pezzi cattivi con quelli buoni dell\'avversario.', 'Se l\'avversario attacca il tuo re, cambiare i pezzi attaccanti alleggerisce la pressione.', 'Prima di cambiare chiediti: chi starà meglio dopo il cambio?'],
            diagrams: []
          }
        }
      ]
    },

    // =================================================================== LIVELLO 6
    {
      id: 'l6', title: 'I finali', desc: 'La tecnica per trasformare il vantaggio in vittoria',
      lessons: [
        {
          id: 'pedone-re', title: 'Re e pedone: quadrato e opposizione',
          desc: 'I finali di pedoni, base di tutti i finali.',
          steps: [
            { t: 'info', fen: B('Kh1 Pb4', 'Kg6', 'b'), marks: area('b4', 'f8'), text: 'La **regola del quadrato**: disegna un quadrato dal pedone fino alla traversa di promozione. Se il re avversario (con il tratto) può entrare nel quadrato, ferma il pedone; altrimenti il pedone promuove. Qui il re nero in g6 può entrare in f6 o f7: ce la fa.' },
            { t: 'quiz', fen: B('Kh1 Pb4', 'Kh5', 'b'), text: 'Muove il Nero. Il re in h5 riesce a fermare il pedone b4?', options: ['No, è fuori dal quadrato', 'Sì, facilmente'], answer: 0, explain: 'Il quadrato va da b4 a f8: il re in h5 non può entrarci con una mossa (arriverebbe al massimo in g4, g5 o g6).' },
            { t: 'info', fen: B('Ke4 Pe3', 'Ke6', 'w'), arrows: [['e4', 'e6', 'blue']], text: 'L\'**opposizione**: i re sono uno di fronte all\'altro con una casa in mezzo. Chi **non** deve muovere ha l\'opposizione: l\'altro re è costretto a cedere il passo. Nei finali di pedoni è spesso decisiva.' },
            { t: 'info', fen: B('Kd6 Pe5', 'Ke8'), text: 'Regola chiave: nei finali di re e pedone, il re va **davanti al pedone**, non dietro. Il re accompagna il pedone fino alla promozione.' },
            { t: 'play', fen: B('Kd6 Pe5', 'Ke8'), goal: 'promote', maxMoves: 12, text: 'Gioca tu contro la CPU: **porta il pedone a promozione** senza farti catturare la nuova donna. Suggerimento: prendi l\'opposizione con il re.' },
            { t: 'quiz', final: true, text: 'Nei finali di re e pedone, dove deve stare il re che vuole promuovere?', options: ['Davanti al pedone', 'Dietro al pedone', 'Lontano, per non disturbare'], answer: 0 },
            { t: 'quiz', final: true, text: 'Chi ha l\'opposizione?', options: ['Chi NON deve muovere, con i re uno di fronte all\'altro', 'Chi deve muovere', 'Chi ha più pedoni'], answer: 0 }
          ],
          notes: {
            points: ['{{Regola del quadrato}}: se il re entra nel quadrato del pedone, lo ferma.', '{{Opposizione}}: re di fronte con una casa in mezzo; ce l\'ha chi non deve muovere.', 'Il re che accompagna il pedone deve stare davanti a lui.', 'Il pedone di torre (a o h) è il più difficile da vincere: spesso è patta.', 'Attento allo {{stallo}} quando il re avversario è chiuso nell\'angolo.'],
            diagrams: [{ fen: B('Kh1 Pb4', 'Kg6', 'b'), marks: area('b4', 'f8'), caption: 'Il quadrato del pedone b4.' }, { fen: B('Ke4 Pe3', 'Ke6'), caption: 'Re in opposizione.' }]
          }
        },
        {
          id: 'finali-torre', title: 'Finali di torre: Lucena e Philidor',
          desc: 'Le due posizioni da sapere a memoria.',
          steps: [
            { t: 'info', text: 'I finali di torre sono i più frequenti. Due regole d\'oro: **la torre va dietro ai pedoni passati** (i tuoi o quelli avversari) e **il re deve essere attivo**.' },
            { t: 'move', fen: B('Kg2 Rd1 Pa5', 'Kg7 Rb8'), line: ['Ra1'], text: 'Metti la torre nel posto migliore per sostenere il pedone passato.', success: 'Dietro al pedone la torre lo spinge e diventa più forte a ogni passo.' },
            { t: 'info', fen: B('Kd8 Pd7 Re1', 'Kf7 Rc2'), text: 'La **posizione di Lucena** (vinta): il re bianco è davanti al pedone in settima, il re nero è tagliato fuori dalla torre. Il Bianco vince **costruendo il ponte**: 1) con uno scacco allontana ancora il re nero ([[Rf1+]]); 2) porta la torre in quarta traversa ([[Rf4]]); 3) esce con il re e, quando arrivano gli scacchi, li para mettendo la torre in mezzo.' },
            { t: 'demo', fen: B('Kd8 Pd7 Re1', 'Kf7 Rc2'), moves: ['Rf1+', 'Kg7', 'Rf4', 'Rc1', 'Ke7', 'Re1+', 'Kd6', 'Rd1+', 'Ke6', 'Re1+', 'Kd5', 'Rd1+', 'Rd4'], comments: ['Scacco: il re nero si allontana di un\'altra colonna.', '', 'La torre va in quarta traversa: sarà il ponte.', 'Il Nero aspetta.', 'Ora il re può uscire dalla casa di promozione.', 'Comincia la serie di scacchi.', 'Il re si avvicina alla sua torre.', '', '', '', '', '', 'Ecco il ponte: la torre para lo scacco e il pedone promuoverà.'], text: 'Guarda la tecnica del ponte. Premi Avanti.' },
            { t: 'info', fen: B('Kd5 Pe5 Ra7', 'Ke8 Rb6'), text: 'La **posizione di Philidor** (patta): il re nero sta sulla casa di promozione e la torre nera sulla **sesta traversa**, così il re bianco non può avanzare. Quando il pedone arriva in sesta, la torre nera va in fondo e dà scacco da dietro.' },
            { t: 'quiz', text: 'Nella difesa di Philidor, su quale traversa sta la torre del Nero (prima che il pedone avanzi)?', options: ['La sesta', 'L\'ottava', 'La seconda'], answer: 0 },
            { t: 'quiz', final: true, text: 'Nella posizione di Lucena, come si chiama la tecnica vincente?', options: ['Costruire il ponte', 'L\'opposizione a distanza', 'Il matto del corridoio'], answer: 0 },
            { t: 'quiz', final: true, text: 'Dove va messa la torre rispetto a un pedone passato?', options: ['Dietro al pedone', 'Davanti al pedone', 'Di fianco al re'], answer: 0 }
          ],
          notes: {
            points: ['La torre va dietro ai pedoni passati.', 'Il re deve essere attivo anche nei finali di torre.', '{{Lucena}} (vinta): re davanti al pedone in settima, re avversario tagliato. Si vince costruendo il ponte: scacco per allontanare il re, torre in quarta traversa, poi il re esce.', '{{Philidor}} (patta): re difensore sulla casa di promozione, torre in sesta traversa; quando il pedone avanza, scacchi da dietro.'],
            diagrams: [{ fen: B('Kd8 Pd7 Re1', 'Kf7 Rc2'), caption: 'Posizione di Lucena.' }, { fen: B('Kd5 Pe5 Ra7', 'Ke8 Rb6'), caption: 'Posizione di Philidor.' }]
          }
        },
        {
          id: 'finali-minori', title: 'Finali di pezzi leggeri e re attivo',
          desc: 'Alfieri, cavalli e il re che diventa un attaccante.',
          steps: [
            { t: 'info', fen: B('Kg1 Pa2 Pb2 Pf2 Pg2 Ph2', 'Kg8 Pa7 Pb7 Pf7 Pg7 Ph7'), arrows: [['g1', 'e3', 'blue']], text: 'Nel finale, con poche minacce di matto, il **re diventa un pezzo attivo**: deve andare verso il centro, sostenere i suoi pedoni e attaccare quelli avversari.' },
            { t: 'move', fen: B('Kg1 Pa2 Pb2 Pf2 Pg2 Ph2', 'Kg8 Pa7 Pb7 Pf7 Pg7 Ph7'), line: ['Kf1'], text: 'Le donne e i pezzi sono stati cambiati. Avvicina il re al centro.', success: 'Il re si avvia verso il centro: in finale vale quasi quanto una torre.' },
            { t: 'info', fen: B('Kg1 Bd3 Ph4', 'Kh8'), text: '**Alfiere di colore sbagliato**: con un pedone di torre e un alfiere che non controlla la casa di promozione (qui h8 è scura, l\'alfiere è campochiaro), se il re avversario arriva nell\'angolo la partita è **patta**.' },
            { t: 'quiz', text: 'Alfiere e pedone h contro re solo: quando è patta?', options: ['Se l\'alfiere non controlla la casa di promozione e il re avversario la raggiunge', 'Sempre', 'Mai'], answer: 0 },
            { t: 'info', fen: B('Kg1 Nd4 Pa2 Pb2 Pf2 Pg2', 'Kg8 Bc8 Pa7 Pb7 Pf7 Pg7'), text: '**Alfiere o cavallo?** Con pedoni su entrambi i lati e posizione aperta, di solito è meglio l\'alfiere, che si sposta velocemente. Con pedoni su un solo lato e posizione chiusa, il cavallo può essere ottimo.' },
            { t: 'quiz', final: true, text: 'In una posizione aperta con pedoni su entrambi i lati, chi è di solito più forte?', options: ['L\'alfiere', 'Il cavallo', 'Sono sempre uguali'], answer: 0 },
            { t: 'quiz', final: true, text: 'Cosa deve fare il re nel finale?', options: ['Diventare attivo e andare verso il centro', 'Restare nascosto nell\'angolo', 'Muoversi il meno possibile'], answer: 0 }
          ],
          notes: {
            points: ['Nel finale il re va al centro: è un pezzo d\'attacco.', 'Alfiere di colore sbagliato + pedone di torre: patta se il re avversario arriva nell\'angolo.', 'Posizioni aperte, pedoni sui due lati: meglio l\'alfiere.', 'Posizioni chiuse, pedoni su un lato: il cavallo può valere di più.', 'Nei finali conta ogni {{tempo}}: calcola con precisione.'],
            diagrams: [{ fen: B('Kg1 Bd3 Ph4', 'Kh8'), caption: 'Alfiere di colore sbagliato: patta.' }]
          }
        }
      ]
    },

    // =================================================================== LIVELLO 7
    {
      id: 'l7', title: 'Partite celebri', desc: 'Impara dai capolavori dei grandi maestri',
      lessons: [
        {
          id: 'opera', title: 'Morphy: la Partita dell\'Opera (1858)',
          desc: 'Paul Morphy contro il Duca di Brunswick e il Conte Isouard, Parigi 1858.',
          steps: [
            { t: 'info', fen: START, text: 'Parigi, 1858: durante un\'opera, il genio americano **Paul Morphy** gioca contro due nobili che si consultano tra loro. È la partita più famosa per imparare il valore dello **sviluppo rapido**.' },
            {
              t: 'demo', fen: START,
              moves: ['e4', 'e5', 'Nf3', 'd6', 'd4', 'Bg4', 'dxe5', 'Bxf3', 'Qxf3', 'dxe5', 'Bc4', 'Nf6', 'Qb3', 'Qe7', 'Nc3', 'c6', 'Bg5', 'b5', 'Nxb5', 'cxb5', 'Bxb5+', 'Nbd7', 'O-O-O', 'Rd8', 'Rxd7', 'Rxd7', 'Rd1', 'Qe6', 'Bxd7+', 'Nxd7'],
              comments: ['', '', '', 'La Difesa Philidor, un po\' passiva.', '', 'Inchioda il cavallo.', '', 'Il Nero cede la coppia degli alfieri.', 'La donna bianca si sviluppa con minaccia.', '', 'Minaccia [[Qb3]] con doppio attacco a f7 e b7.', '', 'Doppio attacco su f7 e b7.', 'Difende f7, ma la donna blocca l\'alfiere f8.', 'Morphy preferisce sviluppare invece di prendere b7.', '', 'Inchioda il cavallo f6: tutti i pezzi bianchi sono in gioco.', 'Il Nero cerca di liberarsi.', 'Sacrificio! Morphy apre le linee verso il re.', '', 'Inchiodatura del cavallo d7.', '', 'Arrocco lungo: la torre entra subito sulla colonna d.', '', 'Altro sacrificio, di qualità.', '', 'La seconda torre raddoppia la pressione su d7.', '', '', ''],
              text: 'Segui la partita mossa per mossa. Premi Avanti.'
            },
            { t: 'move', final: true, fen: A('e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7'), line: ['Qb8+', 'Nxb8', 'Rd8#'], text: 'Siamo alla posizione finale. Trova il colpo di Morphy: matto in due mosse!', hint: 'Sacrifica la donna per deviare il cavallo.', success: 'Il celebre finale: [[Qb8+]] [[Nxb8]] [[Rd8#]]. Sviluppo e attacco valgono più del materiale!' },
            { t: 'quiz', final: true, text: 'Qual è la lezione principale di questa partita?', options: ['Lo sviluppo rapido e l\'attacco valgono più del materiale', 'Bisogna sempre catturare tutti i pedoni offerti', 'La donna deve restare a casa'], answer: 0 }
          ],
          notes: {
            points: ['Morphy sviluppa ogni pezzo con una minaccia, guadagnando {{tempo}}.', 'Il Nero perde tempo e lascia il re al centro.', 'Con il re avversario al centro, i sacrifici aprono le linee.', 'Finale: [[Qb8+]] [[Nxb8]] [[Rd8#]], deviazione e matto.'],
            diagrams: [{ fen: A('e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#'), caption: 'La posizione di matto finale.' }]
          }
        },
        {
          id: 'immortale', title: 'Anderssen: l\'Immortale (1851)',
          desc: 'Adolf Anderssen contro Lionel Kieseritzky, Londra 1851.',
          steps: [
            { t: 'info', fen: START, text: 'Londra, 1851. **Adolf Anderssen** sacrifica un alfiere, due torri e la donna per dare matto con i tre pezzi minori rimasti. Per questo la partita è chiamata **l\'Immortale**.' },
            {
              t: 'demo', fen: START,
              moves: ['e4', 'e5', 'f4', 'exf4', 'Bc4', 'Qh4+', 'Kf1', 'b5', 'Bxb5', 'Nf6', 'Nf3', 'Qh6', 'd3', 'Nh5', 'Nh4', 'Qg5', 'Nf5', 'c6', 'g4', 'Nf6', 'Rg1', 'cxb5', 'h4', 'Qg6', 'h5', 'Qg5', 'Qf3', 'Ng8', 'Bxf4', 'Qf6', 'Nc3', 'Bc5', 'Nd5', 'Qxb2', 'Bd6', 'Bxg1', 'e5', 'Qxa1+', 'Ke2', 'Na6', 'Nxg7+', 'Kd8'],
              comments: ['', '', 'Il **Gambetto di Re**, l\'apertura romantica per eccellenza.', '', '', 'Il re bianco perde l\'arrocco.', '', 'Un contro-gambetto.', '', '', '', '', '', '', '', '', 'Il cavallo in f5 è fortissimo.', '', '', '', 'Anderssen offre l\'alfiere b5: conta lo sviluppo.', '', '', '', '', '', '', 'Il Nero ritira il cavallo: i suoi pezzi sono a casa.', '', '', '', '', 'Il cavallo raggiunge d5.', 'Il Nero mangia tutto…', 'Anderssen offre anche le torri!', '', 'Il pedone chiude la diagonale della donna nera.', '', '', '', '', ''],
              text: 'Segui l\'Immortale. Premi Avanti.'
            },
            { t: 'move', final: true, fen: A('e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8'), line: ['Qf6+', 'Nxf6', 'Be7#'], text: 'Anderssen ha solo pezzi minori e la donna. Trova il matto in due mosse!', hint: 'Sacrifica anche la donna.', success: '[[Qf6+]] [[Nxf6]] [[Be7#]]: tre pezzi minori danno matto. Immortale!' },
            { t: 'quiz', final: true, text: 'Cosa ci insegna l\'Immortale?', options: ['L\'attività dei pezzi può valere più di molto materiale', 'Le torri non servono a niente', 'Bisogna sempre accettare i sacrifici'], answer: 0 }
          ],
          notes: {
            points: ['Gambetto di Re: [[e4]] [[e5]] [[f4]], gioco aperto e rischioso.', 'Il Nero cattura molto materiale ma non sviluppa i pezzi.', 'Anderssen sacrifica alfiere, torri e donna per un attacco decisivo.', 'Finale: [[Qf6+]] [[Nxf6]] [[Be7#]].'],
            diagrams: [{ fen: A('e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#'), caption: 'Il matto finale dell\'Immortale.' }]
          }
        },
        {
          id: 'sempreverde', title: 'Anderssen: la Sempreverde (1852)',
          desc: 'Adolf Anderssen contro Jean Dufresne, Berlino 1852.',
          steps: [
            { t: 'info', fen: START, text: 'Berlino, 1852. Un anno dopo l\'Immortale, Anderssen gioca un\'altra combinazione indimenticabile, chiamata la **Sempreverde**. Comincia con il Gambetto Evans, una variante della Partita Italiana.' },
            {
              t: 'demo', fen: START,
              moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4', 'exd4', 'O-O', 'd3', 'Qb3', 'Qf6', 'e5', 'Qg6', 'Re1', 'Nge7', 'Ba3', 'b5', 'Qxb5', 'Rb8', 'Qa4', 'Bb6', 'Nbd2', 'Bb7', 'Ne4', 'Qf5', 'Bxd3', 'Qh5', 'Nf6+', 'gxf6', 'exf6', 'Rg8', 'Rad1', 'Qxf3', 'Rxe7+', 'Nxe7'],
              comments: ['', '', '', '', '', '', 'Il **Gambetto Evans**: un pedone per lo sviluppo.', '', 'Guadagna un tempo attaccando l\'alfiere.', '', 'Il Bianco occupa il centro.', '', 'Altro pedone sacrificato per lo sviluppo.', '', 'Attacca f7.', '', '', '', '', '', 'L\'alfiere impedisce al re nero di arroccare.', '', '', '', '', '', '', '', '', '', '', '', 'Sacrificio: apre la colonna e.', '', '', '', 'Una mossa tranquilla con una minaccia nascosta.', 'Il Nero prende il cavallo e minaccia matto in g2.', 'Il Bianco dà il via alla combinazione.', ''],
              text: 'Segui la Sempreverde. Premi Avanti.'
            },
            { t: 'move', final: true, fen: A('e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3 Rxe7+ Nxe7'), line: ['Qxd7+', 'Kxd7', 'Bf5+', 'Ke8', 'Bd7+', 'Kf8', 'Bxe7#'], text: 'Trova il matto in quattro mosse che ha reso famosa questa partita!', hint: 'Comincia sacrificando la donna in d7.', success: 'Sacrificio di donna e scacco doppio: [[Qxd7+]] [[Kxd7]] [[Bf5+]] [[Ke8]] [[Bd7+]] [[Kf8]] [[Bxe7#]].' },
            { t: 'quiz', final: true, text: 'Che cos\'è il Gambetto Evans?', options: ['Una variante della Partita Italiana in cui il Bianco sacrifica il pedone b4', 'Una difesa contro 1.d4', 'Un tipo di matto'], answer: 0 }
          ],
          notes: {
            points: ['Gambetto Evans: [[e4]] [[e5]] [[Nf3]] [[Nc6]] [[Bc4]] [[Bc5]] [[b4]].', 'Il Bianco sacrifica pedoni per sviluppo e iniziativa.', 'Mossa chiave: [[Rad1]], tranquilla ma con una minaccia profonda.', 'Finale: sacrificio di donna e {{scacco doppio}} ([[Bf5+]]).'],
            diagrams: [{ fen: A('e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3 Rxe7+ Nxe7'), caption: 'Il Bianco ha un matto in quattro.' }]
          }
        },
        {
          id: 'reti', title: 'Réti contro Tartakower (1910)',
          desc: 'Richard Réti contro Savielly Tartakower, Vienna 1910.',
          steps: [
            { t: 'info', fen: START, text: 'Vienna, 1910. Una partita brevissima che ogni giocatore di Caro-Kann dovrebbe conoscere: **Richard Réti** punisce in 11 mosse un piccolo errore di sviluppo.' },
            {
              t: 'demo', fen: START,
              moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Nf6', 'Qd3', 'e5', 'dxe5', 'Qa5+', 'Bd2', 'Qxe5', 'O-O-O', 'Nxe4'],
              comments: ['', 'Difesa Caro-Kann.', '', '', '', '', '', '', 'Una mossa insolita che prepara l\'arrocco lungo.', 'Il Nero vuole aprire il gioco…', '', 'Scacco con attacco al pedone e5.', '', '', 'Il Bianco arrocca lungo e offre il cavallo.', 'Il Nero cattura, ma lascia aperta la colonna d.'],
              text: 'Segui la partita. Premi Avanti.'
            },
            { t: 'move', final: true, fen: A('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4'), line: ['Qd8+', 'Kxd8', 'Bg5+', 'Kc7', 'Bd8#'], text: 'Réti ha un matto in tre mosse. Trovalo!', hint: 'Sacrifica la donna in d8: poi uno scacco doppio.', success: '[[Qd8+]] [[Kxd8]] [[Bg5+]] (scacco doppio) [[Kc7]] [[Bd8#]]. Che finale!' },
            { t: 'quiz', final: true, text: 'Che tattica decide la partita dopo il sacrificio di donna?', options: ['Uno scacco doppio', 'Una forchetta di pedone', 'Un\'infilata'], answer: 0 }
          ],
          notes: {
            points: ['Il Nero apre il centro con il re ancora in e8.', 'Con arrocco lungo la torre bianca va subito sulla colonna d aperta.', 'Finale: [[Qd8+]] [[Kxd8]] [[Bg5+]] (scacco doppio di alfiere e torre) [[Kc7]] [[Bd8#]].', 'Lezione: non aprire il centro se il tuo re non è al sicuro.'],
            diagrams: [{ fen: A('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4 Qd8+ Kxd8 Bg5+ Kc7 Bd8#'), caption: 'Il matto finale di Réti.' }]
          }
        }
      ]
    }
  ];
  window.LessonHelpers = { B, A, area, marks };
})();
