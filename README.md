# Scacchi Maestro

Gioco di scacchi 2D in italiano per PC e telefono, ispirato nello stile a chess.com ma con grafica propria.
Funziona **completamente offline**, senza account e senza servizi a pagamento.

## Cosa contiene

- **Gioca contro la CPU**: 20 livelli di difficoltà. I livelli 1-8 usano un motore integrato che sbaglia "da umano" (ideale per imparare), i livelli 9-20 usano **Stockfish 11**, da circa 1250 Elo fino alla piena forza (ben oltre i 2800). Scelta del colore, cadenze con orologio (bullet, blitz, rapid, classica), annulla mossa, suggerimento, patta, abbandono, rivincita.
- **Analisi post-partita con Stockfish**: ogni mossa viene classificata (Brillante, Ottima, Buona, Teoria, Imprecisione, Errore, Svista), con precisione in %, grafico della valutazione e mossa migliore indicata con una freccia.
- **Riconoscimento delle aperture** (oltre 40 linee con nomi italiani) e libro di aperture usato dalla CPU.
- **Scuola di scacchi**: 27 lezioni interattive in 7 livelli (basi, matti elementari, aperture, tattica, strategia, finali, partite celebri). Ogni lezione ha spiegazioni, posizioni dimostrative, esercizi con verifica automatica e una verifica finale. Le lezioni si sbloccano una dopo l'altra.
- **Puzzle**: 32 esercizi di tattica divisi per difficoltà e tema, con suggerimenti, soluzione e serie di risoluzioni.
- **Elo stimato**: si aggiorna con le partite contro la CPU, i puzzle e le lezioni.
- **Appunti**: riassunto di ogni lezione con diagrammi, ricerca per parola, segnalibri, note personali ed esportazione in PDF. Glossario con oltre 50 termini.
- **Maestro virtuale (Maestro Ettore)**: parla in italiano con la sintesi vocale del dispositivo, spiega ogni passaggio delle lezioni e ogni mossa delle partite, e risponde alle domande predefinite: *Perché questa mossa?*, *Qual era la mossa migliore?*, *Cosa minaccia l'avversario?*, *Qual è il piano adesso?*, *Chi sta meglio e perché?*, *Ripeti la spiegazione*.
- **Impostazioni**: tema chiaro/scuro, 5 scacchiere, 3 set di pezzi, coordinate, mosse possibili, barra di valutazione, notazione italiana o internazionale, voce (scelta e velocità), suoni, commenti del Maestro, velocità dell'analisi, sblocco delle lezioni, backup e azzeramento dei progressi.
- Importazione ed esportazione di partite in **PGN** e posizioni in **FEN**.

## Avviarlo sul PC

**Modo più semplice:** estrai lo zip e fai doppio clic su `index.html`. Si apre nel browser (Chrome, Edge o Firefox) e funziona subito.

Per installarlo come app (con icona e funzionamento offline garantito) serve aprirlo da un indirizzo `http://`. Con Python installato:

```
cd cartella-del-progetto
python -m http.server 8000
```

poi apri `http://localhost:8000` in Chrome o Edge e clicca sull'icona "Installa" nella barra degli indirizzi.

## Installarlo sul telefono

Il telefono non può aprire i file dello zip come app: va pubblicato online (gratis, vedi sotto). Poi:

- **Android (Chrome)**: apri il link, menu ⋮ → **Installa app** (o "Aggiungi a schermata Home").
- **iPhone (Safari)**: apri il link, tasto Condividi → **Aggiungi alla schermata Home**.

Dopo la prima apertura l'app resta nel telefono e funziona anche senza internet.

## Pubblicarlo gratis online

**Netlify (il più veloce):**
1. Vai su https://app.netlify.com/drop
2. Trascina la cartella del progetto nella pagina.
3. Ottieni subito un indirizzo `https://...netlify.app` da aprire sul telefono.

**GitHub Pages:**
1. Crea un repository su GitHub e carica tutti i file del progetto.
2. Settings → Pages → Branch `main`, cartella `/ (root)` → Save.
3. Dopo un minuto l'app è su `https://tuonome.github.io/nome-repository/`.

