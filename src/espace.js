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
  e = proteger(e);
  Object.keys(ORGA).forEach(k => { delete ORGA[k]; });
  Object.assign(ORGA, e.orga || {});
  PERSO.splice(0, PERSO.length, ...(e.perso || []));
  Object.keys(BROUILLONS).forEach(k => { delete BROUILLONS[k]; });
  Object.assign(BROUILLONS, e.brouillons || {});
  if (e.membres) MEMBRES.splice(0, MEMBRES.length, ...e.membres);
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
async function chargerBoite() {
  const r = await appelApi('GET', '/api/espace/boite');
  if (r.ok) BOITE = r.donnees;
  return r.ok;
}
async function preparerEspace(chemin) {
  if (!API_ACTIVE) return;
  if (!SESSION_LUE) {
    const r = await appelApi('GET', '/api/espace/session');
    SESSION_LUE = true;
    SESSION = r.ok && r.donnees && r.donnees.role ? { role: r.donnees.role, membre: r.donnees.membre || null } : null;
    if (r.ok && r.donnees && r.donnees.membres) MEMBRES.splice(0, MEMBRES.length, ...proteger(r.donnees.membres));
  }
  if (SESSION && SESSION.membre) {
    if (!ETAT_LE) await chargerEtat();
    if (chemin === 'benevoles/gestion' && SESSION && SESSION.role === 'bureau') await chargerBoite();
  }
}
// Les données ont pu changer chez les autres : on les relit en arrière-plan quand elles sont un peu anciennes
async function rafraichirEspace() {
  if (!API_ACTIVE || !SESSION || !SESSION.membre || Date.now() - ETAT_LE < 20000) return;
  if ($('#feuille').open || $('.formulaire:focus-within')) return;
  const avant = JSON.stringify([ORGA, PERSO, BROUILLONS]);
  if (await chargerEtat() && JSON.stringify([ORGA, PERSO, BROUILLONS]) !== avant) rendre({ garderScroll: true });
}
function sessionExpiree(avecMessage = true) {
  SESSION = null; ETAT_LE = 0; BOITE = null;
  if (avecMessage) toast('Votre session a expiré : entrez de nouveau le code.');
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
        : r.erreur === 'configuration' ? `L’espace bénévoles n’est pas encore ouvert. Pour tout renseignement : ${CONTACT.tel}.`
        : r.statut === 429 ? 'Trop d’essais : patientez quelques minutes, puis réessayez.'
        : `Ce code ne fonctionne pas. Demandez-le à ${CONTACT.telNom}, au ${CONTACT.tel}.`;
      marquer(i, $('#code-err'), true); i.focus(); return;
    }
    role = r.donnees.role;
    MEMBRES.splice(0, MEMBRES.length, ...proteger(r.donnees.membres));
  } else {
    role = CODES[code.toUpperCase()];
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
  SESSION = null; ETAT_LE = 0; BOITE = null; RETOUR_CONNEXION = null;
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
      ['heure', 'note', 'places', 'inscrits'].forEach(k => { delete s[k]; });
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
  manifestation({ fete: fid, nom, date, lieu, modele, etapes, brouillon }) {
    const eid = fid || `fete-${Date.now().toString(36)}`;
    const liste = etapes.map((x, k) => {
      const s = { id: `${eid}-${k + 1}`, titre: x.titre, date: x.date || null, acces: x.acces };
      if (x.acces !== 'info') { s.places = x.places; s.inscrits = []; }
      return s;
    });
    if (!fid) PERSO.push({ id: eid, titre: nom, date, lieu, illu: ILLU_MODELE[modele] || 'village' });
    ORGA[eid] = liste;
    if (brouillon) BROUILLONS[eid] = true; else delete BROUILLONS[eid];
    return { eid };
  },
  publier({ eid }) { delete BROUILLONS[eid]; return {}; },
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
  let nom, date, lieu;
  if (fid) {
    const e = evt(fid);
    ({ titre: nom, date, lieu } = e);
  } else {
    nom = $('#nm-nom').value.trim();
    date = $('#nm-date').value;
    lieu = $('#nm-lieu').value.trim() || 'Salle des fêtes';
    const kos = [marquer($('#nm-nom'), $('#nm-nom-err'), !nom), marquer($('#nm-date'), $('#nm-date-err'), !date)];
    if (kos.includes(true)) { $$('[aria-invalid="true"]', f)[0].focus(); return; }
  }
  const modele = $('input[name=modele]:checked', f).value;
  const etapes = $$('.ligne-etape', f).map(l => {
    const acces = $('.le-qui select', l).value;
    return { titre: $('.le-nom input', l).value.trim(), date: $('.le-date input', l).value || null, acces, places: Math.max(1, Math.min(30, Number($('.le-places input', l).value) || 1)) };
  }).filter(x => x.titre);
  const r = await operer('manifestation', { fete: fid, nom, date, lieu, modele, etapes, brouillon });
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
  const bureau = $('input[name=gb-role]:checked', f).value === 'bureau';
  const r = await operer('membre-ajouter', { prenom, role: bureau ? 'bureau' : 'benevole', fonction: bureau ? ($('#gb-fonction').value.trim() || 'Membre du bureau') : undefined });
  if (!r.ok) return;
  rendre({ garderScroll: true });
  toast(`${prenom} a été ajouté${bureau ? ' au bureau' : ' aux bénévoles'}.`);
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
async function traiterBoite(type, id, traite) {
  const r = await appelApi('POST', '/api/espace/boite', { type, id, traite });
  if (r.statut === 401) { sessionExpiree(); return; }
  if (!r.ok) { toast(MESSAGES_ERREUR.reseau); return; }
  BOITE = r.donnees;
  rendre({ garderScroll: true });
}
