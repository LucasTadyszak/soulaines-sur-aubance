/* =====================================================================
   Espace bénévoles : session, données partagées, actions des bénévoles
   et du bureau. Maquettes : tout est gardé sur l'appareil.
   Site : tout passe par le back-end, qui garde les données pour tous.
   ===================================================================== */

/* ---------- Session ---------- */
let SESSION = API_ACTIVE ? null : lire('cdf-session');
let SESSION_LUE = !API_ACTIVE;     // site : la session est lue une fois auprès du back-end
let ETAT_LE = 0;                   // site : moment du dernier chargement des données
let BOITE = null;                  // site : messages, abonnés et photos reçus (bureau)
let ALERTES_BOITE = null;          // site : compartiments de la boîte proches du plafond ({ type, n, max, plein }), lus une fois pour le tableau de bord du bureau
let EQUIPE = null;                 // site : équipe du bureau (comptes, demandes, présidence)
let CODES = null;                  // site : codes d'accès actuels { benevole, bureau } (présidence seulement)
let EVENEMENTS_LUS = !API_ACTIVE;  // site : les fêtes en vigueur ont été relues auprès du back-end
let CHARGEMENT_EVENEMENTS = null;
let PHOTOS_LUES = !API_ACTIVE;     // site : les photos publiées (deux approbations du bureau) ont été lues
let CHARGEMENT_PHOTOS = null;
let RETOUR_CONNEXION = null;       // site : page demandée avant la connexion, où l'on revient ensuite

/* ---------- Données partagées (remplacées sur place pour que les pages les voient) ---------- */
const ORGA_ORIGINE = JSON.stringify(ORGA);
// Tout texte saisi par quelqu'un (titres, prénoms…) est protégé à l'arrivée : les pages peuvent l'insérer telle quelle
function proteger(v) {
  if (typeof v === 'string') return echapper(v);
  if (Array.isArray(v)) return v.map(proteger);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, proteger(x)]));
  return v;
}
function appliquerEtat(e) {
  // Les événements privés ne sont pas protégés ici : ils servent aussi à remplir le formulaire de modification (voir appliquerEvenements)
  if (Array.isArray(e.prives)) PRIVES.splice(0, PRIVES.length, ...e.prives);
  e = proteger(e);
  Object.keys(ORGA).forEach(k => { delete ORGA[k]; });
  Object.assign(ORGA, e.orga || {});
  PERSO.splice(0, PERSO.length, ...(e.perso || []));
  Object.keys(BROUILLONS).forEach(k => { delete BROUILLONS[k]; });
  Object.assign(BROUILLONS, e.brouillons || {});
  if (e.membres) MEMBRES.splice(0, MEMBRES.length, ...e.membres);
  EQUIPE = e.equipe || null;
  if (e.historique) HISTORIQUE.splice(0, HISTORIQUE.length, ...e.historique);
  ETAT_LE = Date.now();
}

/* ---------- Maquettes : plannings, inscriptions, fêtes créées et brouillons gardés sur l'appareil ---------- */
const CLE_ESPACE = 'cdf-espace';
function restaurerLocal() {
  const sauve = lire(CLE_ESPACE);
  if (sauve && sauve.orga) {
    Object.keys(ORGA).forEach(k => { delete ORGA[k]; });
    Object.assign(ORGA, sauve.orga);
    PERSO.push(...(sauve.perso || []));
    Object.assign(BROUILLONS, sauve.brouillons || {});
    return;
  }
  const ancien = lire('cdf-orga');
  if (ancien) Object.values(ORGA).forEach(l => l.forEach(s => { if (ancien[s.id]) s.inscrits = ancien[s.id]; }));
}
function sauverLocal() { ecrire(CLE_ESPACE, { orga: ORGA, perso: PERSO, brouillons: BROUILLONS }); }
if (!API_ACTIVE) restaurerLocal();

// Remet la démonstration dans son état d'origine (adresse #/reinitialiser)
function reinitialiser() {
  ['cdf-espace', 'cdf-orga', 'cdf-session'].forEach(k => ecrire(k, null));
  Object.keys(ORGA).forEach(k => { delete ORGA[k]; });
  Object.assign(ORGA, JSON.parse(ORGA_ORIGINE));
  PERSO.length = 0;
  Object.keys(BROUILLONS).forEach(k => { delete BROUILLONS[k]; });
  SESSION = null;
  FILTRE_ORGA = 'tout';
  aller('#/benevoles', true);
}

/* ---------- Site : chargement de la session et des données ---------- */
async function chargerEtat() {
  const r = await appelApi('GET', '/api/espace/etat');
  if (r.ok) { appliquerEtat(r.donnees.etat); return true; }
  if (r.statut === 401) sessionExpiree(false);
  return false;
}
function appliquerBoite(donnees) { BOITE = donnees; ALERTES_BOITE = donnees.alertes || []; }
async function chargerCodes() {
  const [b, u] = await Promise.all([appelApi('GET', '/api/espace/code-benevole'), appelApi('GET', '/api/espace/code-bureau')]);
  CODES = b.ok && u.ok ? { benevole: b.donnees, bureau: u.donnees } : null;
  return !!CODES;
}
async function chargerBoite() {
  const r = await appelApi('GET', '/api/espace/boite');
  if (r.ok) appliquerBoite(r.donnees);
  return r.ok;
}
// Tableau de bord du bureau : prévenir si la boîte approche de son plafond (lecture en arrière-plan, une fois par session)
async function verifierBoite() {
  if (!API_ACTIVE || !SESSION || SESSION.role !== 'bureau' || ALERTES_BOITE) return;
  ALERTES_BOITE = [];
  if (await chargerBoite() && ALERTES_BOITE.length && ROUTE === '#/benevoles') rendre({ garderScroll: true });
}
/* ---------- Site : les fêtes en vigueur et le bureau viennent du back-end (le bureau peut les modifier) ----------
   Les pages construites à la publication servent de point de départ ; si le back-end répond autre chose, on met à jour sur place. */
function appliquerEvenements(liste, bureau, prives, albums, association, partenaires) {
  let change = false;
  if (Array.isArray(partenaires) && JSON.stringify(partenaires) !== JSON.stringify(PARTENAIRES)) { PARTENAIRES.splice(0, PARTENAIRES.length, ...partenaires); change = true; }
  if (Array.isArray(association) && JSON.stringify(association) !== JSON.stringify(ASSOCIATION)) { ASSOCIATION.splice(0, ASSOCIATION.length, ...association); change = true; }
  if (Array.isArray(albums) && JSON.stringify(albums) !== JSON.stringify(ALBUMS)) { ALBUMS.splice(0, ALBUMS.length, ...albums); change = true; }
  if (Array.isArray(prives) && JSON.stringify(prives) !== JSON.stringify(PRIVES)) { PRIVES.splice(0, PRIVES.length, ...prives); change = true; }
  if (Array.isArray(liste) && JSON.stringify(liste) !== JSON.stringify(EVENEMENTS)) { EVENEMENTS.splice(0, EVENEMENTS.length, ...liste); change = true; }
  // Le bureau affiché sur le site : les comptes validés (prénom + fonction). Sans compte validé, on garde la liste de content/site.json.
  if (Array.isArray(bureau) && bureau.length) {
    const comptes = bureau.filter(m => m && m.prenom).map(m => ({ nom: proteger(String(m.prenom)), fonction: proteger(String(m.fonction || 'Membre du bureau')), photo: /^av-[\w-]+$/.test(m.avatar || '') ? `/api/bureau-photo/${m.avatar}` : null }));
    if (comptes.length && JSON.stringify(comptes) !== JSON.stringify(BUREAU)) { BUREAU.splice(0, BUREAU.length, ...comptes); change = true; }
  }
  return change;
}
function chargerEvenements() {
  if (!API_ACTIVE) return Promise.resolve(false);
  if (!CHARGEMENT_EVENEMENTS) {
    CHARGEMENT_EVENEMENTS = appelApi('GET', '/api/evenements').then(r => {
      EVENEMENTS_LUS = true;
      return r.ok && r.donnees ? appliquerEvenements(r.donnees.evenements, r.donnees.bureau, undefined, r.donnees.albums, r.donnees.association, r.donnees.partenaires) : false;
    });
  }
  return CHARGEMENT_EVENEMENTS;
}
// Photos publiées, rangées par album : { album: [{ id, auteur }] }
function chargerPhotos() {
  if (!API_ACTIVE) return Promise.resolve(false);
  if (!CHARGEMENT_PHOTOS) {
    CHARGEMENT_PHOTOS = appelApi('GET', '/api/photos-publiees').then(r => {
      PHOTOS_LUES = true;
      const albums = r.ok && r.donnees && r.donnees.albums && typeof r.donnees.albums === 'object' ? r.donnees.albums : {};
      const propre = {};
      Object.entries(albums).forEach(([a, l]) => { if (Array.isArray(l)) propre[a] = l.filter(p => p && /^[\w-]{1,80}$/.test(p.id)).map(p => ({ id: p.id, auteur: proteger(String(p.auteur || '')) })); });
      if (JSON.stringify(propre) === JSON.stringify(PHOTOS_PUBLIEES)) return false;
      Object.keys(PHOTOS_PUBLIEES).forEach(k => delete PHOTOS_PUBLIEES[k]);
      Object.assign(PHOTOS_PUBLIEES, propre);
      return true;
    });
  }
  return CHARGEMENT_PHOTOS;
}
async function preparerEspace(chemin) {
  if (!API_ACTIVE) return;
  if (!EVENEMENTS_LUS) await chargerEvenements();
  if (!SESSION_LUE) {
    const r = await appelApi('GET', '/api/espace/session');
    SESSION_LUE = true;
    SESSION = r.ok && r.donnees && r.donnees.role ? { role: r.donnees.role, membre: r.donnees.membre || null, president: !!r.donnees.president } : null;
    if (r.ok && r.donnees && r.donnees.membres) MEMBRES.splice(0, MEMBRES.length, ...proteger(r.donnees.membres));
  }
  if (SESSION && SESSION.membre) {
    if (!ETAT_LE) await chargerEtat();
    if (chemin === 'benevoles/gestion' && SESSION && SESSION.role === 'bureau') await chargerBoite();
    if (chemin === 'benevoles/equipe' && SESSION && SESSION.president) await chargerCodes();
  }
}
// Les données ont pu changer chez les autres : on les relit en arrière-plan quand elles sont un peu anciennes
async function rafraichirEspace() {
  if (!API_ACTIVE || !SESSION || !SESSION.membre || Date.now() - ETAT_LE < 20000) return;
  if ($('#feuille').open || $('.formulaire:focus-within')) return;
  const avant = JSON.stringify([ORGA, PERSO, BROUILLONS, PRIVES]);
  if (await chargerEtat() && JSON.stringify([ORGA, PERSO, BROUILLONS, PRIVES]) !== avant) rendre({ garderScroll: true });
}
function sessionExpiree(avecMessage = true) {
  SESSION = null; ETAT_LE = 0; BOITE = null; ALERTES_BOITE = null; EQUIPE = null; CODES = null;
  if (avecMessage) toast('Votre session a expiré : connectez-vous de nouveau.');
  aller('#/benevoles', true);
}

/* ---------- Entrer, choisir son prénom, sortir ---------- */
async function connecter(f) {
  const i = $('#code');
  const code = i.value.trim();
  if (!code) { marquer(i, $('#code-err'), true); i.focus(); return; }
  let role;
  if (API_ACTIVE) {
    const bouton = $('button[type=submit]', f);
    bouton.disabled = true;
    const r = await appelApi('POST', '/api/espace/connexion', { code });
    bouton.disabled = false;
    if (!r.ok) {
      $('#code-err').textContent = r.statut === 0 ? 'Pas de connexion : réessayez dans un instant.'
        : r.erreur === 'configuration' ? `L’espace bénévoles n’est pas encore ouvert. Pour tout renseignement : ${CONTACT.email}.`
        : r.statut === 429 ? 'Trop d’essais : patientez quelques minutes, puis réessayez.'
        : `Ce code ne fonctionne pas. Demandez-le à ${CONTACT.responsable}.`;
      marquer(i, $('#code-err'), true); i.focus(); return;
    }
    role = r.donnees.role;
    MEMBRES.splice(0, MEMBRES.length, ...proteger(r.donnees.membres));
  } else {
    role = CODES_ESSAI[code.toUpperCase()];
    if (marquer(i, $('#code-err'), !role)) { i.focus(); return; }
  }
  SESSION = { role };
  if (!API_ACTIVE) ecrire('cdf-session', SESSION);
  aller('#/benevoles/qui');
}

