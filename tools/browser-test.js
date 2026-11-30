// Prova nel browser (Chrome headless): apre l'app, gioca qualche mossa e raccoglie errori e screenshot.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
(async () => {
  const which = process.argv[2] || 'play';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const mobile = process.argv.includes('--mobile');
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1366, height: 820 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message + '\n' + e.stack));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  const url = 'file://' + path.resolve(__dirname, '../index.html');
  await page.goto(url + (which === 'play' ? '' : '#' + which));
  await page.waitForTimeout(800);
  const script = process.argv.find(a => a.startsWith('--eval='));
  if (script) { const r = await page.evaluate(script.slice(7)); if (r !== undefined) console.log('EVAL', JSON.stringify(r).slice(0, 2000)); await page.waitForTimeout(+(process.argv.find(a => a.startsWith('--wait=')) || '--wait=1500').slice(7)); }
  const out = process.argv.find(a => a.startsWith('--shot=')) ? process.argv.find(a => a.startsWith('--shot=')).slice(7) : '/tmp/pv/shot.png';
  await page.screenshot({ path: out, fullPage: process.argv.includes('--full') });
  console.log(errors.length ? errors.join('\n') : 'nessun errore');
  await browser.close();
})();
