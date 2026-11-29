/* Outils communs aux constructions (site de production et maquettes) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const chemin = (...p) => path.join(RACINE, ...p);
const lireJson = f => JSON.parse(fs.readFileSync(chemin('content', `${f}.json`), 'utf8'));
const J = v => JSON.stringify(v);

// L'assemblée générale de site.json, sous la forme d'un événement « association » (voir serveur/evenements.js)
function assoDepart(site) {
  const a = site.assemblee;
  const m = a && /^(\d{1,2}) h(?: (\d{2}))?$/.exec(String(a.heure || ''));
  if (!m || !a.date || !a.lieu) return [];
  return [{ id: 'assemblee-generale', titre: 'Assemblée générale', date: a.date, debut: `${m[1].padStart(2, '0')}:${m[2] || '00'}`, heure: a.heure, lieu: a.lieu }];
}

export const contenu = () => ({ site: lireJson('site'), evenements: lireJson('evenements'), albums: lireJson('albums'), espace: lireJson('espace') });

/* Réglages d'une construction :
   mode      'production' (site) | 'site' (maquette du site) | 'benevoles' (maquette de l'espace bénévoles)
   urls      'chemin' (/agenda) | 'hash' (#/agenda)
   api       true : l'espace bénévoles et les formulaires passent par le back-end
   maintenant  date figée (maquettes) ; absente : la date du jour
   donneesEspace  true : planning et bénévoles de démonstration dans le script (maquettes) */
export function prelude(cfg) {
  const { site, evenements, albums, espace } = contenu();
  const l = [
    `const MODE = ${J(cfg.mode)};`,
    `const URLS_CHEMIN = ${J(cfg.urls === 'chemin')};`,
    `const API_ACTIVE = ${J(!!cfg.api)};`,
    `const AUJOURDHUI = ${cfg.maintenant ? `new Date(${J(cfg.maintenant)})` : 'new Date()'};`,
    `const SITE_URL = ${J(cfg.siteUrl || '')};`,
    `const LOGO = ${J(cfg.logo)};`,
    `const VILLAGE = ${J(cfg.village || '')};`,
    `const BANDEAU = ${J(cfg.bandeau || cfg.village || '')};`,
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
    'const PRIVES = [];',
    'const PHOTOS_PUBLIEES = {};',   // photos approuvées par deux membres du bureau, par album (site : lues auprès du back-end)   // événements privés (bureau, bénévoles) : jamais dans les pages publiques
    'const BROUILLONS = {};',
  ];
  if (cfg.codes) l.push(`const CODES_ESSAI = ${J(cfg.codes)};`);   // maquettes : code saisi -> rôle (ne pas appeler CODES, nom pris par src/espace.js)
  return l.join('\n') + '\n';
}

export const SOURCES = ['illus.js', 'pages.js', 'shell.js', 'outils.js', 'saisies.js', 'assistant.js', 'espace.js', 'app.js'];
export const lireSource = nom => fs.readFileSync(chemin('src', nom), 'utf8');
export const assembler = (cfg, sources = SOURCES) => prelude(cfg) + sources.map(lireSource).join('\n');

/* JS : sans les commentaires (maquettes) ou minifié (site) */
export function js(code, { minifier }) {
  const o = minifier
    ? { minify: true, format: 'iife', target: 'es2020', legalComments: 'none' }
    : { minify: false, target: 'esnext', legalComments: 'none' };
  return esbuild.transformSync(code, o).code;
}

/* Polices du site, dans src/fonts : Inter pour le texte, Caveat Brush pour les titres manuscrits */
export const POLICES = ['inter-latin-opsz-normal', 'caveat-brush-latin'];

/* CSS : polices en données (maquettes) ou en fichiers (site). polices : { nom du fichier sans extension: adresse } */
export function css(polices, { minifier }) {
  let src = fs.readFileSync(chemin('src', 'styles.css'), 'utf8');
  for (const [nom, url] of Object.entries(polices)) src = src.replaceAll(`url("fonts/${nom}.woff2")`, `url("${url}")`);
  return esbuild.transformSync(src, { loader: 'css', minify: !!minifier, legalComments: 'none' }).code;
}

export const dataUri = (fichier, mime) => `data:${mime};base64,${fs.readFileSync(fichier).toString('base64')}`;
export const gabarit = () => fs.readFileSync(chemin('src', 'index.html'), 'utf8');
export const remplir = (page, valeurs) => Object.entries(valeurs).reduce((p, [k, v]) => p.replace(`<!--__${k}__-->`, () => v), page);
