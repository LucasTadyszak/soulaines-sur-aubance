/* Variantes du planning : étapes terminées repliées + barre d'avancement (4 pistes animées).
   La maquette réutilise la vraie feuille de style du site (src/styles.css, polices intégrées) et
   les vraies étapes du concours de belote : ce qui est choisi se reporte presque tel quel dans src/.
   Sources : maquettes/variantes/planning/{page.html, avancement.css, avancement.js}
   Usage : node scripts/build-variantes-planning.mjs  ->  maquettes/variantes/planning-avancement.html */
import fs from 'node:fs';
import { chemin, POLICES, css, dataUri } from './lib.mjs';

const lire = f => fs.readFileSync(chemin('maquettes/variantes/planning', f), 'utf8');

// Icônes du site (src/illus.js)
const { ICO } = new Function(`${fs.readFileSync(chemin('src/illus.js'), 'utf8')}; return { ICO };`)();

// Étapes du concours de belote : le modèle de content/espace.json (titre, jours avant/après la fête, accès, places),
// datées pour la fête du 23 janvier 2027, sans inscrits, comme sur la capture d'origine
const FETE = '2027-01-23';
const espace = JSON.parse(fs.readFileSync(chemin('content/espace.json'), 'utf8'));
const decaler = (iso, jours) => { const [a, m, j] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, j + jours)).toISOString().slice(0, 10); };
const etapes = espace.modeles.belote.etapes.map(([titre, jours, acces, places], k) => ({ id: `b${k + 1}`, titre, date: decaler(FETE, jours), acces, places }));

const polices = Object.fromEntries(POLICES.map(nom => [nom, dataUri(chemin(`src/fonts/${nom}.woff2`), 'font/woff2')]));
const style = `${css(polices, { minifier: false })}\n/* ===== Variantes du planning ===== */\n${lire('avancement.css')}`;
const donnees = `const ICO = ${JSON.stringify(ICO)};\nconst ETAPES = ${JSON.stringify(etapes)};`;
const script = `${donnees}\n${lire('avancement.js')}`.replaceAll('</script', '<\\/script');

const page = lire('page.html')
  .replace('<!--__STYLE__-->', () => `<style>${style}</style>`)
  .replace('<!--__SCRIPT__-->', () => `<script>${script}</script>`);

const sortie = chemin('maquettes/variantes/planning-avancement.html');
fs.writeFileSync(sortie, page);
console.log(`maquettes/variantes/planning-avancement.html (${Math.round(Buffer.byteLength(page) / 1024)} Ko)`);
