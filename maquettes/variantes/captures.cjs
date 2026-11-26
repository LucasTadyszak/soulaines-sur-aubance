// Captures desktop (1440 px) des variantes : node maquettes/variantes/captures.cjs
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  for (const v of ['a', 'b', 'c']) for (const f of ['accueil', 'comite']) {
    await p.goto('file://' + path.join(__dirname, `${f}-${v}.html`), { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(__dirname, `${f}-${v}.jpg`), fullPage: f === 'accueil', quality: 85, type: 'jpeg' });
  }
  await b.close();
})();
