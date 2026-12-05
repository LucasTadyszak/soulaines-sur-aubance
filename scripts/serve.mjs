/* Serveur local : sert dist/ comme Vercel le fait (adresses sans .html, page 404, réécritures et en-têtes
   de vercel.json) et répond à /api/ et aux pages écrites à chaque visite (accueil, fiches des événements…)
   avec le même code que le site en ligne, stockage dans .local-data/.
   Usage : npm run build puis npm start   (PORT=3000 par défaut) */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { chemin } from './lib.mjs';
import { creerApp } from '../serveur/app.js';
import { stockageDeEnv } from '../serveur/stockage.js';

const PORT = Number(process.env.PORT || 3000);
const DIST = chemin('dist');
const config = JSON.parse(fs.readFileSync(chemin('vercel.json'), 'utf8'));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
  '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
};

// Codes de développement, affichés au démarrage ; en ligne, ils viennent des variables d'environnement
const env = {
  ...process.env,
  SESSION_SECRET: process.env.SESSION_SECRET || 'secret-de-developpement-seulement-0123456789abcdef',
  CODE_BENEVOLE: process.env.CODE_BENEVOLE || 'FETE-2027',
  CODE_BUREAU: process.env.CODE_BUREAU || 'BUREAU-2027',
  CODE_SECOURS: process.env.CODE_SECOURS || 'SECOURS-2027',
  PAUSE_ECHEC_MS: process.env.PAUSE_ECHEC_MS || '0',
};
const gerer = creerApp({ stockage: stockageDeEnv(env), env });

const enTetes = pathname => {
  const h = {};
  for (const r of config.headers || []) {
    const re = new RegExp(`^${r.source.replace('(.*)', '.*')}$`);
    if (re.test(pathname)) for (const { key, value } of r.headers) h[key] = value;
  }
  return h;
};

function fichier(pathname) {
  const propre = path.normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
  const candidats = [propre, `${propre}.html`, path.join(propre, 'index.html')];
  for (const c of candidats) {
    const f = path.join(DIST, c);
    if (f.startsWith(DIST) && fs.existsSync(f) && fs.statSync(f).isFile()) return f;
  }
  return null;
}

function envoyer(res, statut, corps, type, extra = {}) {
  res.writeHead(statut, { 'Content-Type': type, ...extra });
  res.end(corps);
}

// Motif d'une règle de vercel.json (« /evenement/:id », « /:page(a|b) », « /api/:path* ») : expression et noms des paramètres
function motif(source) {
  const noms = [];
  const corps = source.replace(/:(\w+)(\([^)]*\))?(\*)?/g, (_, nom, groupe, etoile) => { noms.push(nom); return groupe || (etoile ? '(.*)' : '([^/]+)'); });
  return { re: new RegExp(`^${corps}$`), noms };
}

async function api(req, res, url, destination = null) {
  // Comme sur Vercel : /api/xxx devient /api/app?path=xxx ; une réécriture vers la fonction garde les paramètres de l'adresse
  const cible = new URL(destination || '/api/app', `http://${req.headers.host}`);
  const params = new URLSearchParams(url.search);
  for (const [k, v] of cible.searchParams) params.set(k, v);
  if (!destination) params.set('path', url.pathname.replace(/^\/api\/?/, ''));
  const init = { method: req.method, headers: req.headers };
  if (!['GET', 'HEAD'].includes(req.method)) { init.body = Readable.toWeb(req); init.duplex = 'half'; }
  const r = await gerer(new Request(`http://${req.headers.host}${cible.pathname}?${params}`, init));
  const entetes = {};
  r.headers.forEach((v, k) => { if (k !== 'set-cookie') entetes[k] = v; });
  const cookies = r.headers.getSetCookie();
  if (cookies.length) entetes['set-cookie'] = cookies;
  res.writeHead(r.status, { ...enTetes(url.pathname), ...entetes });
  res.end(Buffer.from(await r.arrayBuffer()));
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    let p = url.pathname;
    if (p.startsWith('/api/') || p === '/api') return await api(req, res, url);
    const securite = enTetes(p);

    // cleanUrls : /agenda.html et /index redirigent vers /agenda et /
    if (/\.html$/.test(p) && p !== '/404.html' && fichier(p)) {
      return envoyer(res, 308, '', 'text/plain', { Location: p.replace(/\/index\.html$/, '/').replace(/\.html$/, '') + url.search });
    }
    // Redirections de vercel.json
    const redirection = (config.redirects || []).find(r => r.source === p);
    if (redirection) return envoyer(res, redirection.permanent ? 308 : 307, '', 'text/plain', { Location: redirection.destination + url.search });
    // Réécritures de vercel.json (seulement s'il n'existe pas de fichier à cette adresse, comme sur Vercel)
    for (const r of config.rewrites || []) {
      if (r.source.startsWith('/api/')) continue;
      const { re, noms } = motif(r.source);
      const m = p.match(re);
      if (!m || fichier(p)) continue;
      const destination = noms.reduce((d, nom, i) => d.replace(new RegExp(`:${nom}\\*?`), m[i + 1] || ''), r.destination);
      if (destination.startsWith('/api/')) return await api(req, res, url, destination);
      p = destination;
      break;
    }
    const f = fichier(p === '/' ? '/index.html' : p);
    if (f) {
      return envoyer(res, 200, fs.readFileSync(f), TYPES[path.extname(f)] || 'application/octet-stream', { ...securite, ...(p.startsWith('/assets/') ? { 'Cache-Control': 'public, max-age=31536000, immutable' } : {}) });
    }
    return envoyer(res, 404, fs.readFileSync(path.join(DIST, '404.html')), TYPES['.html'], securite);
  } catch (e) {
    console.error(e);
    envoyer(res, 500, 'Erreur', 'text/plain');
  }
}).listen(PORT, () => {
  console.log(`Site : http://localhost:${PORT}`);
  console.log(`Codes de développement : bénévoles ${env.CODE_BENEVOLE}, inscription au bureau ${env.CODE_BUREAU}, secours ${env.CODE_SECOURS}`);
});