async function choisirMembre(id) {
  const souvenir = !$('#souvenir') || $('#souvenir').checked;
  if (API_ACTIVE) {
    const r = await appelApi('POST', '/api/espace/membre', { id, souvenir });
    if (!r.ok) { if (r.statut === 401) sessionExpiree(); else toast('Pas de connexion : réessayez dans un instant.'); return; }
    SESSION = { role: SESSION.role, membre: id };
    await chargerEtat();
  } else {
    SESSION = { role: SESSION.role, membre: id };
    ecrire('cdf-session', souvenir ? SESSION : null);
  }
  const retour = RETOUR_CONNEXION;
  RETOUR_CONNEXION = null;
  aller(retour ? `#/${retour}` : '#/benevoles');
}

async function deconnecter() {
  if (API_ACTIVE) await appelApi('POST', '/api/espace/deconnexion');
  SESSION = null; ETAT_LE = 0; BOITE = null; ALERTES_BOITE = null; EQUIPE = null; RETOUR_CONNEXION = null;
  if (!API_ACTIVE) ecrire('cdf-session', null);
  aller('#/benevoles', true);
}

/* ---------- Opérations sur les plannings ----------
   Exécutées sur l'appareil (maquettes) ou par le back-end (site), avec les mêmes règles. */
function trouverEtape(id) {
  for (const [eid, l] of Object.entries(ORGA)) { const k = l.findIndex(x => x.id === id); if (k >= 0) return { s: l[k], e: fete(eid), eid, k }; }
  return {};
}

const OPERATIONS_LOCALES = {
  inscrire({ etape, oui }) {
    const { s } = trouverEtape(etape);
    if (!s) return { erreur: 'introuvable' };
    const moi = SESSION.membre;
    if (oui) {
      if (s.inscrits.includes(moi)) return {};
      if (s.inscrits.length >= s.places) return { erreur: 'complet' };
      s.inscrits.push(moi);
    } else {
      s.inscrits = s.inscrits.filter(x => x !== moi);
    }
    return {};
  },
  etape({ eid, id, donnees, position, restaurer }) {
    const liste = ORGA[eid];
    if (!liste) return { erreur: 'introuvable' };
    if (id && !restaurer) {
      const { s } = trouverEtape(id);
      if (!s) return { erreur: 'introuvable' };
      ['heure', 'note', 'places', 'inscrits', 'echeance', 'referent'].forEach(k => { delete s[k]; });
      Object.assign(s, donnees);
      return { id };
    }
    const nouveau = { ...donnees, id: id || `${eid}-${Date.now().toString(36)}` };
    if (position !== undefined) liste.splice(position, 0, nouveau); else liste.push(nouveau);
    return { id: nouveau.id };
  },
  'etape-supprimer'({ eid, id }) {
    const k = (ORGA[eid] || []).findIndex(x => x.id === id);
    if (k < 0) return { erreur: 'introuvable' };
    ORGA[eid].splice(k, 1);
    return {};
  },
  manifestation({ fete: fid, nom, date, lieu, helloasso, modele, etapes, brouillon }) {
    const eid = fid || `fete-${Date.now().toString(36)}`;
    const liste = etapes.map((x, k) => {
      const s = { id: `${eid}-${k + 1}`, titre: x.titre, date: x.date || null, acces: x.acces };
      ['heure', 'note', 'echeance', 'referent'].forEach(c => { if (x[c]) s[c] = x[c]; });
      if (x.acces !== 'info') { s.places = x.places; s.inscrits = []; }
      return s;
    });
    if (!fid) PERSO.push({ id: eid, titre: nom, date, lieu, ...(helloasso ? { helloasso } : {}), illu: ILLU_MODELE[modele] || 'village' });
    ORGA[eid] = liste;
    if (brouillon) BROUILLONS[eid] = true; else delete BROUILLONS[eid];
    return { eid };
  },
  publier({ eid }) { delete BROUILLONS[eid]; return {}; },
  'etape-avancement'({ id, statut }) {
    const { s } = trouverEtape(id);
    if (!s) return { erreur: 'introuvable' };
    if (statut === 'a-faire') delete s.statut; else s.statut = statut;
    return {};
  },
  'etape-suivi'({ id, texte }) {
    const { s } = trouverEtape(id);
    if (!s) return { erreur: 'introuvable' };
    (s.suivi = s.suivi || []).push({ id: `c-${Date.now().toString(36)}`, qui: SESSION.membre, le: new Date().toISOString(), texte: echapper(texte) });
    return {};
  },
  'etape-suivi-supprimer'({ id, message }) {
    const { s } = trouverEtape(id);
    if (!s || !s.suivi) return { erreur: 'introuvable' };
    s.suivi = s.suivi.filter(x => x.id !== message);
    if (!s.suivi.length) delete s.suivi;
    return {};
  },
};

const MESSAGES_ERREUR = {
  complet: 'Plus de place : quelqu’un vient de prendre la dernière.',
  interdit: 'Cette action est réservée au bureau.',
  introuvable: 'Cette étape n’existe plus : la page est mise à jour.',
  invalide: 'Ces informations ne sont pas valides.',
  doublon: 'Ce prénom existe déjà : ajoutez l’initiale du nom (par exemple Michel B.).',
  occupe: 'Le site est très sollicité : réessayez dans un instant.',
  plein: 'La boîte du site est pleine : prévenez le bureau.',
  reseau: 'Pas de connexion : réessayez dans un instant.',
  configuration: 'L’espace bénévoles n’est pas encore ouvert.',
  mdp: 'Le mot de passe n’est pas le bon.',
  'mdp-court': 'Le mot de passe doit faire au moins 10 caractères.',
  planning: 'Cet événement a un planning de bénévoles : confirmez sa suppression aussi.',
};

async function operer(nom, args) {
  if (!API_ACTIVE) {
    const res = OPERATIONS_LOCALES[nom](args);
    if (res && res.erreur) { toast(MESSAGES_ERREUR[res.erreur]); return { ok: false, erreur: res.erreur }; }
    sauverLocal();
    return { ok: true, donnees: res || {} };
  }
  const r = await appelApi('POST', `/api/espace/${nom}`, args);
  if (r.ok) { appliquerEtat(r.donnees.etat); return { ok: true, donnees: r.donnees }; }
  if (r.statut === 401) { sessionExpiree(); return { ok: false, erreur: 'session' }; }
  if (r.donnees && r.donnees.etat) { appliquerEtat(r.donnees.etat); rendre({ garderScroll: true }); }
  toast(MESSAGES_ERREUR[r.statut === 0 ? 'reseau' : r.erreur] || 'Cette action n’a pas pu être enregistrée.');
  return { ok: false, erreur: r.erreur };
}

/* ---------- Suivi des tâches : avancement, commentaires, pièces jointes ---------- */

/* Planning : le tiroir des étapes terminées (ouvert ou fermé, il le reste d'un affichage à l'autre) */
function basculerTiroir(bouton, eid) {
  const t = bouton.closest('.termines');
  const ouvert = t.dataset.ouvert !== 'true';
  t.dataset.ouvert = String(ouvert);
  bouton.setAttribute('aria-expanded', String(ouvert));
  if (ouvert) TERMINEES_OUVERTES.add(eid || bouton.dataset.id); else TERMINEES_OUVERTES.delete(eid || bouton.dataset.id);
}
function clignoter(li) {
  li.classList.remove('etape--flash'); void li.offsetWidth; li.classList.add('etape--flash');
  setTimeout(() => li.classList.remove('etape--flash'), 1400);
}
// Saut vers une étape (case d'avancement, « Prochaine étape ») ; une étape rangée dans le tiroir : on l'ouvre d'abord
async function allerEtape(id) {
  const li = $(`.etape[data-etape="${id}"]`);
  if (!li) return;
  const t = li.closest('.termines');
  if (t && t.dataset.ouvert !== 'true') { basculerTiroir($('.termines__bascule', t)); await attendre(animationsPermises() ? 520 : 0); }
  li.scrollIntoView({ block: 'center', behavior: animationsPermises() ? 'smooth' : 'auto' });
  clignoter(li);
}

/* Planning : mouvements d'une étape qui passe à « Terminé » (ou qui en sort). Ils jouent sur la page
   affichée ; la page est ensuite redessinée avec les nouvelles données (sans animation si l'appareil la refuse). */
