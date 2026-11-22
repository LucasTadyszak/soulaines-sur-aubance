/* Génère les captures d'écran des planches : maquettes/planches/*.jpg
   Usage : node maquettes/captures.js   (Playwright + Chromium requis)
   Chaque vue part d'un navigateur neuf (stockage vide) pour rester reproductible. */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const ICI = __dirname;
const URL = 'file://' + path.join(ICI, 'prototype.html');
const SORTIE = path.join(ICI, 'planches');
fs.mkdirSync(SORTIE, { recursive: true });

const APPAREILS = {
  m: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  t: { width: 820, height: 1180, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  d: { width: 1440, height: 900, deviceScaleFactor: 1 },
};

/* Une vue : 0 = haut de page ; '#sélecteur' = défile jusqu'à l'élément ;
   objet = { route, pre, y, cible, action } pour les cas particuliers. */
const ECRANS = [
  { id: 'accueil', route: '', m: [0, '#t-programme'], t: [0], d: [0] },
  { id: 'menu', route: '', m: [{ action: '__demo.menu()' }, { action: '__demo.confort()' }], t: [{ action: '__demo.menu()' }], d: [{ action: '__demo.confort()' }] },
  { id: 'agenda', route: 'agenda', m: [0, '#saison-1'], t: [0], d: [0] },
  { id: 'evenement', route: 'evenement/belote', m: [0, { cible: '.en-bref', defile: true }], t: [0], d: [0] },
  { id: 'reservations', route: 'reservations', m: [0, '#t-billets'], t: ['#t-billets'], d: [0] },
  { id: 'reserver', route: 'reserver/belote', m: [0, { route: 'merci/belote' }], t: [0], d: [0] },
  { id: 'souvenirs', route: 'retour-en-images', m: [0, { route: 'album/guinguette-2026' }], t: [{ route: 'album/guinguette-2026', cible: '.photos' }], d: [0] },
  { id: 'photos', route: 'partager-mes-photos', m: [0, '.groupe'], t: [0], d: [0] },
  { id: 'comite', route: 'le-comite', m: [0, '#t-bureau'], t: ['#t-bureau'], d: [0] },
  { id: 'contact', route: 'contact', m: [0, '#t-benevole'], t: [0], d: ['#t-form'] },
  { id: 'connexion', route: 'benevoles', pre: '__demo.deconnecter()', m: [0, { pre: "__demo.code('benevole')", route: 'benevoles/qui' }], t: [{ pre: "__demo.code('benevole')", route: 'benevoles/qui' }], d: [0] },
  { id: 'tableau', route: 'benevoles', pre: "__demo.connecter('nadia')", m: [0, '#t-manque'], t: [0], d: [{ pre: "__demo.connecter('martine')" }] },
  { id: 'organisation', route: 'benevoles/manifestation/belote', pre: "__demo.connecter('nadia')", m: [0, '.phase:nth-of-type(3)'], t: [{ cible: '.phase:nth-of-type(3)', action: "document.querySelector('[data-action=inscrire][data-id=b10]').click()" }], d: ['.filtres'] },
  { id: 'nouvelle', route: 'benevoles/nouvelle', pre: "__demo.connecter('martine')", m: [0, '#editeur'], t: [0], d: ['.modeles'] },
];

async function vue(browser, ecran, app, v, n) {
  const ctx = await browser.newContext({ viewport: { width: APPAREILS[app].width, height: APPAREILS[app].height }, deviceScaleFactor: APPAREILS[app].deviceScaleFactor, isMobile: !!APPAREILS[app].isMobile, hasTouch: !!APPAREILS[app].hasTouch, locale: 'fr-FR', reducedMotion: 'reduce' });
  await ctx.addInitScript({ path: path.join(ICI, 'demo.js') });
  const page = await ctx.newPage();
  const o = typeof v === 'object' ? v : {};
  const route = o.route !== undefined ? o.route : ecran.route;
  await page.goto(URL + '#/' + ecran.route);
  await page.evaluate(() => document.fonts.ready);
  const pre = o.pre || ecran.pre;
  if (pre) await page.evaluate(pre);
  if (route !== ecran.route) { await page.evaluate(r => { location.hash = '#/' + r; }, route); await page.waitForTimeout(150); }
  if (pre && route !== ecran.route && o.pre) await page.evaluate(o.pre);
  const cible = typeof v === 'string' ? v : o.cible;
  if (cible) {
    await page.evaluate(sel => {
      const el = document.querySelector(sel);
      const h = document.querySelector('.entete-site').offsetHeight;
      if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - h - 34);
    }, cible);
  }
  if (o.action) await page.evaluate(o.action);
  await page.waitForTimeout(o.action ? 1200 : 1100);
  const fichier = path.join(SORTIE, `${ecran.id}-${app}${n}.jpg`);
  await page.screenshot({ path: fichier, type: 'jpeg', quality: 80 });
  await ctx.close();
  return fichier;
}

async function affiche(browser, id) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', reducedMotion: 'reduce' });
  await ctx.addInitScript({ path: path.join(ICI, 'demo.js') });
  const page = await ctx.newPage();
  await page.goto(URL + '#/evenement/' + id);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1100);
  const h = await page.evaluate(() => Math.ceil(document.querySelector('.affiche').getBoundingClientRect().bottom));
  await page.screenshot({ path: path.join(SORTIE, `affiche-${id}.jpg`), type: 'jpeg', quality: 80, clip: { x: 0, y: 0, width: 390, height: Math.min(h, 844) } });
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  let total = 0;
  for (const id of ['belote', 'rando', 'petanque', 'vagabond', 'guinguette', 'ranconte']) { await affiche(browser, id); total += 1; }
  for (const ecran of ECRANS) {
    for (const app of ['m', 't', 'd']) {
      for (const [k, v] of (ecran[app] || []).entries()) { await vue(browser, ecran, app, v, k + 1); total += 1; }
    }
  }
  await browser.close();
  console.log(`${total} captures dans ${SORTIE}`);
})();
