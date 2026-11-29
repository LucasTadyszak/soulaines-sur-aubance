/* Exporte les planches en PDF : maquettes/planches.pdf
   Usage : node maquettes/pdf.cjs  (après node maquettes/captures.cjs) */
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1680, height: 1200 } });
  await page.goto('file://' + path.join(__dirname, 'planches.html'));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  await page.pdf({ path: path.join(__dirname, 'planches.pdf'), width: '1600px', height: '1130px', printBackground: true, preferCSSPageSize: true });
  // Informations du document : on efface le nom du logiciel générateur (longueur conservée)
  const fichier = path.join(__dirname, 'planches.pdf');
  const brut = require('fs').readFileSync(fichier).toString('latin1')
    .replace(/\/(Creator|Producer) \(([^)]*)\)/g, (m, cle, val) => `/${cle} (${' '.repeat(val.length)})`);
  require('fs').writeFileSync(fichier, Buffer.from(brut, 'latin1'));
  if (process.argv[2]) {
    const n = await page.locator('.pl').count();
    for (let k = 0; k < n; k++) await page.locator('.pl').nth(k).screenshot({ path: path.join(process.argv[2], `planche-${String(k + 1).padStart(2, '0')}.png`) });
    console.log(n, 'planches capturées');
  }
  await browser.close();
  console.log('PDF écrit');
})();
