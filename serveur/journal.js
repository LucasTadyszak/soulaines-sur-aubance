/* =====================================================================
   Journal d'activité : qui a fait quoi, et quand.
   Un fichier par mois (journal/AAAA-MM.json), entrées ajoutées à la suite, jamais modifiées
   ni effacées par le site. Aucun mot de passe, aucun e-mail : le prénom et la fonction
   au moment de l'action, l'action, ce qu'elle concerne.
   Une entrée : { id, t (ISO, UTC), qui: { id, prenom, role, fonction? }, action, cible?: { type, id?, nom? }, detail? }
   ===================================================================== */
import { Conflit } from './stockage.js';

const aleatoire = (n = 6) => Math.random().toString(36).slice(2, 2 + n).padEnd(n, '0');
export const nomMois = iso => iso.slice(0, 7);
const fichier = mois => `journal/${mois}.json`;
export const MOIS = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_PAR_MOIS = 20000;

// Texte court et sans balises : le journal est affiché tel quel
const net = (v, max = 120) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : undefined);

export function creerJournal(stockage, maintenant) {
  async function ajouter({ qui, action, cible, detail }) {
    const t = new Date(maintenant()).toISOString();
    const entree = { id: `j-${aleatoire()}`, t, qui: { id: net(qui && qui.id, 60) || null, prenom: net(qui && qui.prenom, 40) || 'Inconnu', role: net(qui && qui.role, 12) || null }, action: net(action, 40) };
    if (qui && qui.fonction) entree.qui.fonction = net(qui.fonction, 40);
    if (cible) entree.cible = { type: net(cible.type, 20), ...(cible.id ? { id: net(cible.id, 80) } : {}), ...(cible.nom ? { nom: net(cible.nom, 100) } : {}) };
    if (detail) entree.detail = net(typeof detail === 'string' ? detail : JSON.stringify(detail), 300);
    const nom = fichier(nomMois(t));
    for (let essai = 0; essai < 6; essai++) {
      const lu = await stockage.lire(nom);
      const doc = lu ? lu.valeur : { v: 1, entrees: [] };
      if (doc.entrees.length >= MAX_PAR_MOIS) return false;
      doc.entrees.push(entree);
      try { await stockage.ecrire(nom, doc, { si: lu ? lu.version : null }); return true; } catch (e) {
        if (!(e instanceof Conflit)) throw e;
        await new Promise(r => setTimeout(r, 15 + Math.random() * 50 * (essai + 1)));
      }
    }
    return false;
  }

  // Un mois, du plus récent au plus ancien
  async function lire(mois) {
    if (!MOIS.test(mois)) return [];
    const lu = await stockage.lire(fichier(mois));
    return lu ? lu.valeur.entrees.slice().reverse() : [];
  }

  // Ne fait jamais échouer l'action qui vient d'être faite : l'erreur est seulement signalée dans les journaux du serveur
  async function noter(entree) {
    try { return await ajouter(entree); } catch (e) { console.error('Journal : écriture impossible :', e && e.message ? e.message : e); return false; }
  }
  return { ajouter, lire, noter };
}