## Creare l'eseguibile Windows (.exe)

Serve [Node.js](https://nodejs.org) (versione LTS). Nella cartella del progetto:

```
npm install
npm start        # prova l'app desktop
npm run dist     # crea l'installer e la versione portatile in "dist"
```

Nella cartella `dist` troverai `Scacchi Maestro Setup 1.0.0.exe` (installer) e la versione portatile.

## La voce del Maestro

La voce usa la sintesi vocale del sistema, quindi la qualità dipende dal dispositivo:
- **Windows**: Impostazioni → Ora e lingua → Voce → aggiungi una voce italiana (ad esempio "Elsa" o "Isabella"). Edge ha anche voci "naturali" di qualità migliore.
- **Android/iPhone**: le voci italiane sono di solito già presenti.

Nelle Impostazioni dell'app puoi scegliere la voce, la velocità e disattivarla.

## Note tecniche

- Tecnologie: HTML, CSS e JavaScript puro, senza librerie esterne e senza bisogno di compilazione.
- Il motore integrato (`js/core.js`): generazione delle mosse verificata con i test standard *perft*, ricerca alpha-beta con approfondimento iterativo, tabella delle trasposizioni, mossa nulla, riduzioni e ricerca quiescente. Gira in un Web Worker per non bloccare l'interfaccia.
- **Stockfish 11** (build WebAssembly di [nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js), ramo `Stockfish11`) è incluso in `js/stockfish/`: il codice e il file .wasm sono salvati come stringhe JavaScript, così il motore si avvia anche aprendo `index.html` con un doppio clic. Se il dispositivo non supporta WebAssembly si usa la versione asm.js; se anche questa non parte, l'app usa il motore integrato. Nelle Impostazioni puoi scegliere il motore e vedere lo stato di Stockfish.
- Le valutazioni Elo dei livelli sono **stime indicative**.
- Il motore integrato (`js/core.js`) resta per i livelli 1-8, per i test e come riserva.
- I salvataggi (progressi, partite, note, impostazioni) sono nel browser (`localStorage`). Usa **Impostazioni → Backup dei dati** per esportarli o spostarli su un altro dispositivo.
- Test: `node tools/test-core.js` (regole e motore) e `node tools/validate.js` (controllo con il motore di tutte le lezioni e i puzzle).

## Struttura dei file

```
index.html            pagina principale
css/style.css         grafica
js/core.js            regole, notazione, valutazione e ricerca
js/engine.js          gestione dei motori (Stockfish e integrato) e livelli
js/stockfish/         Stockfish 11 (sf-engine.js, sf-wasm.js, sf-asm.js) e licenza GPL
js/openings.js        nomi delle aperture e libro di aperture
js/tutor.js           Maestro virtuale: voce, spiegazioni, glossario
js/board.js           scacchiera interattiva
js/play.js            partita contro la CPU e analisi
js/school.js          scuola, puzzle, appunti, impostazioni
js/data-lessons.js    contenuto delle lezioni
js/data-puzzles.js    puzzle
sw.js, manifest.webmanifest   funzionamento offline e installazione
electron/main.js      versione desktop
tools/                test automatici
```

## Licenze

- **Stockfish** è software libero con licenza GNU GPL v3 (testo in `js/stockfish/LICENSE-Stockfish-GPL3.txt`). Codice sorgente: https://github.com/official-stockfish/Stockfish e, per la versione JavaScript usata qui, https://github.com/nmrugg/stockfish.js (ramo Stockfish11). Per rigenerare i file in `js/stockfish/` metti `stockfish.js`, `stockfish.wasm` e `stockfish.asm.js` in `tools/stockfish-src/` ed esegui `node tools/build-stockfish.js`.
- I pezzi sono basati sul set "Cburnett" di Colin M.L. Burnett (CC BY-SA 3.0 / GPL).
- Il resto del codice è distribuito con licenza GPL-3.0-or-later, compatibile con Stockfish.