const COURBE_ETAPE = 'cubic-bezier(.28, .11, .32, 1)';
function replierLigne(el) {
  if (!el.animate) return Promise.resolve();
  const cs = getComputedStyle(el), h = el.getBoundingClientRect().height;
  el.style.overflow = 'hidden';
  return el.animate([
    { height: `${h}px`, opacity: 1, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, borderTopWidth: cs.borderTopWidth },
    { height: '0px', opacity: 0, paddingTop: '0px', paddingBottom: '0px', borderTopWidth: '0px' },
  ], { duration: 460, easing: COURBE_ETAPE, fill: 'forwards' }).finished.catch(() => {});
}
function deplierLigne(el) {
  if (!el.animate || !animationsPermises()) return;
  const cs = getComputedStyle(el), h = el.getBoundingClientRect().height;
  el.style.overflow = 'hidden';
  el.animate([
    { height: '0px', opacity: 0, paddingTop: '0px', paddingBottom: '0px' },
    { height: `${h}px`, opacity: 1, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom },
  ], { duration: 460, easing: COURBE_ETAPE }).finished.then(() => { el.style.overflow = ''; }).catch(() => {});
}
// La pastille de l'étape s'envole vers le tiroir et atterrit à la place de la prochaine pastille (ou en haut de la liste s'il n'existe pas encore)
function cibleVol() {
  const pu = $('.termines__puces');
  if (!pu || !pu.offsetParent) { const z = $('.liste-etapes').getBoundingClientRect(); return { left: z.left + 44, top: z.top + 8, width: 30, height: 30 }; }
  const r = pu.getBoundingClientRect(), complet = $$('.puce', pu).length >= 4;
  return { left: complet ? r.right - 30 : r.right - 4, top: r.top + (r.height - 30) / 2, width: 30, height: 30 };
}
function volerVers(depuis, b) {
  if (!depuis || !document.body.animate) return;
  const a = depuis.getBoundingClientRect();
  const rond = document.createElement('span');
  rond.className = 'vol'; rond.setAttribute('aria-hidden', 'true'); rond.innerHTML = ICO.ok;
  Object.assign(rond.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  document.body.append(rond);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = Math.min(Math.max(b.top + b.height / 2, 24), innerHeight - 40) - (a.top + a.height / 2);
  rond.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.3}px, ${dy * 0.3 - 60}px) scale(1.3)`, opacity: 1, offset: 0.35 },
    { transform: `translate(${dx}px, ${dy}px) scale(.55)`, opacity: 0.95 },
  ], { duration: 900, easing: 'cubic-bezier(.45, .05, .3, 1)' }).finished.then(() => rond.remove(), () => rond.remove());
}
// Cases, anneau de la prochaine étape et chiffres, mis à jour sur la page affichée
function majAvance() {
  const segs = $$('.seg'), faites = segs.filter(x => x.classList.contains('seg--fait')).length;
  const prochaine = segs.find(x => !x.classList.contains('seg--fait'));
  segs.forEach(x => x.classList.toggle('seg--suite', x === prochaine));
  const ch = $('.avance__chiffres');
  if (!ch || !segs.length) return;
  $('b', ch).textContent = `${faites} sur ${segs.length}`;
  const pct = $('span', ch); if (pct) pct.textContent = ` · ${Math.round(100 * faites / segs.length)} %`;
}
async function animerAvancement(id, avant, apres) {
  const li = $(`.etape[data-etape="${id}"]`), seg = $(`.seg[data-id="${id}"]`);
  if (!li || !seg) return;
  const etiquette = $('.avancement', li);
  if (etiquette) etiquette.className = `avancement avancement--${apres}`;
  seg.classList.toggle('seg--fait', apres === 'termine');
  seg.classList.toggle('seg--cours', apres === 'en-cours');
  majAvance();
  if (avant !== 'termine' && apres === 'termine') {
    // la ligne se coche et se barre, la case se remplit, la pastille s'envole vers le tiroir, la ligne se replie
    const rond = $('.etape__num', li);
    li.classList.add('etape--fait-anim');
    rond.innerHTML = ICO.ok.replace('class="ico"', 'class="ico coche"');
    const suite = $('.avance__suite'); if (suite) suite.classList.add('suite--sort');
    await attendre(300);
    volerVers(rond, cibleVol());
    await attendre(350);
    const phase = li.closest('.phase');
    await replierLigne(phase && $$('.etape', phase).length === 1 ? phase : li);
  } else if (avant === 'termine' && apres !== 'termine') {
    // l'étape est rouverte : elle quitte le tiroir
    const t = li.closest('.termines');
    await replierLigne(t && $$('.etape', t).length === 1 ? t : li);
  }
}
// Après le redessin de la page : le tiroir et son compteur réagissent, l'étape rouverte reprend sa place
function apresAvancement(id, avant, apres, { avaitFocus, avaitTiroir }) {
  const anime = animationsPermises();
  const suite = $('.avance__suite');
  if (anime && suite && (avant === 'termine') !== (apres === 'termine')) suite.classList.add('suite--entre');
  if (avant !== 'termine' && apres === 'termine') {
    const t = $('.termines');
    if (t && anime) {
      if (!avaitTiroir) t.classList.add('termines--arrive');
      $('.termines__n', t).classList.add('termines__n--rebond');
      const puce = $(`.puce[data-s="${id}"]`, t) || $('.puce--plus', t);
      if (puce) puce.classList.add('puce--nouvelle');
      const li = $(`.etape[data-etape="${id}"]`, t);
      if (li && t.dataset.ouvert === 'true') { deplierLigne(li); clignoter(li); }
    }
    // la ligne a disparu avec le menu qui avait le focus : il passe au tiroir
    if (avaitFocus) { const b = $('.termines__bascule'); if (b) b.focus({ preventScroll: true }); }
  } else if (avant === 'termine' && apres !== 'termine') {
    const li = $(`.etape[data-etape="${id}"]`);
    if (!li) return;
    if (anime) { deplierLigne(li); clignoter(li); }
    if (avaitFocus) { const sel = $('select', li); if (sel) sel.focus({ preventScroll: true }); }
  }
}
let FILE_AVANCEMENT = Promise.resolve();   // les changements s'enchaînent : une animation à la fois
function changerAvancement(id, statut) {
  FILE_AVANCEMENT = FILE_AVANCEMENT.then(() => appliquerAvancement(id, statut)).catch(() => {});
  return FILE_AVANCEMENT;
}
async function appliquerAvancement(id, statut) {
  const { s } = trouverEtape(id);
  const avant = (s && s.statut) || 'a-faire';
  const r = await operer('etape-avancement', { id, statut });
  if (!r.ok) { rendre({ garderScroll: true }); return; }
  const li = $(`.etape[data-etape="${id}"]`);
  const contexte = { avaitFocus: !!li && li.contains(document.activeElement), avaitTiroir: !!$('.termines') };
  if (animationsPermises()) await animerAvancement(id, avant, statut);
  rendre({ garderScroll: true });
  apresAvancement(id, avant, statut, contexte);
  toast({ 'a-faire': 'Tâche remise à faire.', 'en-cours': 'Tâche en cours.', termine: 'Tâche terminée. Merci !' }[statut]);
}
async function envoyerSuivi(f) {
  const id = f.dataset.etape;
  const texte = f.texte.value.trim();
  const fichier = f.piece && f.piece.files[0];
  const err = $('.erreur', f);
  const dire = t => { err.textContent = t; err.hidden = !t; };
  if (!texte && !fichier) { dire('Écrivez un message ou joignez un fichier.'); f.texte.focus(); return; }
  dire('');
  const bouton = $('button[type=submit]', f);
  bouton.disabled = true; bouton.setAttribute('aria-busy', 'true');
  let piece;
  try {
    if (fichier) {
      // Les photos sont réduites sur l'appareil avant l'envoi ; les autres fichiers partent tels quels (5 Mo au plus)
      const image = /^image\/(jpeg|png|webp|heic|heif)$/.test(fichier.type) || /\.(jpe?g|png|webp|heic)$/i.test(fichier.name);
      const corps = new FormData();
      if (image) {
        const blob = await reduirePhoto(fichier, 1800, 0.82);
        corps.append('fichier', blob, fichier.name.replace(/\.[^.]+$/, '') + '.jpg');
      } else {
        if (fichier.size > 5 * 1024 * 1024) { dire('Ce fichier dépasse 5 Mo.'); return; }
        corps.append('fichier', fichier, fichier.name);
      }
      const up = await appelApi('POST', '/api/espace/piece', corps);
      if (up.statut === 401) { sessionExpiree(); return; }
      if (!up.ok) { dire(up.erreur === 'type' ? 'Ce type de fichier n’est pas accepté : photo, PDF ou document (Word, Excel, LibreOffice).' : up.erreur === 'taille' ? 'Ce fichier dépasse 5 Mo.' : MESSAGES_ERREUR.reseau); return; }
      piece = up.donnees.piece;
    }
    SUIVI_OUVERT.add(id);
    const r = await operer('etape-suivi', { id, texte, ...(piece ? { piece } : {}) });
    if (!r.ok) return;
    rendre({ garderScroll: true });
    const champ = $(`#suivi-${id}`);
    if (champ) champ.focus({ preventScroll: true });
  } finally {
    bouton.disabled = false; bouton.removeAttribute('aria-busy');
  }
}
async function supprimerSuivi(etape, message) {
  const r = await operer('etape-suivi-supprimer', { id: etape, message });
  if (!r.ok) return;
  rendre({ garderScroll: true });
  toast('Message retiré.');
}

/* ---------- Bénévoles : s'inscrire, se désinscrire ---------- */
async function inscrire(id, oui) {
  const { s } = trouverEtape(id);
  if (!s || !SESSION) return;
  const moi = SESSION.membre;
  const r = await operer('inscrire', { etape: id, oui });
  if (!r.ok) return;
  rendre({ garderScroll: true });
  const { s: apres } = trouverEtape(id);
  const titre = apres ? apres.titre : s.titre;
  const quand = apres && apres.date ? `, ${dateLongue(apres.date)}` : '';
  toast(oui ? `C’est noté : vous êtes sur la liste « ${titre} »${quand}.` : `Vous n’êtes plus sur la liste « ${titre} ».`, async () => {
    const retour = await operer('inscrire', { etape: id, oui: !oui });
    if (!retour.ok) return;
    rendre({ garderScroll: true });
    toast(oui ? 'Inscription annulée.' : `Vous êtes de nouveau sur la liste « ${titre} ».`);
  });
  const b = $(`[data-action="${oui ? 'desinscrire' : 'inscrire'}"][data-id="${id}"]`) || $(`[data-id="${id}"]`) || $('#titre-page');
  if (b) b.focus({ preventScroll: true });
  if (oui) $$(`[data-nom="${moi}"]`).forEach(n => n.classList.add('tampon-inscrit'));
}

/* ---------- Bureau : ajouter, modifier, supprimer une étape ---------- */
let EDITION = null;
function ouvrirEtape(eid, id) {
  const trouve = id ? trouverEtape(id).s : null;
  const s = trouve || { titre: '', date: fete(eid).date, acces: 'tous', places: 2, inscrits: [] };
  EDITION = { eid, id: id || null, acces: s.acces, places: s.places || 2, inscrits: (s.inscrits || []).slice() };
  feuille(id ? 'Modifier l’étape' : 'Nouvelle étape', formEtape(s, eid), { valider: id ? 'Enregistrer' : 'Ajouter', formulaire: 'form-etape', groupee: true });
}
function majInscrits() { const b = $('#fe-inscrits'); if (b) b.innerHTML = typo(blocInscrits()); }

async function enregistrerEtape(f) {
  const titre = $('#fe-titre').value.trim();
  if (marquer($('#fe-titre'), $('#fe-titre-err'), !titre)) { $('#fe-titre').focus(); return; }
  const acces = $('input[name=fe-acces]:checked', f).value;
  const places = Math.max(1, Math.min(30, Number($('#fe-places').value) || 1));
  const trop = acces !== 'info' && EDITION.inscrits.length > places;
  if (trop) $('#fe-places-err').textContent = `${EDITION.inscrits.length} personnes sont inscrites : gardez au moins ${EDITION.inscrits.length} places.`;
  if (marquer($('#fe-places'), $('#fe-places-err'), trop)) { $('#fe-places').focus(); return; }
  const deb = $('#fe-debut').value;
  const fin = $('#fe-fin').value;
  const donnees = { titre, date: $('#fe-date').value || null, acces };
  if (deb) donnees.heure = fin ? `${versHeure(deb)} – ${versHeure(fin)}` : versHeure(deb);
  const note = $('#fe-note').value.trim();
  if (note) donnees.note = note;
  const echeance = $('#fe-echeance').value;
  if (echeance) donnees.echeance = echeance;
  const referent = $('#fe-referent').value;
  if (referent) donnees.referent = referent;
  if (acces !== 'info') { donnees.places = places; donnees.inscrits = EDITION.inscrits.slice(); }
  const { eid, id } = EDITION;
  const r = await operer('etape', { eid, id, donnees });
  if (!r.ok) return;
  EDITION = null;
  fermerFeuille();
  FILTRE_ORGA = id ? FILTRE_ORGA : 'tout';
  rendre({ garderScroll: true });
  toast(id ? `Étape « ${titre} » enregistrée.` : `Étape « ${titre} » ajoutée.`);
  const nouvelId = id || r.donnees.id;
  const b = $(`[data-action="modifier-etape"][data-id="${nouvelId}"]`);
  if (b) {
    if (!id) b.closest('.etape').scrollIntoView({ block: 'center' });
    b.focus({ preventScroll: true });
  }
}

async function supprimerEtape() {
  const { eid, id } = EDITION;
  const { s, k } = trouverEtape(id);
  const copie = JSON.parse(JSON.stringify(s));
  const r = await operer('etape-supprimer', { eid, id });
  if (!r.ok) return;
  EDITION = null;
  fermerFeuille();
  rendre({ garderScroll: true });
  $('#titre-page').focus({ preventScroll: true });
  toast(`Étape « ${copie.titre} » supprimée.`, async () => {
    const retour = await operer('etape', { eid, id: copie.id, donnees: copie, position: k, restaurer: true });
    if (!retour.ok) return;
    rendre({ garderScroll: true });
    toast('Étape remise en place.');
  });
}

