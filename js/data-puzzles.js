/*
 * Puzzle di tattica. line = mosse alternate (giocatore, risposta, giocatore…).
 * Alternative accettate separate da "|". level: 1 facile, 2 medio, 3 difficile. r = valore Elo del puzzle.
 */
(function () {
  'use strict';
  const { B, A } = window.LessonHelpers;
  const P = (id, fen, line, themes, level, r, explain, pre) => ({ id, fen, line, themes, level, r, explain, pre });

  window.PUZZLES = [
    // ------------------------------------------------ facili
    P('p01', B('Kg1 Re1 Pf2 Pg2 Ph2', 'Kg8 Qa6 Pf7 Pg7 Ph7'), ['Re8#'], ['mate1', 'backrank'], 1, 600, 'La torre in e8 dà il matto del corridoio: il re nero è chiuso dai suoi pedoni.'),
    P('p02', B('Ke1 Qh5 Bc4 Pe4', 'Ke8 Qd8 Bf8 Nc6 Pd7 Pe5 Pf7 Pg7 Ph7'), ['Qxf7#'], ['mate1'], 1, 620, 'Il matto del barbiere: f7 è difesa solo dal re e la donna è protetta dall\'alfiere.'),
    P('p03', B('Kb1 Ng5', 'Kh8 Rg8 Pg7 Ph7'), ['Nf7#'], ['mate1'], 1, 650, 'Matto affogato: il re nero non ha case libere.'),
    P('p04', B('Kg6 Qd1', 'Kh8'), ['Qd8#'], ['mate1', 'endgame'], 1, 640, 'La donna controlla l\'ottava traversa e il re bianco toglie le case della settima.'),
    P('p05', B('Kg1 Rb1 Ra7', 'Kh8'), ['Rb8#'], ['mate1'], 1, 600, 'Le torri a "scaletta": una controlla la settima, l\'altra dà matto in ottava.'),
    P('p06', B('Kg1 Pf2 Pg2 Ph2 Qa3', 'Kg8 Rd8 Pf7 Pg7 Ph7', 'b'), ['Rd1#'], ['mate1', 'backrank'], 1, 680, 'Questa volta è il Nero a dare il matto del corridoio.'),
    P('p07', B('Kg1 Qg4 Nf5 Pf2 Pg2 Ph2', 'Kg8 Rf8 Pf7 Pg7 Ph7'), ['Qxg7#'], ['mate1'], 1, 720, 'La donna cattura in g7 protetta dal cavallo in f5.'),
    P('p08', B('Kb6 Pc7', 'Ka8'), ['c8=Q#|c8=R#'], ['mate1', 'promotion'], 1, 700, 'Il pedone promuove dando matto: il re bianco controlla a7 e b7.'),
    P('p09', B('Kg1 Qh6 Ng5 Pf2 Pg2 Ph2', 'Kg8 Rf8 Pf7 Pg6'), ['Qh7#'], ['mate1'], 1, 750, 'La donna in h7 è protetta dal cavallo: il re non ha scampo.'),
    P('p10', B('Kh1 Ra2 Pg2 Ph2', 'Kg8 Qb5 Pf7 Pg7 Ph7', 'b'), ['Qf1#'], ['mate1', 'backrank'], 1, 700, 'La donna nera arriva in f1: il re bianco è chiuso dai suoi pedoni.'),
    P('p11', B('Kg1 Nc3 Pf2 Pg2 Ph2', 'Kg8 Re4 Bb4 Pf7 Pg7 Ph7'), ['Nxe4'], ['hanging'], 1, 650, 'La torre in e4 non è difesa da nessuno: un regalo da accettare!'),
    P('p12', B('Kg1 Be2 Pd4 Pc4 Pg2 Ph2', 'Kg8 Nc6 Be6 Pg7 Ph7'), ['d5'], ['fork'], 1, 800, 'Il pedone attacca cavallo e alfiere, ed è protetto dal pedone c4.'),
    // ------------------------------------------------ medi
    P('p13', B('Kg1 Rd1 Rd2 Pf2 Pg2 Ph2', 'Kg8 Rc8 Pf7 Pg7 Ph7'), ['Rd8+', 'Rxd8', 'Rxd8#'], ['mate2', 'backrank'], 2, 1000, 'Le torri raddoppiate: la prima si sacrifica, la seconda dà matto.'),
    P('p14', B('Kg1 Qh5 Ne7 Rd3', 'Kh8 Rf8 Pg7 Ph7'), ['Qxh7+', 'Kxh7', 'Rh3#'], ['mate2', 'sacrifice'], 2, 1300, 'Il matto di Anastasia: il cavallo in e7 toglie g8 e g6, la torre dà matto sulla colonna h.'),
    P('p15', B('Kg1 Qd5 Rd1 Pf2 Pg2 Ph2', 'Kg8 Rd8 Qb6 Pf7 Pg7 Ph7'), ['Qxd8+', 'Qxd8', 'Rxd8#'], ['mate2', 'backrank', 'deflection'], 2, 1150, 'La donna nera deve riprendere in d8 e lascia l\'ultima traversa alla torre bianca.'),
    P('p16', B('Kg1 Rc1 Pb7 Pf2 Pg2 Ph2', 'Kg8 Rb8 Pf7 Pg7 Ph7'), ['Rc8+', 'Rxc8', 'bxc8=Q#'], ['mate2', 'promotion', 'deflection'], 2, 1250, 'La torre devia il difensore e il pedone promuove con matto.'),
    P('p17', B('Kg1 Qf3 Bf4 Bd3 Pf2 Pg2 Ph2', 'Kc8 Rd8 Nd7 Pa7 Pb7 Pc6 Pf7 Pg7 Ph7'), ['Qxc6+', 'bxc6', 'Ba6#'], ['mate2', 'sacrifice'], 3, 1450, 'Il matto di Boden: due alfieri incrociati sul re arroccato lungo.'),
    P('p18', B('Kg1 Qh5 Bd3 Pf2 Pg2 Ph2', 'Kg8 Re8 Pe7 Pf7 Pg7 Ph7'), ['Qxh7+', 'Kf8', 'Qh8#'], ['mate2'], 2, 1100, 'La donna entra in h7 protetta dall\'alfiere e poi dà matto in h8.'),
    P('p19', B('Kg1 Nd5 Pf2 Pg2 Ph2', 'Kg8 Qh5 Pf7 Ph7 Pa7'), ['Nf6+', 'Kg7', 'Nxh5+'], ['fork'], 2, 1050, 'Forchetta di cavallo su re e donna.'),
    P('p20', B('Kg1 Qd1 Pf2 Pg2 Ph2', 'Kg8 Ra8 Pg7 Ph7'), ['Qd5+', 'Kh8', 'Qxa8+'], ['fork'], 2, 950, 'La donna dà scacco e attacca la torre: doppio attacco.'),
    P('p21', B('Kg1 Nd4 Pf2 Pg2 Ph2', 'Ke7 Qa5 Pf7 Pg7 Ph7'), ['Nc6+', 'Kd6', 'Nxa5'], ['fork'], 2, 1000, 'Il cavallo in c6 attacca re e donna insieme.'),
    P('p22', B('Kg1 Qd1 Re1 Pf2 Pg2 Ph2', 'Kg8 Re7 Re8 Pf7 Pg7 Ph7', 'b'), ['Rxe1+', 'Qxe1', 'Rxe1#'], ['mate2', 'backrank'], 2, 1000, 'Le torri nere raddoppiate sulla colonna e: dopo il cambio, la seconda torre dà il matto del corridoio.'),
    P('p23', B('Kg1 Qc3 Pf2 Pg2 Ph2', 'Kg8 Nd4 Pf7 Pg7 Ph7', 'b'), ['Ne2+', 'Kf1', 'Nxc3'], ['fork'], 2, 1000, 'Il cavallo nero fa forchetta su re e donna.'),
    P('p24', B('Kg1 Bc1 Nd1 Pf2 Pg2 Ph2', 'Kh8 Qf6 Pf7 Ph7 Pa7'), ['Bb2', 'Qxb2', 'Nxb2'], ['pin'], 2, 1150, 'L\'alfiere inchioda la donna al re: il Nero deve cederla per un alfiere.'),
    P('p25', B('Kg1 Bf1', 'Ke6 Qf7'), ['Bc4+', 'Kd6', 'Bxf7'], ['skewer'], 2, 1100, 'Infilata: l\'alfiere dà scacco al re e cattura la donna dietro di lui.'),
    P('p26', B('Kg1 Ra1 Pg2', 'Ke7 Qh7'), ['Ra7+', 'Ke6', 'Rxh7'], ['skewer'], 2, 1050, 'Infilata sulla settima traversa.'),
    P('p27', B('Kg1 Re1 Be4 Pf2 Pg2', 'Ke8 Qa4 Pa7'), ['Bc6+', 'Kf8', 'Bxa4'], ['discovered', 'double'], 3, 1300, 'L\'alfiere dà scacco e scopre anche lo scacco della torre: è uno scacco doppio, il re deve muoversi e l\'alfiere cattura la donna.'),
    // ------------------------------------------------ difficili
    P('p28', B('Kg1 Qh4 Bd3 Bg5 Pf2 Pg2 Ph2', 'Kg8 Rf8 Nf6 Pf7 Pg7 Ph7 Pa7'), ['Bxf6', 'gxf6', 'Qxh7#'], ['defender', 'mate2'], 2, 1350, 'Elimini il cavallo che difende h7 e la donna dà matto.'),
    P('p29', A('e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6'), ['Nxe5', 'Bxd1', 'Bxf7+', 'Ke7', 'Nd5#'], ['mate3', 'sacrifice'], 3, 1500, 'Il matto di Légal: si lascia la donna per dare matto con i pezzi minori.'),
    P('p30', B('Kg1 Qd5 Ng5 Pg2 Ph2', 'Kh8 Re8 Pg7 Ph7'), ['Nf7+', 'Kg8', 'Nh6+', 'Kh8', 'Qg8+', 'Rxg8', 'Nf7#'], ['mate3', 'sacrifice', 'double'], 3, 1750, 'Il "matto di Philidor": scacco doppio, sacrificio di donna e matto affogato.'),
    P('p31', B('Kg1 Pa5 Pb5 Pc5', 'Kg8 Pa7 Pb7 Pc7'), ['b6', 'axb6', 'c6', 'bxc6', 'a6'], ['endgame', 'sacrifice', 'promotion'], 3, 1650, 'Lo sfondamento: due pedoni si sacrificano e il terzo va a promozione.'),
    P('p32', A('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4'), ['Qd8+', 'Kxd8', 'Bg5+', 'Kc7', 'Bd8#'], ['mate3', 'sacrifice', 'double'], 3, 1600, 'La combinazione di Réti contro Tartakower (1910): sacrificio di donna e scacco doppio.')
  ];
})();
