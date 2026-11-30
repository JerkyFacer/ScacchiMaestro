/*
 * Pezzi degli scacchi in SVG (viewBox 45x45).
 * Disegno basato sul set "Cburnett" di Colin M.L. Burnett (licenza CC BY-SA 3.0 / GPL).
 * I temi cambiano solo i colori di riempimento e del contorno.
 */
(function () {
  'use strict';
  const THEMES = {
    classico: { w: ['#ffffff', '#000000', '#000000'], b: ['#000000', '#000000', '#ffffff'] },
    avorio: { w: ['#f7ecd2', '#3b2a1a', '#3b2a1a'], b: ['#4a3426', '#1d130c', '#e9d9b8'] },
    moderno: { w: ['#f3f6fa', '#1f2a37', '#1f2a37'], b: ['#2b3a55', '#0d1424', '#cfd8e8'] }
  };

  // fill = riempimento, st = contorno, dt = linee di dettaglio
  function body(type, fill, st, dt) {
    const base = 'stroke="' + st + '" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
    switch (type) {
      case 'P':
        return '<path ' + base + ' fill="' + fill + '" d="m 22.5,9 c -2.21,0 -4,1.79 -4,4 0,0.89 0.29,1.71 0.78,2.38 C 17.33,16.5 16,18.59 16,21 c 0,2.03 0.94,3.84 2.41,5.03 C 15.41,27.09 11,31.58 11,39.5 H 34 C 34,31.58 29.59,27.09 26.59,26.03 28.06,24.84 29,23.03 29,21 29,18.59 27.67,16.5 25.72,15.38 26.21,14.71 26.5,13.89 26.5,13 c 0,-2.21 -1.79,-4 -4,-4 z"/>';
      case 'R':
        return '<g ' + base + ' fill="' + fill + '">' +
          '<path stroke-linecap="butt" d="M 9,39 L 36,39 L 36,36 L 9,36 L 9,39 z"/>' +
          '<path stroke-linecap="butt" d="M 12,36 L 12,32 L 33,32 L 33,36 L 12,36 z"/>' +
          '<path stroke-linecap="butt" d="M 11,14 L 11,9 L 15,9 L 15,11 L 20,11 L 20,9 L 25,9 L 25,11 L 30,11 L 30,9 L 34,9 L 34,14"/>' +
          '<path d="M 34,14 L 31,17 L 14,17 L 11,14"/>' +
          '<path stroke-linecap="butt" stroke-linejoin="miter" d="M 31,17 L 31,29.5 L 14,29.5 L 14,17"/>' +
          '<path d="M 31,29.5 L 32.5,32 L 12.5,32 L 14,29.5"/>' +
          '<path fill="none" stroke="' + dt + '" stroke-linejoin="miter" d="M 11,14 L 34,14 M 14,17 L 31,17 M 14,29.5 L 31,29.5 M 12.5,32 L 32.5,32"/>' +
          '</g>';
      case 'N':
        return '<g ' + base + ' fill="none">' +
          '<path fill="' + fill + '" d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18"/>' +
          '<path fill="' + fill + '" d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10"/>' +
          '<path fill="' + dt + '" stroke="' + dt + '" d="M 9.5,25.5 A 0.5,0.5 0 1 1 8.5,25.5 A 0.5,0.5 0 1 1 9.5,25.5 z"/>' +
          '<path fill="' + dt + '" stroke="' + dt + '" transform="matrix(0.866,0.5,-0.5,0.866,9.693,-5.173)" d="M 15,15.5 A 0.5,1.5 0 1 1 14,15.5 A 0.5,1.5 0 1 1 15,15.5 z"/>' +
          (dt !== st ? '<path fill="' + dt + '" stroke="none" d="M 24.55,10.4 L 24.1,11.85 L 24.6,12 C 27.75,13 30.25,14.49 32.5,18.75 C 34.75,23.01 35.75,29.06 35.25,39 L 35.2,39.5 L 37.45,39.5 L 37.5,39 C 38,28.94 36.62,22.15 34.25,17.66 C 31.88,13.17 28.46,11.02 25.06,10.5 L 24.55,10.4 z"/>' : '') +
          '</g>';
      case 'B':
        return '<g ' + base + ' fill="none">' +
          '<g fill="' + fill + '" stroke-linecap="butt">' +
          '<path d="M 9,36 C 12.39,35.03 19.11,36.43 22.5,34 C 25.89,36.43 32.61,35.03 36,36 C 36,36 37.65,36.54 39,38 C 38.32,38.97 37.35,38.99 36,38.5 C 32.61,37.53 25.89,38.96 22.5,37.5 C 19.11,38.96 12.39,37.53 9,38.5 C 7.65,38.99 6.68,38.97 6,38 C 7.35,36.54 9,36 9,36 z"/>' +
          '<path d="M 15,32 C 17.5,34.5 27.5,34.5 30,32 C 30.5,30.5 30,30 30,30 C 30,27.5 27.5,26 27.5,26 C 33,24.5 33.5,14.5 22.5,10.5 C 11.5,14.5 12,24.5 17.5,26 C 17.5,26 15,27.5 15,30 C 15,30 14.5,30.5 15,32 z"/>' +
          '<path d="M 25,8 A 2.5,2.5 0 1 1 20,8 A 2.5,2.5 0 1 1 25,8 z"/>' +
          '</g>' +
          '<path stroke="' + dt + '" stroke-linejoin="miter" d="M 17.5,26 L 27.5,26 M 15,30 L 30,30 M 22.5,15.5 L 22.5,20.5 M 20,18 L 25,18"/>' +
          '</g>';
      case 'Q':
        return '<g ' + base + ' fill="' + fill + '">' +
          '<path d="M 9,26 C 17.5,24.5 30,24.5 36,26 L 38.5,13.5 L 31,25 L 30.7,10.9 L 25.5,24.5 L 22.5,10 L 19.5,24.5 L 14.3,10.9 L 14,25 L 6.5,13.5 L 9,26 z"/>' +
          '<path d="M 9,26 C 9,28 10.5,28 11.5,30 C 12.5,31.5 12.5,31 12,33.5 C 10.5,34.5 11,36 11,36 C 9.5,37.5 11,38.5 11,38.5 C 17.5,39.5 27.5,39.5 34,38.5 C 34,38.5 35.5,37.5 34,36 C 34,36 34.5,34.5 33,33.5 C 32.5,31 32.5,31.5 33.5,30 C 34.5,28 36,28 36,26 C 27.5,24.5 17.5,24.5 9,26 z"/>' +
          '<path fill="none" stroke="' + dt + '" d="M 11.5,30 C 15,29 30,29 33.5,30 M 12,33.5 C 18,32.5 27,32.5 33,33.5 M 11,38.5 C 17.5,37 27.5,37 34,38.5"/>' +
          '<circle cx="6" cy="12" r="2"/><circle cx="14" cy="9" r="2"/><circle cx="22.5" cy="8" r="2"/><circle cx="31" cy="9" r="2"/><circle cx="39" cy="12" r="2"/>' +
          '</g>';
      case 'K':
        return '<g ' + base + ' fill="none">' +
          '<path stroke-linejoin="miter" d="M 22.5,11.63 L 22.5,6 M 20,8 L 25,8"/>' +
          '<path fill="' + fill + '" stroke-linecap="butt" stroke-linejoin="miter" d="M 22.5,25 C 22.5,25 27,17.5 25.5,14.5 C 25.5,14.5 24.5,12 22.5,12 C 20.5,12 19.5,14.5 19.5,14.5 C 18,17.5 22.5,25 22.5,25"/>' +
          '<path fill="' + fill + '" d="M 12.5,37 C 18,40.5 27,40.5 32.5,37 L 32.5,30 C 32.5,30 41.5,25.5 38.5,19.5 C 34.5,13 25,16 22.5,23.5 L 22.5,27 L 22.5,23.5 C 20,16 10.5,13 6.5,19.5 C 3.5,25.5 12.5,30 12.5,30 L 12.5,37"/>' +
          '<path stroke="' + dt + '" d="M 12.5,30 C 18,27 27,27 32.5,30 M 12.5,33.5 C 18,30.5 27,30.5 32.5,33.5 M 12.5,37 C 18,34 27,34 32.5,37"/>' +
          (dt !== st ? '<path stroke="' + dt + '" d="M 32,29.5 C 32,29.5 40.5,25.5 38.03,19.85 C 34.15,14 25,18 22.5,24.5 L 22.5,26.6 L 22.5,24.5 C 20,18 10.85,14 6.97,19.85 C 4.5,25.5 13,29.5 13,29.5"/>' : '') +
          '</g>';
    }
    return '';
  }

  const cache = {};
  // code: 'wP', 'bN', ...
  function svg(code, theme) {
    theme = THEMES[theme] ? theme : 'classico';
    const key = theme + code;
    if (cache[key]) return cache[key];
    const [fill, st, dt] = THEMES[theme][code[0]];
    const s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45">' + body(code[1], fill, st, dt) + '</svg>';
    cache[key] = s;
    return s;
  }
  function url(code, theme) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(code, theme));
  }

  const Pieces = { svg, url, THEMES };
  if (typeof window !== 'undefined') window.Pieces = Pieces;
  if (typeof module !== 'undefined' && module.exports) module.exports = Pieces;
})();
