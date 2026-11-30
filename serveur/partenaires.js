/* =====================================================================
   Partenaires du site : validation de ce que la présidence saisit.
   Gardés dans espace/partenaires.json (vide au départ). Tant qu'il n'y en a aucun,
   la rubrique « Nos partenaires » n'apparaît pas sur le site.
   ===================================================================== */
import { texte as texteBrut } from './regles.js';

export const FICHIER_PARTENAIRES = 'espace/partenaires.json';
export const MAX_PARTENAIRES = 40;
export const ID_PARTENAIRE = /^[\w-]{6,40}$/;
export const IMAGE_PARTENAIRE = /^[\w-]{8,40}$/;

export const documentInitial = () => ({ v: 1, liste: [] });

// Adresse du site du partenaire : https (ou http), sans identifiants ; « example.fr » est complété en https
function adresseSite(v) {
  if (v === null || v === undefined || v === '') return { valeur: '' };
  if (typeof v !== 'string' || v.length > 300) return { erreur: true };
  let t = v.trim();
  if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = `https://${t}`;
  try {
    const u = new URL(t);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || !u.hostname.includes('.')) return { erreur: true };
    return { valeur: u.href };
  } catch (e) { return { erreur: true }; }
}

// Fiche d'un partenaire à partir des champs saisis. { fiche } ou { erreur: 'invalide', champ }
export function fabriquerPartenaire(d, ancien = null, nouvelId = () => '') {
  if (!d || typeof d !== 'object') return { erreur: 'invalide', champ: 'nom' };
  const nom = texteBrut(d.nom, 2, 60);
  if (nom === null) return { erreur: 'invalide', champ: 'nom' };
  const site = adresseSite(d.site);
  if (site.erreur) return { erreur: 'invalide', champ: 'site' };
  const image = d.image === undefined || d.image === null || d.image === '' ? '' : d.image;
  if (image && (typeof image !== 'string' || !IMAGE_PARTENAIRE.test(image))) return { erreur: 'invalide', champ: 'image' };
  return { fiche: { id: ancien ? ancien.id : nouvelId(), nom: nom.replace(/"/g, '”').replace(/'/g, '’'), site: site.valeur, image } };
}

// Ce que voit le public : rien d'autre que ces quatre champs
export const partenairesPublics = liste => liste.map(p => ({ id: p.id, nom: p.nom, site: p.site || '', image: p.image || '' }));
