/* Construit le site de production dans dist/ :
   - chaque page est écrite en HTML complet (lisible sans JavaScript, bien référencée), puis le script prend la main ;
   - scripts et styles minifiés, nommés d'après leur contenu (mise en cache durable) ;
   - plan du site, robots.txt, manifeste, icônes, image de partage.
   Usage : npm run build   (variables : SITE_URL, sinon VERCEL_PROJECT_PRODUCTION_URL) */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import QRCode from 'qrcode';
import { chemin, POLICES, contenu, prelude, assembler, js, css, lireSource, gabarit, remplir } from './lib.mjs';

const DIST = chemin('dist');
const J = v => JSON.stringify(v);
const empreinte = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 10);
const attr = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const echapperXml = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ---------- Adresse du site ---------- */
const siteUrl = (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')).replace(/\/+$/, '');
console.log(siteUrl ? `Adresse du site : ${siteUrl}` : 'Adresse du site inconnue : pas de lien canonique, de plan du site ni de QR code à jour.');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });

/* ---------- Fichiers nommés d'après leur contenu ---------- */
function deposer(nom, ext, donnees) {
  const fichier = `${nom}.${empreinte(donnees)}.${ext}`;
  fs.writeFileSync(path.join(DIST, 'assets', fichier), donnees);
  return `/assets/${fichier}`;
}
const polices = Object.fromEntries(POLICES.map(nom => [nom, deposer(nom, 'woff2', fs.readFileSync(chemin(`src/fonts/${nom}.woff2`)))]));
const police = polices['inter-latin-opsz-normal'];
const logo = deposer('logo-comite', 'webp', fs.readFileSync(chemin('src/assets/logo-comite.webp')));
const village = deposer('village', 'webp', fs.readFileSync(chemin('src/assets/village.webp')));
const bandeau = deposer('bandeau', 'webp', fs.readFileSync(chemin('src/assets/bandeau.webp')));

/* ---------- QR code vers le site (sinon : le QR d'exemple) ---------- */
let qr = fs.readFileSync(chemin('src/assets/qr-comite.svg'), 'utf8');
if (siteUrl) qr = await QRCode.toString(siteUrl, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#1D1D1F', light: '#00000000' } });
qr = qr.replace('<svg ', '<svg aria-hidden="true" focusable="false" ');

/* ---------- Style et script ---------- */
const feuille = deposer('site', 'css', css(polices, { minifier: true }));
const cfg = { mode: 'production', urls: 'chemin', api: true, siteUrl, logo, village, bandeau, qr };
const script = deposer('app', 'js', js(assembler(cfg), { minifier: true }));

/* ---------- Pré-rendu : les mêmes fonctions que dans le navigateur, exécutées à la construction ---------- */
const bac = vm.createContext({ URLSearchParams, URL, console });
vm.runInContext(prelude(cfg) + ['illus.js', 'pages.js', 'shell.js'].map(lireSource).join('\n'), bac, { filename: 'site.js' });
const calculer = code => JSON.parse(vm.runInContext(`JSON.stringify(${code})`, bac));

const entete = calculer('finaliser(enteteHtml())');
const menu = calculer('finaliser(menuHtml())');
const pied = calculer('finaliser(piedHtml())');
const marquer = (html, section) => html.replaceAll(`data-nav="${section}"`, `data-nav="${section}" aria-current="page"`);

function rendre(route) {
  return calculer(`(() => {
    const p = pageDe(${J(route)}, new URLSearchParams());
    const m = metaDe(${J(route)});
    return { html: finaliser(p.html), section: p.section, inconnue: p.inconnue, meta: m, titre: titreComplet(m.titre), ld: donneesStructurees(${J(route)}) };
  })()`);
}

function pageHtml(route, { html, section, meta, titre, ld, indexer = !meta.privee }) {
  const url = `${siteUrl}${route ? `/${route}` : '/'}`;
  const tete = [
    `<title>${attr(titre)}</title>`,
    `<meta name="description" content="${attr(meta.description)}">`,
    '<meta name="theme-color" content="#FFFFFF">',
    indexer ? '' : '<meta name="robots" content="noindex">',
    siteUrl && indexer ? `<link rel="canonical" href="${attr(url)}">` : '',
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">',
    '<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/manifest.webmanifest">',
    '<meta property="og:type" content="website">',
    '<meta property="og:locale" content="fr_FR">',
    '<meta property="og:site_name" content="Comité des Fêtes de Soulaines-sur-Aubance">',
    `<meta property="og:title" content="${attr(titre)}">`,
    `<meta property="og:description" content="${attr(meta.description)}">`,
    siteUrl ? `<meta property="og:url" content="${attr(url)}">` : '',
    siteUrl ? `<meta property="og:image" content="${attr(`${siteUrl}/og.png`)}">` : '',
    siteUrl ? '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' : '',
    siteUrl ? '<meta property="og:image:alt" content="Logo du Comité des Fêtes de Soulaines-sur-Aubance">' : '',
    '<meta name="twitter:card" content="summary_large_image">',
    `<link rel="preload" href="${police}" as="font" type="font/woff2" crossorigin>`,
    `<link rel="preload" href="${polices['caveat-brush-latin']}" as="font" type="font/woff2" crossorigin>`,
    `<link rel="stylesheet" href="${feuille}">`,
    ld ? `<script type="application/ld+json">${J(ld).replaceAll('<', '\\u003c')}</script>` : '',
  ].filter(Boolean).join('\n');
  const page = remplir(gabarit(), {
    TETE: tete, ENTETE: marquer(entete, section), MENU: marquer(menu, section), CONTENU: html, PIED: pied,
    SCRIPTS: `<script src="${script}" defer></script>`,
  });
  return page.replace('<html lang="fr">', '<html lang="fr" data-pre="1">');
}

function ecrire(fichier, texte) {
  const f = path.join(DIST, fichier);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, texte);
}