/* ---------- Bureau : créer une manifestation ou préparer le planning d'une fête ---------- */
async function creerManifestation(f, brouillon) {
  const fid = $('#nm-fete') ? $('#nm-fete').value : null;
  let nom, date, lieu, helloasso;
  if (fid) {
    const e = evtTous(fid);
    ({ titre: nom, date, lieu } = e);
  } else {
    nom = $('#nm-nom').value.trim();
    date = $('#nm-date').value;
    lieu = $('#nm-lieu').value.trim() || 'Salle des fêtes';
    helloasso = nettoyerLienHelloAsso($('#nm-helloasso').value.trim());
    const kos = [marquer($('#nm-nom'), $('#nm-nom-err'), !nom), marquer($('#nm-date'), $('#nm-date-err'), !date),
      marquer($('#nm-helloasso'), $('#nm-helloasso-err'), !!helloasso && !/^https:\/\/(www\.)?helloasso\.com\//.test(helloasso))];
    if (kos.includes(true)) {
      const x = $$('[aria-invalid="true"]', f)[0];
      (x.type === 'hidden' ? x.nextElementSibling : x).focus();
      return;
    }
  }
  const modele = $('input[name=modele]:checked', f).value;
  const etapes = $$('.ligne-etape', f).map(l => {
    const acces = $('.le-qui select', l).value;
    const x = { titre: $('.le-nom input', l).value.trim(), date: $('.le-date input', l).value || null, acces, places: Math.max(1, Math.min(30, Number($('.le-places input', l).value) || 1)) };
    const deb = $('.le-debut input', l).value;
    const fin = $('.le-fin input', l).value;
    if (deb) x.heure = fin ? `${versHeure(deb)} – ${versHeure(fin)}` : versHeure(deb);
    const echeance = $('.le-echeance input', l).value;
    if (echeance) x.echeance = echeance;
    const referent = $('.le-referent select', l).value;
    if (referent) x.referent = referent;
    const note = $('.le-note textarea', l).value.trim();
    if (note) x.note = note;
    return x;
  }).filter(x => x.titre);
  // Toujours dans l'ordre du calendrier (tri stable : les étapes sans date restent à la fin)
  etapes.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  const r = await operer('manifestation', { fete: fid, nom, date, lieu, helloasso, modele, etapes, brouillon });
  if (!r.ok) return;
  FILTRE_ORGA = 'tout';
  aller(`#/benevoles/manifestation/${r.donnees.eid}`);
  toast(brouillon ? `Brouillon enregistré : seul le bureau voit « ${nom} ».` : `« ${nom} » : les inscriptions sont ouvertes.`);
}

async function publierManifestation(eid) {
  const r = await operer('publier', { eid });
  if (!r.ok) return;
  rendre({ garderScroll: true });
  toast('Inscriptions ouvertes : les bénévoles voient le planning.');
}

/* ---------- Bureau : gestion (site) ---------- */
async function ajouterBenevole(f) {
  const prenom = $('#gb-prenom').value.trim();
  if (marquer($('#gb-prenom'), $('#gb-prenom-err'), !prenom)) { $('#gb-prenom').focus(); return; }
  const r = await operer('membre-ajouter', { prenom, role: 'benevole' });
  if (!r.ok) return;
  rendre({ garderScroll: true });
  toast(`${prenom} a été ajouté aux bénévoles.`);
  const champ = $('#gb-prenom');
  if (champ) champ.focus({ preventScroll: true });
}
async function retirerBenevole(id) {
  const m = membre(id);
  if (!m) return;
  const copie = { ...m };
  const r = await operer('membre-retirer', { id });
  if (!r.ok) return;
  rendre({ garderScroll: true });
  toast(`${copie.prenom} a été retiré${copie.role === 'bureau' ? ' du bureau' : ' des bénévoles'}.`, async () => {
    const retour = await operer('membre-ajouter', { prenom: copie.prenom, role: copie.role, fonction: copie.fonction, id: copie.id });
    if (retour.ok) { rendre({ garderScroll: true }); toast(`${copie.prenom} est de nouveau dans la liste.`); }
  });
}
// Bureau : décision sur une ou plusieurs photos d'un envoi (approuver, annuler, refuser, remettre en attente)
async function deciderPhotos(lot, photos, decision) {
  const r = await appelApi('POST', '/api/espace/photos', { lot, photos, decision });
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) { toast(MESSAGES_ERREUR.reseau); return; }
  appliquerBoite(r.donnees);
  CHARGEMENT_PHOTOS = null; PHOTOS_LUES = false;   // le site public relira les photos publiées
  rendre({ garderScroll: true });
  const n = photos.length;
  const txt = { supprimer: n > 1 ? `${n} photos supprimées.` : 'Photo supprimée.', approuver: n > 1 ? `${n} photos approuvées.` : 'Photo approuvée.', annuler: 'Approbation retirée.', refuser: n > 1 ? `${n} photos refusées.` : 'Photo refusée : elle ne sera pas publiée.', attente: 'Photo remise en attente.' }[decision];
  if (txt) toast(txt);
}
async function rangerPhotos(lot, fete) {
  const r = await appelApi('POST', '/api/espace/photos-album', { lot, fete });
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) { toast(MESSAGES_ERREUR.reseau); return; }
  appliquerBoite(r.donnees);
  CHARGEMENT_PHOTOS = null; PHOTOS_LUES = false;
  rendre({ garderScroll: true });
  toast('Album modifié : les photos publiées suivent.');
}
async function traiterBoite(type, id, traite) {
  const r = await appelApi('POST', '/api/espace/boite', { type, id, traite });
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) { toast(MESSAGES_ERREUR.reseau); return; }
  appliquerBoite(r.donnees);
  rendre({ garderScroll: true });
}
// Un message supprimé ne revient pas : on demande confirmation
function confirmerSuppressionMessage(id) {
  const m = BOITE && BOITE.messages.find(x => x.id === id);
  if (!m) return;
  feuille('Supprimer ce message ?', `<form class="formulaire" id="form-sup-msg" data-form="message-sup" data-id="${id}" novalidate>
    <p><b>${echapper(m.nom)}</b>, ${quand(m.date)}</p>
    <p class="meta">Il est effacé définitivement${m.traite ? '' : ' sans avoir été marqué comme traité'}. Pensez à répondre avant si besoin.</p></form>`, { valider: 'Supprimer', formulaire: 'form-sup-msg', danger: true });
}
async function supprimerMessage(f) {
  const r = await appelApi('POST', '/api/espace/boite', { type: 'messages', id: f.dataset.id, supprimer: true });
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) { toast(r.erreur === 'introuvable' ? 'Ce message n’existe plus.' : MESSAGES_ERREUR.reseau); if (r.erreur === 'introuvable') { fermerFeuille(); await chargerBoite(); rendre({ garderScroll: true }); } return; }
  fermerFeuille();
  appliquerBoite(r.donnees);
  rendre({ garderScroll: true });
  toast('Message supprimé.');
}

/* ---------- Bureau : compte personnel (e-mail + mot de passe) ---------- */
// Affiche un message sous un champ ; renvoie true s'il y a erreur
const erreurChamp = (champ, id, texte) => { const e = $(id); if (e && texte) e.textContent = texte; return marquer(champ, e, !!texte); };
function messageForm(f, id, texte) { const e = $(id, f) || $(id); if (e) { e.textContent = texte; e.hidden = !texte; } }

function ouvrirSessionBureau(donnees) {
  SESSION = { role: 'bureau', membre: donnees.membre, president: !!donnees.president };
  ETAT_LE = 0; EQUIPE = null;
  const retour = RETOUR_CONNEXION;
  RETOUR_CONNEXION = null;
  aller(retour ? `#/${retour}` : '#/benevoles', true);
}

async function connecterBureau(f) {
  const email = $('#bc-email'); const mdp = $('#bc-mdp');
  const kos = [erreurChamp(email, '#bc-email-err', emailOk(email.value) ? '' : 'Indiquez votre adresse e-mail.'), erreurChamp(mdp, '#bc-mdp-err', mdp.value ? '' : 'Indiquez votre mot de passe.')];
  if (kos.includes(true)) { $$('[aria-invalid="true"]', f)[0].focus(); return; }
  const bouton = $('button[type=submit]', f);
  bouton.disabled = true;
  const r = await appelApi('POST', '/api/bureau/connexion', { email: email.value.trim(), motDePasse: mdp.value, souvenir: $('#bc-souvenir').checked });
  bouton.disabled = false;
  if (!r.ok) {
    messageForm(f, '#bc-err', r.statut === 0 ? MESSAGES_ERREUR.reseau
      : r.erreur === 'configuration' ? `L’espace n’est pas encore ouvert. Pour tout renseignement : ${CONTACT.email}.`
      : r.statut === 429 ? 'Trop d’essais : patientez quelques minutes, puis réessayez.'
      : r.erreur === 'attente' ? 'Votre demande n’a pas encore été acceptée par la présidence.'
      : 'Adresse e-mail ou mot de passe incorrect.');
    mdp.value = ''; mdp.focus(); return;
  }
  ouvrirSessionBureau(r.donnees);
}

async function inscrireBureauForm(f) {
  const prenom = $('#bi-prenom'); const email = $('#bi-email'); const mdp = $('#bi-mdp'); const mdp2 = $('#bi-mdp2'); const code = $('#bi-code');
  const kos = [
    erreurChamp(prenom, '#bi-prenom-err', prenom.value.trim() ? '' : 'Indiquez votre prénom.'),
    erreurChamp(email, '#bi-email-err', emailOk(email.value) ? '' : 'Indiquez une adresse e-mail valide.'),
    erreurChamp(mdp, '#bi-mdp-err', mdp.value.length >= 10 ? '' : 'Au moins 10 caractères.'),
    erreurChamp(mdp2, '#bi-mdp2-err', mdp2.value === mdp.value ? '' : 'Les deux mots de passe ne sont pas identiques.'),
    erreurChamp(code, '#bi-code-err', code.value.trim() ? '' : 'Indiquez le code d’inscription.'),
  ];
  if (kos.includes(true)) { $$('[aria-invalid="true"]', f)[0].focus(); return; }
  const bouton = $('button[type=submit]', f);
  bouton.disabled = true;
  const r = await appelApi('POST', '/api/bureau/inscription', { prenom: prenom.value.trim(), email: email.value.trim(), motDePasse: mdp.value, code: code.value.trim(), site: piege(f) });
  bouton.disabled = false;
  if (!r.ok) {
    if (r.erreur === 'doublon') {
      if (r.donnees && r.donnees.champ === 'email') erreurChamp(email, '#bi-email-err', 'Cette adresse a déjà un compte ou une demande en cours.');
      else erreurChamp(prenom, '#bi-prenom-err', 'Ce prénom existe déjà : ajoutez l’initiale du nom (par exemple Michel B.).');
      $$('[aria-invalid="true"]', f)[0].focus(); return;
    }
    if (r.erreur === 'code') { erreurChamp(code, '#bi-code-err', 'Ce code ne fonctionne pas. Demandez-le au bureau.'); code.focus(); return; }
    messageForm(f, '#bi-err', r.statut === 0 ? MESSAGES_ERREUR.reseau
      : r.erreur === 'configuration' ? `L’espace n’est pas encore ouvert. Pour tout renseignement : ${CONTACT.email}.`
      : r.statut === 429 ? 'Trop d’essais : patientez quelques minutes, puis réessayez.'
      : r.erreur === 'plein' ? 'Trop de demandes en attente : prévenez la présidence.'
      : 'La demande n’a pas abouti : vérifiez les champs et réessayez.');
    return;
  }
  if (r.donnees.president) { ouvrirSessionBureau(r.donnees); toast('Bienvenue ! Vous êtes la présidence : acceptez ensuite les demandes du bureau depuis « Équipe ».'); return; }
  $('.message-ok', f).hidden = false;
  $$('.champ, .piege, .aide, button[type=submit], .erreur-envoi', f).forEach(x => { x.hidden = true; });
}

async function secoursForm(f) {
  const code = $('#bs-code'); const email = $('#bs-email'); const mdp = $('#bs-mdp'); const pres = $('#bs-pres').checked;
  const kos = [
    erreurChamp(code, '#bs-code-err', code.value.trim() ? '' : 'Indiquez le code de secours.'),
    erreurChamp(email, '#bs-email-err', emailOk(email.value) ? '' : 'Indiquez l’adresse e-mail du compte.'),
    erreurChamp(mdp, '#bs-mdp-err', mdp.value && mdp.value.length < 10 ? 'Au moins 10 caractères.' : (!mdp.value && !pres ? 'Indiquez un nouveau mot de passe, ou nommez ce compte président(e).' : '')),
  ];
  if (kos.includes(true)) { $$('[aria-invalid="true"]', f)[0].focus(); return; }
  const r = await appelApi('POST', '/api/bureau/secours', { code: code.value.trim(), email: email.value.trim(), motDePasse: mdp.value || undefined, president: pres });
  if (!r.ok) {
    if (r.erreur === 'code') { erreurChamp(code, '#bs-code-err', 'Ce code ne fonctionne pas.'); code.focus(); return; }
    messageForm(f, '#bs-err', r.statut === 0 ? MESSAGES_ERREUR.reseau : r.erreur === 'introuvable' ? 'Aucun compte avec cette adresse e-mail.'
      : r.erreur === 'configuration' ? 'L’accès de secours n’est pas activé : il faut renseigner CODE_SECOURS dans l’hébergement.' : r.statut === 429 ? 'Trop d’essais : patientez quelques minutes.' : 'L’opération n’a pas abouti.');
    return;
  }
  $('.message-ok', f).hidden = false;
  $$('.champ, .case, button[type=submit], .erreur-envoi', f).forEach(x => { x.hidden = true; });
}

