/* Construit le site de production dans dist/ :
   - scripts et styles minifiés, polices et images, nommés d'après leurs sources (mise en cache durable) ;
   - les pages qui ne changent pas (mentions légales, accessibilité, page d'attente de l'espace bénévoles, 404…),
     écrites en HTML complet. Les pages qui dépendent des fêtes, des albums et des photos (accueil, réservations,
     fiches des événements…) sont écrites à chaque visite par la fonction (serveur/app.js), avec les mêmes outils
     (serveur/site.js), ainsi que le plan du site ;
   - robots.txt, manifeste, icônes, image de partage.
   Usage : npm run build   (variables : SITE_URL, sinon VERCEL_PROJECT_PRODUCTION_URL ; VERCEL_ENV) */
import fs from 'node:fs';
import path from 'node:path';
import { chemin, contenu, assembler, js, css, paquet } from './lib.mjs';
import { actifs, creerRendu, robotsTxt, adresseDuSite, enProduction, EFFETS } from '../serveur/site.js';

const DIST = chemin('dist');
const J = v => JSON.stringify(v);

/* ---------- Adresse du site, aperçu ou production ---------- */
const siteUrl = adresseDuSite(process.env);
const production = enProduction(process.env);
console.log(siteUrl ? `Adresse du site : ${siteUrl}` : 'Adresse du site inconnue : pas de lien canonique, de plan du site.');
if (!production) console.log('Aperçu : pages en noindex, robots.txt fermé.');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });

function ecrire(fichier, texte) {
  const f = path.join(DIST, fichier);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, texte);
}

/* ---------- Fichiers nommés d'après leurs sources (voir serveur/site.js : actifs) ---------- */
const a = actifs();
for (const f of a.fichiers) fs.copyFileSync(chemin(f.source), path.join(DIST, f.url));
ecrire(a.feuille, css(a.polices, { minifier: true }));
ecrire(a.script, js(assembler(a.navigateur), { minifier: true }));
for (const [nom, [source]] of Object.entries(EFFETS)) ecrire(a.navigateur.effets[nom], paquet(source, { minifier: true }));

/* ---------- Pages fixes ---------- */
const rendu = creerRendu({ siteUrl, production });
const { site, evenements } = contenu();
const fixes = ['mentions-legales', 'accessibilite', ...[...evenements.map(e => e.id), ...Object.keys(site.soutiens)].map(id => `reserver/${id}`)];
for (const route of fixes) {
  const r = rendu.page(route);
  if (r.statut !== 200) throw new Error(`La page « ${route} » n'a pas pu être construite.`);
  ecrire(`${route}.html`, r.html);
}

// Espace bénévoles : une seule page de départ (chargement), le script fait le reste. Jamais indexée.
ecrire('benevoles.html', rendu.page('benevoles', { chargement: { section: 'benevoles' } }).html);

// Page de départ des réservations des fêtes créées par le bureau après cette publication : Vercel la sert pour
// /reserver/xxx qui n'a pas de page construite ; le script cherche la fête auprès du back-end (voir vercel.json)
ecrire('app.html', rendu.page('app', { chargement: { section: 'reservations', meta: {
  titre: 'Réservation en ligne – Comité des Fêtes de Soulaines-sur-Aubance', description: 'Réservation en ligne des événements du Comité des Fêtes de Soulaines-sur-Aubance.', privee: true,
} } }).html);

// Page introuvable : Vercel la sert, avec le code 404, pour toute adresse qui n'existe pas
const introuvable = rendu.page('404');
if (introuvable.statut !== 404) throw new Error('La page introuvable doit répondre 404.');
ecrire('404.html', introuvable.html);

// Pages écrites par la fonction : on vérifie dès maintenant qu'elles se construisent, pour ne jamais publier un site cassé
for (const route of ['', 'reservations', 'retour-en-images', 'partager-mes-photos', 'le-comite', 'contact']) {
  const r = rendu.page(route);
  if (r.statut !== 200 || !r.html.includes('<h1')) throw new Error(`La page « ${route || 'accueil'} » ne se construit pas.`);
}
rendu.planDuSite();

/* ---------- Référencement et installation ---------- */
ecrire('robots.txt', robotsTxt({ siteUrl, production }));
ecrire('manifest.webmanifest', J({
  name: 'Comité des Fêtes de Soulaines-sur-Aubance', short_name: 'Comité des Fêtes', lang: 'fr', start_url: '/', scope: '/', display: 'standalone',
  background_color: '#F4FAF3', theme_color: '#FFFFFF',
  icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }],
}) + '\n');

// Icônes et image de partage (public/)
for (const f of fs.readdirSync(chemin('public'))) fs.copyFileSync(chemin('public', f), path.join(DIST, f));

const taille = f => (fs.statSync(path.join(DIST, f)).size / 1024).toFixed(0);
console.log(`dist/ : ${fixes.length + 3} pages fixes, script ${taille(a.script)} Ko, style ${taille(a.feuille)} Ko.`);
