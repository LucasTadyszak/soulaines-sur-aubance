/* =====================================================================
   Pages HTML du site public, construites côté serveur avec les fonctions
   du navigateur (src/illus.js, src/pages.js, src/shell.js), exécutées dans
   un bac à sable (node:vm) :
   - à la publication (scripts/build-site.mjs) : les pages qui ne changent pas ;
   - à chaque visite (serveur/app.js, réponse gardée quelques instants par Vercel) :
     l'accueil, les réservations, les fiches des événements, les albums… avec les
     données du stockage, pour que les moteurs de recherche lisent la page complète
     sans exécuter de JavaScript.
   Les fichiers de /assets/ sont nommés d'après les sources qui les produisent :
   la publication, qui les écrit, et la fonction, qui les cite dans ses pages,
   trouvent les mêmes noms chacune de son côté.
   Ce module n'utilise que Node (pas esbuild) : il fait partie de la fonction
   (vercel.json : includeFiles).
   ===================================================================== */
import fs from 'node:fs';
import crypto from 'node:crypto';
import vm from 'node:vm';

const RACINE = new URL('../', import.meta.url);
const lireFichier = (f, codage) => fs.readFileSync(new URL(f, RACINE), codage);
const J = v => JSON.stringify(v);
export const empreinte = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 10);
const attr = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const echapperXml = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// JSON écrit dans une balise <script> : rien ne doit pouvoir la refermer
const jsonDansPage = v => J(v).replace(/</g, '\\u003c');

export const NOM_SITE = 'Comité des Fêtes de Soulaines-sur-Aubance';

/* Adresse publique du site : SITE_URL, sinon le domaine de production donné par Vercel */
export const adresseDuSite = env => (env.SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : '')).replace(/\/+$/, '');
/* Les aperçus (branches de travail) ne doivent jamais être indexés */
export const enProduction = env => !env.VERCEL_ENV || env.VERCEL_ENV === 'production';

/* ---------- Sources ---------- */
export const SOURCES = ['illus.js', 'pages.js', 'shell.js', 'outils.js', 'saisies.js', 'assistant.js', 'espace.js', 'app.js'];
const SOURCES_PAGES = ['illus.js', 'pages.js', 'shell.js'];   // de quoi écrire une page, sans rien toucher au navigateur
export const POLICES = ['inter-latin-opsz-normal', 'caveat-brush-latin'];
export const lireSource = nom => lireFichier(`src/${nom}`, 'utf8');
export const gabarit = () => lireFichier('src/index.html', 'utf8');
export const remplir = (page, valeurs) => Object.entries(valeurs).reduce((p, [k, v]) => p.replace(`<!--__${k}__-->`, () => v), page);
const lireJson = f => JSON.parse(lireFichier(`content/${f}.json`, 'utf8'));
export const contenu = () => ({ site: lireJson('site'), evenements: lireJson('evenements'), albums: lireJson('albums'), espace: lireJson('espace') });

// L'assemblée générale de site.json, sous la forme d'un événement « association » (voir serveur/evenements.js)
function assoDepart(site) {
  const a = site.assemblee;
  const m = a && /^(\d{1,2}) h(?: (\d{2}))?$/.exec(String(a.heure || ''));
  if (!m || !a.date || !a.lieu) return [];
  return [{ id: 'assemblee-generale', titre: 'Assemblée générale', date: a.date, debut: `${m[1].padStart(2, '0')}:${m[2] || '00'}`, heure: a.heure, lieu: a.lieu }];
}

/* Réglages d'une construction :
   mode       'production' (site) | 'site' (maquette du site) | 'benevoles' (maquette de l'espace bénévoles)
   urls       'chemin' (/agenda) | 'hash' (#/agenda)
   api        true : l'espace bénévoles et les formulaires passent par le back-end
   maintenant date figée (maquettes) ; horloge 'serveur' : l'heure de Paris donnée à chaque page (rendu serveur) ;
              sinon la date de l'appareil
   siteUrl    adresse publique (pages construites côté serveur) ; absente : lue sur la page (data-site), ce qui
              garde le script du navigateur identique quelle que soit l'adresse
   donneesEspace  true : planning et bénévoles de démonstration dans le script (maquettes) */
