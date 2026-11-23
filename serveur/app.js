/* =====================================================================
   Back-end du site : une seule fonction, qui répond à tout ce qui commence par /api/.
   Ne dépend ni de Vercel ni de Node en particulier (Request → Response) : elle se
   teste telle quelle, avec un stockage dans un dossier.
   ===================================================================== */
import { NOM_COOKIE, signer, verifier, empreinteCode, codesEgaux, lireCookie, ecrireCookie, effacerCookie } from './session.js';
import { Conflit, NonConfigure } from './stockage.js';
import {
  OPERATIONS, OPERATIONS_BUREAU, etatInitial, etatPour, boiteVide, LIMITES, SUJETS, ALBUMS, texte,
} from './regles.js';

const FICHIER_ETAT = 'espace/etat.json';
const FICHIER_BOITE = 'espace/boite.json';
const HEURE = 3600 * 1000;
const STATUTS = { complet: 409, doublon: 409, introuvable: 404, interdit: 403, invalide: 400, occupe: 503, plein: 503 };
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const pause = ms => new Promise(r => setTimeout(r, ms));
const aleatoire = (n = 6) => Math.random().toString(36).slice(2, 2 + n).padEnd(n, '0');

/* ---------- Réponses ---------- */
function reponse(statut, corps, extra = {}) {
  const h = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  for (const [k, v] of Object.entries(extra.entetes || {})) h.append(k, v);
  for (const c of extra.cookies || []) h.append('Set-Cookie', c);
  return new Response(JSON.stringify(corps), { status: statut, headers: h });
}
const erreur = (code, extra) => reponse(STATUTS[code] || 400, { erreur: code, ...(extra || {}) });

/* ---------- Limites de débit (par instance : un frein, pas un mur) ---------- */
function limiteur(max, fenetre) {
  const essais = new Map();
  return {
    atteinte(cle, maintenant) {
      const e = essais.get(cle);
      return !!e && maintenant - e.debut < fenetre && e.n >= max;
    },
    noter(cle, maintenant) {
      const e = essais.get(cle);
      if (!e || maintenant - e.debut >= fenetre) essais.set(cle, { debut: maintenant, n: 1 }); else e.n++;
      if (essais.size > 5000) for (const [k, v] of essais) if (maintenant - v.debut >= fenetre) essais.delete(k);
    },
    oublier(cle) { essais.delete(cle); },
  };
}

