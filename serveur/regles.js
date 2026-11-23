/* =====================================================================
   Règles de l'espace bénévoles : les mêmes que dans les maquettes
   (inscriptions, étapes, manifestations), appliquées côté serveur.
   Chaque opération modifie l'état qu'on lui donne et renvoie
   { donnees } ou { erreur } ; en cas d'erreur, rien n'a été modifié.
   ===================================================================== */
import evenements from '../content/evenements.json' with { type: 'json' };
import albums from '../content/albums.json' with { type: 'json' };
import espace from '../content/espace.json' with { type: 'json' };

export const EVENEMENTS = evenements;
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
const sansAccent = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const NOM = /^[\p{L}\p{M}][\p{L}\p{M}'’ .-]{0,29}$/u;

/* ---------- État de départ (à la première utilisation) ---------- */
export function etatInitial() {
  const orga = copie(espace.orga);
  for (const l of Object.values(orga)) for (const s of l) if (s.inscrits) s.inscrits = [];   // pas de fausses inscriptions
  return { v: 1, membres: copie(espace.membres), orga, perso: [], brouillons: {}, historique: [] };
}

// Ce qu'une personne a le droit de voir : les plannings en brouillon sont réservés au bureau
export function etatPour(etat, role) {
  const visible = eid => role === 'bureau' || !etat.brouillons[eid];
  return {
    membres: etat.membres,
    orga: Object.fromEntries(Object.entries(etat.orga).filter(([eid]) => visible(eid))),
    perso: etat.perso.filter(e => visible(e.id)),
    brouillons: role === 'bureau' ? etat.brouillons : {},
    historique: etat.historique,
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
  if (d.note !== undefined) { const n = texte(d.note, 1, 120); if (!n) return null; e.note = n; }
  if (d.acces !== 'info') {
    if (!entier(d.places, 1, 30)) return null;
    const inscrits = Array.isArray(d.inscrits) ? [...new Set(d.inscrits)] : [];
    if (inscrits.length > d.places || inscrits.some(id => !etat.membres.some(m => m.id === id))) return null;
    e.places = d.places;
    e.inscrits = inscrits;
  }
  return e;
}

/* ---------- Opérations ---------- */
export const OPERATIONS = {
  inscrire(etat, { etape, oui }, qui) {
    const { s } = trouverEtape(etat, String(etape));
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
    return { donnees: {} };
  },

  etape(etat, { eid, id, donnees, position, restaurer }) {
    const liste = etat.orga[eid];
    if (!liste) return { erreur: 'introuvable' };
    const e = nettoyerEtape(donnees, etat);
    if (!e) return { erreur: 'invalide' };
    if (id && !restaurer) {
      const s = liste.find(x => x.id === id);
      if (!s) return { erreur: 'introuvable' };
      ['heure', 'note', 'places', 'inscrits'].forEach(k => { delete s[k]; });
      Object.assign(s, e);
      return { donnees: { id } };
    }
    const nouvelId = id && restaurer && /^[\w-]{1,60}$/.test(id) ? id : `${eid}-${aleatoire()}`;
    if (liste.some(x => x.id === nouvelId)) return { erreur: 'invalide' };
    liste.splice(entier(position, 0, liste.length) ? position : liste.length, 0, { ...e, id: nouvelId });
    return { donnees: { id: nouvelId } };
  },

  'etape-supprimer'(etat, { eid, id }) {
    const liste = etat.orga[eid] || [];
    const k = liste.findIndex(x => x.id === id);
    if (k < 0) return { erreur: 'introuvable' };
    liste.splice(k, 1);
    return { donnees: {} };
  },

  manifestation(etat, { fete, nom, date, lieu, modele, etapes, brouillon }) {
    if (!MODELES.includes(modele) || !Array.isArray(etapes) || etapes.length > 60) return { erreur: 'invalide' };
    let eid;
    let nouvelle = null;
    if (fete) {
      const e = EVENEMENTS.find(x => x.id === fete);
      if (!e || etat.orga[fete]) return { erreur: 'invalide' };
      eid = fete;
    } else {
      const n = texte(nom, 1, 80);
      const l = lieu === undefined || lieu === '' ? 'Salle des fêtes' : texte(lieu, 1, 80);
      if (!n || !l || !dateValide(date)) return { erreur: 'invalide' };
      eid = `fete-${Date.now().toString(36)}${aleatoire(3)}`;
      nouvelle = { id: eid, titre: n, date, lieu: l, illu: ILLU_MODELE[modele] || 'village' };
    }
    const liste = [];
    for (const [k, x] of etapes.entries()) {
      const e = nettoyerEtape({ titre: x && x.titre, date: x && x.date, acces: x && x.acces, places: x && x.places, inscrits: [] }, etat);
      if (!e) return { erreur: 'invalide' };
      liste.push({ id: `${eid}-${k + 1}`, ...e });
    }
    if (nouvelle) etat.perso.push(nouvelle);
    etat.orga[eid] = liste;
    if (brouillon) etat.brouillons[eid] = true; else delete etat.brouillons[eid];
    return { donnees: { eid } };
  },

  publier(etat, { eid }) {
    if (!etat.orga[eid]) return { erreur: 'introuvable' };
    delete etat.brouillons[eid];
    return { donnees: {} };
  },

  'membre-ajouter'(etat, { prenom, role, fonction, id }) {
    const p = typeof prenom === 'string' ? prenom.trim().replace(/\s+/g, ' ') : '';
    if (!NOM.test(p) || !['benevole', 'bureau'].includes(role)) return { erreur: 'invalide' };
    if (etat.membres.some(m => sansAccent(m.prenom) === sansAccent(p))) return { erreur: 'doublon' };
    const libre = x => !etat.membres.some(m => m.id === x);
    let mid = typeof id === 'string' && /^[a-z0-9-]{1,40}$/.test(id) && libre(id) ? id : null;
    if (!mid) {
      const base = sansAccent(p).replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'membre';
      mid = base;
      for (let n = 2; !libre(mid); n++) mid = `${base}${n}`;
    }
    const m = { id: mid, prenom: p, role };
    if (role === 'bureau') {
      const f = fonction === undefined || fonction === '' ? 'Membre du bureau' : texte(fonction, 1, 30);
      if (!f) return { erreur: 'invalide' };
      m.fonction = f;
    }
    etat.membres.push(m);
    return { donnees: { id: mid } };
  },

  'membre-retirer'(etat, { id }, qui, aujourdhui) {
    if (id === qui.membre) return { erreur: 'interdit' };
    const k = etat.membres.findIndex(m => m.id === id);
    if (k < 0) return { erreur: 'introuvable' };
    etat.membres.splice(k, 1);
    // Il ne figure plus sur les étapes à venir (celles du passé gardent la trace)
    for (const l of Object.values(etat.orga)) {
      for (const s of l) if (s.inscrits && (!s.date || s.date >= aujourdhui)) s.inscrits = s.inscrits.filter(x => x !== id);
    }
    return { donnees: {} };
  },
};

export const OPERATIONS_BUREAU = new Set(Object.keys(OPERATIONS).filter(n => n !== 'inscrire'));

/* ---------- Boîte du bureau (messages, lettre, photos) ---------- */
export const boiteVide = () => ({ v: 1, messages: [], abonnes: [], photos: [] });
export const LIMITES = { messages: 500, abonnes: 3000, photos: 300, photosParLot: 12 };
export const SUJETS = ['info', 'benevole', 'partenaire', 'idee', 'photo', 'autre'];