export function prelude(cfg) {
  const { site, evenements, albums, espace } = contenu();
  const l = [
    `const MODE = ${J(cfg.mode)};`,
    `const URLS_CHEMIN = ${J(cfg.urls === 'chemin')};`,
    `const API_ACTIVE = ${J(!!cfg.api)};`,
    `const AUJOURDHUI = ${cfg.maintenant ? `new Date(${J(cfg.maintenant)})` : cfg.horloge === 'serveur' ? 'new Date(HEURE_SERVEUR)' : 'new Date()'};`,
    `const SITE_URL = ${cfg.siteUrl !== undefined ? J(cfg.siteUrl) : "(typeof document !== 'undefined' && document.documentElement.dataset.site) || ''"};`,
    `const LOGO = ${J(cfg.logo)};`,
    `const VILLAGE = ${J(cfg.village || '')};`,
    `const BANDEAU = ${J(cfg.bandeau || cfg.village || '')};`,
    `const BANDEAU_SRCSET = ${J(cfg.bandeauSrcset || '')};`,
    `const EFFETS = ${J(cfg.effets || {})};`,   // scripts des effets en relief (src/effets/), chargés à la demande ; maquettes : déjà dans la page   // tailles de la photo d'accueil (site) : le téléphone charge la plus petite qui suffit
    `const CONTACT = ${J(site.contact)};`,
    `const ASSEMBLEE = ${J(site.assemblee || null)};`,
    `const ASSOCIATION = ${J(assoDepart(site))};`,   // rubrique « L'association » (lue auprès du back-end sur le site)
    `const DOCUMENTS = ${J(site.documents || [])};`,
    `const BUREAU = ${J(site.bureau || [])};`,
    `const PARTENAIRES = ${J(site.partenaires || [])};`,
    `const SOUTIENS = ${J(site.soutiens)};`,
    `const EVENEMENTS = ${J(evenements)};`,
    `const ALBUMS = ${J(albums)};`,
    `const MODELES = ${J(espace.modeles)};`,
    `const ILLU_MODELE = ${J(espace.illuModele)};`,
    `const MODELE_FETE = ${J(espace.modeleFete)};`,
    `const MEMBRES = ${cfg.donneesEspace ? J(espace.membres) : '[]'};`,
    `const ORGA = ${cfg.donneesEspace ? J(espace.orga) : '{}'};`,
    `const HISTORIQUE = ${cfg.donneesEspace ? J(espace.historique) : '[]'};`,
    'const PERSO = [];',
    'const PRIVES = [];',   // événements privés (bureau, bénévoles) : jamais dans les pages publiques
    'const PHOTOS_PUBLIEES = {};',   // photos approuvées par deux membres du bureau, par album (site : lues auprès du back-end)
    'const BROUILLONS = {};',
  ];
  if (cfg.codes) l.push(`const CODES_ESSAI = ${J(cfg.codes)};`);   // maquettes : code saisi -> rôle (ne pas appeler CODES, nom pris par src/espace.js)
  return l.join('\n') + '\n';
}
export const assembler = (cfg, sources = SOURCES) => prelude(cfg) + sources.map(lireSource).join('\n');

/* ---------- Fichiers de /assets/ (mis en cache un an : le nom change dès que le contenu change) ---------- */
// À changer si la façon de produire un fichier change alors que ses sources restent les mêmes
const RECETTE = '2';
const IMAGES = { logo: 'logo-comite', village: 'village', bandeau: 'bandeau' };
const TAILLES_BANDEAU = [800, 1280, 1800];
// Effets en relief (src/effets/) : un fichier chacun, regroupé avec three.js à la publication (scripts/build-site.mjs).
// La version de three.js (package.json) compte dans le nom : la changer change le fichier.
export const VERSION_THREE = '0.187.0';
export const EFFETS = { ciel: ['ciel.js'], fete: ['fete.js', `three@${VERSION_THREE}`] };   // src/assets/bandeau-<largeur>.webp ; bandeau.webp fait 2296 px
let ACTIFS = null;
export function actifs() {
  if (ACTIFS) return ACTIFS;
  const fichiers = [];   // { url, source } : ce que la publication copie tel quel
  const brut = (nom, source, ext) => {
    const url = `/assets/${nom}.${empreinte(lireFichier(source))}.${ext}`;
    fichiers.push({ url, source });
    return url;
  };
  const polices = Object.fromEntries(POLICES.map(n => [n, brut(n, `src/fonts/${n}.woff2`, 'woff2')]));
  const images = Object.fromEntries(Object.entries(IMAGES).map(([k, n]) => [k, brut(n, `src/assets/${n}.webp`, 'webp')]));
  const bandeauSrcset = [...TAILLES_BANDEAU.map(l => `${brut(`bandeau-${l}`, `src/assets/bandeau-${l}.webp`, 'webp')} ${l}w`), `${images.bandeau} 2296w`].join(', ');
  const effets = Object.fromEntries(Object.entries(EFFETS).map(([nom, [source, ...autres]]) =>
    [nom, `/assets/${nom}.${empreinte(RECETTE + lireSource(`effets/${source}`) + autres.join())}.js`]));
  // Le script du navigateur : les mêmes réglages partout (il ne contient pas l'adresse du site)
  const navigateur = { mode: 'production', urls: 'chemin', api: true, ...images, bandeauSrcset, effets };
  ACTIFS = {
    fichiers, polices, navigateur,
    feuille: `/assets/site.${empreinte(RECETTE + J(polices) + lireSource('styles.css'))}.css`,
    script: `/assets/app.${empreinte(RECETTE + assembler(navigateur))}.js`,
  };
  return ACTIFS;
}

