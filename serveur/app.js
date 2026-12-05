/* =====================================================================
   Back-end du site : une seule fonction, qui répond à tout ce qui commence par /api/.
   Ne dépend ni de Vercel ni de Node en particulier (Request → Response) : elle se
   teste telle quelle, avec un stockage dans un dossier.
   ===================================================================== */
import crypto from 'node:crypto';
import { NOM_COOKIE, signer, verifier, empreinteCode, codesEgaux, normaliserCode, lireCookie, ecrireCookie, effacerCookie } from './session.js';
import { Conflit, NonConfigure } from './stockage.js';
import {
  OPERATIONS, OPERATIONS_BUREAU, OPERATIONS_PRESIDENT, etatInitial, etatPour, boiteVide, LIMITES, SUJETS, ALBUMS, texte, coordonnee,
  normaliserBoite, normaliserLot, deciderPhoto, vueBoite, photoPubliee, DECISIONS_PHOTO,
  demanderBureau, secoursBureau, modifierProfil,
} from './regles.js';
import {
  hacherMdp, mdpCorrect, mdpValide, emailNormalise, empreinteCompte, compteParId, compteParEmail, comptesDe, bureauPublic, MDP_MIN,
} from './comptes.js';
import { creerJournal, MOIS, nomMois } from './journal.js';
import { chercherLogo } from './logo.js';
import { FICHIER_PARTENAIRES, MAX_PARTENAIRES, IMAGE_PARTENAIRE, documentInitial as partenairesInitial, fabriquerPartenaire, partenairesPublics } from './partenaires.js';
import { FICHIER_ALBUMS, MAX_ALBUMS, documentInitial as albumsInitial, fabriquerAlbum, albumsManuels } from './albums.js';
import { FICHIER_EVENEMENTS, documentInitial, albumsDesFetes, fabriquerFiche, identifiantLibre, adresseLibre, formeAdresse, MAX_ANCIENNES, champsModifies, publiques, privesPour, associationPubliques, estPublic, fichiersDocuments, DOC_PREFIXE, MAX_EVENEMENTS, IMAGE_ID } from './evenements.js';
import { creerRendu, adresseDuSite, enProduction } from './site.js';

const FICHIER_ETAT = 'espace/etat.json';
const FICHIER_BOITE = 'espace/boite.json';
const FICHIER_ACCES = 'espace/acces.json';   // codes modifiables depuis le site : bénévoles et inscription au bureau
const CODE_MIN = 6;
const HEURE = 3600 * 1000;
const STATUTS = { type: 415, complet: 409, utilise: 409, doublon: 409, planning: 409, introuvable: 404, interdit: 403, mdp: 403, attente: 403, identifiants: 401, invalide: 400, 'code-court': 400, 'code-pris': 409, occupe: 503, plein: 503, configuration: 503 };
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const pause = ms => new Promise(r => setTimeout(r, ms));
const aleatoire = (n = 6) => Math.random().toString(36).slice(2, 2 + n).padEnd(n, '0');

