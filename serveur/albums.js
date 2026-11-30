/* =====================================================================
   Albums créés à la main par le bureau (pour un événement ancien, ou qui n'a pas de fiche sur le site).
   Gardés dans espace/albums.json (vide au départ). Les albums des fêtes se créent tout seuls
   (voir albumsDesFetes dans evenements.js) : cet écran sert aux autres cas.
   ===================================================================== */
import { texte as texteBrut } from './regles.js';

export const FICHIER_ALBUMS = 'espace/albums.json';
export const MAX_ALBUMS = 100;

export const documentInitial = () => ({ v: 1, liste: [] });

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const dateValide = s => typeof s === 'string' && ISO.test(s) && new Date(`${s}T12:00:00Z`).toISOString().startsWith(s);
const sansAccent = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const typo = t => t.replace(/"/g, '”').replace(/'/g, '’');

// Identifiant « titre-année », rendu unique parmi les albums déjà existants
export function identifiantAlbum(titre, date, existants) {
  const base = `${sansAccent(titre).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'album'}-${date.slice(0, 4)}`;
  let id = base;
  for (let n = 2; existants.includes(id); n++) id = `${base}-${n}`;
  return id;
}

// Fiche d'un album à partir des champs saisis. { fiche } ou { erreur: 'invalide', champ }. Pas de date à venir : on n'envoie pas de photos d'avance.
export function fabriquerAlbum(d, existants, aujourdhui) {
  if (!d || typeof d !== 'object') return { erreur: 'invalide', champ: 'titre' };
  const titre = texteBrut(d.titre, 2, 80);
  if (titre === null) return { erreur: 'invalide', champ: 'titre' };
  if (!dateValide(d.date) || d.date > aujourdhui || d.date < '1900-01-01') return { erreur: 'invalide', champ: 'date' };
  const recit = d.recit === undefined || d.recit === null || d.recit === '' ? '' : texteBrut(d.recit, 1, 200);
  if (recit === null) return { erreur: 'invalide', champ: 'recit' };
  const t = typo(titre);
  return { fiche: { id: identifiantAlbum(t, d.date, existants), titre: t, date: d.date, recit: typo(recit) } };
}

// Forme complète, comme les albums de content/albums.json
export const albumsManuels = liste => liste.map(a => ({
  id: a.id, annee: Number(a.date.slice(0, 4)), titre: a.titre, date: a.date,
  photos: 0, videos: 0, illu: 'village', couleur: 'creme', recit: a.recit || '', manuel: true,
}));