async function changerMdpForm(f) {
  const a = $('#mp-actuel'); const n = $('#mp-nouveau');
  const kos = [erreurChamp(a, '#mp-actuel-err', a.value ? '' : 'Indiquez votre mot de passe actuel.'), erreurChamp(n, '#mp-nouveau-err', n.value.length >= 10 ? '' : 'Au moins 10 caractères.')];
  if (kos.includes(true)) { $$('[aria-invalid="true"]', f)[0].focus(); return; }
  const r = await appelApi('POST', '/api/bureau/mot-de-passe', { actuel: a.value, nouveau: n.value });
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) { if (r.erreur === 'mdp') { erreurChamp(a, '#mp-actuel-err', 'Ce n’est pas votre mot de passe actuel.'); a.focus(); } else messageForm(f, '#mp-err', MESSAGES_ERREUR[r.statut === 0 ? 'reseau' : r.erreur] || 'Le changement n’a pas abouti.'); return; }
  a.value = ''; n.value = '';
  toast('Mot de passe changé. Vos autres appareils devront se reconnecter.');
}

/* ----- Codes d'accès (présidence) : code des bénévoles, code d'inscription au bureau ----- */
async function enregistrerCode(f) {
  const type = f.dataset.type;
  const code = $(`#cd-${type}-nouveau`); const mdp = $(`#cd-${type}-mdp`);
  const kos = [
    erreurChamp(code, `#cd-${type}-nouveau-err`, code.value.trim().length >= 6 ? '' : 'Au moins 6 caractères.'),
    erreurChamp(mdp, `#cd-${type}-mdp-err`, mdp.value ? '' : 'Indiquez votre mot de passe pour confirmer.'),
  ];
  if (kos.includes(true)) { $$('[aria-invalid="true"]', f)[0].focus(); return; }
  const bouton = $('button[type=submit]', f);
  bouton.disabled = true;
  const r = await appelApi('POST', `/api/espace/code-${type}`, { code: code.value.trim(), motDePasse: mdp.value });
  bouton.disabled = false;
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) {
    if (r.erreur === 'mdp') { erreurChamp(mdp, `#cd-${type}-mdp-err`, 'Ce n’est pas votre mot de passe.'); mdp.value = ''; mdp.focus(); }
    else if (r.erreur === 'code-court') { erreurChamp(code, `#cd-${type}-nouveau-err`, 'Au moins 6 caractères.'); code.focus(); }
    else if (r.erreur === 'code-pris') { erreurChamp(code, `#cd-${type}-nouveau-err`, 'Ce code est déjà utilisé pour un autre accès : choisissez-en un différent.'); code.focus(); }
    else messageForm(f, `#cd-${type}-err`, r.statut === 429 ? 'Trop d’essais : patientez quelques minutes.' : MESSAGES_ERREUR[r.statut === 0 ? 'reseau' : r.erreur] || 'Le changement n’a pas abouti.');
    return;
  }
  CODES = { ...(CODES || {}), [type]: { code: r.donnees.code, personnalise: true } };
  rendre({ garderScroll: true });
  toast(type === 'benevole' ? 'Code des bénévoles changé. Les bénévoles connectés devront saisir le nouveau code : pensez à le leur donner.' : 'Code d’inscription au bureau changé.');
}

/* ----- Mon profil : informations, photo ----- */
async function enregistrerProfil(f) {
  const prenom = $('#pf-prenom'); const nom = $('#pf-nom'); const email = $('#pf-email'); const actuel = $('#pf-actuel');
  const moi = EQUIPE && EQUIPE.moi;
  const mailChange = !!moi && !!moi.email && email.value.trim().toLowerCase() !== String(moi.email).toLowerCase();
  $('#pf-actuel-champ').hidden = !mailChange;
  const kos = [
    erreurChamp(prenom, '#pf-prenom-err', prenom.value.trim() ? '' : 'Indiquez votre prénom.'),
    erreurChamp(email, '#pf-email-err', emailOk(email.value) ? '' : 'Indiquez une adresse e-mail valide.'),
    erreurChamp(actuel, '#pf-actuel-err', mailChange && !actuel.value ? 'Indiquez votre mot de passe pour changer d’adresse.' : ''),
  ];
  if (kos.includes(true)) { $$('[aria-invalid="true"]', f)[0].focus(); return; }
  const bouton = $('button[type=submit]', f);
  bouton.disabled = true;
  const r = await appelApi('POST', '/api/bureau/profil', { prenom: prenom.value, nom: nom.value, email: email.value, actuel: actuel.value });
  bouton.disabled = false;
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) {
    if (r.erreur === 'mdp') { $('#pf-actuel-champ').hidden = false; erreurChamp(actuel, '#pf-actuel-err', 'Ce n’est pas votre mot de passe actuel.'); actuel.focus(); return; }
    if (r.erreur === 'doublon') {
      if (r.donnees && r.donnees.champ === 'email') erreurChamp(email, '#pf-email-err', 'Cette adresse est déjà utilisée par un autre compte.');
      else erreurChamp(prenom, '#pf-prenom-err', 'Ce prénom existe déjà : ajoutez l’initiale du nom (par exemple Michel B.).');
      $$('[aria-invalid="true"]', f)[0].focus(); return;
    }
    messageForm(f, '#pf-err', MESSAGES_ERREUR[r.statut === 0 ? 'reseau' : r.erreur] || 'L’enregistrement n’a pas abouti : vérifiez les champs.');
    return;
  }
  actuel.value = '';
  await actualiserProfil('Profil enregistré.');
}