/* ---------- robots.txt ---------- */
export function robotsTxt({ siteUrl = '', production = true } = {}) {
  if (!production) return 'User-agent: *\nDisallow: /\n';   // aperçu d'une branche de travail
  return [
    'User-agent: *',
    'Allow: /',
    // Images publiques servies par le back-end : moteurs d'images et aperçus de partage doivent pouvoir les lire
    'Allow: /api/evenement-image/',
    'Allow: /api/photo/',
    'Allow: /api/partenaire-image/',
    'Allow: /api/bureau-photo/',
    // Documents joints aux fêtes publiques (programme en PDF, affiche…) ; ceux des événements privés répondent 401
    'Allow: /api/evenement-document/',
    'Disallow: /api/',
    ...(siteUrl ? ['', `Sitemap: ${siteUrl}/sitemap.xml`] : []),
  ].join('\n') + '\n';
}

/* ---------- Pages ---------- */
// Heure de Paris, sans fuseau : les pages lisent le jour et l'heure comme sur un appareil réglé en France
const heureDeParis = t => new Date(t).toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }).replace(' ', 'T');
const marquer = (html, section) => html.replaceAll(`data-nav="${section}"`, `data-nav="${section}" aria-current="page"`);

export function creerRendu({ siteUrl = '', production = true } = {}) {
  const a = actifs();
  const modele = gabarit();
  const code = new vm.Script(prelude({ ...a.navigateur, siteUrl, horloge: 'serveur' }) + SOURCES_PAGES.map(lireSource).join('\n'), { filename: 'pages.js' });

  // Un bac neuf par page : la date du jour et les données du moment, rien ne passe d'une visite à l'autre
  function bac(donnees, maintenant) {
    const ctx = vm.createContext({ URLSearchParams, URL, console, HEURE_SERVEUR: heureDeParis(maintenant), DONNEES_SERVEUR: donnees ? J(donnees) : null });
    code.runInContext(ctx);
    if (donnees) vm.runInContext('appliquerDonnees(JSON.parse(DONNEES_SERVEUR))', ctx);
    return ctx;
  }
  const calculer = (ctx, expression) => JSON.parse(vm.runInContext(`JSON.stringify(${expression})`, ctx));

  function documentHtml(route, r, donnees) {
    const m = r.meta;
    const indexer = production && !m.privee && !r.inconnue;
    const url = `${siteUrl}${route ? `/${route}` : '/'}`;
    const image = m.image ? { url: `${siteUrl}${m.image}`, alt: m.imageAlt || m.titre } : { url: `${siteUrl}/og.png`, alt: `Logo du ${NOM_SITE}`, largeur: 1200, hauteur: 630 };
    const ld = r.ld && r.ld.length ? { '@context': 'https://schema.org', '@graph': r.ld } : null;
    const tete = [
      `<title>${attr(r.titre)}</title>`,
      `<meta name="description" content="${attr(m.description)}">`,
      indexer ? '' : '<meta name="robots" content="noindex">',
      siteUrl && indexer ? `<link rel="canonical" href="${attr(url)}">` : '',
      '<meta name="theme-color" content="#FFFFFF">',
      '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">',
      '<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">',
      '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
      '<link rel="manifest" href="/manifest.webmanifest">',
      '<meta property="og:type" content="website">',
      '<meta property="og:locale" content="fr_FR">',
      `<meta property="og:site_name" content="${attr(NOM_SITE)}">`,
      `<meta property="og:title" content="${attr(r.titre)}">`,
      `<meta property="og:description" content="${attr(m.description)}">`,
      siteUrl ? `<meta property="og:url" content="${attr(url)}">` : '',
      siteUrl ? `<meta property="og:image" content="${attr(image.url)}">` : '',
      siteUrl && image.largeur ? `<meta property="og:image:width" content="${image.largeur}"><meta property="og:image:height" content="${image.hauteur}">` : '',
      siteUrl ? `<meta property="og:image:alt" content="${attr(image.alt)}">` : '',
      `<meta name="twitter:card" content="${m.image ? 'summary' : 'summary_large_image'}">`,
      ...POLICES.map(n => `<link rel="preload" href="${a.polices[n]}" as="font" type="font/woff2" crossorigin>`),
      `<link rel="stylesheet" href="${a.feuille}">`,
      ld ? `<script type="application/ld+json">${jsonDansPage(ld)}</script>` : '',
    ].filter(Boolean).join('\n');
    const page = remplir(modele, {
      TETE: tete,
      ENTETE: marquer(r.entete, r.section),
      MENU: '',   // le menu des téléphones est écrit par le script à l'ouverture de la page : la navigation n'est qu'une fois dans le code
      CONTENU: r.html,
      PIED: r.pied,
      // Les données qui ont servi à écrire la page : le script s'en sert pour son premier affichage, identique à la page reçue
      SCRIPTS: (donnees ? `<script type="application/json" id="donnees-page">${jsonDansPage(donnees)}</script>\n` : '') + `<script src="${a.script}" defer></script>`,
    });
    // data-apercu : publication hors production, que le script ne rend jamais indexable (voir majMeta dans src/app.js)
    return page.replace('<html lang="fr">', `<html lang="fr" data-pre="1"${siteUrl ? ` data-site="${attr(siteUrl)}"` : ''}${production ? '' : ' data-apercu="1"'}>`);
  }

  /* Une page complète.
     route       chemin sans « / » au début ('' : accueil ; 'evenement/belote'…)
     donnees     données publiques du stockage (voir serveur/app.js : donneesPubliques) ; absentes : celles de content/
     params      paramètres de l'adresse (ex. « sujet=benevole »)
     chargement  { section, meta } : page d'attente que le script remplit (espace bénévoles, réservation)
     Renvoie { statut: 200 | 404, indexable, html } */
  function page(route, { donnees = null, params = '', maintenant = Date.now(), chargement = null } = {}) {
    const ctx = bac(donnees, maintenant);
    Object.assign(ctx, { ROUTE: route, PARAMS: String(params || ''), CHARGEMENT: chargement ? chargement.section : null });
    const r = calculer(ctx, `(() => {
      const p = CHARGEMENT ? { html: pageChargement(), section: CHARGEMENT, inconnue: false } : pageDe(ROUTE, new URLSearchParams(PARAMS));
      const chemin = p.inconnue ? '404' : ROUTE;
      const m = metaDe(chemin);
      return {
        inconnue: !!p.inconnue, section: p.section, html: finaliser(p.html), meta: m, titre: titreComplet(m.titre, m.titreExact),
        ld: p.inconnue || CHARGEMENT ? null : donneesStructurees(chemin), entete: finaliser(enteteHtml()), pied: finaliser(piedHtml()),
      };
    })()`);
    if (chargement && chargement.meta) {
      r.meta = { ...r.meta, ...chargement.meta };
      if (chargement.meta.titre) r.titre = chargement.meta.titre;
    }
    return { statut: r.inconnue ? 404 : 200, indexable: production && !r.meta.privee && !r.inconnue, html: documentHtml(route, r, donnees) };
  }

  /* Plan du site : les pages publiques indexables (événements, albums qui ont des photos…) */
  function planDuSite({ donnees = null, maintenant = Date.now(), base = siteUrl } = {}) {
    const pages = calculer(bac(donnees, maintenant), 'pagesPubliques()');
    const priorite = c => (c === '' ? '1.0' : c === 'reservations' ? '0.9' : c.startsWith('evenement/') ? '0.8' : c.startsWith('album/') ? '0.6' : '0.5');
    const lignes = pages.map(p => `  <url><loc>${echapperXml(`${base}${p.chemin ? `/${p.chemin}` : '/'}`)}</loc>${
      /^\d{4}-\d{2}-\d{2}/.test(p.maj || '') ? `<lastmod>${p.maj.slice(0, 10)}</lastmod>` : ''}<priority>${priorite(p.chemin)}</priority></url>`);
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lignes.join('\n')}\n</urlset>\n`;
  }

  return { page, planDuSite };
}