/* ---------- Réponses ---------- */
function reponse(statut, corps, extra = {}) {
  const h = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' });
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

export function creerApp({ stockage, env = process.env, maintenant = () => Date.now(), albums: albumsFixes = ALBUMS, externe = {}, http = globalThis.fetch }) {   // externe : { recuperer, resoudre } remplaçables dans les tests
  const secret = env.SESSION_SECRET || '';
  // CODE_BENEVOLE : entrée des bénévoles. CODE_BUREAU : à donner aux personnes qui demandent l'accès au bureau (il ne suffit pas à entrer).
  // CODE_SECOURS : détenu par la personne qui gère l'hébergement ; sert si la présidence a perdu son accès ou si le poste est vacant.
  const codes = { benevole: env.CODE_BENEVOLE || '', bureau: env.CODE_BUREAU || '', secours: env.CODE_SECOURS || '' };
  const journal = creerJournal(stockage, maintenant);
  const VISITEUR = { id: null, prenom: 'Visiteur', role: 'public' };

  /* Alerte push sur le téléphone du bureau (service ntfy : application gratuite, sans compte).
     NTFY_URL = adresse du sujet, par ex. https://ntfy.sh/un-nom-long-et-secret. Sans cette variable, rien n'est envoyé.
     Le texte ne contient jamais le nom, l'e-mail ni le message du visiteur : il dit seulement qu'il faut ouvrir Gestion.
     Un échec (réseau, service en panne) ne doit jamais faire échouer l'envoi du visiteur : on l'écrit dans les logs. */
  async function alerter(titre, texteAlerte, { urgent = false } = {}) {
    const url = (env.NTFY_URL || '').trim();
    if (!url || typeof http !== 'function') return;
    try {
      const h = { Title: titre, Tags: urgent ? 'warning' : 'incoming_envelope', Priority: urgent ? '4' : '3' };
      const site = (env.SITE_URL || '').trim();
      if (/^https:\/\//.test(site)) h.Click = `${site.replace(/\/+$/, '')}/benevoles`;
      const r = await http(url, { method: 'POST', headers: h, body: texteAlerte, signal: AbortSignal.timeout(3000) });
      if (!r.ok) console.error(JSON.stringify({ msg: 'alerte', statut: r.status }));
    } catch (e) {
      console.error(JSON.stringify({ msg: 'alerte', erreur: String((e && e.name) || e) }));
    }
  }
  const journaux = env.LOGS_HTTP !== '0';   // logs du serveur (visibles dans Vercel → Logs) ; « 0 » les coupe (tests)
  const echecsCode = limiteur(8, 10 * 60 * 1000);
  const echecsEmail = limiteur(10, 60 * 60 * 1000);
  const envois = limiteur(25, 10 * 60 * 1000);
  // Photos : une requête par photo, mais la limite compte les envois complets (lots) ; un garde-fou plus large borne les requêtes brutes
  const photosRequetes = limiteur(300, 10 * 60 * 1000);
  const lotsVus = new Map();   // « adresse|lot » → début : un lot déjà compté ne l'est plus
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
    console.warn(JSON.stringify({ t: new Date().toISOString(), msg: 'stockage', erreur: 'conflits-repetes', document: nom }));
    return { erreur: 'occupe', valeur: null };
  }
  const lireEtat = async () => ((await stockage.lire(FICHIER_ETAT)) || { valeur: etatInitial() }).valeur;
  // Code des bénévoles : celui que la présidence a choisi sur le site, sinon CODE_BENEVOLE (hébergement)
  const lireAcces = async () => ((await stockage.lire(FICHIER_ACCES)) || { valeur: { v: 1 } }).valeur;
  const codeBenevole = async () => (await lireAcces()).codeBenevole || codes.benevole;
  const codeBureau = async () => (await lireAcces()).codeBureau || codes.bureau;
  const lireBoite = async () => normaliserBoite(((await stockage.lire(FICHIER_BOITE)) || { valeur: boiteVide() }).valeur);
  const lireVueBoite = async () => vueBoite(((await stockage.lire(FICHIER_BOITE)) || { valeur: boiteVide() }).valeur);
  const lireEvenements = async () => ((await stockage.lire(FICHIER_EVENEMENTS)) || { valeur: documentInitial() }).valeur;
  const lireAlbums = async () => ((await stockage.lire(FICHIER_ALBUMS)) || { valeur: albumsInitial() }).valeur;
  const lirePartenaires = async () => ((await stockage.lire(FICHIER_PARTENAIRES)) || { valeur: partenairesInitial() }).valeur;
  // Albums : ceux du fichier de départ, plus un par fête publique déjà commencée (date du jour à Paris)
  const aujourdhui = () => new Date(maintenant()).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
  const albumsDe = (liste, manuels = []) => {
    const base = [...albumsFixes, ...albumsManuels(manuels).filter(a => !albumsFixes.some(f => f.id === a.id))];
    return [...base, ...albumsDesFetes(liste, aujourdhui()).filter(a => !base.some(f => f.id === a.id))];
  };
  const albumsActuels = async () => { const [ev, al] = await Promise.all([lireEvenements(), lireAlbums()]); return albumsDe(ev.liste, al.liste); };
  // Ce que voit une personne de l'espace ; pour les bénévoles, sans les plannings des événements réservés au bureau
  async function vueEtat(e, s, doc = null) {
    const v = etatPour(e, s.role, s.membre);
    if (s.role === 'bureau') return v;
    const liste = (doc || await lireEvenements()).liste;
    const caches = new Set(liste.filter(x => x.visibilite === 'bureau').map(x => x.id));
    if (caches.size) v.orga = Object.fromEntries(Object.entries(v.orga).filter(([eid]) => !caches.has(eid)));
    return v;
  }

  /* ----- Qui est-ce ? -----
     Bénévoles : le code commun, puis un prénom. Bureau : un compte personnel (e-mail + mot de passe).
     Pour le bureau, chaque requête relit le compte : une personne retirée, ou qui n'est plus présidente,
     perd ses droits tout de suite, sans attendre l'expiration de sa session. */
  const secure = request => new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  function identifier(e, d, codeBen) {
    if (d.r === 'bureau') {
      const c = compteParId(e, d.m);
      if (!c || c.statut !== 'actif' || d.c !== empreinteCompte(secret, c)) return null;
      return { role: 'bureau', membre: c.id, president: !!c.president, compte: c };
    }
    if (d.c !== empreinteCode(secret, 'benevole', codeBen)) return null;
    if (e && d.m && !e.membres.some(m => m.id === d.m && m.role === 'benevole')) return null;   // retiré entre-temps
    return { role: 'benevole', membre: d.m || null, president: false, compte: null };
  }
  async function session(request) {
    const d = verifier(lireCookie(request, NOM_COOKIE), secret, maintenant());
    if (!d || !['benevole', 'bureau'].includes(d.r)) return null;
    if (d.r === 'benevole') return identifier(null, d, await codeBenevole());   // le prénom est vérifié plus loin, avec l'état
    return identifier(await lireEtat(), d);
  }
  function cookieSession(request, { role, membre = null, empreinte, duree, persistant = false }) {
    const jeton = signer({ r: role, m: membre, c: empreinte || empreinteCode(secret, role, codes[role]), e: maintenant() + duree }, secret);
    return ecrireCookie(jeton, { maxAge: persistant ? Math.floor(duree / 1000) : undefined, secure: secure(request) });
  }
  const cookieBureau = (request, compte, souvenir) => cookieSession(request, { role: 'bureau', membre: compte.id, empreinte: empreinteCompte(secret, compte), duree: souvenir ? 30 * 24 * HEURE : 12 * HEURE, persistant: souvenir });
  const cookieEfface = request => effacerCookie(secure(request));
  // Ce qui est écrit dans le journal sur la personne qui agit
  const acteurDe = (e, s) => {
    const c = s.compte || compteParId(e, s.membre);
    const m = e.membres.find(x => x.id === s.membre);
    return { id: s.membre, prenom: (c || m || {}).prenom || 'Inconnu', role: s.role, fonction: c ? c.fonction : undefined };
  };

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
      return { nouveau: true };
    });
    if (!r.erreur && r.nouveau) await journal.noter({ qui: VISITEUR, action: 'lettre.abonnement' });   // jamais l'adresse e-mail
    return r.erreur ? erreur(r.erreur) : reponse(200, { ok: true });
  }

  async function contact(request) {
    const b = await corps(request);
    if (!b) return erreur('invalide');
    if (b.site) return reponse(200, { ok: true });
    const nom = texte(b.nom, 1, 80);
    const joindre = coordonnee(b.joindre);
    const sujet = SUJETS.includes(b.sujet) ? b.sujet : 'autre';
    const message = typeof b.message === 'string' ? b.message.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\r\n?/g, '\n').trim() : '';
    if (!nom || !joindre || !message || message.length > 3000) return erreur('invalide');
    const r = await modifier(FICHIER_BOITE, boiteVide, boite => {
      if (boite.messages.length >= LIMITES.messages) return { erreur: 'plein' };
      boite.messages.unshift({ id: `m-${aleatoire()}`, date: new Date(maintenant()).toISOString(), nom, joindre, sujet, message, traite: false });
      return {};
    });
    if (!r.erreur) {
      await journal.noter({ qui: VISITEUR, action: 'contact.recu', detail: sujet });
      if (sujet === 'photo') await alerter('Retrait de photo demandé', 'Une demande concerne une photo : à traiter vite. Ouvrir Gestion.', { urgent: true });
      else await alerter('Nouveau message', 'Un message est arrivé dans Gestion.');
    }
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
      || !(await albumsActuels()).some(a => a.id === fete) || !fichier || typeof fichier === 'string') return erreur('invalide');
    const octets = Buffer.from(await fichier.arrayBuffer());
    if (octets.length < 100 || octets.length > 4 * 1024 * 1024 || octets[0] !== 0xff || octets[1] !== 0xd8 || octets[2] !== 0xff) return erreur('invalide');
    // Limite de débit : un envoi complet (lot) compte pour un seul, quel que soit son nombre de photos
    const adresse = ip(request);
    const t = maintenant();
    const cleLot = `${adresse}|${lot}`;
    const fenetre = 10 * 60 * 1000;
    const vu = lotsVus.get(cleLot);
    const retard = { entetes: { 'Retry-After': '600' } };
    if (photosRequetes.atteinte(adresse, t)) return reponse(429, { erreur: 'trop-d-envois' }, retard);
    if (vu === undefined || t - vu >= fenetre) {
      if (envois.atteinte(adresse, t)) return reponse(429, { erreur: 'trop-d-envois' }, retard);
      envois.noter(adresse, t);
      lotsVus.set(cleLot, t);
      if (lotsVus.size > 5000) for (const [k, d] of lotsVus) if (t - d >= fenetre) lotsVus.delete(k);
    }
    photosRequetes.noter(adresse, t);
    const id = `${lot}-${n}`;
    await stockage.ecrireOctets(`photos/${id}.jpg`, octets, 'image/jpeg');
    const r = await modifier(FICHIER_BOITE, boiteVide, boite => {
      let l = boite.photos.find(x => x.id === lot);
      if (!l) {
        if (boite.photos.length >= LIMITES.photos) return { erreur: 'plein' };
        l = { id: lot, date: new Date(maintenant()).toISOString(), nom, email, fete, photos: [], traite: false };
        boite.photos.unshift(l);
      }
      normaliserLot(l);
      if (!l.photos.some(p => p.id === id) && l.photos.length < LIMITES.photosParLot) l.photos.push({ id, approuvee: [], refusee: null });
      normaliserLot(l);
      return {};
    });
    if (!r.erreur && n === 1) {
      await journal.noter({ qui: VISITEUR, action: 'photos.recues', cible: { type: 'album', id: fete } });
      await alerter('Nouvelles photos', 'Des photos attendent votre décision dans Gestion.');
    }
    return r.erreur ? erreur(r.erreur) : reponse(200, { ok: true });
  }

  /* ===================== Espace bénévoles ===================== */
  const vueMembres = (etat, role) => etat.membres.filter(m => m.role === role).map(({ id, prenom, role }) => ({ id, prenom, role }));

  async function connexion(request) {
    const adresse = ip(request);
    const t = maintenant();
    if (!secret) return reponse(503, { erreur: 'configuration' });
    if (echecsCode.atteinte(adresse, t)) return reponse(429, { erreur: 'trop-d-essais' }, { entetes: { 'Retry-After': '600' } });
    const b = await corps(request);
    const code = b && typeof b.code === 'string' ? b.code.slice(0, 64) : '';
    const codeBen = await codeBenevole();
    if (!codesEgaux(code, codeBen)) {
      echecsCode.noter(adresse, t);
      await pause(pauseEchec);
      return reponse(401, { erreur: 'code' });
    }
    echecsCode.oublier(adresse);
    const etat = await lireEtat();
    return reponse(200, { role: 'benevole', membres: vueMembres(etat, 'benevole') },
      { cookies: [cookieSession(request, { role: 'benevole', empreinte: empreinteCode(secret, 'benevole', codeBen), duree: 2 * HEURE })] });
  }

  /* ----- Bureau : connexion, demande d'accès, mot de passe, accès de secours ----- */
  async function connexionBureau(request) {
    const adresse = ip(request);
    const t = maintenant();
    if (!secret) return reponse(503, { erreur: 'configuration' });
    const b = await corps(request);
    const mail = emailNormalise(b && b.email).slice(0, 254);
    const cleMail = `mail:${mail}`;
    if (echecsCode.atteinte(adresse, t) || echecsEmail.atteinte(cleMail, t)) return reponse(429, { erreur: 'trop-d-essais' }, { entetes: { 'Retry-After': '600' } });
    const etat = await lireEtat();
    const compte = compteParEmail(etat, mail);
    const ok = await mdpCorrect(b && b.motDePasse, compte);   // même durée de calcul si l'adresse est inconnue
    if (!ok) {
      echecsCode.noter(adresse, t);
      echecsEmail.noter(cleMail, t);
      if (compte) await journal.noter({ qui: { id: compte.id, prenom: compte.prenom, role: 'bureau' }, action: 'connexion.echec' });
      await pause(pauseEchec);
      return reponse(401, { erreur: 'identifiants' });
    }
    echecsCode.oublier(adresse);
    echecsEmail.oublier(cleMail);
    if (compte.statut !== 'actif') return reponse(403, { erreur: 'attente' });
    await journal.noter({ qui: { id: compte.id, prenom: compte.prenom, role: 'bureau', fonction: compte.fonction }, action: 'connexion' });
    return reponse(200, { role: 'bureau', membre: compte.id, president: !!compte.president }, { cookies: [cookieBureau(request, compte, !!(b && b.souvenir))] });
  }

  async function inscriptionBureau(request) {
    const adresse = ip(request);
    const t = maintenant();
    const codeBur = await codeBureau();
    if (!secret || !codeBur) return reponse(503, { erreur: 'configuration' });
    if (echecsCode.atteinte(adresse, t)) return reponse(429, { erreur: 'trop-d-essais' }, { entetes: { 'Retry-After': '600' } });
    const b = await corps(request);
    if (!b) return erreur('invalide');
    if (b.site) return reponse(200, { statut: 'attente' });   // champ piège rempli : on fait semblant
    if (!codesEgaux(typeof b.code === 'string' ? b.code.slice(0, 64) : '', codeBur)) {
      echecsCode.noter(adresse, t);
      await pause(pauseEchec);
      return reponse(401, { erreur: 'code' });
    }
    if (!mdpValide(b.motDePasse)) return reponse(400, { erreur: 'mdp-court', min: MDP_MIN });
    const mdp = await hacherMdp(b.motDePasse);
    const instant = new Date(maintenant()).toISOString();
    const r = await modifier(FICHIER_ETAT, etatInitial, e => demanderBureau(e, { prenom: b.prenom, email: b.email, mdp }, instant));
    if (r.erreur) return reponse(STATUTS[r.erreur] || 400, { erreur: r.erreur, ...(r.champ ? { champ: r.champ } : {}) });
    const c = compteParId(r.valeur, r.donnees.id);
    await journal.noter({ qui: { id: c.id, prenom: c.prenom, role: 'bureau' }, ...r.journal });
    if (r.donnees.statut === 'actif') return reponse(200, { ...r.donnees, role: 'bureau', membre: c.id }, { cookies: [cookieBureau(request, c, false)] });
    return reponse(200, { statut: 'attente' });
  }

  async function changerMotDePasse(request) {
    const s = await session(request);
    if (!s || s.role !== 'bureau') return reponse(401, { erreur: 'session' });
    const adresse = ip(request);
    const t = maintenant();
    if (echecsCode.atteinte(adresse, t)) return reponse(429, { erreur: 'trop-d-essais' }, { entetes: { 'Retry-After': '600' } });
    const b = await corps(request);
    if (!b) return erreur('invalide');
    if (!(await mdpCorrect(b.actuel, s.compte))) { echecsCode.noter(adresse, t); await pause(pauseEchec); return erreur('mdp'); }
    if (!mdpValide(b.nouveau)) return reponse(400, { erreur: 'mdp-court', min: MDP_MIN });
    const mdp = await hacherMdp(b.nouveau);
    const r = await modifier(FICHIER_ETAT, etatInitial, e => {
      const c = compteParId(e, s.membre);
      if (!c || c.statut !== 'actif') return { erreur: 'interdit' };
      c.sel = mdp.sel; c.hash = mdp.hash;
      return { compte: c };
    });
    if (r.erreur) return erreur(r.erreur);
    await journal.noter({ qui: acteurDe(r.valeur, { ...s, compte: r.compte }), action: 'bureau.mdp' });
    return reponse(200, { ok: true }, { cookies: [cookieBureau(request, r.compte, false)] });   // les autres appareils devront se reconnecter
  }

  /* ----- Profil personnel : prénom, nom, e-mail, photo ----- */
  async function changerProfil(request) {
    const s = await session(request);
    if (!s || s.role !== 'bureau') return reponse(401, { erreur: 'session' });
    const b = await corps(request);
    if (!b) return erreur('invalide');
    // Changer d'adresse e-mail (c'est l'identifiant de connexion) demande le mot de passe
    if (emailNormalise(b.email) !== s.compte.email) {
      const adresse = ip(request);
      const t = maintenant();
      if (echecsCode.atteinte(adresse, t)) return reponse(429, { erreur: 'trop-d-essais' }, { entetes: { 'Retry-After': '600' } });
      if (!(await mdpCorrect(b.actuel, s.compte))) { echecsCode.noter(adresse, t); await pause(pauseEchec); return erreur('mdp'); }
    }
    const r = await modifier(FICHIER_ETAT, etatInitial, e => modifierProfil(e, s.membre, b));
    if (r.erreur) return reponse(STATUTS[r.erreur] || 400, { erreur: r.erreur, ...(r.champ ? { champ: r.champ } : {}) });
    if (r.changes.length) await journal.noter({ qui: acteurDe(r.valeur, s), ...r.journal });
    return reponse(200, { ok: true });
  }

  // Photo de profil : un carré JPEG déjà réduit par le navigateur ; l'ancienne image est effacée
  async function changerAvatar(request) {
    const s = await session(request);
    if (!s || s.role !== 'bureau') return reponse(401, { erreur: 'session' });
    let octets = null;
    if ((request.headers.get('content-type') || '').startsWith('multipart/')) {
      let f;
      try { f = await request.formData(); } catch (e) { return erreur('invalide'); }
      const fichier = f.get('fichier');
      if (!fichier || typeof fichier === 'string') return erreur('invalide');
      octets = Buffer.from(await fichier.arrayBuffer());
      if (octets.length < 100 || octets.length > 600 * 1024 || octets[0] !== 0xff || octets[1] !== 0xd8 || octets[2] !== 0xff) return erreur('invalide');
    }   // sans fichier : on retire la photo
    const id = octets ? `av-${aleatoire(6)}${aleatoire(6)}` : null;
    if (id) await stockage.ecrireOctets(`avatars/${id}.jpg`, octets, 'image/jpeg');
    let ancien = null;
    const r = await modifier(FICHIER_ETAT, etatInitial, e => {
      const c = compteParId(e, s.membre);
      if (!c || c.statut !== 'actif') return { erreur: 'interdit' };
      ancien = c.avatar || null;
      if (id) c.avatar = id; else delete c.avatar;
      const m = e.membres.find(x => x.id === c.id);
      if (m) { if (id) m.avatar = id; else delete m.avatar; }
      return { donnees: { avatar: id } };
    });
    if (r.erreur) { if (id) await stockage.supprimer(`avatars/${id}.jpg`).catch(() => {}); return erreur(r.erreur); }
    if (ancien) await stockage.supprimer(`avatars/${ancien}.jpg`).catch(() => {});
    await journal.noter({ qui: acteurDe(r.valeur, s), action: 'bureau.profil', cible: { type: 'compte', id: s.membre, nom: s.compte.prenom }, detail: id ? 'photo' : 'photo retirée' });
    return reponse(200, { avatar: id });
  }
  // Les photos de profil ne sont montrées qu'aux personnes connectées à l'espace
  async function lireAvatar(request, id) {
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (!/^av-[\w-]{8,40}$/.test(id)) return erreur('introuvable');
    const p = await stockage.lireOctets(`avatars/${id}.jpg`);
    if (!p) return erreur('introuvable');
    return new Response(p.octets, { status: 200, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' } });
  }

  // Public : la photo d'un membre du bureau, seulement tant qu'elle est celle d'un compte actif (elle apparaît sur la page « Le comité »)
  async function photoBureau(id) {
    if (!/^av-[\w-]{8,40}$/.test(id)) return erreur('introuvable');
    const e = await lireEtat();
    if (!comptesDe(e).some(c => c.statut === 'actif' && c.avatar === id)) return erreur('introuvable');
    const p = await stockage.lireOctets(`avatars/${id}.jpg`);
    if (!p) return erreur('introuvable');
    return new Response(p.octets, { status: 200, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' } });
  }

  async function secours(request) {
    const adresse = ip(request);
    const t = maintenant();
    if (!secret || !codes.secours) return reponse(503, { erreur: 'configuration' });
    if (echecsCode.atteinte(adresse, t)) return reponse(429, { erreur: 'trop-d-essais' }, { entetes: { 'Retry-After': '600' } });
    const b = await corps(request);
    if (!b) return erreur('invalide');
    if (!codesEgaux(typeof b.code === 'string' ? b.code.slice(0, 64) : '', codes.secours)) {
      echecsCode.noter(adresse, t);
      await pause(pauseEchec);
      return reponse(401, { erreur: 'code' });
    }
    const veutMdp = b.motDePasse !== undefined && b.motDePasse !== '';
    if (veutMdp && !mdpValide(b.motDePasse)) return reponse(400, { erreur: 'mdp-court', min: MDP_MIN });
    const mdp = veutMdp ? await hacherMdp(b.motDePasse) : null;
    const instant = new Date(maintenant()).toISOString();
    const r = await modifier(FICHIER_ETAT, etatInitial, e => secoursBureau(e, { email: b.email, mdp, president: b.president === true }, instant));
    if (r.erreur) return erreur(r.erreur);
    await journal.noter({ qui: { id: null, prenom: 'Accès de secours', role: 'secours' }, ...r.journal });
    return reponse(200, { ok: true });
  }

  async function infoSession(request) {
    const s = await session(request);
    if (!s) return reponse(200, {});
    if (s.role === 'bureau') return reponse(200, { role: 'bureau', membre: s.membre, president: s.president });
    if (s.membre) return reponse(200, { role: s.role, membre: s.membre });
    return reponse(200, { role: s.role, membres: vueMembres(await lireEtat(), 'benevole') });
  }

  /* ----- Codes d'accès (bénévoles, inscription au bureau) : lus et changés par la présidence, depuis le site ----- */
  async function codeAcces(request, type) {
    const champ = type === 'bureau' ? 'codeBureau' : 'codeBenevole';
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (s.role !== 'bureau' || !s.president) return erreur('interdit');
    if (request.method === 'GET') {
      const a = await lireAcces();
      return reponse(200, { code: a[champ] || codes[type], personnalise: !!a[champ] });
    }
    const adresse = ip(request);
    const t = maintenant();
    if (echecsCode.atteinte(adresse, t)) return reponse(429, { erreur: 'trop-d-essais' }, { entetes: { 'Retry-After': '600' } });
    const b = await corps(request);
    if (!b) return erreur('invalide');
    if (!(await mdpCorrect(b.motDePasse, s.compte))) { echecsCode.noter(adresse, t); await pause(pauseEchec); return erreur('mdp'); }
    const code = typeof b.code === 'string' ? b.code.trim() : '';
    if (code.length > 64 || /[\u0000-\u001f\u007f<>]/.test(code)) return erreur('invalide');
    const n = normaliserCode(code);
    if (n.length < CODE_MIN) return erreur('code-court', { min: CODE_MIN });
    // Trois codes distincts : le code du bureau n'ouvre jamais l'espace des bénévoles, et inversement
    const autres = [type === 'bureau' ? await codeBenevole() : await codeBureau(), codes.secours];
    if (autres.some(x => normaliserCode(x) === n)) return erreur('code-pris');
    const r = await modifier(FICHIER_ACCES, () => ({ v: 1 }), a => { a[champ] = code; a.modifie = new Date(maintenant()).toISOString(); return {}; });
    if (r.erreur) return erreur(r.erreur);
    await journal.noter({ qui: acteurDe(await lireEtat(), s), action: `acces.code-${type}` });   // jamais le code lui-même
    return reponse(200, { ok: true, code, personnalise: true });
  }

  async function choisirMembre(request) {
    const s = await session(request);
    if (!s || s.role !== 'benevole') return reponse(401, { erreur: 'session' });
    const b = await corps(request);
    const etat = await lireEtat();
    const m = b && etat.membres.find(x => x.id === b.id && x.role === 'benevole');
    if (!m) return erreur('invalide');
    const souvenir = !!b.souvenir;
    await journal.noter({ qui: { id: m.id, prenom: m.prenom, role: 'benevole' }, action: 'connexion' });
    return reponse(200, { ok: true }, { cookies: [cookieSession(request, { role: 'benevole', membre: m.id, empreinte: empreinteCode(secret, 'benevole', await codeBenevole()), duree: souvenir ? 90 * 24 * HEURE : 12 * HEURE, persistant: souvenir })] });
  }

  const deconnexion = request => reponse(200, { ok: true }, { cookies: [cookieEfface(request)] });

  async function etat(request) {
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    // Les événements privés suivent l'état : chacun ne reçoit que ceux qu'il a le droit de voir
    const [e, doc] = await Promise.all([lireEtat(), lireEvenements()]);
    return reponse(200, { etat: { ...(await vueEtat(e, s, doc)), prives: privesPour(doc.liste, s.role) } });
  }

  async function operation(request, nom) {
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (OPERATIONS_BUREAU.has(nom) && s.role !== 'bureau') return erreur('interdit');
    if (OPERATIONS_PRESIDENT.has(nom) && !s.president) return erreur('interdit');
    const b = await corps(request);
    if (!b) return erreur('invalide');
    delete b.mdp;   // jamais fourni par le navigateur : calculé ici
    if (nom === 'presidence-passer') {
      // Geste important : la présidence confirme avec son mot de passe
      const adresse = ip(request);
      const t = maintenant();
      if (echecsCode.atteinte(adresse, t)) return reponse(429, { erreur: 'trop-d-essais' }, { entetes: { 'Retry-After': '600' } });
      if (!(await mdpCorrect(b.motDePasse, s.compte))) { echecsCode.noter(adresse, t); await pause(pauseEchec); return erreur('mdp'); }
    }
    if (nom === 'compte-mdp') {
      if (!mdpValide(b.motDePasse)) return reponse(400, { erreur: 'mdp-court', min: MDP_MIN });
      b.mdp = await hacherMdp(b.motDePasse);
    }
    delete b.motDePasse;
    const ctx = { evenements: nom === 'manifestation' ? (await lireEvenements()).liste : undefined, maintenant: new Date(maintenant()).toISOString(), verifierPiece };
    const aujourdhui = new Date(maintenant()).toISOString().slice(0, 10);
    let acteur = null;
    const codeBen = await codeBenevole();
    const r = await modifier(FICHIER_ETAT, etatInitial, e => {
      const qui = identifier(e, { r: s.role, m: s.membre, c: s.role === 'bureau' ? empreinteCompte(secret, s.compte) : empreinteCode(secret, 'benevole', codeBen) }, codeBen);
      if (!qui || !e.membres.some(m => m.id === s.membre)) return { erreur: 'interdit' };   // retiré entre-temps
      if (OPERATIONS_PRESIDENT.has(nom) && !qui.president) return { erreur: 'interdit' };
      acteur = acteurDe(e, qui);
      return OPERATIONS[nom](e, b, qui, aujourdhui, ctx);
    });
    if (r.erreur) return reponse(STATUTS[r.erreur] || 400, { erreur: r.erreur, ...(r.valeur ? { etat: await vueEtat(r.valeur, s) } : {}) });
    if (r.journal) await journal.noter({ qui: acteur, ...r.journal });
    // Message du suivi retiré : sa pièce jointe est effacée
    if (nom === 'etape-suivi-supprimer' && r.donnees && r.donnees.piece && PIECE_ID.test(r.donnees.piece)) await stockage.supprimer(`pieces/${r.donnees.piece.replace(/-([a-z]+)$/, '.$1')}`).catch(() => {});
    return reponse(200, { ...r.donnees, etat: await vueEtat(r.valeur, s) });
  }

  async function boite(request) {
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (s.role !== 'bureau') return erreur('interdit');
    if (request.method === 'GET') return reponse(200, await lireVueBoite());
    const b = await corps(request);
    if (!b || !['messages', 'abonnes'].includes(b.type) || typeof b.id !== 'string') return erreur('invalide');   // photos : décision photo par photo (espace/photos)
    const supprime = b.type === 'messages' && b.supprimer === true;   // un message n'est jamais effacé par « traité » : seulement ici
    const r = await modifier(FICHIER_BOITE, boiteVide, bo => {
      const liste = bo[b.type];
      const k = liste.findIndex(x => x.id === b.id);
      if (k < 0) return { erreur: 'introuvable' };
      if (b.type === 'abonnes') { if (b.traite) liste.splice(k, 1); } else if (supprime) liste.splice(k, 1); else liste[k].traite = !!b.traite;
      return {};
    });
    if (r.erreur) return erreur(r.erreur);
    const action = b.type === 'abonnes' ? 'lettre.retirer-abonne' : supprime ? 'boite.supprimer' : 'boite.traiter';
    await journal.noter({ qui: acteurDe(await lireEtat(), s), action, cible: { type: b.type, id: b.id }, detail: b.type === 'abonnes' ? undefined : supprime ? 'message supprimé' : (b.traite ? 'traité' : 'remis à traiter') });
    return reponse(200, vueBoite(r.valeur));
  }

  // Bureau : approuver, annuler son approbation, refuser ou remettre en attente une ou plusieurs photos d'un envoi
  async function decisionPhotos(request) {
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (s.role !== 'bureau') return erreur('interdit');
    const b = await corps(request);
    if (!b || typeof b.lot !== 'string' || !DECISIONS_PHOTO.includes(b.decision) || !Array.isArray(b.photos) || !b.photos.length
      || b.photos.length > LIMITES.photosParLot || !b.photos.every(x => typeof x === 'string')) return erreur('invalide');
    let changees = 0;
    const effacees = [];
    const r = await modifier(FICHIER_BOITE, boiteVide, bo => {
      changees = 0; effacees.length = 0;   // la fonction est rejouée en cas de conflit d'écriture
      normaliserBoite(bo);
      const l = bo.photos.find(x => x.id === b.lot);
      if (!l) return { erreur: 'introuvable' };
      const cibles = l.photos.filter(p => b.photos.includes(p.id));
      if (!cibles.length) return { erreur: 'introuvable' };
      if (b.decision === 'supprimer') {
        // Seules les photos refusées s'effacent : une photo en attente ou publiée doit d'abord être refusée
        const aEffacer = cibles.filter(p => p.refusee);
        if (!aEffacer.length) return { erreur: 'invalide' };
        l.photos = l.photos.filter(p => !aEffacer.includes(p));
        aEffacer.forEach(p => effacees.push(p.id));
        changees = aEffacer.length;
        if (!l.photos.length) bo.photos.splice(bo.photos.indexOf(l), 1);   // plus rien dans l'envoi : il disparaît aussi
        else normaliserLot(l);
        return {};
      }
      cibles.forEach(p => { if (deciderPhoto(p, b.decision, s.membre)) changees++; });
      normaliserLot(l);
      return {};
    });
    if (r.erreur) return erreur(r.erreur);
    // Le fichier est effacé après l'enregistrement : au pire il reste un fichier orphelin, jamais une fiche sans image
    if (effacees.length) await stockage.supprimer(effacees.map(id => `photos/${id}.jpg`)).catch(e => console.error('Photos : fichier non effacé :', e && e.message ? e.message : e));
    if (changees) await journal.noter({ qui: acteurDe(await lireEtat(), s), action: `photos.${b.decision}`, cible: { type: 'photos', id: b.lot }, detail: `${changees} photo${changees > 1 ? 's' : ''}` });
    return reponse(200, vueBoite(r.valeur));
  }

  // Bureau : ranger un envoi dans un autre album (la personne s'est trompée de fête)
  async function albumPhotos(request) {
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (s.role !== 'bureau') return erreur('interdit');
    const b = await corps(request);
    if (!b || typeof b.lot !== 'string' || !(await albumsActuels()).some(a => a.id === b.fete)) return erreur('invalide');
    const r = await modifier(FICHIER_BOITE, boiteVide, bo => {
      const l = bo.photos.find(x => x.id === b.lot);
      if (!l) return { erreur: 'introuvable' };
      l.fete = b.fete;
      return {};
    });
    if (r.erreur) return erreur(r.erreur);
    await journal.noter({ qui: acteurDe(await lireEtat(), s), action: 'photos.album', cible: { type: 'album', id: b.fete } });
    return reponse(200, vueBoite(r.valeur));
  }

  // Public : les photos publiées (deux approbations), rangées par album, avec le nom de la personne qui les a prises
  function photosParAlbum(bo) {
    const albums = {};
    bo.photos.slice().reverse().forEach(l => l.photos.filter(photoPubliee).forEach(p => {
      (albums[l.fete] = albums[l.fete] || []).push({ id: p.id, auteur: l.nom });
    }));
    return albums;
  }
  async function photosPubliees() {
    return reponse(200, { albums: photosParAlbum(await lireBoite()) });
  }
  async function photoPublique(id) {
    if (!/^[\w-]{1,80}$/.test(id)) return erreur('invalide');
    const bo = await lireBoite();
    if (!bo.photos.some(l => l.photos.some(p => p.id === id && photoPubliee(p)))) return erreur('introuvable');
    const p = await stockage.lireOctets(`photos/${id}.jpg`);
    if (!p) return erreur('introuvable');
    return new Response(p.octets, { status: 200, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' } });
  }

  /* ----- Pièces jointes du suivi des tâches : images, PDF, documents bureautiques -----
     Le type se lit dans le contenu du fichier (jamais dans ce que dit le navigateur). Le serveur signe
     la description de la pièce : un commentaire ne peut joindre qu'une pièce réellement envoyée. */
  const PIECES = {
    jpg: { type: 'image/jpeg', ok: o => o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff },
    png: { type: 'image/png', ok: o => o[0] === 0x89 && o[1] === 0x50 && o[2] === 0x4e && o[3] === 0x47 },
    pdf: { type: 'application/pdf', ok: o => o.subarray(0, 5).toString('latin1') === '%PDF-' },
    ...Object.fromEntries(['docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp'].map(x => [x, { type: null, ok: o => o[0] === 0x50 && o[1] === 0x4b && o[2] === 0x03 && o[3] === 0x04 }])),
  };
  const TYPES_BUREAU = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', odt: 'application/vnd.oasis.opendocument.text', ods: 'application/vnd.oasis.opendocument.spreadsheet', odp: 'application/vnd.oasis.opendocument.presentation' };
  const PIECE_MAX = 5 * 1024 * 1024;
  const PIECE_ID = /^pc-[a-z0-9]{12}-(jpg|png|pdf|docx|xlsx|pptx|odt|ods|odp)$/;
  const signaturePiece = p => crypto.createHmac('sha256', `${secret}:pieces`).update(`${p.id}|${p.nom}|${p.type}|${p.taille}`).digest('base64url');
  const verifierPiece = p => !!p && typeof p === 'object' && PIECE_ID.test(p.id) && typeof p.nom === 'string' && p.nom.length <= 100
    && typeof p.type === 'string' && Number.isInteger(p.taille) && typeof p.jeton === 'string' && p.jeton.length < 100
    && crypto.timingSafeEqual(Buffer.from(signaturePiece(p).padEnd(64)), Buffer.from(p.jeton.padEnd(64).slice(0, 64)));
  const nomFichier = n => String(n || '').split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f<>"]/g, '').trim().slice(-100) || 'fichier';

  async function envoyerPiece(request) {
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    let f;
    try { f = await request.formData(); } catch (e) { return erreur('invalide'); }
    const fichier = f.get('fichier');
    if (!fichier || typeof fichier === 'string') return erreur('invalide');
    const octets = Buffer.from(await fichier.arrayBuffer());
    if (octets.length < 16 || octets.length > PIECE_MAX) return reponse(400, { erreur: 'taille', max: PIECE_MAX });
    const nom = nomFichier(fichier.name);
    const extension = (nom.match(/\.([a-z0-9]{2,5})$/i) || [])[1];
    const ext = extension ? extension.toLowerCase().replace('jpeg', 'jpg') : '';
    // Images et PDF : reconnus au contenu ; documents bureautiques : une archive ZIP avec la bonne extension
    const trouvee = ['jpg', 'png', 'pdf'].find(x => PIECES[x].ok(octets)) || (PIECES[ext] && !PIECES[ext].type && PIECES[ext].ok(octets) ? ext : null);
    if (!trouvee) return erreur('type');
    const type = PIECES[trouvee].type || TYPES_BUREAU[trouvee];
    const id = `pc-${aleatoire(6)}${aleatoire(6)}-${trouvee}`;
    await stockage.ecrireOctets(`pieces/${id.replace(/-([a-z]+)$/, '.$1')}`, octets, type);
    const piece = { id, nom, type, taille: octets.length };
    return reponse(200, { piece: { ...piece, jeton: signaturePiece(piece) } });
  }

  async function lirePiece(request, id) {
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (!PIECE_ID.test(id)) return erreur('introuvable');
    const p = await stockage.lireOctets(`pieces/${id.replace(/-([a-z]+)$/, '.$1')}`);
    if (!p) return erreur('introuvable');
    const ext = id.split('-').pop();
    const type = PIECES[ext].type || TYPES_BUREAU[ext];
    const enLigne = ['jpg', 'png', 'pdf'].includes(ext);
    return new Response(p.octets, { status: 200, headers: {
      'Content-Type': type, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `${enLigne ? 'inline' : 'attachment'}; filename="${id}.${ext}"`, 'Content-Security-Policy': "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    } });
  }

  /* Document joint à un événement : public si la fête l'est, sinon réservé à ceux qui voient l'événement (bureau, bénévoles) */
  async function lireDocumentEvenement(request, id) {
    if (!PIECE_ID.test(id)) return erreur('introuvable');
    const adresse = DOC_PREFIXE + id;
    const liste = (await lireEvenements()).liste;
    const e = liste.find(x => (x.documents || []).some(d => d[1] === adresse));
    if (!e) return erreur('introuvable');
    const publique = estPublic(e);
    if (!publique) {
      const s = await session(request);
      if (!s || !s.membre) return reponse(401, { erreur: 'session' });
      if (!privesPour([e], s.role).length) return erreur('interdit');
    }
    const p = await stockage.lireOctets(`pieces/${id.replace(/-([a-z]+)$/, '.$1')}`);
    if (!p) return erreur('introuvable');
    const ext = id.split('-').pop();
    const type = PIECES[ext].type || TYPES_BUREAU[ext];
    const enLigne = ['jpg', 'png', 'pdf'].includes(ext);
    const nom = e.documents.find(d => d[1] === adresse)[0].replace(/[^\w .()-]+/g, '').trim() || 'document';
    return new Response(p.octets, { status: 200, headers: {
      'Content-Type': type, 'Cache-Control': publique ? 'public, max-age=300' : 'private, max-age=300', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `${enLigne ? 'inline' : 'attachment'}; filename="${nom}.${ext}"`, 'Content-Security-Policy': "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    } });
  }

  async function photo(request, id) {
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (s.role !== 'bureau') return erreur('interdit');
    if (!/^[\w-]{1,80}$/.test(id)) return erreur('invalide');
    const p = await stockage.lireOctets(`photos/${id}.jpg`);
    if (!p) return erreur('introuvable');
    return new Response(p.octets, { status: 200, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' } });
  }

  /* ===================== Fêtes du site public ===================== */
  // Public : les fêtes en vigueur et le bureau (prénoms et fonctions) pour la page « Le comité »
  async function evenementsPublics() {
    const [doc, e, part, al] = await Promise.all([lireEvenements(), lireEtat(), lirePartenaires(), lireAlbums()]);
    return reponse(200, { evenements: publiques(doc.liste), association: associationPubliques(doc.liste), bureau: bureauPublic(e), partenaires: partenairesPublics(part.liste), albums: albumsDe(doc.liste, al.liste) });   // jamais les événements privés
  }
  // Ce que montrent les pages publiques (les deux réponses ci-dessus réunies) : jamais d'événement privé, d'e-mail ni de photo en attente
  async function donneesPubliques() {
    const [doc, e, part, al, bo] = await Promise.all([lireEvenements(), lireEtat(), lirePartenaires(), lireAlbums(), lireBoite()]);
    return {
      evenements: publiques(doc.liste), association: associationPubliques(doc.liste), bureau: bureauPublic(e),
      partenaires: partenairesPublics(part.liste), albums: albumsDe(doc.liste, al.liste), photos: photosParAlbum(bo),
    };
  }

  /* ===================== Pages du site public, écrites à chaque visite =====================
     L'accueil, les réservations, les fiches des événements, les albums… et le plan du site : la page complète,
     avec les données du stockage, lisible sans JavaScript par les moteurs de recherche (voir serveur/site.js).
     Vercel garde la réponse une minute, puis la renouvelle en arrière-plan. */
  const PAGES_SERVEUR = /^(|reservations|retour-en-images|partager-mes-photos|le-comite|contact|evenement\/[\w-]+|album\/[\w-]+)$/;
  const siteUrl = adresseDuSite(env);
  const production = enProduction(env);
  let rendu = null;   // créé à la première page : lecture des sources une fois par instance

  // « evenement/la-petit-vadrouille » → « evenement/la-petite-vadrouille » (et l'album « …-2027 » de même) ; null si rien à rediriger
  function adresseActuelle(route, evenements = [], albums = []) {
    const m = /^(evenement|album)\/([\w-]+)$/.exec(route);
    if (!m) return null;
    const [, type, id] = m;
    const parAncienne = x => evenements.find(e => (e.anciennes || []).includes(x));
    if (type === 'evenement') {
      if (evenements.some(e => e.id === id)) return null;
      const e = parAncienne(id);
      return e ? `evenement/${e.id}` : null;
    }
    const a = /^(.+)-(\d{4})$/.exec(id);
    if (!a || albums.some(x => x.id === id) || evenements.some(e => e.id === a[1])) return null;
    const e = parAncienne(a[1]);
    return e ? `album/${e.id}-${a[2]}` : null;
  }

  async function pagePublique(request, url, route) {
    const methode = request.method.toUpperCase();
    if (methode !== 'GET' && methode !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    if (!rendu) rendu = creerRendu({ siteUrl, production });
    let donnees = null;
    let indisponible = false;
    try {
      donnees = await donneesPubliques();
    } catch (e) {
      // Sans stockage relié (développement, aperçu) : les données de content/, comme une page publiée d'avance.
      // Stockage injoignable : la page s'affiche quand même, mais répond 503 (les moteurs repasseront, sans rien retirer de leur index).
      if (!(e instanceof NonConfigure)) {
        indisponible = true;
        console.error(JSON.stringify({ t: new Date().toISOString(), msg: 'page', route, erreur: 'stockage', detail: String((e && e.message) || e) }));
      }
    }
    const cacheCdn = duree => ({ 'Cache-Control': 'public, max-age=0, must-revalidate', 'Vercel-CDN-Cache-Control': duree });
    const indisponibleEntetes = { 'Cache-Control': 'no-store', 'Retry-After': '120' };
    if (route === 'sitemap.xml') {
      if (indisponible) return new Response(null, { status: 503, headers: indisponibleEntetes });
      const base = siteUrl || `https://${request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host}`;
      const xml = rendu.planDuSite({ donnees, maintenant: maintenant(), base });
      return new Response(methode === 'HEAD' ? null : xml, { status: 200, headers: {
        'Content-Type': 'application/xml; charset=utf-8', 'X-Content-Type-Options': 'nosniff', ...cacheCdn('max-age=3600, stale-while-revalidate=86400'),
        ...(production ? {} : { 'X-Robots-Tag': 'noindex' }),
      } });
    }
    const params = new URLSearchParams(url.search);
    params.delete('_page');
    params.delete('path');
    // Ancienne adresse d'une fiche (ou de son album) : redirection permanente vers l'adresse actuelle
    const nouvelle = donnees && adresseActuelle(route, donnees.evenements, donnees.albums);
    if (nouvelle) {
      // Vercel ajoute à la réécriture le segment de l'adresse (« ?id=… », voir vercel.json) : il ne doit pas suivre la redirection
      if (params.get('id') === route.split('/').pop()) params.delete('id');
      const q = params.toString();
      return new Response(null, { status: 308, headers: { Location: `/${nouvelle}${q ? `?${q}` : ''}`, ...cacheCdn('max-age=60') } });
    }
    const r = rendu.page(PAGES_SERVEUR.test(route) ? route : '404', { donnees, params: params.toString(), maintenant: maintenant() });
    const statut = indisponible ? 503 : r.statut;
    const h = { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' };
    if (statut === 503) Object.assign(h, indisponibleEntetes);
    else Object.assign(h, cacheCdn(statut === 200 ? 'max-age=60, stale-while-revalidate=86400' : 'max-age=60'));
    if ((statut === 200 && !r.indexable) || statut === 404) h['X-Robots-Tag'] = 'noindex';
    return new Response(methode === 'HEAD' ? null : r.html, { status: statut, headers: h });
  }

  // Illustration d'une fête : une image carrée, déjà réduite par le navigateur (JPEG), envoyée avant l'enregistrement de la fête
  async function evenementImage(request) {
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (s.role !== 'bureau') return erreur('interdit');
    let f;
    try { f = await request.formData(); } catch (e) { return erreur('invalide'); }
    const fichier = f.get('fichier');
    if (!fichier || typeof fichier === 'string') return erreur('invalide');
    const octets = Buffer.from(await fichier.arrayBuffer());
    if (octets.length < 100 || octets.length > 1.5 * 1024 * 1024 || octets[0] !== 0xff || octets[1] !== 0xd8 || octets[2] !== 0xff) return erreur('invalide');
    const image = `img-${aleatoire(6)}${aleatoire(6)}`;
    await stockage.ecrireOctets(`evenements/${image}.jpg`, octets, 'image/jpeg');
    return reponse(200, { image });
  }
  // Public : l'illustration d'une fête du site (l'identifiant est aléatoire et ne change jamais pour une image donnée)
  async function lireImageEvenement(id) {
    if (!IMAGE_ID.test(id)) return erreur('introuvable');
    const p = await stockage.lireOctets(`evenements/${id}.jpg`);
    if (!p) return erreur('introuvable');
    return new Response(p.octets, { status: 200, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' } });
  }

  /* Une fiche change d'adresse : son planning et les photos envoyées pour ses albums (« adresse-année ») la suivent */
  async function suivreAdresse({ avant, apres }) {
    await modifier(FICHIER_ETAT, etatInitial, e => {
      if (e.orga[avant] && !e.orga[apres]) { e.orga[apres] = e.orga[avant]; delete e.orga[avant]; }
      if (e.brouillons && e.brouillons[avant]) { e.brouillons[apres] = true; delete e.brouillons[avant]; }
      return {};
    });
    const album = new RegExp(`^${avant}-(\\d{4})$`);
    await modifier(FICHIER_BOITE, boiteVide, boite => {
      for (const l of boite.photos) { const m = album.exec(l.fete || ''); if (m) l.fete = `${apres}-${m[1]}`; }
      return {};
    });
  }

  async function evenementOperation(request, action) {
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (s.role !== 'bureau') return erreur('interdit');
    const b = await corps(request);
    if (!b) return erreur('invalide');
    const instant = new Date(maintenant()).toISOString();
    let acteur = null;
    let fait = null;
    let champ = null;
    const aEffacer = [];   // images devenues inutiles
    const aEffacerDocs = [];   // documents joints devenus inutiles
    let renomme = null;   // { avant, apres } : l'adresse de la fiche a changé
    const r = await modifier(FICHIER_EVENEMENTS, documentInitial, async doc => {
      acteur = { id: s.membre, prenom: s.compte.prenom, role: 'bureau', fonction: s.compte.fonction };
      const k = typeof b.id === 'string' ? doc.liste.findIndex(x => x.id === b.id) : -1;
      if (action === 'creer') {
        if (doc.liste.length >= MAX_EVENEMENTS) return { erreur: 'plein' };
        const f = fabriquerFiche(b.donnees, null, verifierPiece);
        if (f.erreur) { champ = f.champ; return { erreur: f.erreur }; }
        f.fiche.id = identifiantLibre(f.fiche.titre, f.fiche.date, doc.liste);
        f.fiche.maj = instant;   // dernière modification (plan du site)
        doc.liste.push(f.fiche);
        fait = { action: 'evenement.creer', cible: { type: 'evenement', id: f.fiche.id, nom: f.fiche.titre }, detail: `prévue le ${f.fiche.date.split('-').reverse().join('/')}${f.fiche.visibilite ? (f.fiche.visibilite === 'association' ? ' (rubrique Association du site)' : ` (privé : ${f.fiche.visibilite === 'bureau' ? 'bureau' : 'bureau et bénévoles'})`) : ''}` };
      } else if (action === 'modifier') {
        if (k < 0) return { erreur: 'introuvable' };
        const f = fabriquerFiche(b.donnees, doc.liste[k], verifierPiece);
        if (f.erreur) { champ = f.champ; return { erreur: f.erreur }; }
        /* Nouvelle adresse (/evenement/…) : l'ancienne est gardée et redirige vers la nouvelle (voir pagePublique) */
        const voulue = typeof b.donnees.adresse === 'string' ? formeAdresse(b.donnees.adresse) : '';
        if (voulue && voulue !== doc.liste[k].id) {
          if (!adresseLibre(voulue, doc.liste, doc.liste[k])) { champ = 'adresse'; return { erreur: 'invalide' }; }
          const avant = doc.liste[k].id;
          f.fiche.anciennes = [avant, ...(f.fiche.anciennes || []).filter(x => x !== voulue && x !== avant)].slice(0, MAX_ANCIENNES);
          f.fiche.id = voulue;
          renomme = { avant, apres: voulue };
        }
        const champs = champsModifies(doc.liste[k], f.fiche);
        if (renomme) champs.unshift('adresse');
        if (champs.length) f.fiche.maj = instant; else if (doc.liste[k].maj) f.fiche.maj = doc.liste[k].maj;
        if (doc.liste[k].image && doc.liste[k].image !== f.fiche.image) aEffacer.push(doc.liste[k].image);
        const gardes = fichiersDocuments(f.fiche);
        aEffacerDocs.push(...fichiersDocuments(doc.liste[k]).filter(i => !gardes.includes(i)));
        doc.liste[k] = f.fiche;
        fait = { action: 'evenement.modifier', cible: { type: 'evenement', id: f.fiche.id, nom: f.fiche.titre }, detail: champs.length ? `modifié : ${champs.join(', ')}` : 'aucun changement' };
      } else {
        if (k < 0) return { erreur: 'introuvable' };
        const present = (await lireEtat()).orga[doc.liste[k].id];
        if (present && b.avecPlanning !== true) return { erreur: 'planning' };
        const [sup] = doc.liste.splice(k, 1);
        if (sup.image) aEffacer.push(sup.image);
        aEffacerDocs.push(...fichiersDocuments(sup));
        fait = { action: 'evenement.supprimer', cible: { type: 'evenement', id: sup.id, nom: sup.titre }, detail: `prévue le ${sup.date.split('-').reverse().join('/')}` };
      }
      doc.liste.sort((x, y) => x.date.localeCompare(y.date));
      doc.modifie = true;
      doc.maj = instant;
      doc.par = acteur.prenom;
      return { id: fait.cible.id };
    });
    if (r.erreur) return reponse(STATUTS[r.erreur] || 400, { erreur: r.erreur, ...(champ ? { champ } : {}) });
    await journal.noter({ qui: acteur, ...fait });
    if (aEffacer.length) { try { await stockage.supprimer(aEffacer.map(i => `evenements/${i}.jpg`)); } catch (e) { /* une image orpheline est sans conséquence */ } }
    if (aEffacerDocs.length) { try { await stockage.supprimer(aEffacerDocs.map(i => `pieces/${i.replace(/-([a-z]+)$/, '.$1')}`)); } catch (e) { /* un fichier orphelin est sans conséquence */ } }
    if (renomme) await suivreAdresse(renomme);
    if (action === 'supprimer' && b.avecPlanning === true) {
      // Le planning des bénévoles disparaît avec la fête (ce que la personne a confirmé)
      const p = await modifier(FICHIER_ETAT, etatInitial, e => (e.orga[b.id] ? OPERATIONS['manifestation-supprimer'](e, { eid: b.id }) : {}));
      if (p.journal) await journal.noter({ qui: acteur, ...p.journal });
    }
    return reponse(200, { id: r.id, evenements: publiques(r.valeur.liste), association: associationPubliques(r.valeur.liste), prives: privesPour(r.valeur.liste, 'bureau'), albums: albumsDe(r.valeur.liste, (await lireAlbums()).liste) });
  }

  /* ===================== Albums créés à la main (bureau) ===================== */
  async function albumOperation(request, action) {
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (s.role !== 'bureau') return erreur('interdit');
    const b = await corps(request);
    if (!b) return erreur('invalide');
    const acteur = { id: s.membre, prenom: s.compte.prenom, role: 'bureau', fonction: s.compte.fonction };
    const [ev, boite] = await Promise.all([lireEvenements(), lireBoite()]);
    let fait = null;
    let champ = null;
    const r = await modifier(FICHIER_ALBUMS, albumsInitial, doc => {
      if (action === 'creer') {
        if (doc.liste.length >= MAX_ALBUMS) return { erreur: 'plein' };
        const f = fabriquerAlbum(b.donnees, albumsDe(ev.liste, doc.liste).map(a => a.id), aujourdhui());
        if (f.erreur) { champ = f.champ; return { erreur: f.erreur }; }
        doc.liste.push(f.fiche);
        fait = { action: 'album.creer', cible: { type: 'album', id: f.fiche.id, nom: f.fiche.titre }, detail: `du ${f.fiche.date.split('-').reverse().join('/')}` };
      } else {
        const k = typeof b.id === 'string' ? doc.liste.findIndex(x => x.id === b.id) : -1;
        if (k < 0) return { erreur: 'introuvable' };
        if (boite.photos.some(l => l.fete === b.id)) return { erreur: 'utilise' };   // des photos y sont rangées : on ne les perd pas
        const [sup] = doc.liste.splice(k, 1);
        fait = { action: 'album.supprimer', cible: { type: 'album', id: sup.id, nom: sup.titre } };
      }
      doc.liste.sort((x, y) => y.date.localeCompare(x.date));
      return { id: fait.cible.id };
    });
    if (r.erreur) return reponse(STATUTS[r.erreur] || 400, { erreur: r.erreur, ...(champ ? { champ } : {}) });
    await journal.noter({ qui: acteur, ...fait });
    return reponse(200, { id: r.id, albums: albumsDe(ev.liste, r.valeur.liste) });
  }

  /* ===================== Partenaires du site (présidence) ===================== */
  async function presidence(request) {
    const s = await session(request);
    if (!s || !s.membre) return { rep: reponse(401, { erreur: 'session' }) };
    if (s.role !== 'bureau' || !s.president) return { rep: erreur('interdit') };
    return { s };
  }
  // Logo : une image déjà réduite par le navigateur (JPEG), envoyée avant l'enregistrement du partenaire
  async function partenaireImage(request) {
    const { s, rep } = await presidence(request);
    if (rep) return rep;
    let f;
    try { f = await request.formData(); } catch (e) { return erreur('invalide'); }
    const fichier = f.get('fichier');
    if (!fichier || typeof fichier === 'string') return erreur('invalide');
    const octets = Buffer.from(await fichier.arrayBuffer());
    if (octets.length < 100 || octets.length > 1.5 * 1024 * 1024 || octets[0] !== 0xff || octets[1] !== 0xd8 || octets[2] !== 0xff) return erreur('invalide');
    const image = `lg-${aleatoire(6)}${aleatoire(6)}`;
    await stockage.ecrireOctets(`partenaires/${image}.jpg`, octets, 'image/jpeg');
    return reponse(200, { image });
  }
  // Cherche le logo d'un site (apple-touch-icon, icône, image de partage, favicon) et le renvoie pour que le navigateur le réduise puis l'envoie
  async function partenaireLogoDuSite(request, url) {
    const { rep } = await presidence(request);
    if (rep) return rep;
    const r = await chercherLogo(url.searchParams.get('site'), externe);
    if (r.erreur) return erreur(r.erreur);
    return reponse(200, { type: r.logo.type, source: r.logo.source, donnees: r.logo.octets.toString('base64') });
  }
  async function lireImagePartenaire(id) {
    if (!IMAGE_PARTENAIRE.test(id)) return erreur('introuvable');
    const p = await stockage.lireOctets(`partenaires/${id}.jpg`);
    if (!p) return erreur('introuvable');
    return new Response(p.octets, { status: 200, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' } });
  }
  async function partenaireOperation(request, action) {
    const { s, rep } = await presidence(request);
    if (rep) return rep;
    const b = await corps(request);
    if (!b) return erreur('invalide');
    let fait = null;
    let champ = null;
    const aEffacer = [];
    const acteur = { id: s.membre, prenom: s.compte.prenom, role: 'bureau', fonction: s.compte.fonction };
    const r = await modifier(FICHIER_PARTENAIRES, partenairesInitial, doc => {
      const k = typeof b.id === 'string' ? doc.liste.findIndex(x => x.id === b.id) : -1;
      if (action === 'creer') {
        if (doc.liste.length >= MAX_PARTENAIRES) return { erreur: 'plein' };
        const f = fabriquerPartenaire(b.donnees, null, () => `p-${aleatoire(6)}${aleatoire(6)}`);
        if (f.erreur) { champ = f.champ; return { erreur: f.erreur }; }
        doc.liste.push(f.fiche);
        fait = { action: 'partenaire.creer', cible: { type: 'partenaire', id: f.fiche.id, nom: f.fiche.nom }, detail: 'ajouté au site' };
      } else if (action === 'modifier') {
        if (k < 0) return { erreur: 'introuvable' };
        const f = fabriquerPartenaire(b.donnees, doc.liste[k]);
        if (f.erreur) { champ = f.champ; return { erreur: f.erreur }; }
        if (doc.liste[k].image && doc.liste[k].image !== f.fiche.image) aEffacer.push(doc.liste[k].image);
        doc.liste[k] = f.fiche;
        fait = { action: 'partenaire.modifier', cible: { type: 'partenaire', id: f.fiche.id, nom: f.fiche.nom }, detail: 'modifié' };
      } else {
        if (k < 0) return { erreur: 'introuvable' };
        const [sup] = doc.liste.splice(k, 1);
        if (sup.image) aEffacer.push(sup.image);
        fait = { action: 'partenaire.supprimer', cible: { type: 'partenaire', id: sup.id, nom: sup.nom }, detail: 'retiré du site' };
      }
      return { id: fait.cible.id };
    });
    if (r.erreur) return reponse(STATUTS[r.erreur] || 400, { erreur: r.erreur, ...(champ ? { champ } : {}) });
    await journal.noter({ qui: acteur, ...fait });
    if (aEffacer.length) { try { await stockage.supprimer(aEffacer.map(i => `partenaires/${i}.jpg`)); } catch (e) { /* une image orpheline est sans conséquence */ } }
    return reponse(200, { id: r.id, partenaires: partenairesPublics(r.valeur.liste) });
  }

  /* ===================== Journal d'activité (bureau) ===================== */
  async function lireJournal(request, url) {
    const s = await session(request);
    if (!s || !s.membre) return reponse(401, { erreur: 'session' });
    if (s.role !== 'bureau' || !s.president) return erreur('interdit');   // réservé aux administrateurs : la présidence
    const demande = url.searchParams.get('mois');
    const mois = demande || nomMois(new Date(maintenant()).toISOString());
    if (!MOIS.test(mois)) return erreur('invalide');
    const [a, m] = mois.split('-').map(Number);
    const precedent = m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
    return reponse(200, { mois, precedent, entrees: await journal.lire(mois) });
  }

  /* ===================== Aiguillage ===================== */
  async function gerer(request) {
    try {
      const url = new URL(request.url);
      // Pages du site public (vercel.json : /, /reservations, /evenement/xxx… → /api/app?_page=…)
      const page = url.searchParams.get('_page');
      if (page !== null) return await pagePublique(request, url, page.replace(/^\/+|\/+$/g, ''));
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

      if (methode === 'POST' && chemin === 'photos') return await photos(request);   // limite propre : par envoi complet
      const publics = { lettre, contact };
      if (methode === 'POST' && publics[chemin]) {
        const adresse = ip(request);
        const t = maintenant();
        if (envois.atteinte(adresse, t)) return reponse(429, { erreur: 'trop-d-envois' }, { entetes: { 'Retry-After': '600' } });
        envois.noter(adresse, t);
        return await publics[chemin](request);
      }

      if (chemin === 'evenements' && methode === 'GET') return await evenementsPublics();
      if (chemin === 'photos-publiees' && methode === 'GET') return await photosPubliees();
      let pp;
      if ((pp = chemin.match(/^photo\/([\w-]+)$/)) && methode === 'GET') return await photoPublique(pp[1]);
      if (chemin === 'espace/photos' && methode === 'POST') return await decisionPhotos(request);
      if (chemin === 'espace/piece' && methode === 'POST') return await envoyerPiece(request);
      let dv;
      if ((dv = chemin.match(/^evenement-document\/([\w-]+)$/)) && methode === 'GET') return await lireDocumentEvenement(request, dv[1]);
      let pc;
      if ((pc = chemin.match(/^espace\/piece\/([\w-]+)$/)) && methode === 'GET') return await lirePiece(request, pc[1]);
      if (chemin === 'espace/photos-album' && methode === 'POST') return await albumPhotos(request);
      let im;
      if ((im = chemin.match(/^evenement-image\/([\w-]+)$/)) && methode === 'GET') return await lireImageEvenement(im[1]);
      if (chemin === 'espace/evenement-image' && methode === 'POST') return await evenementImage(request);
      let pi;
      if ((pi = chemin.match(/^partenaire-image\/([\w-]+)$/)) && methode === 'GET') return await lireImagePartenaire(pi[1]);
      if (chemin === 'espace/partenaire-logo' && methode === 'GET') return await partenaireLogoDuSite(request, url);
      if (chemin === 'espace/partenaire-image' && methode === 'POST') return await partenaireImage(request);
      let al;
      if ((al = chemin.match(/^espace\/album\/(creer|supprimer)$/)) && methode === 'POST') return await albumOperation(request, al[1]);
      let pa;
      if ((pa = chemin.match(/^espace\/partenaire\/(creer|modifier|supprimer)$/)) && methode === 'POST') return await partenaireOperation(request, pa[1]);
      if (chemin === 'bureau/connexion' && methode === 'POST') return await connexionBureau(request);
      if (chemin === 'bureau/inscription' && methode === 'POST') return await inscriptionBureau(request);
      if (chemin === 'bureau/mot-de-passe' && methode === 'POST') return await changerMotDePasse(request);
      if (chemin === 'bureau/profil' && methode === 'POST') return await changerProfil(request);
      if (chemin === 'bureau/avatar' && methode === 'POST') return await changerAvatar(request);
      let bp;
      if ((bp = chemin.match(/^bureau-photo\/([\w-]+)$/)) && methode === 'GET') return await photoBureau(bp[1]);
      let av;
      if ((av = chemin.match(/^avatar\/([\w-]+)$/)) && methode === 'GET') return await lireAvatar(request, av[1]);
      if (chemin === 'bureau/secours' && methode === 'POST') return await secours(request);
      if (chemin === 'espace/journal' && methode === 'GET') return await lireJournal(request, url);
      let ev;
      if ((ev = chemin.match(/^espace\/evenement\/(creer|modifier|supprimer)$/)) && methode === 'POST') return await evenementOperation(request, ev[1]);
      let ca;
      if ((ca = chemin.match(/^espace\/code-(benevole|bureau)$/)) && (methode === 'GET' || methode === 'POST')) return await codeAcces(request, ca[1]);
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
  }

  // Une ligne de log par requête : méthode, chemin, statut, durée, rôle et identifiant de la personne connectée (jamais de corps, de mot de passe, d'e-mail ni d'adresse IP)
  return async function avecLogs(request) {
    const debut = Date.now();
    const reponseFinale = await gerer(request);
    if (!journaux) return reponseFinale;
    try {
      const url = new URL(request.url);
      const page = url.searchParams.get('_page');
      const chemin = page !== null ? `page:/${page}` : (url.searchParams.get('path') ?? url.pathname.replace(/^\/api\/?/, '')).replace(/^\/+|\/+$/g, '');
      const d = verifier(lireCookie(request, NOM_COOKIE), secret, maintenant());
      let erreurCode;
      if (reponseFinale.status >= 400) { try { erreurCode = (await reponseFinale.clone().json()).erreur; } catch (e) { /* sans corps */ } }
      const ligne = { t: new Date().toISOString(), msg: 'api', methode: request.method.toUpperCase(), chemin, statut: reponseFinale.status, ms: Date.now() - debut, ...(d ? { role: d.r, membre: d.m || null } : {}), ...(erreurCode ? { erreur: erreurCode } : {}) };
      (reponseFinale.status >= 500 ? console.error : reponseFinale.status >= 400 ? console.warn : console.log)(JSON.stringify(ligne));
    } catch (e) { /* un log ne doit jamais faire échouer la requête */ }
    return reponseFinale;
  };
}