async function deposerPhotoProfil(fichier) {
  const err = $('#profil-photo-err');
  if (err) err.hidden = true;
  if (!fichier || !/^image\//.test(fichier.type)) { if (err) err.hidden = false; return; }
  try {
    const blob = await reduirePhoto(fichier, 400, 0.85, true);
    const fd = new FormData();
    fd.append('fichier', blob, 'profil.jpg');
    const r = await appelApi('POST', '/api/bureau/avatar', fd);
    if (r.statut === 401) { sessionExpiree(); return; }
    if (!r.ok) { if (err) err.hidden = false; return; }
  } catch (e) { if (err) err.hidden = false; return; }
  await actualiserProfil('Photo mise à jour.');
}
async function retirerPhotoProfil() {
  const r = await appelApi('POST', '/api/bureau/avatar', {});
  if (r.statut === 401) { sessionExpiree(); return; }
  if (r.ok) await actualiserProfil('Photo retirée.');
}
async function actualiserProfil(message) {
  ETAT_LE = 0; EQUIPE = null;
  await chargerEtat();
  rendre({ garderScroll: true });
  toast(message);
}

/* ----- Équipe (présidence) ----- */
const comptePar = id => (EQUIPE ? [...EQUIPE.actifs, ...EQUIPE.demandes].find(c => c.id === id) : null);

async function accepterCompte(id) {
  const c = comptePar(id);
  const r = await operer('compte-accepter', { id });
  if (!r.ok) return;
  rendre({ garderScroll: true });
  toast(`${c ? c.prenom : 'La personne'} fait maintenant partie du bureau.`);
}
async function refuserCompte(id) {
  const c = comptePar(id);
  const r = await operer('compte-refuser', { id });
  if (!r.ok) return;
  rendre({ garderScroll: true });
  toast(`La demande de ${c ? c.prenom : 'cette personne'} est refusée.`);
}
/* Fonctions : tout se passe dans la feuille de choix (choisir, ajouter, renommer, supprimer) */
let FO = null;   // { id, choisie, edition, suppr }
const fonctionsCatalogue = () => (EQUIPE && EQUIPE.fonctions) || [];
const attr = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const nomFonctionPris = (nom, sauf) => ['Président(e)', 'Membre du bureau', ...fonctionsCatalogue().filter(x => x !== sauf)].some(x => x.toLowerCase() === nom.toLowerCase());
function listeFonctions() {
  const choisie = FO.choisie;
  const ligne = (nom, defaut) => {
    if (!defaut && FO.edition === nom) return `<div class="fo-ligne"><input class="fo-saisie" id="fo-edit" type="text" value="${attr(nom)}" maxlength="30" aria-label="Nouveau nom de la fonction ${attr(nom)}" data-entree="#fo-edit-ok">
      <button class="btn-icone" type="button" id="fo-edit-ok" data-action="fonction-edit-ok" data-nom="${attr(nom)}">${ICO.ok}<span class="sr-only">Enregistrer le nom</span></button>
      <button class="btn-icone" type="button" data-action="fonction-edit-annuler">${ICO.fermer}<span class="sr-only">Annuler</span></button></div>`;
    if (!defaut && FO.suppr === nom) return `<div class="fo-ligne fo-ligne--suppr"><span class="fo-ligne__texte">Supprimer « ${nom} » ?</span>
      <button class="btn btn--petit btn--danger" type="button" data-action="fonction-suppr-ok" data-nom="${attr(nom)}">Supprimer</button>
      <button class="btn btn--petit btn--contour" type="button" data-action="fonction-suppr-annuler">Garder</button></div>`;
    return `<div class="fo-ligne"><label><input type="radio" name="fo-choix" value="${attr(nom)}"${nom === choisie ? ' checked' : ''}> <span>${nom}</span></label>
      ${defaut ? '' : `<button class="btn-icone" type="button" data-action="fonction-edit" data-nom="${attr(nom)}">${ICO.crayon}<span class="sr-only">Renommer ${nom}</span></button>
      <button class="btn-icone" type="button" data-action="fonction-suppr" data-nom="${attr(nom)}">${ICO.corbeille}<span class="sr-only">Supprimer ${nom}</span></button>`}</div>`;
  };
  const connues = [...fonctionsCatalogue(), ...(choisie && choisie !== 'Membre du bureau' && !fonctionsCatalogue().includes(choisie) ? [choisie] : [])];
  return `<div class="choix">${ligne('Membre du bureau', true)}${connues.map(n => ligne(n, false)).join('')}</div>
    <div class="fo-ligne fo-ajout"><input class="fo-saisie" id="fo-nouvelle" type="text" maxlength="30" placeholder="Nouvelle fonction" aria-label="Nouvelle fonction" data-entree="#fo-ajouter">
      <button class="btn-icone" type="button" id="fo-ajouter" data-action="fonction-ajouter-ok">${ICO.plus}<span class="sr-only">Ajouter la fonction</span></button></div>
    <p class="erreur" id="fo-err" role="alert" hidden></p>`;
}
function rafraichirFonctions() {
  const c = $('input[name=fo-choix]:checked'); if (c) FO.choisie = c.value;
  $('#fo-liste').innerHTML = listeFonctions();
}
function erreurFonction(msg) { const e = $('#fo-err'); if (e) { e.textContent = msg; e.hidden = !msg; } }
function ouvrirFonction(id, fonction) {
  const c = comptePar(id);
  FO = { id, choisie: fonction, edition: null, suppr: null };
  feuille(`Fonction de ${c ? c.prenom : ''}`, `<form class="formulaire" id="form-fonction" data-form="fonction" data-id="${id}" novalidate><div id="fo-liste">${listeFonctions()}</div></form>`, { valider: 'Enregistrer', formulaire: 'form-fonction' });
}
async function enregistrerFonction(f) {
  const choix = $('input[name=fo-choix]:checked', f);
  const r = await operer('compte-fonction', { id: f.dataset.id, fonction: choix ? choix.value : 'Membre du bureau' });
  if (!r.ok) return;
  fermerFeuille(); rendre({ garderScroll: true });
  toast('Fonction enregistrée.');
}
async function actionFonction(act, nom) {
  if (act === 'fonction-edit') { FO.edition = nom; FO.suppr = null; rafraichirFonctions(); const i = $('#fo-edit'); if (i) { i.focus(); i.select(); } return; }
  if (act === 'fonction-suppr') { FO.suppr = nom; FO.edition = null; rafraichirFonctions(); return; }
  if (act === 'fonction-edit-annuler' || act === 'fonction-suppr-annuler') { FO.edition = null; FO.suppr = null; rafraichirFonctions(); return; }
  if (act === 'fonction-ajouter-ok') {
    const i = $('#fo-nouvelle'); const n = i.value.trim();
    if (!n || nomFonctionPris(n)) { erreurFonction(n ? 'Cette fonction existe déjà.' : 'Écrivez le nom de la fonction.'); i.focus(); return; }
    const r = await operer('fonction-ajouter', { nom: n });
    if (!r.ok) return;
    FO.choisie = n; rafraichirFonctions(); rendre({ garderScroll: true });
    $('#fo-nouvelle').focus();
    return;
  }
  if (act === 'fonction-edit-ok') {
    const i = $('#fo-edit'); const n = i.value.trim();
    if (!n || nomFonctionPris(n, nom)) { erreurFonction(n ? 'Cette fonction existe déjà.' : 'Écrivez le nom de la fonction.'); i.focus(); return; }
    const r = await operer('fonction-renommer', { ancien: nom, nom: n });
    if (!r.ok) return;
    if (FO.choisie === nom) FO.choisie = n;
    FO.edition = null; rafraichirFonctions(); rendre({ garderScroll: true });
    return;
  }
  if (act === 'fonction-suppr-ok') {
    const r = await operer('fonction-supprimer', { nom });
    if (!r.ok) return;
    if (FO.choisie === nom) FO.choisie = 'Membre du bureau';
    FO.suppr = null; rafraichirFonctions(); rendre({ garderScroll: true });
    toast(`La fonction « ${nom} » est supprimée.`);
  }
}
function ouvrirMdpMembre(id) {
  const c = comptePar(id);
  feuille(`Nouveau mot de passe pour ${c ? c.prenom : ''}`, `<form class="formulaire" id="form-mdp-membre" data-form="mdp-membre" data-id="${id}" novalidate>
    <p class="meta">Choisissez un mot de passe provisoire et communiquez-le à la personne, qui pourra le changer depuis son profil (en cliquant sur son nom, en haut de l’espace). Ses appareils actuels seront déconnectés.</p>
    ${champMdp('mm-mdp', 'Mot de passe provisoire', 'Au moins 10 caractères.', 'new-password')}</form>`, { valider: 'Enregistrer', formulaire: 'form-mdp-membre' });
}
async function enregistrerMdpMembre(f) {
  const i = $('#mm-mdp');
  if (erreurChamp(i, '#mm-mdp-err', i.value.length >= 10 ? '' : 'Au moins 10 caractères.')) { i.focus(); return; }
  const r = await operer('compte-mdp', { id: f.dataset.id, motDePasse: i.value });
  if (!r.ok) return;
  fermerFeuille(); toast('Nouveau mot de passe enregistré : transmettez-le à la personne.');
}
function ouvrirRetrait(id) {
  const c = comptePar(id);
  feuille(`Retirer ${c ? c.prenom : ''} du bureau`, `<form class="formulaire" id="form-retrait" data-form="retrait" data-id="${id}" novalidate>
    <div class="choix">
      <label><input type="radio" name="rt-devient" value="benevole" checked> Reste bénévole (garde son historique)</label>
      <label><input type="radio" name="rt-devient" value="aucun"> Quitte l’espace</label>
    </div>
    <p class="meta">Son accès au bureau s’arrête aussitôt, son e-mail et son mot de passe sont effacés.</p></form>`, { valider: 'Retirer', formulaire: 'form-retrait' });
}
async function enregistrerRetrait(f) {
  const c = comptePar(f.dataset.id);
  const r = await operer('compte-retirer', { id: f.dataset.id, devient: $('input[name=rt-devient]:checked', f).value });
  if (!r.ok) return;
  fermerFeuille(); rendre({ garderScroll: true });
  toast(`${c ? c.prenom : 'La personne'} ne fait plus partie du bureau.`);
}
async function passerPresidence(f) {
  const qui = $('#ps-qui'); const mdp = $('#ps-mdp');
  const kos = [erreurChamp(qui, '#ps-qui-err', qui.value ? '' : 'Choisissez la personne qui reprend la présidence.'), erreurChamp(mdp, '#ps-mdp-err', mdp.value ? '' : 'Indiquez votre mot de passe pour confirmer.')];
  if (kos.includes(true)) { $$('[aria-invalid="true"]', f)[0].focus(); return; }
  const c = comptePar(qui.value);
  const apres = $('input[name=ps-apres]:checked', f).value;
  const bouton = $('button[type=submit]', f);
  bouton.disabled = true;
  const r = await operer('presidence-passer', { successeur: qui.value, apres, fonctionAncien: $('#ps-fonction').value, motDePasse: mdp.value });
  bouton.disabled = false;
  if (!r.ok) {
    if (r.erreur === 'mdp') { erreurChamp(mdp, '#ps-mdp-err', 'Ce n’est pas votre mot de passe.'); mdp.value = ''; mdp.focus(); }
    return;
  }
  const nom = c ? c.prenom : 'La personne';
  if (r.donnees.quitte) {
    SESSION = null; ETAT_LE = 0; EQUIPE = null;
    aller('#/benevoles', true);
    toast(`${nom} est la nouvelle présidence. Votre accès au bureau est terminé : merci pour tout !`);
  } else {
    SESSION.president = false;
    rendre({ garderScroll: true });
    toast(`${nom} est la nouvelle présidence.`);
  }
}

/* ----- Déroulé : lignes « jour, heure, description » ----- */
// Les jours de la fête, du début à la fin (14 au plus)
function joursDeFete(f) {
  const deb = $('#ev-date', f).value;
  const fin = $('#ev-dateFin', f) ? $('#ev-dateFin', f).value : '';
  if (!deb) return [];
  const jours = [deb];
  if (fin > deb) for (let x = d(deb), n = 0; n < 14; n++) { x.setDate(x.getDate() + 1); const iso = isoDe(x); if (iso > fin) break; jours.push(iso); }
  return jours;
}
// Chaque moment du programme a un jour (parmi ceux de l'événement) et une heure
function majJoursDeroule(f) {
  const jours = joursDeFete(f);
  $$('#ev-deroule .ligne-deroule', f).forEach(l => {
    const sel = $('.ld-jour-sel', l);
    const garde = sel.value || sel.dataset.jour || '';
    sel.innerHTML = jours.map(j => `<option value="${j}">${cap(JOURS[d(j).getDay()])} ${jourTxt(d(j))} ${MOIS[d(j).getMonth()]}</option>`).join('');
    sel.value = jours.includes(garde) ? garde : (jours[0] || '');
    sel.dataset.jour = '';
    $('.ld-jour', l).hidden = !jours.length;   // le jour est toujours demandé
  });
}
function lireDeroule(f) {
  const plusieurs = joursDeFete(f).length > 1;
  const lignes = $$('#ev-deroule .ligne-deroule', f).map(l => ({ hm: $('.ld-heure-champ', l).value, t: $('.ld-texte-champ', l).value.trim(), jour: $('.ld-jour-sel', l).value || '' }))
    .filter(x => x.hm || x.t);
  lignes.sort((a, b) => (a.jour + a.hm).localeCompare(b.jour + b.hm));
  return lignes.map(x => {
    const h = x.hm ? `${plusieurs && x.jour ? `${JOURS[d(x.jour).getDay()].slice(0, 3)}. ` : ''}${heureDeHhmm(x.hm)}` : '';
    return x.hm ? [h, x.t, x.jour || null, x.hm] : [h, x.t];
  });
}
// Documents et liens : lignes [nom, adresse] (lien ou fichier déjà joint) ou [nom, '', pièce] (fichier envoyé à l'instant)
function lireDocuments(f) {
  return $$('#ev-documents .ligne-doc', f).map(l => {
    const nom = $('.doc-nom', l).value.trim();
    if (l.dataset.piece) return [nom, '', JSON.parse(l.dataset.piece)];
    if (l.dataset.fichier) return [nom, l.dataset.url];
    return [nom, $('.doc-url', l).value.trim()];
  }).filter(([n, u, p]) => n || u || p);
}
const documentsValides = docs => docs.length <= 5 && docs.every(([n, u, p]) => n && (p || u.startsWith('/api/evenement-document/') || (/^https:\/\/[^\s/]+/.test(u) && u.length <= 300)));
function majAjoutDocument(f) {
  const plein = $$('#ev-documents .ligne-doc', f).length >= 5;
  $('[data-action="doc-ajouter"]', f).hidden = plein;
  $('#ev-doc-depot', f).hidden = plein;
}
// Dépose un ou plusieurs fichiers (glisser-déposer ou « Choisir un fichier ») : chacun est envoyé, puis devient une ligne du formulaire
async function deposerDocuments(f, fichiers) {
  const zone = $('#ev-doc-depot', f);
  const err = $('#ev-doc-depot-err', f);
  const dire = t => { err.textContent = t; err.hidden = !t; };
  const taille = o => o < 1024 * 1024 ? `${Math.max(1, Math.round(o / 1024))} Ko` : `${(o / 1048576).toFixed(1).replace('.', ',')} Mo`;
  dire('');
  const liste = $('#ev-documents .doc-editeur', f);
  for (const fichier of fichiers) {
    if ($$('#ev-documents .ligne-doc', f).length >= 5) { dire('5 documents au plus : retirez-en un pour en ajouter.'); break; }
    if (fichier.size > 5 * 1024 * 1024) { dire(`« ${fichier.name} » dépasse 5 Mo.`); continue; }
    const corps = new FormData();
    corps.append('fichier', fichier, fichier.name);
    zone.setAttribute('aria-busy', 'true');
    const up = await appelApi('POST', '/api/espace/piece', corps);
    zone.removeAttribute('aria-busy');
    if (up.statut === 401) { sessionExpiree(); return; }
    if (!up.ok) { dire(up.erreur === 'type' ? `« ${fichier.name} » : ce type de fichier n’est pas accepté (PDF, photo JPEG ou PNG, Word, Excel, LibreOffice).` : up.erreur === 'taille' ? `« ${fichier.name} » dépasse 5 Mo.` : MESSAGES_ERREUR.reseau); continue; }
    liste.insertAdjacentHTML('beforeend', ligneDoc([fichier.name.replace(/\.[^.]+$/, '').slice(0, 60), '', up.donnees.piece, `${fichier.name} · ${taille(fichier.size)}`]));
    majAjoutDocument(f);
  }
}
document.addEventListener('change', ev => {
  if (ev.target.id !== 'ev-doc-fichier') return;
  const f = ev.target.closest('form');
  if (f) deposerDocuments(f, [...ev.target.files]).then(() => { ev.target.value = ''; });
});
['dragenter', 'dragover'].forEach(nom => document.addEventListener(nom, ev => {
  const d = ev.target.closest && ev.target.closest('#ev-doc-depot');
  if (!d) return;
  ev.preventDefault();
  d.classList.add('depot--survol');
}));
document.addEventListener('dragleave', ev => {
  const d = ev.target.closest && ev.target.closest('#ev-doc-depot');
  if (d && !d.contains(ev.relatedTarget)) d.classList.remove('depot--survol');
});
document.addEventListener('drop', ev => {
  const d = ev.target.closest && ev.target.closest('#ev-doc-depot');
  if (!d) return;
  ev.preventDefault();
  d.classList.remove('depot--survol');
  const f = d.closest('form');
  if (f && ev.dataTransfer.files.length) deposerDocuments(f, [...ev.dataTransfer.files]);
});
function ajouterDocument(f) {
  const liste = $('#ev-documents .doc-editeur', f);
  liste.insertAdjacentHTML('beforeend', ligneDoc());
  majAjoutDocument(f);
  $$('.doc-nom', liste).pop().focus();
}
function retirerDocument(bouton) {
  const f = bouton.closest('form');
  const liste = bouton.closest('.doc-editeur');
  bouton.closest('.ligne-doc').remove();
  majAjoutDocument(f);
  const ligne = $('.doc-nom', liste);
  if (ligne) ligne.focus(); else $('[data-action="doc-ajouter"]', f).focus();
}
function remplirDeroule(f, lignes) {
  $('#ev-deroule .deroule-editeur', f).innerHTML = lignes.map(ligneDeroule).join('');
  majJoursDeroule(f);
  majAjoutDeroule(f);
}
function majAjoutDeroule(f) {
  $('[data-action="deroule-ajouter"]', f).hidden = $$('#ev-deroule .ligne-deroule', f).length >= 20;
}
function ajouterLigneDeroule(f) {
  const liste = $('#ev-deroule .deroule-editeur', f);
  const derniere = $$('.ligne-deroule', liste).pop();
  liste.insertAdjacentHTML('beforeend', ligneDeroule({ jour: derniere ? $('.ld-jour-sel', derniere).value : '' }));
  majJoursDeroule(f);
  majAjoutDeroule(f);
  $('#ev-deroule', f).dataset.touche = '1';
  $$('.ld-heure-champ', liste).pop().focus();
}
function retirerLigneDeroule(bouton) {
  const f = bouton.closest('form');
  const liste = bouton.closest('.deroule-editeur');
  bouton.closest('.ligne-deroule').remove();
  majJoursDeroule(f);
  majAjoutDeroule(f);
  $('#ev-deroule', f).dataset.touche = '1';
  const ligne = $('.ld-heure-champ', liste);
  if (ligne) ligne.focus(); else $('[data-action="deroule-ajouter"]', f).focus();   // programme facultatif : on peut tout retirer
}

/* ----- Fêtes du site (bureau) ----- */
// Lien HelloAsso à enregistrer : sans /widget, sans paramètres ni ancre. Une adresse invalide est rendue telle quelle (la validation la refuse).
function nettoyerLienHelloAsso(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !/^(www\.)?helloasso\.com$/.test(u.hostname)) return url;
    u.search = ''; u.hash = '';
    u.pathname = u.pathname.replace(/\/+$/, '').replace(/\/widget(-bouton)?$/, '');
    return u.href.replace(/\/$/, '') + (u.pathname === '/' || u.pathname === '' ? '/' : '');
  } catch { return url; }
}
function lireFormEvenement(f) {
  const v = id => { const el = $(`#ev-${id}`, f); return el ? el.value.trim() : ''; };
  const gratuit = !!$('#ev-gratuit', f) && $('#ev-gratuit', f).checked;
  const lignes = id => v(id).split('\n').map(x => x.trim()).filter(Boolean);
  const statut = $('input[name=ev-statut]:checked', f);
  return {
    visibilite: visibiliteDe(f) || undefined,
    titre: v('titre'), categorie: v('categorie'), type: v('type'), lieu: v('lieu'), date: v('date'), dateFin: v('dateFin') || null, debut: v('debut'), fin: v('fin'), resume: v('resume'), illu: v('illu'), image: v('image') || null,
    gratuit, prix: gratuit ? undefined : prixEuros(v('prix')), tarifs: lignes('tarifs'), helloasso: nettoyerLienHelloAsso(v('helloasso')) || null,
    statut: statut ? statut.value : 'ouvert', ouverture: v('ouverture') || null, ouvertureHeure: v('ouvertureHeure') || null,
    pourQui: v('pourQui'), acces: v('acces'), benevoles: v('benevoles'), lien: v('lien') || null, documents: lireDocuments(f), ...(f.dataset.couleur ? { couleur: f.dataset.couleur } : {}),
    deroule: lireDeroule(f),
  };
}
// Contrôle les champs de l'événement (tous, ou seulement ceux de `ids`) : les marque en erreur et renvoie les identifiants fautifs.
// Un événement privé n'a ni tarif, ni réservation, ni « pour qui / accès » : ces champs ne sont pas contrôlés.
function verifierEvenement(f, donnees, ids = null) {
  const creation = !f.dataset.id;
  const prive = donnees.visibilite === 'benevoles' || donnees.visibilite === 'bureau' || donnees.visibilite === 'association';
  const public_ = k => !prive || !['pourQui', 'acces', 'prix', 'tarifs', 'helloasso', 'ouverture', 'ouvertureHeure'].includes(k);
  const regles = [
    ...['titre', 'lieu', 'resume', 'debut'].map(k => [k, !donnees[k]]),
    ...['pourQui', 'acces'].map(k => [k, !donnees[k]]),
    ['date', !donnees.date || (creation && donnees.date < isoDe(jourZero()))],
    ['prix', !donnees.gratuit && !donnees.prix],
    ['dateFin', !!donnees.dateFin && !!donnees.date && donnees.dateFin < donnees.date],
    ['fin', !donnees.fin || (!!donnees.debut && !(donnees.dateFin && donnees.dateFin > donnees.date) && donnees.fin <= donnees.debut)],
    ['ouverture', donnees.statut === 'bientot' && (!donnees.ouverture || donnees.ouverture > donnees.date)],
    ['ouvertureHeure', donnees.statut === 'bientot' && !!donnees.ouvertureHeure && donnees.ouverture === donnees.date && !!donnees.debut && donnees.ouvertureHeure >= donnees.debut],
    ['helloasso', !!donnees.helloasso && !/^https:\/\/(www\.)?helloasso\.com\//.test(donnees.helloasso)],
    ['lien', prive && !!donnees.lien && !/^https:\/\/[^\s/]+/.test(donnees.lien)],
    ['documents', donnees.visibilite !== 'association' && !documentsValides(donnees.documents)],
    ['tarifs', donnees.tarifs.length > 8 || donnees.tarifs.some(t => t.length > 120)],
    ['deroule', donnees.deroule.some(([h, t]) => !h || !t)],
  ].filter(([k]) => public_(k) && (!ids || ids.includes(k)));
  return regles.filter(([k, ko]) => marquer($(`#ev-${k}`, f), $(`#ev-${k}-err`, f), ko) && ko).map(([k]) => k);
}
async function enregistrerEvenement(f) {
  // Création pas à pas : « Continuer » tant qu'on n'est pas à la dernière étape
  if (f.classList.contains('assistant') && !assistantDerniere(f)) { assistantSuivant(f); return; }
  const donnees = lireFormEvenement(f);
  const id = f.dataset.id;
  const kos = verifierEvenement(f, donnees);
  if (kos.length) {
    const k = $(`#ev-${kos[0]}`, f);
    if (k) { assistantMontrer(f, k); k.focus(); }
    return;
  }
  const bouton = $('button[type=submit]', f);
  bouton.disabled = true;
  const r = await appelApi('POST', `/api/espace/evenement/${id ? 'modifier' : 'creer'}`, { id: id || undefined, donnees });
  bouton.disabled = false;
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) {
    if (r.erreur === 'invalide' && r.donnees && r.donnees.champ && $(`#ev-${r.donnees.champ}`, f)) {
      marquer($(`#ev-${r.donnees.champ}`, f), $(`#ev-${r.donnees.champ}-err`, f), true); assistantMontrer(f, $(`#ev-${r.donnees.champ}`, f)); $(`#ev-${r.donnees.champ}`, f).focus(); return;
    }
    messageForm(f, '#ev-err', r.statut === 0 ? MESSAGES_ERREUR.reseau : r.erreur === 'plein' ? 'Il y a déjà trop d’événements : supprimez les plus anciennes.' : 'L’enregistrement n’a pas abouti : vérifiez les champs.');
    return;
  }
  appliquerEvenements(r.donnees.evenements, undefined, r.donnees.prives, r.donnees.albums, r.donnees.association);
  const ou = donnees.visibilite === 'association' ? 'affiché sur le site, rubrique « L’association »' : donnees.visibilite === 'bureau' ? 'visible du bureau seulement' : donnees.visibilite === 'benevoles' ? 'visible du bureau et des bénévoles' : 'sur le site';
  // Nouvel événement : on enchaîne sur la préparation de son planning (la page propose aussi « plus tard »)
  if (!id && r.donnees.id && !ORGA[r.donnees.id]) {
    aller(`#/benevoles/nouvelle?fete=${r.donnees.id}`);
    toast(`« ${donnees.titre} » est créé : ${ou}. Préparez maintenant son planning.`);
    return;
  }
  aller('#/benevoles/evenements');
  toast(id ? `« ${donnees.titre} » est enregistré : ${ou}.` : `« ${donnees.titre} » est créé : ${ou}.`);
}
function confirmerSuppressionEvenement(id) {
  const e = evtTous(id);
  if (!e) return;
  const planning = !!ORGA[id];
  const prive = !!e.visibilite && e.visibilite !== 'public';
  feuille('Supprimer ?', `<form class="formulaire" id="form-sup-evt" data-form="evenement-sup" data-id="${id}" novalidate>
    <p><b>${e.titre}</b>, ${dateLongue(e.date)}</p>
    <p class="meta">${e.visibilite === 'association' ? 'Il disparaît de la page « Le comité » et de l’espace bénévoles.' : prive ? 'Il disparaît de l’espace bénévoles.' : 'Il disparaît du site (agenda, réservations). Le lien HelloAsso, lui, n’est pas touché : pensez à fermer la billetterie si besoin.'}</p>
    ${planning ? `<label class="case"><input type="checkbox" id="se-planning"> <span>Supprimer aussi son planning de bénévoles (étapes et inscriptions)</span></label><p class="erreur" id="se-planning-err" hidden>Cochez la case pour confirmer, ou gardez l’événement.</p>` : ''}</form>`, { valider: 'Supprimer', formulaire: 'form-sup-evt', danger: true });
}
async function supprimerEvenement(f) {
  const id = f.dataset.id;
  const e = evtTous(id);
  const planning = !!ORGA[id];
  if (planning && !$('#se-planning').checked) { $('#se-planning-err').hidden = false; return; }
  const r = await appelApi('POST', '/api/espace/evenement/supprimer', { id, avecPlanning: planning });
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) { toast(MESSAGES_ERREUR[r.statut === 0 ? 'reseau' : r.erreur] || 'La suppression n’a pas abouti.'); return; }
  fermerFeuille();
  appliquerEvenements(r.donnees.evenements, undefined, r.donnees.prives, r.donnees.albums, r.donnees.association);
  await chargerEtat();
  aller('#/benevoles/evenements');
  toast(`« ${e ? e.titre : 'L’événement'} » est supprimé.`);
}


