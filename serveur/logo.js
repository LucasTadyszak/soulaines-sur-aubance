/* =====================================================================
   Recherche du logo d'un partenaire à partir de l'adresse de son site.
   On lit la page d'accueil, on repère ses icônes (apple-touch-icon, icône du
   site, image de partage), puis /favicon.ico. Le serveur télécharge des adresses
   saisies par un humain : on n'accepte que http(s), jamais une adresse interne
   (localhost, réseau privé), à chaque redirection, avec taille et durée limitées.
   ===================================================================== */
import dns from 'node:dns/promises';
import net from 'node:net';

const MAX_PAGE = 600 * 1024;
const MAX_IMAGE = 1024 * 1024;
const DELAI = 6000;
const REDIRECTIONS = 4;

// Adresse IP privée, locale ou réservée : interdite
export function ipInterne(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  if (net.isIPv6(ip)) {
    const t = ip.toLowerCase();
    const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(t);
    if (v4) return ipInterne(v4[1]);
    return t === '::' || t === '::1' || /^f[cd]/.test(t) || /^fe[89ab]/.test(t) || t.startsWith('ff');
  }
  return true;
}

async function hoteAutorise(hote, resoudre) {
  if (net.isIP(hote)) return !ipInterne(hote);
  if (!hote.includes('.') || /\.(local|internal|localhost)$/i.test(hote)) return false;
  try {
    const adresses = await resoudre(hote);
    return adresses.length > 0 && adresses.every(a => !ipInterne(a));
  } catch (e) { return false; }
}
const resoudreDns = async h => (await dns.lookup(h, { all: true })).map(a => a.address);

// Télécharge une adresse en vérifiant chaque redirection ; renvoie { octets, type, url } ou null
async function telecharger(adresse, max, { recuperer, resoudre }) {
  let courante = adresse;
  for (let saut = 0; saut <= REDIRECTIONS; saut++) {
    let u;
    try { u = new URL(courante); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || (u.port && !['80', '443'].includes(u.port))) return null;
    if (!(await hoteAutorise(u.hostname.replace(/^\[|\]$/g, ''), resoudre))) return null;
    let r;
    try {
      r = await recuperer(u.href, { redirect: 'manual', signal: AbortSignal.timeout(DELAI), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ComiteFetesBot/1.0)', Accept: 'text/html,image/*;q=0.9,*/*;q=0.5' } });
    } catch (e) { return null; }
    if (r.status >= 300 && r.status < 400) {
      const l = r.headers.get('location');
      if (!l) return null;
      courante = new URL(l, u).href;
      continue;
    }
    if (r.status !== 200 || !r.body) return null;
    const annonce = Number(r.headers.get('content-length') || 0);
    if (annonce > max) return null;
    const morceaux = [];
    let total = 0;
    try {
      for await (const m of r.body) {
        total += m.length;
        if (total > max) return null;
        morceaux.push(Buffer.from(m));
      }
    } catch (e) { return null; }
    return { octets: Buffer.concat(morceaux), type: (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase(), url: u.href };
  }
  return null;
}

// Type d'image reconnu à ses premiers octets (jamais sur la foi du serveur distant) ; SVG exclu
export function typeImage(o) {
  if (o.length < 16) return null;
  if (o[0] === 0x89 && o[1] === 0x50 && o[2] === 0x4e && o[3] === 0x47) return 'image/png';
  if (o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff) return 'image/jpeg';
  if (o.toString('latin1', 0, 4) === 'GIF8') return 'image/gif';
  if (o.toString('latin1', 0, 4) === 'RIFF' && o.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (o[0] === 0 && o[1] === 0 && o[2] === 1 && o[3] === 0) return 'image/x-icon';
  return null;
}

const attributs = balise => {
  const a = {};
  for (const m of balise.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) a[m[1].toLowerCase()] = (m[2] ?? m[3] ?? m[4] ?? '').trim();
  return a;
};

// Icônes annoncées par la page, de la plus intéressante à la moins : [{ url, poids }]
export function iconesDeLaPage(html, base) {
  const trouvees = [];
  const ajouter = (href, poids) => { try { trouvees.push({ url: new URL(href.replace(/&amp;/g, '&'), base).href, poids }); } catch (e) { /* adresse illisible */ } };
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const a = attributs(m[0]);
    if (!a.href) continue;
    const rel = (a.rel || '').toLowerCase().split(/\s+/);
    const taille = Math.max(0, ...(a.sizes || '').split(/\s+/).map(s => Number(s.split('x')[0]) || 0));
    if (rel.includes('apple-touch-icon') || rel.includes('apple-touch-icon-precomposed')) ajouter(a.href, 1000 + taille);
    else if (rel.includes('icon')) { if (!/\.svg(\?|$)/i.test(a.href) && !/svg/.test(a.type || '')) ajouter(a.href, 500 + taille); }
  }
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attributs(m[0]);
    if (/^og:image(:secure_url)?$/i.test(a.property || '') && a.content) ajouter(a.content, 100);
  }
  ajouter('/favicon.ico', 1);
  const vues = new Set();
  return trouvees.sort((x, y) => y.poids - x.poids).filter(i => !vues.has(i.url) && vues.add(i.url));
}

// { logo: { octets, type, source } } ou { erreur: 'invalide' | 'introuvable' }
export async function chercherLogo(site, { recuperer = fetch, resoudre = resoudreDns } = {}) {
  let t = String(site || '').trim();
  if (!t || t.length > 300) return { erreur: 'invalide' };
  if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = `https://${t}`;
  let u;
  try { u = new URL(t); } catch (e) { return { erreur: 'invalide' }; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || !u.hostname.includes('.')) return { erreur: 'invalide' };
  const options = { recuperer, resoudre };
  const page = await telecharger(u.href, MAX_PAGE, options);
  const base = page ? page.url : u.href;
  const candidats = page && /html/.test(page.type) ? iconesDeLaPage(page.octets.toString('utf8'), base) : iconesDeLaPage('', base);
  for (const c of candidats.slice(0, 6)) {
    const img = await telecharger(c.url, MAX_IMAGE, options);
    const type = img && typeImage(img.octets);
    if (type) return { logo: { octets: img.octets, type, source: img.url } };
  }
  return { erreur: 'introuvable' };
}
