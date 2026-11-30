/* =====================================================================
   Règles de l'espace bénévoles : les mêmes que dans les maquettes
   (inscriptions, étapes, manifestations), appliquées côté serveur.
   Chaque opération modifie l'état qu'on lui donne et renvoie
   { donnees } ou { erreur } ; en cas d'erreur, rien n'a été modifié.
   ===================================================================== */
import evenements from '../content/evenements.json' with { type: 'json' };
import albums from '../content/albums.json' with { type: 'json' };
import espace from '../content/espace.json' with { type: 'json' };

import { comptesDe, compteParId, compteParEmail, presidentDe, estActif, equipePour, hacherMdp, fonctionsDe, FONCTIONS_DEFAUT, MAX_FONCTIONS, LIBELLE_PRESIDENT, FONCTION_DEFAUT, MAX_DEMANDES, EMAIL, sansAccent } from './comptes.js';

export const EVENEMENTS = evenements;   // fêtes de départ ; les fêtes en vigueur sont dans espace/evenements.json
export const ALBUMS = albums;
export const MODELES = Object.keys(espace.modeles);
const ILLU_MODELE = espace.illuModele;

const copie = v => JSON.parse(JSON.stringify(v));
const aleatoire = (n = 5) => Math.random().toString(36).slice(2, 2 + n).padEnd(n, '0');
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const dateValide = s => typeof s === 'string' && ISO.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`)) && new Date(`${s}T12:00:00Z`).toISOString().startsWith(s);
const entier = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
// Texte d'une seule ligne, sans caractères de contrôle ni chevrons
export function texte(v, min, max) {
  if (typeof v !== 'string') return null;
  const t = v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length >= min && t.length <= max ? t : null;
}
// Coordonnée de contact : une adresse e-mail ou un numéro de téléphone (9 à 15 chiffres, « + » et séparateurs admis)
export function coordonnee(v) {
  const t = texte(v, 6, 120);
  if (t === null) return null;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t)) return t;
  if (/^\+?[\d\s.()-]+$/.test(t)) {
    const chiffres = t.replace(/\D/g, '').length;
    if (chiffres >= 9 && chiffres <= 15) return t;
  }
  return null;
}
// Lien HelloAsso : une page https du site helloasso.com, rien d'autre (jamais un lien vers un autre site)
export function lienHelloAsso(v) {
  if (v === null || v === undefined || v === '') return { valeur: null };
  if (typeof v !== 'string' || v.length > 300) return { erreur: true };
  try {
    const u = new URL(v.trim());
    if (u.protocol !== 'https:' || !/^(www\.)?helloasso\.com$/.test(u.hostname) || u.username || u.password) return { erreur: true };
    return { valeur: u.href };
  } catch (e) { return { erreur: true }; }
}
const NOM = /^[\p{L}\p{M}][\p{L}\p{M}'’ .-]{0,29}$/u;

/* ---------- État de départ (à la première utilisation) ---------- */
export function etatInitial() {
  const orga = copie(espace.orga);
  for (const l of Object.values(orga)) for (const s of l) if (s.inscrits) s.inscrits = [];   // pas de fausses inscriptions
  // Le bureau n'existe que par des comptes : les membres d'exemple du bureau ne sont pas repris
  return { v: 2, membres: copie(espace.membres).filter(m => m.role !== 'bureau'), comptes: [], fonctions: [...FONCTIONS_DEFAUT], orga, perso: [], brouillons: {}, historique: [] };
}

// Ce qu'une personne a le droit de voir : les plannings en brouillon sont réservés au bureau ;
// les comptes (e-mails, mots de passe) ne sortent jamais d'ici, sauf la vue « équipe » filtrée
export function etatPour(etat, role, moiId = null) {
  const visible = eid => role === 'bureau' || !etat.brouillons[eid];
  return {
    membres: etat.membres,
    orga: Object.fromEntries(Object.entries(etat.orga).filter(([eid]) => visible(eid))),
    perso: etat.perso.filter(e => visible(e.id)),
    brouillons: role === 'bureau' ? etat.brouillons : {},
    historique: etat.historique,
    ...(role === 'bureau' ? { equipe: equipePour(etat, moiId) } : {}),
  };
}

export function trouverEtape(etat, id) {
  for (const [eid, l] of Object.entries(etat.orga)) {
    const s = l.find(x => x.id === id);
    if (s) return { s, eid };
  }
  return {};
}

function nettoyerEtape(d, etat) {
  if (!d || typeof d !== 'object') return null;
  const titre = texte(d.titre, 1, 80);
  if (!titre) return null;
  if (d.date !== null && d.date !== undefined && !dateValide(d.date)) return null;
  if (!['tous', 'bureau', 'info'].includes(d.acces)) return null;
  const e = { titre, date: d.date || null, acces: d.acces };
  if (d.heure !== undefined) { const h = texte(d.heure, 1, 30); if (!h) return null; e.heure = h; }
  if (d.note !== undefined) { const n = texteLong(d.note, 1, 300); if (!n) return null; e.note = n; }   // consignes : sauts de ligne gardés
  // Date limite (« à terminer avant le ») et responsable de la tâche : facultatifs
  if (d.echeance !== undefined && d.echeance !== null && d.echeance !== '') { if (!dateValide(d.echeance)) return null; e.echeance = d.echeance; }
  if (d.referent !== undefined && d.referent !== null && d.referent !== '') { if (!etat.membres.some(m => m.id === d.referent)) return null; e.referent = d.referent; }
  if (d.acces !== 'info') {
    if (!entier(d.places, 1, 30)) return null;
    const inscrits = Array.isArray(d.inscrits) ? [...new Set(d.inscrits)] : [];
    if (inscrits.length > d.places || inscrits.some(id => !etat.membres.some(m => m.id === id))) return null;
    e.places = d.places;
    e.inscrits = inscrits;
  }
  return e;
}

/* ---------- Opérations ----------
   (etat, arguments, qui = { role, membre, president }, aujourdhui, ctx = { evenements })
   → { donnees, journal } ou { erreur }. « journal » décrit l'action pour le journal d'activité. */
/* ---------- Suivi des tâches : avancement, commentaires, pièces jointes ---------- */
export const AVANCEMENTS = ['a-faire', 'en-cours', 'termine'];
const LIBELLES_AVANCEMENT = { 'a-faire': 'à faire', 'en-cours': 'en cours', termine: 'terminée' };
export const LIMITES_SUIVI = { texte: 1000, messages: 150 };
// Peut suivre une tâche : les personnes inscrites, sa ou son responsable, et le bureau
export const peutSuivre = (s, qui) => qui.role === 'bureau' || (!!qui.membre && ((s.inscrits || []).includes(qui.membre) || s.referent === qui.membre));
// Texte sur plusieurs lignes (commentaires) : sans caractères de contrôle, sauts de ligne gardés
function texteLong(v, min, max) {
  if (typeof v !== 'string') return null;
  const t = v.replace(/[\u0000-\u0008\u000b-\u001f\u007f<>]/g, '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return t.length >= min && t.length <= max ? t : null;
}
const cibleEtape = (s, eid) => ({ type: 'etape', id: s.id, nom: s.titre, ...(eid ? { fete: eid } : {}) });

// Retire quelqu'un des étapes à venir (celles du passé gardent la trace)
function sortirDesEtapes(etat, id, aujourdhui) {
  for (const l of Object.values(etat.orga)) {
    for (const s of l) if (s.inscrits && (!s.date || s.date >= aujourdhui)) s.inscrits = s.inscrits.filter(x => x !== id);
  }
}
const fonctionReservee = n => [LIBELLE_PRESIDENT, FONCTION_DEFAUT].some(r => sansAccent(r) === sansAccent(n));
const prenomLibre = (etat, p, sauf = null) => !etat.membres.some(m => m.id !== sauf && sansAccent(m.prenom) === sansAccent(p))
  && !comptesDe(etat).some(c => c.id !== sauf && sansAccent(c.prenom) === sansAccent(p));
const identifiantLibre = (etat, base) => {
  let id = base;
  for (let n = 2; etat.membres.some(m => m.id === id) || comptesDe(etat).some(c => c.id === id); n++) id = `${base}${n}`;
  return id;
};

// Active un compte en attente : il devient membre du bureau
function activer(etat, compte, fonction, par, maintenant) {
  compte.statut = 'actif';
  compte.fonction = fonction;
  compte.valide = { par, le: maintenant };
  etat.membres.push({ id: compte.id, prenom: compte.prenom, role: 'bureau', fonction });
}
const synchroniserMembre = (etat, compte) => {
  const m = etat.membres.find(x => x.id === compte.id);
  if (m) {
    m.role = 'bureau'; m.fonction = compte.fonction; m.prenom = compte.prenom;
    if (compte.avatar) m.avatar = compte.avatar; else delete m.avatar;
  }
};
// Quitter le bureau : devenir bénévole (garde l'historique) ou disparaître de l'espace
function quitterBureau(etat, compte, devient, aujourdhui) {
  const k = comptesDe(etat).indexOf(compte);
  if (k >= 0) comptesDe(etat).splice(k, 1);                         // plus d'e-mail ni de mot de passe
  const m = etat.membres.find(x => x.id === compte.id);
  if (!m) return;
  if (devient === 'benevole') { m.role = 'benevole'; delete m.fonction; }
  else { etat.membres.splice(etat.membres.indexOf(m), 1); sortirDesEtapes(etat, compte.id, aujourdhui); }
}

export const OPERATIONS = {
  inscrire(etat, { etape, oui }, qui) {
    const { s, eid } = trouverEtape(etat, String(etape));
    if (!s) return { erreur: 'introuvable' };
    if (s.acces === 'info') return { erreur: 'invalide' };
    if (s.acces === 'bureau' && qui.role !== 'bureau') return { erreur: 'interdit' };
    if (oui) {
      if (s.inscrits.includes(qui.membre)) return { donnees: {} };
      if (s.inscrits.length >= s.places) return { erreur: 'complet' };
      s.inscrits.push(qui.membre);
    } else {
      s.inscrits = s.inscrits.filter(x => x !== qui.membre);
    }
    return { donnees: {}, journal: { action: oui ? 'inscription.ajout' : 'inscription.retrait', cible: cibleEtape(s, eid) } };
  },

  etape(etat, { eid, id, donnees, position, restaurer }) {
    const liste = etat.orga[eid];
    if (!liste) return { erreur: 'introuvable' };
    const e = nettoyerEtape(donnees, etat);
    if (!e) return { erreur: 'invalide' };
    if (id && !restaurer) {
      const s = liste.find(x => x.id === id);
      if (!s) return { erreur: 'introuvable' };
      ['heure', 'note', 'places', 'inscrits', 'echeance', 'referent'].forEach(k => { delete s[k]; });   // avancement et suivi gardés
      Object.assign(s, e);
      return { donnees: { id }, journal: { action: 'etape.modifier', cible: cibleEtape(s, eid) } };
    }
    const nouvelId = id && restaurer && /^[\w-]{1,60}$/.test(id) ? id : `${eid}-${aleatoire()}`;
    if (liste.some(x => x.id === nouvelId)) return { erreur: 'invalide' };
    liste.splice(entier(position, 0, liste.length) ? position : liste.length, 0, { ...e, id: nouvelId });
    return { donnees: { id: nouvelId }, journal: { action: restaurer ? 'etape.restaurer' : 'etape.creer', cible: cibleEtape({ id: nouvelId, titre: e.titre }, eid) } };
  },

  // Avancement d'une tâche : à faire, en cours, terminée (personnes inscrites, responsable, bureau)
  'etape-avancement'(etat, { id, statut }, qui) {
    const { s, eid } = trouverEtape(etat, String(id));
    if (!s) return { erreur: 'introuvable' };
    if (!AVANCEMENTS.includes(statut)) return { erreur: 'invalide' };
    if (!peutSuivre(s, qui)) return { erreur: 'interdit' };
    if ((s.statut || 'a-faire') === statut) return { donnees: {} };
    if (statut === 'a-faire') delete s.statut; else s.statut = statut;
    return { donnees: {}, journal: { action: 'etape.avancement', cible: cibleEtape(s, eid), detail: LIBELLES_AVANCEMENT[statut] } };
  },

  // Suivi d'une tâche : un commentaire, avec ou sans pièce jointe (déjà envoyée et signée par le serveur)
  'etape-suivi'(etat, { id, texte: t, piece }, qui, aujourdhui, ctx = {}) {
    const { s, eid } = trouverEtape(etat, String(id));
    if (!s) return { erreur: 'introuvable' };
    if (!peutSuivre(s, qui)) return { erreur: 'interdit' };
    const contenu = t === undefined || t === '' ? '' : texteLong(t, 1, LIMITES_SUIVI.texte);
    if (contenu === null) return { erreur: 'invalide' };
    let p = null;
    if (piece !== undefined && piece !== null) {
      if (!ctx.verifierPiece || !ctx.verifierPiece(piece)) return { erreur: 'invalide' };
      p = { id: piece.id, nom: piece.nom, type: piece.type, taille: piece.taille };
    }
    if (!contenu && !p) return { erreur: 'invalide' };
    s.suivi = s.suivi || [];
    if (s.suivi.length >= LIMITES_SUIVI.messages) return { erreur: 'plein' };
    const message = { id: `c-${aleatoire(8)}`, qui: qui.membre, le: ctx.maintenant || new Date().toISOString(), ...(contenu ? { texte: contenu } : {}), ...(p ? { piece: p } : {}) };
    s.suivi.push(message);
    return { donnees: { id: message.id }, journal: { action: p ? 'etape.piece' : 'etape.commentaire', cible: cibleEtape(s, eid) } };
  },

  // Retirer un message du suivi : son auteur, ou le bureau
  'etape-suivi-supprimer'(etat, { id, message }, qui) {
    const { s, eid } = trouverEtape(etat, String(id));
    if (!s || !Array.isArray(s.suivi)) return { erreur: 'introuvable' };
    const k = s.suivi.findIndex(x => x.id === message);
    if (k < 0) return { erreur: 'introuvable' };
    if (s.suivi[k].qui !== qui.membre && qui.role !== 'bureau') return { erreur: 'interdit' };
    const [retire] = s.suivi.splice(k, 1);
    if (!s.suivi.length) delete s.suivi;
    return { donnees: { piece: retire.piece ? retire.piece.id : null }, journal: { action: 'etape.commentaire-retirer', cible: cibleEtape(s, eid) } };
  },

  'etape-supprimer'(etat, { eid, id }) {
    const liste = etat.orga[eid] || [];
    const k = liste.findIndex(x => x.id === id);
    if (k < 0) return { erreur: 'introuvable' };
    const [s] = liste.splice(k, 1);
    return { donnees: {}, journal: { action: 'etape.supprimer', cible: cibleEtape(s, eid) } };
  },

  manifestation(etat, { fete, nom, date, lieu, helloasso, modele, etapes, brouillon }, qui, aujourdhui, ctx = {}) {
    if (!MODELES.includes(modele) || !Array.isArray(etapes) || etapes.length > 60) return { erreur: 'invalide' };
    let eid;
    let nouvelle = null;
    let titre;
    if (fete) {
      const e = (ctx.evenements || EVENEMENTS).find(x => x.id === fete);
      if (!e || etat.orga[fete]) return { erreur: 'invalide' };
      eid = fete;
      titre = e.titre;
    } else {
      const n = texte(nom, 1, 80);
      const l = lieu === undefined || lieu === '' ? 'Salle des fêtes' : texte(lieu, 1, 160);
      const ha = lienHelloAsso(helloasso);
      if (!n || !l || ha.erreur || !dateValide(date)) return { erreur: 'invalide' };
      eid = `fete-${Date.now().toString(36)}${aleatoire(3)}`;
      nouvelle = { id: eid, titre: n, date, lieu: l, illu: ILLU_MODELE[modele] || 'village' };
      if (ha.valeur) nouvelle.helloasso = ha.valeur;
      titre = n;
    }
    const liste = [];
    for (const [k, x] of etapes.entries()) {
      if (!x || typeof x !== 'object') return { erreur: 'invalide' };
      const e = nettoyerEtape({ titre: x.titre, date: x.date, acces: x.acces, places: x.places, inscrits: [], heure: x.heure, note: x.note, echeance: x.echeance, referent: x.referent }, etat);
      if (!e) return { erreur: 'invalide' };
      liste.push({ id: `${eid}-${k + 1}`, ...e });
    }
    if (nouvelle) etat.perso.push(nouvelle);
    etat.orga[eid] = liste;
    if (brouillon) etat.brouillons[eid] = true; else delete etat.brouillons[eid];
    return { donnees: { eid }, journal: { action: 'planning.creer', cible: { type: 'planning', id: eid, nom: titre }, detail: brouillon ? 'en brouillon' : 'inscriptions ouvertes' } };
  },

  'manifestation-modifier'(etat, { eid, nom, date, lieu }) {
    const f = etat.perso.find(x => x.id === eid);      // les fêtes du calendrier se modifient dans « Événements »
    if (!f) return { erreur: 'introuvable' };
    const n = texte(nom, 1, 80);
    const l = texte(lieu, 1, 80);
    if (!n || !l || !dateValide(date)) return { erreur: 'invalide' };
    Object.assign(f, { titre: n, date, lieu: l });
    return { donnees: {}, journal: { action: 'planning.modifier', cible: { type: 'planning', id: eid, nom: n } } };
  },

  'manifestation-supprimer'(etat, { eid }) {
    if (!etat.orga[eid]) return { erreur: 'introuvable' };
    const f = etat.perso.find(x => x.id === eid);
    const titre = f ? f.titre : ((evenements.find(x => x.id === eid) || {}).titre || eid);
    delete etat.orga[eid];
    delete etat.brouillons[eid];
    if (f) etat.perso.splice(etat.perso.indexOf(f), 1);
    return { donnees: {}, journal: { action: 'planning.supprimer', cible: { type: 'planning', id: eid, nom: titre } } };
  },

  publier(etat, { eid }) {
    if (!etat.orga[eid]) return { erreur: 'introuvable' };
    delete etat.brouillons[eid];
    return { donnees: {}, journal: { action: 'planning.publier', cible: { type: 'planning', id: eid } } };
  },

  // Bénévoles seulement : le bureau passe par des comptes (inscription, validation par la présidence)
  'membre-ajouter'(etat, { prenom, role, id }) {
    const p = typeof prenom === 'string' ? prenom.trim().replace(/\s+/g, ' ') : '';
    if (!NOM.test(p) || role !== 'benevole') return { erreur: 'invalide' };
    if (!prenomLibre(etat, p)) return { erreur: 'doublon' };
    const libre = x => !etat.membres.some(m => m.id === x) && !comptesDe(etat).some(c => c.id === x);
    let mid = typeof id === 'string' && /^[a-z0-9-]{1,40}$/.test(id) && libre(id) ? id : null;
    if (!mid) mid = identifiantLibre(etat, sansAccent(p).replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'membre');
    etat.membres.push({ id: mid, prenom: p, role: 'benevole' });
    return { donnees: { id: mid }, journal: { action: 'benevole.ajouter', cible: { type: 'membre', id: mid, nom: p } } };
  },

  'membre-retirer'(etat, { id }, qui, aujourdhui) {
    if (id === qui.membre) return { erreur: 'interdit' };
    const k = etat.membres.findIndex(m => m.id === id);
    if (k < 0) return { erreur: 'introuvable' };
    if (etat.membres[k].role === 'bureau' && compteParId(etat, id)) return { erreur: 'interdit' };   // un membre du bureau avec compte se retire depuis « Équipe »
    const [m] = etat.membres.splice(k, 1);
    sortirDesEtapes(etat, id, aujourdhui);
    return { donnees: {}, journal: { action: 'benevole.retirer', cible: { type: 'membre', id, nom: m.prenom } } };
  },

  /* ----- Équipe du bureau (présidence seulement) ----- */
  'compte-accepter'(etat, { id }, qui) {
    const c = compteParId(etat, id);
    if (!c || c.statut !== 'attente') return { erreur: 'introuvable' };
    const f = FONCTION_DEFAUT;
    activer(etat, c, f, qui.membre, new Date().toISOString());
    return { donnees: {}, journal: { action: 'bureau.accepter', cible: { type: 'compte', id, nom: c.prenom }, detail: f } };
  },

  'compte-refuser'(etat, { id }) {
    const c = compteParId(etat, id);
    if (!c || c.statut !== 'attente') return { erreur: 'introuvable' };
    comptesDe(etat).splice(comptesDe(etat).indexOf(c), 1);
    return { donnees: {}, journal: { action: 'bureau.refuser', cible: { type: 'compte', id, nom: c.prenom } } };
  },

  'compte-fonction'(etat, { id, fonction }) {
    const c = compteParId(etat, id);
    if (!estActif(c)) return { erreur: 'introuvable' };
    if (c.president) return { erreur: 'interdit' };   // la présidence est toujours pourvue : elle ne change que par passation
    const f = texte(fonction, 1, 30);
    if (!f || (f !== FONCTION_DEFAUT && !fonctionsDe(etat).includes(f))) return { erreur: 'invalide' };   // uniquement les fonctions du catalogue
    c.fonction = f;
    synchroniserMembre(etat, c);
    return { donnees: {}, journal: { action: 'bureau.fonction', cible: { type: 'compte', id, nom: c.prenom }, detail: f } };
  },

  // Catalogue des fonctions : la présidence ajoute, renomme, retire. Renommer ou retirer se répercute sur les membres concernés.
  'fonction-ajouter'(etat, { nom }) {
    const n = texte(nom, 1, 30);
    const liste = fonctionsDe(etat);
    if (!n || fonctionReservee(n) || liste.some(x => sansAccent(x) === sansAccent(n))) return { erreur: n ? 'doublon' : 'invalide' };
    if (liste.length >= MAX_FONCTIONS) return { erreur: 'plein' };
    liste.push(n);
    return { donnees: {}, journal: { action: 'fonction.ajouter', detail: n } };
  },

  'fonction-renommer'(etat, { ancien, nom }) {
    const n = texte(nom, 1, 30);
    const liste = fonctionsDe(etat);
    const k = liste.indexOf(ancien);
    if (k < 0) return { erreur: 'introuvable' };
    if (!n || fonctionReservee(n) || liste.some((x, i) => i !== k && sansAccent(x) === sansAccent(n))) return { erreur: n ? 'doublon' : 'invalide' };
    liste[k] = n;
    for (const c of comptesDe(etat)) if (c.fonction === ancien && !c.president) { c.fonction = n; synchroniserMembre(etat, c); }
    return { donnees: {}, journal: { action: 'fonction.renommer', detail: `${ancien} → ${n}` } };
  },

  'fonction-supprimer'(etat, { nom }) {
    const liste = fonctionsDe(etat);
    const k = liste.indexOf(nom);
    if (k < 0) return { erreur: 'introuvable' };
    liste.splice(k, 1);
    for (const c of comptesDe(etat)) if (c.fonction === nom && !c.president) { c.fonction = FONCTION_DEFAUT; synchroniserMembre(etat, c); }   // retour à « Membre du bureau »
    return { donnees: {}, journal: { action: 'fonction.supprimer', detail: nom } };
  },

  // Quitter le bureau : devient bénévole (« benevole ») ou quitte l'espace (« aucun »). La présidence se transmet avant.
  'compte-retirer'(etat, { id, devient }, qui, aujourdhui) {
    const c = compteParId(etat, id);
    if (!estActif(c)) return { erreur: 'introuvable' };
    if (c.id === qui.membre || c.president) return { erreur: 'interdit' };
    const apres = devient === 'aucun' ? 'aucun' : 'benevole';
    quitterBureau(etat, c, apres, aujourdhui);
    return { donnees: {}, journal: { action: 'bureau.retirer', cible: { type: 'compte', id, nom: c.prenom }, detail: apres === 'benevole' ? 'reste bénévole' : 'quitte l’espace' } };
  },

  // Nouveau mot de passe pour quelqu'un qui a perdu le sien : app.js fournit « mdp » (déjà haché)
  'compte-mdp'(etat, { id, mdp }) {
    const c = compteParId(etat, id);
    if (!estActif(c) || !mdp || !mdp.sel || !mdp.hash) return { erreur: 'introuvable' };
    c.sel = mdp.sel; c.hash = mdp.hash;
    return { donnees: {}, journal: { action: 'bureau.mdp-reinitialise', cible: { type: 'compte', id, nom: c.prenom } } };
  },

  // Passation : un seul geste, tout ou rien. La présidence vérifie son mot de passe (app.js) avant d'arriver ici.
  'presidence-passer'(etat, { successeur, apres, fonctionAncien }, qui, aujourdhui) {
    const ancien = compteParId(etat, qui.membre);
    const nouveau = compteParId(etat, successeur);
    if (!estActif(ancien) || !ancien.president || !nouveau || nouveau.id === ancien.id) return { erreur: 'invalide' };
    const fPres = LIBELLE_PRESIDENT;
    const fAncien = fonctionsDe(etat).includes(fonctionAncien) ? fonctionAncien : FONCTION_DEFAUT;
    const suite = ['bureau', 'benevole', 'aucun'].includes(apres) ? apres : 'bureau';
    if (!fPres || !fAncien) return { erreur: 'invalide' };
    if (nouveau.statut === 'attente') activer(etat, nouveau, fPres, ancien.id, new Date().toISOString());   // demande acceptée au passage
    nouveau.president = true;
    nouveau.fonction = fPres;
    synchroniserMembre(etat, nouveau);
    ancien.president = false;
    if (suite === 'bureau') { ancien.fonction = fAncien; synchroniserMembre(etat, ancien); }
    else quitterBureau(etat, ancien, suite, aujourdhui);
    return { donnees: { quitte: suite !== 'bureau' }, journal: { action: 'presidence.passer', cible: { type: 'compte', id: nouveau.id, nom: nouveau.prenom }, detail: `${ancien.prenom} → ${nouveau.prenom} ; ${suite === 'bureau' ? 'reste au bureau' : suite === 'benevole' ? 'devient bénévole' : 'quitte l’espace'}` } };
  },
};

/* ----- Opérations réservées à la présidence, au bureau, à tous ----- */
export const OPERATIONS_PRESIDENT = new Set(['compte-accepter', 'compte-refuser', 'compte-fonction', 'fonction-ajouter', 'fonction-renommer', 'fonction-supprimer', 'compte-retirer', 'compte-mdp', 'presidence-passer']);
export const OPERATIONS_OUVERTES = new Set(['inscrire', 'etape-avancement', 'etape-suivi', 'etape-suivi-supprimer']);   // le contrôle se fait dans l'opération
export const OPERATIONS_BUREAU = new Set(Object.keys(OPERATIONS).filter(n => !OPERATIONS_OUVERTES.has(n)));

/* ----- Inscription au bureau (sans session) : demande, ou première présidence ----- */
// mdp : { sel, hash } déjà haché. Renvoie { donnees: { id, statut, president } } ou { erreur }.
export function demanderBureau(etat, { prenom, email, mdp }, maintenant) {
  const p = typeof prenom === 'string' ? prenom.trim().replace(/\s+/g, ' ') : '';
  const mail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const f = FONCTION_DEFAUT;   // tout nouveau membre est « Membre du bureau » : la présidence lui attribue ensuite une fonction
  if (!NOM.test(p) || !EMAIL.test(mail) || mail.length > 254 || !mdp) return { erreur: 'invalide' };
  if (compteParEmail(etat, mail)) return { erreur: 'doublon', champ: 'email' };
  if (!prenomLibre(etat, p)) return { erreur: 'doublon', champ: 'prenom' };
  if (comptesDe(etat).filter(c => c.statut === 'attente').length >= MAX_DEMANDES) return { erreur: 'plein' };
  const compte = { id: identifiantLibre(etat, sansAccent(p).replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'membre'), prenom: p, email: mail, fonction: f, statut: 'attente', president: false, sel: mdp.sel, hash: mdp.hash, demande: maintenant };
  comptesDe(etat).push(compte);
  // Pas encore de présidence (première mise en service, ou poste resté vacant) : la première personne qui s'inscrit avec le code du bureau l'occupe
  if (!presidentDe(etat)) {
    activer(etat, compte, LIBELLE_PRESIDENT, compte.id, maintenant);
    compte.president = true;
    return { donnees: { id: compte.id, statut: 'actif', president: true }, journal: { action: 'bureau.premiere-presidence', cible: { type: 'compte', id: compte.id, nom: p } } };
  }
  return { donnees: { id: compte.id, statut: 'attente', president: false }, journal: { action: 'bureau.demande', cible: { type: 'compte', id: compte.id, nom: p }, detail: f } };
}

/* ----- Profil personnel : prénom, nom, e-mail (le mot de passe et la photo ont leurs propres routes) ----- */
export function modifierProfil(etat, id, { prenom, nom, email }) {
  const c = compteParId(etat, id);
  if (!c || c.statut !== 'actif') return { erreur: 'interdit' };
  const p = typeof prenom === 'string' ? prenom.trim().replace(/\s+/g, ' ') : '';
  const n = typeof nom === 'string' ? nom.trim().replace(/\s+/g, ' ') : '';
  const mail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!NOM.test(p) || (n && !NOM.test(n)) || !EMAIL.test(mail) || mail.length > 254) return { erreur: 'invalide' };
  const autre = compteParEmail(etat, mail);
  if (autre && autre.id !== c.id) return { erreur: 'doublon', champ: 'email' };
  if (!prenomLibre(etat, p, c.id)) return { erreur: 'doublon', champ: 'prenom' };
  const changes = [p !== c.prenom && 'prénom', n !== (c.nom || '') && 'nom', mail !== c.email && 'e-mail'].filter(Boolean);
  c.prenom = p; c.email = mail;
  if (n) c.nom = n; else delete c.nom;
  synchroniserMembre(etat, c);
  return { donnees: { id: c.id }, changes, journal: { action: 'bureau.profil', cible: { type: 'compte', id: c.id, nom: p }, detail: changes.join(', ') } };
}

/* ----- Accès de secours (code détenu par la personne qui gère l'hébergement) : mot de passe perdu, présidence vacante ou introuvable ----- */
export function secoursBureau(etat, { email, mdp, president }, maintenant) {
  const mail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const c = compteParEmail(etat, mail);
  if (!c) return { erreur: 'introuvable' };
  if (!mdp && !president) return { erreur: 'invalide' };
  if (mdp) { c.sel = mdp.sel; c.hash = mdp.hash; }
  if (c.statut === 'attente' && president) activer(etat, c, LIBELLE_PRESIDENT, c.id, maintenant);
  if (president) {
    const ancien = presidentDe(etat);
    if (ancien && ancien.id !== c.id) { ancien.president = false; ancien.fonction = FONCTION_DEFAUT; synchroniserMembre(etat, ancien); }
    c.president = true;
    c.fonction = LIBELLE_PRESIDENT;
    synchroniserMembre(etat, c);
  }
  return { donnees: { id: c.id }, journal: { action: 'bureau.secours', cible: { type: 'compte', id: c.id, nom: c.prenom }, detail: [mdp && 'mot de passe', president && 'présidence'].filter(Boolean).join(' + ') } };
}

/* ---------- Boîte du bureau (messages, lettre, photos) ---------- */
export const boiteVide = () => ({ v: 1, messages: [], abonnes: [], photos: [] });
export const LIMITES = { messages: 500, abonnes: 3000, photos: 300, photosParLot: 12 };
export const SUJETS = ['info', 'benevole', 'partenaire', 'idee', 'photo', 'autre'];

/* ---------- Photos reçues : une décision par photo ----------
   Chaque photo d'un envoi : { id, approuvee: [membres du bureau], refusee: membre | null }.
   Publiée sur le site quand deux membres différents du bureau l'ont approuvée ; un refus la retire. */
export const APPROBATIONS_REQUISES = 2;
export const DECISIONS_PHOTO = ['approuver', 'annuler', 'refuser', 'attente', 'supprimer'];   // « supprimer » : réservé aux photos refusées
// Anciens envois : la liste ne contenait que les identifiants (et un « traité » pour tout l'envoi) ; ils repassent en attente
export const photoNormale = p => (typeof p === 'string'
  ? { id: p, approuvee: [], refusee: null }
  : { id: p.id, approuvee: Array.isArray(p.approuvee) ? p.approuvee : [], refusee: p.refusee || null });
export const photoPubliee = p => !p.refusee && p.approuvee.length >= APPROBATIONS_REQUISES;
export const photoDecidee = p => !!p.refusee || photoPubliee(p);
export function normaliserLot(l) {
  l.photos = (l.photos || []).map(photoNormale);
  l.traite = l.photos.length > 0 && l.photos.every(photoDecidee);
  return l;
}
export function normaliserBoite(b) {
  b.photos = (b.photos || []).map(normaliserLot);
  return b;
}
/* ---------- Plafonds : le bureau est prévenu avant que la boîte soit pleine ---------- */
export const SEUIL_ALERTE = 0.8;
export const LIBELLES_BOITE = { messages: 'messages', abonnes: 'abonnés à la lettre', photos: 'envois de photos' };
// Les compartiments de la boîte qui approchent de leur plafond : [{ type, n, max, plein }]
export function alertesBoite(b) {
  return Object.keys(LIBELLES_BOITE)
    .map(type => ({ type, n: (b[type] || []).length, max: LIMITES[type] }))
    .filter(x => x.n >= Math.ceil(x.max * SEUIL_ALERTE))
    .map(x => ({ ...x, plein: x.n >= x.max }));
}
export const vueBoite = b => ({ ...normaliserBoite(b), alertes: alertesBoite(b) });
// Applique une décision d'un membre du bureau à une photo ; renvoie true si elle a changé
export function deciderPhoto(p, decision, membre) {
  const avant = JSON.stringify(p);
  if (decision === 'approuver') { if (!photoDecidee(p) && !p.approuvee.includes(membre)) p.approuvee.push(membre); }
  else if (decision === 'annuler') { if (!photoDecidee(p)) p.approuvee = p.approuvee.filter(m => m !== membre); }
  else if (decision === 'refuser') { if (!p.refusee) { p.refusee = membre; p.approuvee = []; } }
  else if (decision === 'attente') { p.refusee = null; p.approuvee = []; }
  return JSON.stringify(p) !== avant;
}