/* ----- Albums créés à la main (bureau) : pour un événement ancien ou sans fiche sur le site ----- */
const albumManuel = id => ALBUMS.find(a => a.id === id && a.manuel);
const aujourdhuiIso = () => `${AUJOURDHUI.getFullYear()}-${String(AUJOURDHUI.getMonth() + 1).padStart(2, '0')}-${String(AUJOURDHUI.getDate()).padStart(2, '0')}`;
function ouvrirAlbum() {
  feuille('Nouvel album', `<form class="formulaire" id="form-album" data-form="album" novalidate>
    <p class="meta">Les albums des fêtes du site se créent tout seuls le jour de la fête. Celui-ci sert pour un événement ancien ou qui n’a pas de fiche sur le site.</p>
    <div class="champ"><label for="al-titre">Titre de l’album</label>
      <input id="al-titre" type="text" maxlength="80" required aria-describedby="al-titre-err" autocomplete="off">
      <p class="erreur" id="al-titre-err" hidden>Indiquez un titre (2 caractères au moins).</p></div>
    <div class="champ"><label for="al-date">Date de l’événement</label>
      <input id="al-date" type="date" max="${aujourdhuiIso()}" required aria-describedby="al-date-err">
      <p class="erreur" id="al-date-err" hidden>Indiquez une date, aujourd’hui ou passée.</p></div>
    <div class="champ"><label for="al-recit">Une phrase pour le présenter <span class="facultatif">(facultatif)</span></label>
      <input id="al-recit" type="text" maxlength="200" autocomplete="off">
      <p class="aide">Elle apparaît en tête de l’album.</p></div>
    <p class="erreur erreur-envoi" id="al-err" role="alert" hidden></p></form>`, { valider: 'Créer l’album', formulaire: 'form-album' });
}
async function enregistrerAlbum(f) {
  const titre = $('#al-titre', f).value.trim();
  const date = $('#al-date', f).value;
  const kos = [marquer($('#al-titre', f), $('#al-titre-err', f), titre.length < 2), marquer($('#al-date', f), $('#al-date-err', f), !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > aujourdhuiIso())];
  if (kos.includes(true)) { $$('[aria-invalid="true"]', f)[0].focus(); return; }
  const bouton = $('button[type=submit]', f) || $('button[type=submit][form="form-album"]');
  if (bouton) bouton.disabled = true;
  const r = await appelApi('POST', '/api/espace/album/creer', { donnees: { titre, date, recit: $('#al-recit', f).value.trim() } });
  if (bouton) bouton.disabled = false;
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) {
    const champ = r.erreur === 'invalide' && r.donnees && r.donnees.champ;
    if (champ && $(`#al-${champ}`, f)) { marquer($(`#al-${champ}`, f), $(`#al-${champ}-err`, f), true); $(`#al-${champ}`, f).focus(); return; }
    messageForm(f, '#al-err', r.statut === 0 ? MESSAGES_ERREUR.reseau : r.erreur === 'plein' ? 'Il y a déjà trop d’albums créés à la main : retirez-en.' : 'L’enregistrement n’a pas abouti : vérifiez les champs.');
    return;
  }
  fermerFeuille();
  appliquerEvenements(undefined, undefined, undefined, r.donnees.albums);
  rendre({ garderScroll: true });
  toast(`L’album « ${titre} » est créé : on peut y envoyer des photos.`);
}
function confirmerRetraitAlbum(id) {
  const a = albumManuel(id);
  if (!a) return;
  feuille('Retirer cet album ?', `<form class="formulaire" id="form-retrait-album" data-form="album-retrait" data-id="${echapper(id)}" novalidate>
    <p><b>${echapper(a.titre)}</b>, ${dateLongue(a.date)}</p><p class="meta">L’album disparaît. Impossible tant que des photos y sont rangées : changez-les d’album avant.</p></form>`, { valider: 'Retirer', formulaire: 'form-retrait-album', danger: true });
}
async function retirerAlbum(f) {
  const id = f.dataset.id;
  const a = albumManuel(id);
  const r = await appelApi('POST', '/api/espace/album/supprimer', { id });
  if (r.statut === 401) { sessionExpiree(); return; }
  fermerFeuille();
  if (!r.ok) { toast(r.erreur === 'utilise' ? 'Des photos sont rangées dans cet album : changez-les d’album avant de le retirer.' : MESSAGES_ERREUR[r.statut === 0 ? 'reseau' : r.erreur] || 'Le retrait n’a pas abouti.'); return; }
  appliquerEvenements(undefined, undefined, undefined, r.donnees.albums);
  rendre({ garderScroll: true });
  toast(`L’album « ${a ? a.titre : ''} » est retiré.`);
}

