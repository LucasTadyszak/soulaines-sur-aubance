/* Tests des pages du site public écrites par la fonction (référencement) : contenu lisible sans JavaScript,
   vraies erreurs 404, plan du site, aperçus jamais indexés, robots.txt. Lancer : npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { creerApp } from '../serveur/app.js';
import { stockageFichiers, NonConfigure } from '../serveur/stockage.js';
import { creerRendu, robotsTxt, adresseDuSite, enProduction, actifs, VERSION_THREE } from '../serveur/site.js';
import { graine, ALBUMS_TEST } from './fixtures/donnees.mjs';

const SITE = 'https://exemple.fr';
const ENV = { SESSION_SECRET: 'x'.repeat(40), CODE_BENEVOLE: 'ABCD-2345', CODE_BUREAU: 'WXYZ-6789-KLMN', PAUSE_ECHEC_MS: '0', LOGS_HTTP: '0', SITE_URL: SITE, VERCEL_ENV: 'production' };
const MAINTENANT = Date.parse('2026-11-23T10:00:00Z');
// Deux photos publiées (deux approbations) dans l'album de Ran'conte 2026, une en attente dans celui de la guinguette
const BOITE = { v: 1, messages: [], abonnes: [], photos: [
  { id: 'lot-a', fete: 'ranconte-2026', nom: 'Jeanne', recu: '2026-10-20T10:00:00Z', photos: [{ id: 'p-aaa111', approuvee: ['m1', 'm2'] }, { id: 'p-bbb222', approuvee: ['m1', 'm2'] }] },
  { id: 'lot-b', fete: 'guinguette-2026', nom: 'Paul', recu: '2026-10-21T10:00:00Z', photos: [{ id: 'p-ccc333', approuvee: ['m1'] }] },
] };

function site({ env = {}, stockage = null } = {}) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'cdf-pages-'));
  graine(dossier);
  fs.writeFileSync(path.join(dossier, 'espace/boite.json'), JSON.stringify(BOITE));
  const app = creerApp({ stockage: stockage || stockageFichiers(dossier), env: { ...ENV, ...env }, maintenant: () => MAINTENANT, albums: ALBUMS_TEST });
  // Comme Vercel le transmet (vercel.json) : /evenement/belote → /api/app?_page=evenement/belote
  const page = async (chemin, { methode = 'GET', requete = '' } = {}) => {
    const r = await app(new Request(`${SITE}/api/app?_page=${encodeURIComponent(chemin)}${requete}`, { method: methode, headers: { host: 'exemple.fr' } }));
    return { statut: r.status, entetes: r.headers, html: await r.text() };
  };
  const api = async (methode, chemin, { corps, cookie } = {}) => {
    const h = new Headers({ host: 'exemple.fr', 'x-forwarded-for': '10.9.9.9', 'content-type': 'application/json' });
    if (cookie) h.set('cookie', cookie);
    const r = await app(new Request(`${SITE}/api/${chemin}`, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps) }));
    const set = r.headers.getSetCookie();
    return { statut: r.status, donnees: await r.json(), cookie: set.length ? set[0].split(';')[0] : null };
  };
  return { page, api };
}
async function presidente(s) {
  const r = await s.api('POST', 'bureau/inscription', { corps: { prenom: 'Martine', email: 'martine@exemple.fr', fonction: 'Présidente', motDePasse: 'un-mot-de-passe-solide', code: 'WXYZ-6789-KLMN' } });
  assert.equal(r.statut, 200);
  return r.cookie;
}
const fiche = (extra = {}) => ({
  titre: 'Soirée crêpes', categorie: 'Repas', type: 'Crêpes à volonté', date: '2027-02-20', debut: '19:00', fin: '23:00', lieu: 'Salle des fêtes',
  gratuit: false, prix: '6 €', prixDetail: 'par personne', tarifs: ['6 € par personne'], resume: 'Des crêpes sucrées et salées, du cidre.',
  pourQui: 'Toute la famille', acces: 'Plain-pied', deroule: [['19 h', 'Accueil']], benevoles: '', helloasso: null, statut: 'ouvert', illu: 'livre', ...extra,
});

const lire = (html, re) => (html.match(re) || [])[1];
const titreDe = html => lire(html, /<title>([^<]*)<\/title>/).replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const descriptionDe = html => lire(html, /<meta name="description" content="([^"]*)">/).replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const canonique = html => lire(html, /<link rel="canonical" href="([^"]*)">/);
const donneesStructurees = html => { const j = lire(html, /<script type="application\/ld\+json">([^<]*)<\/script>/); return j ? JSON.parse(j)['@graph'] : []; };
const donneesPage = html => { const j = lire(html, /<script type="application\/json" id="donnees-page">([^<]*)<\/script>/); return j ? JSON.parse(j) : null; };
const noindex = html => html.includes('<meta name="robots" content="noindex">');

test('pages publiques : complètes sans JavaScript, avec les fêtes du stockage, un titre et une description à elles', async () => {
  const s = site();
  await presidente(s);
  const accueil = await s.page('/');
  assert.equal(accueil.statut, 200);
  assert.match(accueil.entetes.get('content-type'), /^text\/html/);
  assert.equal(accueil.entetes.get('vercel-cdn-cache-control'), 'max-age=60, stale-while-revalidate=86400', 'Vercel garde la page une minute');
  assert.equal(accueil.entetes.get('x-robots-tag'), null);
  assert.ok(!noindex(accueil.html));
  assert.equal(canonique(accueil.html), `${SITE}/`);
  assert.ok(accueil.html.includes('Concours de belote'), 'les fêtes du stockage sont dans la page');
  assert.ok(!accueil.html.includes('arrivent bientôt'), 'plus de page vide pour les moteurs');
  assert.deepEqual(donneesStructurees(accueil.html).map(n => n['@type']), ['Organization', 'WebSite']);
  const [asso] = donneesStructurees(accueil.html);
  assert.equal(asso.areaServed.name, 'Soulaines-sur-Aubance');
  assert.equal(asso.contactPoint.url, `${SITE}/contact`);
  // L'association est aussi décrite sur les pages qui la présentent
  for (const [chemin, type] of [['le-comite', 'AboutPage'], ['contact', 'ContactPage']]) {
    const noeuds = donneesStructurees((await s.page(chemin)).html);
    assert.deepEqual(noeuds.map(n => n['@type']), ['Organization', type, 'BreadcrumbList'], chemin);
    assert.deepEqual(noeuds[1].about, { '@id': `${SITE}/#organisation` });
    assert.equal(noeuds[1].url, `${SITE}/${chemin}`);
  }
  // Les données qui ont servi à écrire la page, pour le premier affichage du script : jamais d'e-mail, jamais d'événement privé
  const d = donneesPage(accueil.html);
  assert.equal(d.evenements.length, 6);
  assert.deepEqual(Object.keys(d), ['evenements', 'association', 'bureau', 'partenaires', 'albums', 'photos']);
  assert.deepEqual(d.photos['ranconte-2026'].map(p => p.id), ['p-aaa111', 'p-bbb222'], 'photos publiées seulement');
  assert.equal(d.photos['guinguette-2026'], undefined, 'photo en attente : jamais montrée');
  assert.equal(d.bureau[0].prenom, 'Martine');
  assert.ok(!accueil.html.includes('martine@exemple.fr'), 'jamais l’e-mail d’un membre du bureau');

  const fete = await s.page('evenement/belote');
  assert.equal(fete.statut, 200);
  assert.equal(titreDe(fete.html), 'Concours de belote, 23 janvier 2027 – Soulaines-sur-Aubance', 'trop long avec le nom du comité : le village suffit');
  assert.match(descriptionDe(fete.html), /^Concours de cartes le samedi 23 janvier 2027 à 14 h, Salle des fêtes, Soulaines-sur-Aubance\. /);
  assert.equal(canonique(fete.html), `${SITE}/evenement/belote`);
  assert.match(fete.html, /<h1[^>]*>Concours de belote<\/h1>/);
  const [evt, fil] = donneesStructurees(fete.html);
  assert.equal(evt['@type'], 'Event');
  assert.equal(evt.startDate, '2027-01-23T14:00:00+01:00', 'heure de Paris, en hiver');
  assert.equal(evt.location.address.addressLocality, 'Soulaines-sur-Aubance');
  assert.equal(evt.location.name, 'Salle des fêtes', 'sans rue, le lieu reste entier');
  assert.equal(evt.organizer['@id'], `${SITE}/#organisation`, 'l’organisateur est l’association décrite sur l’accueil');
  assert.equal(evt.offers.price, '10');
  assert.equal(fil['@type'], 'BreadcrumbList');
  assert.deepEqual(fil.itemListElement.map(i => [i.name, i.item]), [['Comité des Fêtes de Soulaines-sur-Aubance', `${SITE}/`], ['Réservations', `${SITE}/reservations`], ['Concours de belote', undefined]]);
  // Fil d'Ariane visible : l'accueil pointe vers « / », la page en cours n'est pas un lien
  assert.match(fete.html, /<nav class="wrap fil" aria-label="Fil d’Ariane"><ol><li><a href="\/">Comité des Fêtes<\/a><\/li><li><a href="\/reservations">Réservations<\/a><\/li><li><span aria-current="page">Concours de belote<\/span><\/li><\/ol><\/nav>/);
  const ete = donneesStructurees((await s.page('evenement/guinguette')).html)[0];
  assert.equal(ete.startDate.slice(-6), '+02:00', 'heure d’été');
  assert.equal(ete.offers.availability, 'https://schema.org/PreOrder', 'réservations pas encore ouvertes');

  // Paramètres de l'adresse : la page les lit, le lien canonique les ignore
  const contact = await s.page('contact', { requete: '&sujet=benevole' });
  assert.equal(contact.statut, 200);
  assert.equal(canonique(contact.html), `${SITE}/contact`);

  assert.equal((await s.page('album/ranconte-2026')).statut, 200);
  const lecture = await s.page('evenement/belote', { methode: 'HEAD' });
  assert.equal(lecture.statut, 200);
  assert.equal(lecture.html, '');
  assert.equal((await s.page('contact', { methode: 'POST' })).statut, 405);
});

test('pages publiques : une fête créée par le bureau a aussitôt sa page ; un événement privé n’en a jamais', async () => {
  const s = site();
  const pres = await presidente(s);
  const c = await s.api('POST', 'espace/evenement/creer', { corps: { donnees: fiche({ titre: 'Crêpes & cidre' }) }, cookie: pres });
  assert.equal(c.statut, 200);
  const p = await s.page(`evenement/${c.donnees.id}`);
  assert.equal(p.statut, 200);
  assert.ok(p.html.includes('<title>Crêpes &amp; cidre, 20 février 2027'), 'titre échappé');
  assert.match(descriptionDe(p.html), /^Repas le samedi 20 février 2027 à 19 h, Salle des fêtes, Soulaines-sur-Aubance\. Des crêpes/);
  // Catégorie saisie en minuscules, lieu qui commence par « Dans » : la phrase reste correcte
  const m = await s.api('POST', 'espace/evenement/modifier', { corps: { id: c.donnees.id, donnees: fiche({ titre: 'Crêpes & cidre', categorie: 'repas', lieu: 'Dans la cour de l’école' }) }, cookie: pres });
  assert.equal(m.statut, 200);
  assert.match(descriptionDe((await s.page(`evenement/${c.donnees.id}`)).html), /^Repas le samedi 20 février 2027 à 19 h, dans la cour de l’école, Soulaines-sur-Aubance\. /);
  // Lieu avec un numéro et une rue : la salle d'un côté, la rue de l'autre dans les données structurées
  const avecRue = await s.api('POST', 'espace/evenement/modifier', { corps: { id: c.donnees.id, donnees: fiche({ titre: 'Crêpes & cidre', lieu: 'Salle Henri Cortequisse située au 4, rue de l’Aubance' }) }, cookie: pres });
  assert.equal(avecRue.statut, 200);
  const lieu = donneesStructurees((await s.page(`evenement/${c.donnees.id}`)).html)[0].location;
  assert.equal(lieu.name, 'Salle Henri Cortequisse');
  assert.deepEqual(lieu.address, { '@type': 'PostalAddress', streetAddress: '4, rue de l’Aubance', addressLocality: 'Soulaines-sur-Aubance', postalCode: '49610', addressCountry: 'FR' });

  const prive = await s.api('POST', 'espace/evenement/creer', { corps: { donnees: { visibilite: 'benevoles', titre: 'Réunion de préparation', date: '2027-02-10', debut: '18:30', fin: '20:00', lieu: 'Mairie', resume: 'On prépare la soirée crêpes.', deroule: [] } }, cookie: pres });
  assert.equal(prive.statut, 200);
  const r = await s.page(`evenement/${prive.donnees.id}`);
  assert.equal(r.statut, 404);
  assert.ok(!r.html.includes('Réunion de préparation'));
  const plan = (await s.page('sitemap.xml')).html;
  assert.ok(plan.includes(`<loc>${SITE}/evenement/${c.donnees.id}</loc><lastmod>2026-11-23</lastmod>`), 'date de mise à jour');
  assert.ok(!plan.includes(prive.donnees.id));
});

test('pages publiques : fête, album ou adresse inconnus répondent 404 (noindex) : le lampion et le message, sans plan du site', async () => {
  const s = site();
  for (const chemin of ['evenement/inconnue', 'album/inconnu', 'nimporte-quoi', 'evenement/../le-comite', 'benevoles']) {
    const r = await s.page(chemin);
    assert.equal(r.statut, 404, chemin);
    assert.equal(r.entetes.get('x-robots-tag'), 'noindex', chemin);
    assert.equal(r.entetes.get('vercel-cdn-cache-control'), 'max-age=60', chemin);
    assert.ok(noindex(r.html) && !canonique(r.html), chemin);
    assert.match(r.html, /<h1[^>]*>Page introuvable<\/h1>/);
    assert.ok(!r.html.includes('Plan du site') && r.html.includes('class="lampion-404"'), 'lampion seul, sans plan du site');
    assert.ok(r.html.includes('href="/reservations"'), 'le menu du site reste là pour repartir');
  }
  // Album sans photo publiée : la page existe mais n'est pas indexée
  const vide = await s.page('album/guinguette-2026');
  assert.equal(vide.statut, 200);
  assert.ok(noindex(vide.html));
  assert.equal(vide.entetes.get('x-robots-tag'), 'noindex');
});

test('plan du site : pages publiques, fêtes publiques et albums qui ont des photos, jamais les pages privées', async () => {
  const s = site();
  const r = await s.page('sitemap.xml');
  assert.equal(r.statut, 200);
  assert.match(r.entetes.get('content-type'), /^application\/xml/);
  assert.equal(r.entetes.get('vercel-cdn-cache-control'), 'max-age=3600, stale-while-revalidate=86400');
  const locs = [...r.html.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1].slice(SITE.length));
  for (const c of ['/', '/reservations', '/retour-en-images', '/le-comite', '/contact', '/mentions-legales', '/evenement/belote', '/evenement/ranconte', '/album/ranconte-2026']) assert.ok(locs.includes(c), c);
  for (const c of ['/album/guinguette-2026', '/agenda', '/benevoles', '/app']) assert.ok(!locs.includes(c), c);
  assert.ok(!locs.some(c => c.startsWith('/reserver/')));
  assert.equal(new Set(locs).size, locs.length, 'sans doublon');
});

test('chaque page du plan du site : un seul H1, titre de 70 caractères au plus, description de 160 au plus, canonique', async () => {
  const s = site();
  const fixes = creerRendu({ siteUrl: SITE, production: true });   // mentions légales, accessibilité : construites d'avance
  const locs = [...(await s.page('sitemap.xml')).html.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1]);
  assert.ok(locs.length >= 15);
  const titres = new Set();
  for (const loc of locs) {
    const chemin = loc.slice(SITE.length + 1);
    const html = ['mentions-legales', 'accessibilite'].includes(chemin) ? fixes.page(chemin).html : (await s.page(chemin || '/')).html;
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${loc} : un seul H1`);
    const t = titreDe(html);
    const d = descriptionDe(html);
    assert.ok(t.length <= 70, `${loc} : titre trop long (${t.length})`);
    assert.ok(d.length >= 100 && d.length <= 160, `${loc} : description de ${d.length} caractères`);
    assert.ok(!titres.has(t), `${loc} : titre en double`);
    titres.add(t);
    assert.equal(canonique(html), loc);
    assert.ok(!noindex(html), loc);
    // Aucun titre (h1 à h6) dans l'en-tête ni dans le pied de page
    for (const zone of ['header', 'footer']) {
      const bloc = lire(html, new RegExp(`<${zone}[^>]*>([\\s\\S]*?)</${zone}>`));
      assert.ok(bloc && !/<h[1-6][\s>]/.test(bloc), `${loc} : titre dans <${zone}>`);
    }
    // Titres dans l'ordre : pas de h3 sans h2 avant, etc.
    const niveaux = [...html.slice(html.indexOf('<main'), html.indexOf('</main>')).matchAll(/<h([1-6])[\s>]/g)].map(m => Number(m[1]));
    assert.equal(niveaux[0], 1, `${loc} : le H1 d’abord`);
    assert.ok(niveaux.every((n, i) => !i || n <= niveaux[i - 1] + 1), `${loc} : niveau de titre sauté (${niveaux.join(' ')})`);
    if (chemin) assert.match(html, /<nav class="wrap fil"[^>]*><ol><li><a href="\/">/, `${loc} : fil d’Ariane`);
  }
});

test('aperçus (branches de travail) : jamais indexés, robots.txt fermé', async () => {
  const s = site({ env: { VERCEL_ENV: 'preview' } });
  const r = await s.page('evenement/belote');
  assert.equal(r.statut, 200);
  assert.ok(noindex(r.html));
  assert.equal(canonique(r.html), undefined);
  assert.equal(r.entetes.get('x-robots-tag'), 'noindex');
  assert.ok(r.html.includes(' data-apercu="1"'), 'le script garde la page hors index');
  assert.ok(!(await site().page('/')).html.includes('data-apercu'), 'en production : rien');
  assert.equal((await s.page('sitemap.xml')).entetes.get('x-robots-tag'), 'noindex');
  assert.equal(robotsTxt({ siteUrl: SITE, production: false }), 'User-agent: *\nDisallow: /\n');
  assert.equal(enProduction({ VERCEL_ENV: 'preview' }), false);
  assert.equal(enProduction({ VERCEL_ENV: 'production' }), true);
  assert.equal(enProduction({}), true, 'hors Vercel (serveur local) : comme en production');
});

test('robots.txt : images et documents publics permis, API fermée, plan du site indiqué', () => {
  const r = robotsTxt({ siteUrl: SITE, production: true });
  for (const l of ['User-agent: *', 'Allow: /', 'Allow: /api/evenement-image/', 'Allow: /api/photo/', 'Allow: /api/evenement-document/', 'Disallow: /api/', `Sitemap: ${SITE}/sitemap.xml`]) assert.ok(r.split('\n').includes(l), l);
  assert.ok(!/Disallow: \/(\n|$)/.test(r));
  assert.ok(!/Disallow: \/benevoles/.test(r), 'les pages privées sont en noindex : les moteurs doivent pouvoir le lire');
  assert.equal(adresseDuSite({ SITE_URL: 'https://exemple.fr/' }), SITE);
  assert.equal(adresseDuSite({ VERCEL_PROJECT_PRODUCTION_URL: 'exemple.vercel.app' }), 'https://exemple.vercel.app');
  assert.equal(adresseDuSite({ SITE_URL: SITE, VERCEL_PROJECT_PRODUCTION_URL: 'exemple.vercel.app' }), SITE, 'SITE_URL d’abord');
});

test('stockage : non relié, les pages s’affichent avec content/ ; en panne, elles répondent 503 sans être mises en cache', async () => {
  const absent = async () => { throw new NonConfigure(); };
  const sans = site({ stockage: { lire: absent, ecrire: absent, lireOctets: absent, ecrireOctets: absent, supprimer: absent } });
  const r = await sans.page('/');
  assert.equal(r.statut, 200);
  assert.match(r.html, /<h1/);

  const panne = async () => { throw new Error('réseau'); };
  const enPanne = site({ stockage: { lire: panne, ecrire: panne, lireOctets: panne, ecrireOctets: panne, supprimer: panne } });
  const erreur = console.error;
  console.error = () => {};
  try {
    const p = await enPanne.page('reservations');
    assert.equal(p.statut, 503);
    assert.equal(p.entetes.get('cache-control'), 'no-store');
    assert.equal(p.entetes.get('retry-after'), '120');
    assert.equal(p.entetes.get('vercel-cdn-cache-control'), null);
    assert.match(p.html, /<h1/, 'la page s’affiche quand même');
    assert.equal((await enPanne.page('sitemap.xml')).statut, 503);
  } finally {
    console.error = erreur;
  }
});

test('Search Console : le fichier de validation de Google est publié tel quel (ne jamais le supprimer)', () => {
  // Google vérifie régulièrement sa présence : sans lui, le site perd sa validation dans la Search Console
  const f = new URL('../public/google9c1e7fe67c1540f3.html', import.meta.url);
  assert.equal(fs.readFileSync(f, 'utf8'), 'google-site-verification: google9c1e7fe67c1540f3.html');
  assert.ok(!/Disallow: \/(\n|$)/.test(robotsTxt({ siteUrl: SITE, production: true })), 'robots.txt le laisse lire');
});

test('effets en relief : three.js à la version de package.json, scripts nommés d’après leurs sources, lampion caché sans script', () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.devDependencies.three, VERSION_THREE, 'serveur/site.js : VERSION_THREE doit suivre la version de three dans package.json');
  const { effets } = actifs().navigateur;
  assert.match(effets.ciel, /^\/assets\/ciel\.[0-9a-f]{10}\.js$/);
  assert.match(effets.fete, /^\/assets\/fete\.[0-9a-f]{10}\.js$/);
  const r = creerRendu({ siteUrl: SITE, production: true }).page('404');
  assert.equal(r.statut, 404);
  assert.match(r.html, /class="lampion-404"/);
  assert.match(r.html, /Page introuvable/);
});