/* ---------- Les pages ---------- */
const { site, evenements, albums } = contenu();
const routes = [
  '', 'reservations', 'retour-en-images', 'partager-mes-photos', 'le-comite', 'contact', 'mentions-legales', 'accessibilite',
  ...evenements.map(e => `evenement/${e.id}`),
  ...albums.map(a => `album/${a.id}`),
  ...[...evenements.map(e => e.id), ...Object.keys(site.soutiens)].map(id => `reserver/${id}`),
];
const indexables = [];
for (const route of routes) {
  const r = rendre(route);
  if (r.inconnue) throw new Error(`La page « ${route} » n'a pas pu être construite.`);
  ecrire(route ? `${route}.html` : 'index.html', pageHtml(route, r));
  if (!r.meta.privee) indexables.push(route);
}

// Espace bénévoles : une seule page de départ (chargement), le script fait le reste. Jamais indexée.
const meta = calculer('metaDe("benevoles")');
ecrire('benevoles.html', pageHtml('benevoles', { html: calculer('finaliser(pageChargement())'), section: 'benevoles', meta, titre: calculer('titreComplet(metaDe("benevoles").titre)'), ld: null, indexer: false }));

// Page de départ des fêtes créées par le bureau après cette publication : Vercel la sert pour /evenement/xxx et /reserver/xxx
// qui n'ont pas de page construite ; le script cherche la fête auprès du back-end (voir vercel.json)
ecrire('app.html', pageHtml('app', { html: calculer('finaliser(pageChargement())'), section: 'agenda', meta: { description: 'Événements et animations du village de Soulaines-sur-Aubance.', privee: true }, titre: 'Comité des Fêtes de Soulaines-sur-Aubance, événements et animations du village', ld: null, indexer: false }));

// Page introuvable : Vercel la sert, avec le code 404, pour toute adresse qui n'existe pas
const introuvable = calculer('({ html: finaliser(pageIntrouvable()) })');
ecrire('404.html', pageHtml('404', { html: introuvable.html, section: 'accueil', meta: { description: 'Cette page n’existe pas ou n’existe plus.', privee: true }, titre: `Page introuvable – Comité des Fêtes de Soulaines-sur-Aubance`, ld: null, indexer: false }));

/* ---------- Référencement et installation ---------- */
const aujourdhui = new Date().toISOString().slice(0, 10);
if (siteUrl) {
  const priorite = r => (r === '' ? '1.0' : /^(agenda|reservations)$/.test(r) ? '0.9' : r.startsWith('evenement/') ? '0.8' : '0.5');
  ecrire('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexables.map(r =>
    `  <url><loc>${echapperXml(`${siteUrl}${r ? `/${r}` : '/'}`)}</loc><lastmod>${aujourdhui}</lastmod><priority>${priorite(r)}</priority></url>`).join('\n')}\n</urlset>\n`);
}
ecrire('robots.txt', ['User-agent: *', 'Allow: /', 'Disallow: /api/', 'Disallow: /benevoles', siteUrl ? `Sitemap: ${siteUrl}/sitemap.xml` : ''].filter(Boolean).join('\n') + '\n');
ecrire('manifest.webmanifest', J({
  name: 'Comité des Fêtes de Soulaines-sur-Aubance', short_name: 'Comité des Fêtes', lang: 'fr', start_url: '/', scope: '/', display: 'standalone',
  background_color: '#F4FAF3', theme_color: '#FFFFFF',
  icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }],
}) + '\n');

// Icônes et image de partage (public/)
for (const f of fs.readdirSync(chemin('public'))) fs.copyFileSync(chemin('public', f), path.join(DIST, f));

const taille = f => (fs.statSync(path.join(DIST, f)).size / 1024).toFixed(0);
console.log(`dist/ : ${routes.length + 2} pages, script ${taille(script.slice(1))} Ko, style ${taille(feuille.slice(1))} Ko.`);
