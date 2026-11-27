/* Assemble les maquettes en fichiers autonomes (polices, logo et QR code intégrés) :
   - maquettes/prototype.html          le site complet
   - maquettes/prototype-benevoles.html  l'espace bénévoles seul, comme une petite application
   Usage : node scripts/build-maquettes.mjs */
import fs from 'node:fs';
import { chemin, POLICES, assembler, js, css, dataUri, gabarit, remplir } from './lib.mjs';

const logo = dataUri(chemin('src/assets/logo-comite.webp'), 'image/webp');
const qr = fs.readFileSync(chemin('src/assets/qr-comite.svg'), 'utf8').replace('<svg ', '<svg aria-hidden="true" focusable="false" ');
const village = dataUri(chemin('src/assets/village.webp'), 'image/webp');
const bandeau = dataUri(chemin('src/assets/bandeau.webp'), 'image/webp');
const polices = Object.fromEntries(POLICES.map(nom => [nom, dataUri(chemin(`src/fonts/${nom}.woff2`), 'font/woff2')]));
const feuille = css(polices, { minifier: false });
const CODES = { FETE27: 'benevole', BUREAU27: 'bureau' }; // codes d'essai, propres aux maquettes

const SORTIES = [
  { mode: 'site', fichier: 'prototype.html', titre: 'Comité des Fêtes de Soulaines-sur-Aubance',
    description: 'Comité des Fêtes de Soulaines-sur-Aubance : agenda des fêtes, réservations, retour en images, le comité, contact et espace bénévoles.' },
  { mode: 'benevoles', fichier: 'prototype-benevoles.html', titre: 'Espace bénévoles – Comité des Fêtes de Soulaines-sur-Aubance',
    description: 'Espace bénévoles du Comité des Fêtes de Soulaines-sur-Aubance : missions, planning partagé des fêtes et inscriptions.' },
];

for (const s of SORTIES) {
  const code = js(assembler({ mode: s.mode, urls: 'hash', api: false, maintenant: '2026-11-22T10:00:00', logo, village, bandeau, qr, codes: CODES, donneesEspace: true }), { minifier: false });
  const tete = `<title>${s.titre}</title>\n<meta name="description" content="${s.description}">\n<meta name="theme-color" content="#FFFFFF">\n<style>${feuille}</style>`;
  const page = remplir(gabarit(), { TETE: tete, ENTETE: '', MENU: '', CONTENU: '', PIED: '', SCRIPTS: `<script>${code.replaceAll('</script', '<\\/script')}</script>` });
  fs.writeFileSync(chemin('maquettes', s.fichier), page);
  console.log(`maquettes/${s.fichier} (${Math.round(Buffer.byteLength(page) / 1024)} Ko)`);
}