/* ----- Partenaires du site (présidence) : ajout, modification, suppression, logo déposé en glissant ----- */
const partenaireDe = id => PARTENAIRES.find(p => p.id === id);
const logoPartenaire = id => `<img class="illu-perso illu-perso--logo" src="/api/partenaire-image/${echapper(id)}" alt="">`;

function formulairePartenaire(p) {
  const image = p ? p.image : '';
  return `<form class="formulaire" id="form-partenaire" data-form="partenaire" data-id="${p ? echapper(p.id) : ''}" novalidate>
    <div class="champ"><label for="pt-nom">Nom du partenaire</label>
      <input id="pt-nom" type="text" maxlength="60" value="${val(p ? p.nom : '')}" required aria-describedby="pt-nom-err" autocomplete="off">
      <p class="erreur" id="pt-nom-err" hidden>Indiquez le nom du partenaire (2 caractères au moins).</p></div>
    <div class="champ"><label for="pt-site">Adresse de son site <span class="facultatif">(facultatif)</span></label>
      <input id="pt-site" type="url" inputmode="url" maxlength="300" placeholder="https://www.exemple.fr" value="${val(p ? p.site : '')}" aria-describedby="pt-site-aide pt-site-err" autocomplete="off">
      <p class="aide" id="pt-site-aide">Le logo (ou le nom) mènera à cette page, dans un nouvel onglet. Le logo du site est cherché tout seul ; vous pouvez ensuite le remplacer.</p>
      <button class="lien-ico" type="button" id="pt-chercher" data-action="partenaire-logo-chercher">${ICO.photo} Chercher le logo sur ce site</button>
      <p class="aide" id="pt-chercher-etat" role="status" hidden></p>
      <p class="erreur" id="pt-site-err" hidden>Cette adresse n’est pas valide. Exemple : https://www.exemple.fr</p></div>
    <div class="champ champ--image">
      <span class="etiquette" id="pt-image-titre">Logo <span class="facultatif">(facultatif)</span></span>
      <div class="depot" id="pt-depot" role="group" aria-labelledby="pt-image-titre" aria-describedby="pt-image-err">
        <div class="depot__apercu" id="pt-apercu">${image ? logoPartenaire(image) : ICO.photo}</div>
        <div class="depot__texte">
          <p class="depot__titre">Glissez le logo ici</p>
          <p class="meta">ou</p>
          <label class="btn btn--contour btn--petit depot__choix"><input type="file" id="pt-fichier" accept="image/*" class="sr-only"> ${ICO.photo} Choisir une image</label>
          <button class="lien-ico" type="button" id="pt-retirer" data-action="partenaire-logo-retirer"${image ? '' : ' hidden'}>${ICO.corbeille} Retirer le logo</button>
        </div>
      </div>
      <input type="hidden" id="pt-image" value="${val(image)}">
      <p class="aide">Sans logo, le nom du partenaire est affiché.</p>
      <p class="erreur" id="pt-image-err" hidden>Cette image n’a pas pu être lue ou envoyée : essayez-en une autre.</p></div>
    <p class="erreur erreur-envoi" id="pt-err" role="alert" hidden></p></form>`;
}
function ouvrirPartenaire(id) {
  const p = id ? partenaireDe(id) : null;
  if (id && !p) return;
  feuille(p ? 'Modifier le partenaire' : 'Nouveau partenaire', formulairePartenaire(p), { valider: 'Enregistrer', formulaire: 'form-partenaire' });
}
function apercuLogo(f, locale) {
  const id = $('#pt-image', f).value;
  $('#pt-apercu', f).innerHTML = locale ? `<img class="illu-perso illu-perso--logo" src="${locale}" alt="">` : id ? logoPartenaire(id) : ICO.photo;
  $('#pt-retirer', f).hidden = !id;
}
async function deposerLogo(f, fichier) {
  const depot = $('#pt-depot', f);
  const echec = () => { marquer(null, $('#pt-image-err', f), true); apercuLogo(f); };
  marquer(null, $('#pt-image-err', f), false);
  if (!fichier || !/^image\//.test(fichier.type)) { echec(); return; }
  depot.setAttribute('aria-busy', 'true');
  try {
    const blob = await reduirePhoto(fichier, 600, 0.9, false, '#ffffff');   // fond blanc : un logo transparent ne devient pas noir
    const apercu = await blobEnDonnees(blob);
    apercuLogo(f, apercu);
    const fd = new FormData();
    fd.append('fichier', blob, 'logo.jpg');
    const r = await appelApi('POST', '/api/espace/partenaire-image', fd);
    if (r.statut === 401) { sessionExpiree(); return; }
    if (!r.ok) { echec(); return; }
    $('#pt-image', f).value = r.donnees.image;
    apercuLogo(f, apercu);
  } catch (e) { echec(); } finally { depot.removeAttribute('aria-busy'); }
}
function retirerLogo(f) {
  $('#pt-image', f).value = '';
  marquer(null, $('#pt-image-err', f), false);
  apercuLogo(f);
}
// Cherche le logo du site saisi (côté serveur) ; sans `forcer`, on ne remplace pas un logo déjà choisi
async function chercherLogoSite(f, forcer) {
  const etat = $('#pt-chercher-etat', f);
  const site = adresseSaisie($('#pt-site', f).value);
  const dit = t => { etat.textContent = t; etat.hidden = !t; };
  if (!site || !siteValide(site)) { if (forcer) { marquer($('#pt-site', f), $('#pt-site-err', f), true); $('#pt-site', f).focus(); } return; }
  if (!forcer && $('#pt-image', f).value) return;
  if (f.dataset.cherche === site && !forcer) return;
  f.dataset.cherche = site;
  const depot = $('#pt-depot', f);
  dit('Recherche du logo…');
  depot.setAttribute('aria-busy', 'true');
  const r = await appelApi('GET', `/api/espace/partenaire-logo?site=${encodeURIComponent(site)}`);
  depot.removeAttribute('aria-busy');
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) { dit(r.statut === 0 ? MESSAGES_ERREUR.reseau : 'Aucun logo trouvé sur ce site : déposez-en un vous-même.'); return; }
  try {
    const octets = Uint8Array.from(atob(r.donnees.donnees), c => c.charCodeAt(0));
    dit('Logo trouvé sur le site. Vous pouvez le remplacer ou le retirer.');
    await deposerLogo(f, new File([octets], 'logo', { type: r.donnees.type }));
  } catch (e) { dit('Le logo trouvé n’a pas pu être lu : déposez-en un vous-même.'); }
}
document.addEventListener('change', ev => {
  if (ev.target.id !== 'pt-site') return;
  const f = ev.target.closest('form');
  if (f) chercherLogoSite(f, false);
});

// « exemple.fr » est accepté : on complète en https
const adresseSaisie = v => { const t = v.trim(); return !t ? '' : /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`; };
const siteValide = v => { if (!v) return true; try { const u = new URL(v); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !u.username && !u.password; } catch (e) { return false; } };
async function enregistrerPartenaire(f) {
  const nom = $('#pt-nom', f).value.trim();
  const site = adresseSaisie($('#pt-site', f).value);
  const kos = [marquer($('#pt-nom', f), $('#pt-nom-err', f), nom.length < 2), marquer($('#pt-site', f), $('#pt-site-err', f), !siteValide(site))];
  if (kos.includes(true)) { $$('[aria-invalid="true"]', f)[0].focus(); return; }
  const id = f.dataset.id;
  const bouton = $('button[type=submit]', f) || $('button[type=submit][form="form-partenaire"]');
  if (bouton) bouton.disabled = true;
  const r = await appelApi('POST', `/api/espace/partenaire/${id ? 'modifier' : 'creer'}`, { id: id || undefined, donnees: { nom, site, image: $('#pt-image', f).value } });
  if (bouton) bouton.disabled = false;
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) {
    if (r.erreur === 'invalide' && r.donnees && r.donnees.champ === 'site') { marquer($('#pt-site', f), $('#pt-site-err', f), true); $('#pt-site', f).focus(); return; }
    messageForm(f, '#pt-err', r.statut === 0 ? MESSAGES_ERREUR.reseau : r.erreur === 'plein' ? 'Il y a déjà trop de partenaires : supprimez-en.' : r.erreur === 'interdit' ? 'Seule la présidence gère les partenaires.' : 'L’enregistrement n’a pas abouti : vérifiez les champs.');
    return;
  }
  fermerFeuille();
  appliquerEvenements(undefined, undefined, undefined, undefined, undefined, r.donnees.partenaires);
  rendre({ garderScroll: true });
  toast(`« ${nom} » est ${id ? 'enregistré' : 'ajouté au site'}.`);
}
function confirmerSuppressionPartenaire(id) {
  const p = partenaireDe(id);
  if (!p) return;
  feuille('Supprimer ?', `<form class="formulaire" id="form-sup-part" data-form="partenaire-sup" data-id="${echapper(id)}" novalidate>
    <p><b>${echapper(p.nom)}</b></p><p class="meta">Il disparaît du site${PARTENAIRES.length === 1 ? ' (la rubrique « Nos partenaires » sera masquée)' : ''}.</p></form>`, { valider: 'Supprimer', formulaire: 'form-sup-part', danger: true });
}
async function supprimerPartenaire(f) {
  const id = f.dataset.id;
  const p = partenaireDe(id);
  const r = await appelApi('POST', '/api/espace/partenaire/supprimer', { id });
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) { toast(MESSAGES_ERREUR[r.statut === 0 ? 'reseau' : r.erreur] || 'La suppression n’a pas abouti.'); return; }
  fermerFeuille();
  appliquerEvenements(undefined, undefined, undefined, undefined, undefined, r.donnees.partenaires);
  rendre({ garderScroll: true });
  toast(`« ${p ? p.nom : 'Le partenaire'} » est supprimé.`);
}
document.addEventListener('change', ev => {
  if (ev.target.id !== 'pt-fichier') return;
  const f = ev.target.closest('form');
  if (f) deposerLogo(f, ev.target.files[0]).then(() => { ev.target.value = ''; });
});
['dragenter', 'dragover'].forEach(nom => document.addEventListener(nom, ev => {
  const d = ev.target.closest && ev.target.closest('#pt-depot');
  if (!d) return;
  ev.preventDefault();
  d.classList.add('depot--survol');
}));
document.addEventListener('dragleave', ev => {
  const d = ev.target.closest && ev.target.closest('#pt-depot');
  if (d && !d.contains(ev.relatedTarget)) d.classList.remove('depot--survol');
});
document.addEventListener('drop', ev => {
  const d = ev.target.closest && ev.target.closest('#pt-depot');
  if (!d) return;
  ev.preventDefault();
  d.classList.remove('depot--survol');
  const f = d.closest('form');
  if (f && ev.dataTransfer.files[0]) deposerLogo(f, ev.dataTransfer.files[0]);
});