export function creerApp({ stockage, env = process.env, maintenant = () => Date.now() }) {
  const secret = env.SESSION_SECRET || '';
  const codes = { benevole: env.CODE_BENEVOLE || '', bureau: env.CODE_BUREAU || '' };
  const echecsCode = limiteur(8, 10 * 60 * 1000);
  const envois = limiteur(25, 10 * 60 * 1000);
  const pauseEchec = env.PAUSE_ECHEC_MS !== undefined ? Number(env.PAUSE_ECHEC_MS) : 500;

  /* ----- Lecture / modification d'un document avec reprises en cas de conflit ----- */
  async function modifier(nom, initial, fn) {
    for (let essai = 0; essai < 6; essai++) {
      const lu = await stockage.lire(nom);
      const valeur = lu ? lu.valeur : initial();
      const res = await fn(valeur);
      if (res && res.erreur) return { ...res, valeur };
      try {
        await stockage.ecrire(nom, valeur, { si: lu ? lu.version : null });
        return { ...(res || {}), valeur };
      } catch (e) {
        if (!(e instanceof Conflit)) throw e;
        await pause(15 + Math.random() * 50 * (essai + 1));
      }
    }
    return { erreur: 'occupe', valeur: null };
  }
  const lireEtat = async () => ((await stockage.lire(FICHIER_ETAT)) || { valeur: etatInitial() }).valeur;
  const lireBoite = async () => ((await stockage.lire(FICHIER_BOITE)) || { valeur: boiteVide() }).valeur;

  /* ----- Session ----- */
  function session(request) {
    const d = verifier(lireCookie(request, NOM_COOKIE), secret, maintenant());
    if (!d || !['benevole', 'bureau'].includes(d.r)) return null;
    if (d.c !== empreinteCode(secret, d.r, codes[d.r])) return null;   // le code a changé depuis
    return { role: d.r, membre: d.m || null };
  }
  function cookieSession(request, { role, membre = null, duree, persistant = false }) {
    const secure = new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
    const jeton = signer({ r: role, m: membre, c: empreinteCode(secret, role, codes[role]), e: maintenant() + duree }, secret);
    return ecrireCookie(jeton, { maxAge: persistant ? Math.floor(duree / 1000) : undefined, secure });
  }
  const cookieEfface = request => effacerCookie(new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https');

  const ip = request => (request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'inconnue').split(',')[0].trim();

  async function corps(request) {
    try { const b = await request.json(); return b && typeof b === 'object' ? b : null; } catch (e) { return null; }
  }

  /* ===================== Formulaires publics ===================== */
  async function lettre(request) {
    const b = await corps(request);
    if (!b) return erreur('invalide');
    if (b.site) return reponse(200, { ok: true });   // champ piège rempli : on fait semblant
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
    if (!EMAIL.test(email) || email.length > 254) return erreur('invalide');
    const r = await modifier(FICHIER_BOITE, boiteVide, boite => {
      if (boite.abonnes.some(a => a.email === email)) return {};
      if (boite.abonnes.length >= LIMITES.abonnes) return { erreur: 'plein' };
      boite.abonnes.push({ id: `a-${aleatoire()}`, email, date: new Date(maintenant()).toISOString() });
      return {};
    });
    return r.erreur ? erreur(r.erreur) : reponse(200, { ok: true });
  }

  async function contact(request) {
    const b = await corps(request);
    if (!b) return erreur('invalide');
    if (b.site) return reponse(200, { ok: true });
    const nom = texte(b.nom, 1, 80);
    const joindre = texte(b.joindre, 6, 120);
    const sujet = SUJETS.includes(b.sujet) ? b.sujet : 'autre';
    const message = typeof b.message === 'string' ? b.message.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\r\n?/g, '\n').trim() : '';
    if (!nom || !joindre || !message || message.length > 3000) return erreur('invalide');
    const r = await modifier(FICHIER_BOITE, boiteVide, boite => {
      if (boite.messages.length >= LIMITES.messages) return { erreur: 'plein' };
      boite.messages.unshift({ id: `m-${aleatoire()}`, date: new Date(maintenant()).toISOString(), nom, joindre, sujet, message, traite: false });
      return {};
    });
    return r.erreur ? erreur(r.erreur) : reponse(200, { ok: true });
  }

  async function photos(request) {
    let f;
    try { f = await request.formData(); } catch (e) { return erreur('invalide'); }
    if (String(f.get('site') || '')) return reponse(200, { ok: true });
    const lot = String(f.get('lot') || '');
    const n = Number(f.get('n'));
    const nom = texte(String(f.get('nom') || ''), 1, 80);
    const email = String(f.get('email') || '').trim().toLowerCase();
    const fete = String(f.get('fete') || '');
    const fichier = f.get('fichier');
    if (!/^[\w-]{8,64}$/.test(lot) || !Number.isInteger(n) || n < 1 || n > LIMITES.photosParLot || !nom || !EMAIL.test(email) || email.length > 254
      || !ALBUMS.some(a => a.id === fete) || !fichier || typeof fichier === 'string') return erreur('invalide');
    const octets = Buffer.from(await fichier.arrayBuffer());
    if (octets.length < 100 || octets.length > 4 * 1024 * 1024 || octets[0] !== 0xff || octets[1] !== 0xd8 || octets[2] !== 0xff) return erreur('invalide');
    const id = `${lot}-${n}`;
    await stockage.ecrireOctets(`photos/${id}.jpg`, octets, 'image/jpeg');
    const r = await modifier(FICHIER_BOITE, boiteVide, boite => {
      let l = boite.photos.find(x => x.id === lot);
      if (!l) {
        if (boite.photos.length >= LIMITES.photos) return { erreur: 'plein' };
        l = { id: lot, date: new Date(maintenant()).toISOString(), nom, email, fete, photos: [], traite: false };
        boite.photos.unshift(l);
      }
      if (!l.photos.includes(id) && l.photos.length < LIMITES.photosParLot) l.photos.push(id);
      return {};
    });
    return r.erreur ? erreur(r.erreur) : reponse(200, { ok: true });
  }

  /* ===================== Espace bénévoles ===================== */
  async function connexion(request) {
    const adresse = ip(request);
    const t = maintenant();
    if (!secret) return reponse(503, { erreur: 'configuration' });
    if (echecsCode.atteinte(adresse, t)) return reponse(429, { erreur: 'trop-d-essais' }, { entetes: { 'Retry-After': '600' } });
    const b = await corps(request);
    const code = b && typeof b.code === 'string' ? b.code.slice(0, 64) : '';
    const role = codesEgaux(code, codes.bureau) ? 'bureau' : codesEgaux(code, codes.benevole) ? 'benevole' : null;
    if (!role) {
      echecsCode.noter(adresse, t);
      await pause(pauseEchec);
      return reponse(401, { erreur: 'code' });
    }
    echecsCode.oublier(adresse);
    const etat = await lireEtat();
    return reponse(200, { role, membres: etat.membres.filter(m => m.role === role).map(({ id, prenom }) => ({ id, prenom, role })) },
      { cookies: [cookieSession(request, { role, duree: 2 * HEURE })] });
  }

  async function infoSession(request) {
    const s = session(request);
    if (!s) return reponse(200, {});
    if (s.membre) return reponse(200, { role: s.role, membre: s.membre });
    const etat = await lireEtat();
    return reponse(200, { role: s.role, membres: etat.membres.filter(m => m.role === s.role).map(({ id, prenom, role }) => ({ id, prenom, role })) });
  }

  async function choisirMembre(request) {
    const s = session(request);
    if (!s) return reponse(401, { erreur: 'session' });
    const b = await corps(request);
    const etat = await lireEtat();
    const m = b && etat.membres.find(x => x.id === b.id && x.role === s.role);
    if (!m) return erreur('invalide');
    const souvenir = !!b.souvenir;
    return reponse(200, { ok: true }, { cookies: [cookieSession(request, { role: s.role, membre: m.id, duree: souvenir ? 90 * 24 * HEURE : 12 * HEURE, persistant: souvenir })] });
  }

  const deconnexion = request => reponse(200, { ok: true }, { cookies: [cookieEfface(request)] });

  async function etat(request) {
    const s = session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    return reponse(200, { etat: etatPour(await lireEtat(), s.role) });
  }

  async function operation(request, nom) {
    const s = session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (OPERATIONS_BUREAU.has(nom) && s.role !== 'bureau') return erreur('interdit');
    const b = await corps(request);
    if (!b) return erreur('invalide');
    const aujourdhui = new Date(maintenant()).toISOString().slice(0, 10);
    const r = await modifier(FICHIER_ETAT, etatInitial, e => {
      if (!e.membres.some(m => m.id === s.membre)) return { erreur: 'interdit' };   // retiré entre-temps
      return OPERATIONS[nom](e, b, s, aujourdhui);
    });
    if (r.erreur) return reponse(STATUTS[r.erreur] || 400, { erreur: r.erreur, ...(r.valeur ? { etat: etatPour(r.valeur, s.role) } : {}) });
    return reponse(200, { ...r.donnees, etat: etatPour(r.valeur, s.role) });
  }

  async function boite(request) {
    const s = session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (s.role !== 'bureau') return erreur('interdit');
    if (request.method === 'GET') return reponse(200, await lireBoite());
    const b = await corps(request);
    if (!b || !['messages', 'photos', 'abonnes'].includes(b.type) || typeof b.id !== 'string') return erreur('invalide');
    const r = await modifier(FICHIER_BOITE, boiteVide, bo => {
      const liste = bo[b.type];
      const k = liste.findIndex(x => x.id === b.id);
      if (k < 0) return { erreur: 'introuvable' };
      if (b.type === 'abonnes') { if (b.traite) liste.splice(k, 1); } else liste[k].traite = !!b.traite;
      return {};
    });
    return r.erreur ? erreur(r.erreur) : reponse(200, r.valeur);
  }

  async function photo(request, id) {
    const s = session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (s.role !== 'bureau') return erreur('interdit');
    if (!/^[\w-]{1,80}$/.test(id)) return erreur('invalide');
    const p = await stockage.lireOctets(`photos/${id}.jpg`);
    if (!p) return erreur('introuvable');
    return new Response(p.octets, { status: 200, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' } });
  }

  /* ===================== Aiguillage ===================== */
  return async function gerer(request) {
    try {
      const url = new URL(request.url);
      let chemin = url.searchParams.get('path');
      if (chemin === null) chemin = url.pathname.replace(/^\/api\/?/, '');
      chemin = chemin.replace(/^\/+|\/+$/g, '');
      const methode = request.method.toUpperCase();

      if (methode === 'POST') {
        // Une requête qui modifie quelque chose doit venir de ce site
        const origine = request.headers.get('origin');
        if (origine) {
          const hote = request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host;
          let ok = false;
          try { ok = new URL(origine).host === hote; } catch (e) { ok = false; }
          if (!ok) return reponse(403, { erreur: 'origine' });
        }
      }

      const publics = { lettre, contact, photos };
      if (methode === 'POST' && publics[chemin]) {
        const adresse = ip(request);
        const t = maintenant();
        if (envois.atteinte(adresse, t)) return reponse(429, { erreur: 'trop-d-envois' }, { entetes: { 'Retry-After': '600' } });
        envois.noter(adresse, t);
        return await publics[chemin](request);
      }

      if (chemin === 'espace/session' && methode === 'GET') return await infoSession(request);
      if (chemin === 'espace/connexion' && methode === 'POST') return await connexion(request);
      if (chemin === 'espace/membre' && methode === 'POST') return await choisirMembre(request);
      if (chemin === 'espace/deconnexion' && methode === 'POST') return deconnexion(request);
      if (chemin === 'espace/etat' && methode === 'GET') return await etat(request);
      if (chemin === 'espace/boite' && (methode === 'GET' || methode === 'POST')) return await boite(request);
      let m;
      if ((m = chemin.match(/^espace\/photo\/([\w-]+)$/)) && methode === 'GET') return await photo(request, m[1]);
      if ((m = chemin.match(/^espace\/([\w-]+)$/)) && methode === 'POST' && Object.hasOwn(OPERATIONS, m[1])) return await operation(request, m[1]);

      return reponse(404, { erreur: 'introuvable' });
    } catch (e) {
      if (e instanceof NonConfigure) return reponse(503, { erreur: 'configuration' });
      console.error('Erreur API :', e && e.stack ? e.stack : e);
      return reponse(500, { erreur: 'serveur' });
    }
  };
}
