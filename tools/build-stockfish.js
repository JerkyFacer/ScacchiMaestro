// Prepara Stockfish 11 (build emscripten di nmrugg/stockfish.js, ramo Stockfish11) per l'uso nell'app.
// Il codice e il file .wasm vengono salvati come stringhe JavaScript: così il motore si avvia
// anche aprendo index.html con un doppio clic (file://), dove fetch() e i worker da file non funzionano.
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, 'stockfish-src');
const out = path.join(__dirname, '..', 'js', 'stockfish');
fs.mkdirSync(out, { recursive: true });

const HOOK_FROM = 'var Module={wasmBinaryFile:WasmPath}';
const HOOK_TO = 'var Module={wasmBinaryFile:WasmPath,wasmBinary:(typeof self!=="undefined"&&self.__SF_BIN__)||undefined}';

let js = fs.readFileSync(path.join(src, 'stockfish.js'), 'utf8');
if (js.split(HOOK_FROM).length !== 2) throw new Error('punto di aggancio non trovato in stockfish.js');
js = js.replace(HOOK_FROM, HOOK_TO);
fs.writeFileSync(path.join(out, 'sf-engine.js'), '/* Stockfish 11 (GPL v3) - https://github.com/nmrugg/stockfish.js */\nwindow.SF_JS=' + JSON.stringify(js) + ';\n');

const wasm = fs.readFileSync(path.join(src, 'stockfish.wasm'));
fs.writeFileSync(path.join(out, 'sf-wasm.js'), '/* Stockfish 11 WebAssembly (GPL v3) */\nwindow.SF_WASM_B64="' + wasm.toString('base64') + '";\n');

const asm = fs.readFileSync(path.join(src, 'stockfish.asm.js'), 'utf8');
fs.writeFileSync(path.join(out, 'sf-asm.js'), '/* Stockfish 11 asm.js (GPL v3) - https://github.com/nmrugg/stockfish.js */\nwindow.SF_ASM=' + JSON.stringify(asm) + ';\n');

for (const f of fs.readdirSync(out)) console.log(f, (fs.statSync(path.join(out, f)).size / 1048576).toFixed(2) + ' MB');
