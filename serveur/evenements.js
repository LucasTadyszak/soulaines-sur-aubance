/* =====================================================================
   Fêtes du site public : validation de ce que le bureau saisit, et fabrication
   de la fiche complète (heure, affiche, bouton…) à partir de quelques champs.
   Les fêtes sont gardées dans espace/evenements.json ; content/evenements.json
   ne sert que de point de départ, tant que le bureau n'a rien modifié.
   ===================================================================== */
import evenementsDepart from '../content/evenements.json' with { type: 'json' };
import siteDepart from '../content/site.json' with { type: 'json' };
import { texte as texteBrut, lienHelloAsso } from './regles.js';
import { descriptionRiche } from './texteRiche.js';
// Prix en euros, écrit à la française
export function prixEuros(t) {
  const m = /^(\d{1,5})(?:[,.](\d{1,2}))?$/.exec(String(t ?? '').replace(/€|\s|\u00a0|\u202f/g, ''));
  if (!m) return '';
  return m[2] ? `${m[1]},${m[2].padEnd(2, '0')} €` : `${m[1]} €`;
}

export { lienHelloAsso };

// Les fiches sont insérées telles quelles dans les pages : plus de guillemets droits (ni de chevrons, déjà retirés)
const texte = (v, min, max) => { const x = texteBrut(v, min, max); return x === null ? null : x.replace(/"/g, '”').replace(/'/g, '’'); };

export const ILLUSTRATIONS = ['cartes', 'rando', 'boules', 'guitare', 'lampions', 'livre', 'village'];
export const COULEURS = ['terre', 'vert', 'creme'];
export const MAX_EVENEMENTS = 80;
export const MAX_DOCUMENTS = 5;
// Un document envoyé depuis l'ordinateur est servi à cette adresse (voir lireDocumentEvenement dans app.js)
export const DOC_PREFIXE = '/api/evenement-document/';
export const fichiersDocuments = e => ((e && e.documents) || []).map(x => x[1]).filter(u => u.startsWith(DOC_PREFIXE)).map(u => u.slice(DOC_PREFIXE.length));
export const IMAGE_ID = /^[\w-]{8,40}$/;

/* Qui voit une fête : « public » (le site, par défaut quand rien n'est indiqué), « association » (la rubrique
   « L'association » de la page « Le comité » : date, titre, heure et lieu seulement, ni agenda ni réservation),
   « benevoles » (bureau et bénévoles connectés à l'espace) ou « bureau » (le bureau seul).
   « benevoles » et « bureau » ne sortent jamais sur le site public. */
export const VISIBILITES = ['public', 'association', 'benevoles', 'bureau'];
export const estPublic = e => !e.visibilite || e.visibilite === 'public';
export const publiques = liste => liste.filter(estPublic);
// Hors fêtes du village : visible du bureau et des bénévoles dans l'espace (sauf « bureau » : le bureau seul)
export const privesPour = (liste, role) => liste.filter(e => !estPublic(e) && (role === 'bureau' || (role === 'benevole' && e.visibilite !== 'bureau')));
// Rubrique « L'association » du site : seulement de quoi afficher la date, le titre, l'heure et le lieu
export const associationPubliques = liste => liste.filter(e => e.visibilite === 'association')
  .map(({ id, titre, date, dateFin, debut, fin, heure, lieu }) => ({ id, titre, date, ...(dateFin ? { dateFin } : {}), debut, fin, heure, lieu }));
export const FICHIER_EVENEMENTS = 'espace/evenements.json';

// Lien de réunion ou de document : une adresse https, rien d'autre
function lienHttps(v) {
  if (v === null || v === undefined || v === '') return { valeur: null };
  if (typeof v !== 'string' || v.length > 300) return { erreur: true };
  try {
    const u = new URL(v.trim());
    if (u.protocol !== 'https:' || u.username || u.password) return { erreur: true };
    return { valeur: u.href };
  } catch (e) { return { erreur: true }; }
}

const copie = v => JSON.parse(JSON.stringify(v));
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const HEURE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const dateValide = s => typeof s === 'string' && ISO.test(s) && new Date(`${s}T12:00:00Z`).toISOString().startsWith(s);
const sansAccent = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Un album est créé pour chaque fête publique, dès le jour où elle a lieu (les photos se partagent après la fête)
export function albumsDesFetes(liste, aujourdhui) {
  return publiques(liste).filter(e => e.date <= aujourdhui).map(e => ({
    id: `${e.id}-${e.date.slice(0, 4)}`, annee: Number(e.date.slice(0, 4)), titre: e.titre, date: e.date,
    photos: 0, videos: 0, illu: e.illu || 'village', couleur: e.couleur || 'creme', recit: '',
  }));
}


/* L'assemblée générale de content/site.json devient, au départ, un événement « association » (que le bureau peut modifier ou supprimer) */
export function assembleeDepart(site = siteDepart) {
  const a = site && site.assemblee;
  const m = a && /^(\d{1,2}) h(?: (\d{2}))?$/.exec(String(a.heure || ''));
  if (!a || !m || !dateValide(a.date) || !a.lieu) return [];
  const debut = `${m[1].padStart(2, '0')}:${m[2] || '00'}`;
  const fin = `${String(Math.min(23, Number(m[1]) + 2)).padStart(2, '0')}:${m[2] || '00'}`;
  if (!HEURE.test(debut) || fin <= debut) return [];
  return [{ id: 'assemblee-generale', visibilite: 'association', categorie: 'Association', titre: 'Assemblée générale', affiche: ['Assemblée', 'générale'], date: a.date, debut, fin, heure: heureLisible(debut), lieu: a.lieu, resume: 'L’assemblée générale annuelle de l’association.', deroule: [], benevoles: '', lien: null, couleur: 'creme', illu: 'village' }];
}

export const documentInitial = () => ({ v: 1, modifie: false, liste: [...copie(evenementsDepart), ...assembleeDepart()].sort((x, y) => x.date.localeCompare(y.date)) });

// « 14:30 » → « 14 h 30 », « 09:00 » → « 9 h »
export const heureLisible = h => { const [a, b] = h.split(':'); return `${Number(a)} h${b === '00' ? '' : ` ${b}`}`; };

// Titre coupé en deux ou trois lignes courtes pour l'affiche (décoratif)
function afficheDe(titre) {
  const mots = titre.split(' ');
  if (mots.length < 3) return mots.length === 2 ? mots : [titre];
  const m = Math.ceil(mots.length / 2);
  return [mots.slice(0, m).join(' '), mots.slice(m).join(' ')];
}

/* Adresse d'une fiche (/evenement/<adresse>) choisie à la main : minuscules, chiffres et tirets, 3 à 60 caractères.
   Une adresse déjà prise, ou ancienne adresse d'une autre fiche (elle y redirige), est refusée. */
export const ADRESSE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_ANCIENNES = 10;
export function adresseLibre(adresse, liste, soi = null) {
  if (typeof adresse !== 'string' || adresse.length < 3 || adresse.length > 60 || !ADRESSE.test(adresse)) return false;
  return !liste.some(e => e !== soi && (e.id === adresse || (e.anciennes || []).includes(adresse)));
}
// L'adresse saisie, ramenée à sa forme d'adresse : « La Petite Vadrouille » → « la-petite-vadrouille »
export const formeAdresse = t => sansAccent(String(t ?? '')).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Titre et description pour les moteurs de recherche, écrits à la main (facultatifs : sinon, calculés depuis la fiche)
export const SEO_TITRE_MAX = 70;
export const SEO_DESCRIPTION_MAX = 160;

export function identifiantLibre(titre, date, liste) {
  const base = sansAccent(titre).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'fete';
  let id = base;
  for (let n = 2; liste.some(e => e.id === id || (e.anciennes || []).includes(id)); n++) id = `${base}-${n}`;
  return id;
}

/* Valide les champs saisis et renvoie la fiche, ou { erreur, champ }.
   existante : la fiche en cours de modification (garde son identifiant et les champs non saisis). */
export function fabriquerFiche(d, existante = null, verifierPiece = () => false) {
  const ko = champ => ({ erreur: 'invalide', champ });
  if (!d || typeof d !== 'object') return ko('donnees');
  // Visibilité : celle qu'on indique, sinon celle de la fiche modifiée, sinon le site public
  const visibilite = d.visibilite === undefined || d.visibilite === null ? (existante && existante.visibilite) || 'public' : d.visibilite;
  if (!VISIBILITES.includes(visibilite)) return ko('visibilite');
  const prive = visibilite !== 'public';

  /* ----- Le tronc commun, le même pour une fête du village et un événement privé ----- */
  const titre = texte(d.titre, 1, 80);
  if (!titre) return ko('titre');
  let categorie = 'Événement';
  if (d.categorie !== undefined && d.categorie !== null && d.categorie !== '') { categorie = texte(d.categorie, 1, 40); if (!categorie) return ko('categorie'); }
  const lieu = texte(d.lieu, 1, 80);
  if (!lieu) return ko('lieu');
  const resume = descriptionRiche(d.resume);   // mise en forme permise, aucune limite de caractères
  if (!resume) return ko('resume');
  if (!dateValide(d.date)) return ko('date');
  if (typeof d.debut !== 'string' || !HEURE.test(d.debut)) return ko('debut');
  // Fin : le même jour (après le début) ou un jour suivant
  let dateFin = null;
  if (d.dateFin !== undefined && d.dateFin !== null && d.dateFin !== '' && d.dateFin !== d.date) {
    if (!dateValide(d.dateFin) || d.dateFin < d.date) return ko('dateFin');
    dateFin = d.dateFin;
  }
  if (typeof d.fin !== 'string' || !HEURE.test(d.fin) || (!dateFin && d.fin <= d.debut)) return ko('fin');
  if (!Array.isArray(d.deroule) || d.deroule.length > 20) return ko('deroule');
  const deroule = [];
  for (const l of d.deroule) {
    if (!Array.isArray(l)) return ko('deroule');
    const h = texte(l[0], 1, 20);
    const t = texte(l[1], 1, 120);
    if (!h && !t) continue;
    if (!h || !t) return ko('deroule');
    // Jour et heure exacte (facultatifs) : gardés pour pouvoir rouvrir la ligne dans le formulaire
    const jour = l[2] === undefined || l[2] === null ? null : l[2];
    const hm = l[3] === undefined || l[3] === null ? null : l[3];
    if ((jour !== null && !dateValide(jour)) || (hm !== null && (typeof hm !== 'string' || !HEURE.test(hm)))) return ko('deroule');
    deroule.push(hm ? (jour ? [h, t, jour, hm] : [h, t, null, hm]) : [h, t]);
  }
  /* Documents et liens (PDF, affiche, compte rendu…) : jusqu'à 5 lignes [libellé, adresse https], pour tout événement
     sauf « association » (page publique minimale). Sans précision, on garde ceux de la fiche modifiée. */
  const documents = [];
  if (visibilite !== 'association') {
    if (d.documents === undefined || d.documents === null) { if (existante && Array.isArray(existante.documents)) documents.push(...existante.documents); }
    else {
      if (!Array.isArray(d.documents) || d.documents.length > MAX_DOCUMENTS) return ko('documents');
      for (const l of d.documents) {
        if (!Array.isArray(l)) return ko('documents');
        const nom = texte(l[0], 1, 60);
        // Fichier envoyé à l'instant (pièce signée par le serveur) ou déjà joint à cette fiche : on garde seulement son adresse
        if (l[2] && typeof l[2] === 'object') {
          if (!nom || !verifierPiece(l[2])) return ko('documents');
          documents.push([nom, DOC_PREFIXE + l[2].id]);
          continue;
        }
        if (typeof l[1] === 'string' && l[1].startsWith(DOC_PREFIXE)) {
          if (!nom || !existante || !(existante.documents || []).some(x => x[1] === l[1])) return ko('documents');
          documents.push([nom, l[1]]);
          continue;
        }
        const adresse = lienHttps(l[1]);
        if (adresse.erreur) return ko('documents');
        if (!nom && !adresse.valeur) continue;
        if (!nom || !adresse.valeur) return ko('documents');
        documents.push([nom, adresse.valeur]);
      }
    }
  }
  // Public : l'appel aux bénévoles. Privé : les personnes attendues (même champ, même taille)
  let benevoles = prive ? '' : 'Un coup de main est le bienvenu.';
  if (d.benevoles !== undefined && d.benevoles !== null && d.benevoles !== '') { benevoles = texte(d.benevoles, 1, 160); if (!benevoles) return ko('benevoles'); }
  /* Référencement (fête du village) : titre et description écrits à la main. Sans précision, ceux de la fiche ;
     vide : retour au calcul automatique (voir metaDe dans src/shell.js). */
  const seo = {};
  for (const [cle, max] of [['seoTitre', SEO_TITRE_MAX], ['seoDescription', SEO_DESCRIPTION_MAX]]) {
    if (prive) continue;
    if (d[cle] === undefined) { if (existante && existante[cle]) seo[cle] = existante[cle]; continue; }
    if (d[cle] === null || (typeof d[cle] === 'string' && !d[cle].trim())) continue;
    const x = texte(d[cle], 1, max);
    if (!x) return ko(cle);
    seo[cle] = x;
  }
  const base = {
    id: existante ? existante.id : null,
    ...(existante && Array.isArray(existante.anciennes) && existante.anciennes.length ? { anciennes: existante.anciennes } : {}),
    ...(prive ? { visibilite } : {}),
    categorie, titre, affiche: existante && existante.titre === titre && existante.affiche ? existante.affiche : afficheDe(titre),
    date: d.date, ...(dateFin ? { dateFin } : {}), debut: d.debut, fin: d.fin, heure: heureLisible(d.debut), lieu,
    resume, deroule, benevoles, ...(documents.length ? { documents } : {}),
  };

  /* ----- Événement privé : pas de tarif, de billetterie ni d'affiche ; un lien (visio, compte rendu) ----- */
  if (prive) {
    // « Association » est affiché sur le site : pas de lien, ni de personnes attendues
    if (visibilite === 'association') return { fiche: { ...base, benevoles: '', lien: null, couleur: 'creme', illu: 'village' } };
    const lien = lienHttps(d.lien);
    if (lien.erreur) return ko('lien');
    return { fiche: { ...base, lien: lien.valeur, couleur: 'creme', illu: 'village' } };
  }

  /* ----- Fête du village : ce qui s'affiche sur le site public ----- */
  let type = categorie;
  if (d.type !== undefined && d.type !== null && d.type !== '') { type = texte(d.type, 1, 100); if (!type) return ko('type'); }
  const pourQui = texte(d.pourQui, 1, 100);
  if (!pourQui) return ko('pourQui');
  const acces = texte(d.acces, 1, 120);
  if (!acces) return ko('acces');
  const gratuit = d.gratuit === true;
  let prix = 'Gratuit';
  // Toujours en euros : « 10 », « 7,50 » ou « 7,50 € » deviennent « 10 € », « 7,50 € »
  if (!gratuit) { prix = prixEuros(d.prix); if (!prix) return ko('prix'); }
  let prixDetail = '';
  if (d.prixDetail !== undefined && d.prixDetail !== null && d.prixDetail !== '') { prixDetail = texte(d.prixDetail, 1, 40); if (!prixDetail) return ko('prixDetail'); }
  if (!Array.isArray(d.tarifs) || d.tarifs.length > 8) return ko('tarifs');
  const tarifs = [];
  for (const t of d.tarifs) { const x = texte(t, 1, 120); if (x) tarifs.push(x); else if (String(t || '').trim()) return ko('tarifs'); }
  if (!tarifs.length) tarifs.push(gratuit ? 'Gratuit' : prix);
  const ha = lienHelloAsso(d.helloasso);
  if (ha.erreur) return ko('helloasso');
  if (!['ouvert', 'bientot'].includes(d.statut)) return ko('statut');
  /* Payant « Ouvert » sans lien HelloAsso : le bouton de réservation ne mènerait nulle part,
     la fiche passe donc d'office en « Bientôt » (sans date d'ouverture tant que le bureau n'en donne pas) */
  const sansLien = !gratuit && !ha.valeur;
  const statut = sansLien ? 'bientot' : d.statut;
  let ouverture = null;
  let ouvertureHeure = null;
  if (statut === 'bientot') {
    const dateOk = dateValide(d.ouverture) && d.ouverture <= d.date;
    if (d.statut === 'bientot' && !dateOk) return ko('ouverture');
    if (dateOk) ouverture = d.ouverture;
    // Heure d'ouverture facultative ; le jour de la fête, elle précède le début
    if (ouverture && d.ouvertureHeure !== undefined && d.ouvertureHeure !== null && d.ouvertureHeure !== '') {
      if (typeof d.ouvertureHeure !== 'string' || !HEURE.test(d.ouvertureHeure) || (ouverture === d.date && d.ouvertureHeure >= d.debut)) return ko('ouvertureHeure');
      ouvertureHeure = d.ouvertureHeure;
    }
  }
  // Illustration personnalisée : l'identifiant d'une image déjà envoyée ; sans précision on garde celle de la fiche
  let image = existante && existante.image ? existante.image : null;
  if (d.image !== undefined) {
    if (d.image === null || d.image === '') image = null;
    else if (typeof d.image === 'string' && IMAGE_ID.test(d.image)) image = d.image;
    else return ko('image');
  }
  const illu = ILLUSTRATIONS.includes(d.illu) ? d.illu : (existante && existante.illu) || 'village';
  const couleur = COULEURS.includes(d.couleur) ? d.couleur : (existante && existante.couleur) || 'creme';
  return {
    fiche: {
      ...base, type, gratuit, prix, prixDetail, tarifs,
      cta: gratuit ? 'Je participe' : 'Je réserve ma place',
      statut, ...(ouverture ? { ouverture } : {}), ...(ouvertureHeure ? { ouvertureHeure } : {}),
      couleur, illu, ...(image ? { image } : {}), pourQui, acces, helloasso: ha.valeur, ...seo,
    },
  };
}

// Ce qui a changé entre deux fiches (pour le journal) : la liste des champs, jamais les valeurs
export function champsModifies(avant, apres) {
  return Object.keys(apres).filter(k => k !== 'id' && JSON.stringify(avant[k]) !== JSON.stringify(apres[k]));
}
