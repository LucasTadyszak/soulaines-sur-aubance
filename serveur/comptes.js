/* =====================================================================
   Comptes du bureau : un compte par personne (e-mail + mot de passe).
   - Mots de passe : jamais en clair, jamais renvoyés ; scrypt avec sel propre à chaque compte.
   - Les comptes vivent dans le même document que les bénévoles (espace/etat.json) :
     une passation de présidence est ainsi une seule écriture, tout ou rien.
   Un compte : { id, prenom, email, fonction, statut: 'attente' | 'actif', president, sel, hash, demande, valide }
   (un compte refusé ou retiré est supprimé : plus d'e-mail ni de mot de passe conservés ;
   son prénom reste dans le journal, qui garde la trace de ce qu'il a fait).
   ===================================================================== */
import crypto from 'node:crypto';

export const MDP_MIN = 10;
export const MDP_MAX = 128;
export const LIBELLE_PRESIDENT = 'Président(e)';
export const FONCTION_DEFAUT = 'Membre du bureau';
export const MAX_DEMANDES = 30;
// Fonctions proposées au départ ; la présidence les complète, les renomme ou les retire (état.fonctions).
// « Président(e) » et « Membre du bureau » sont implicites : elles ne figurent jamais dans cette liste.
export const FONCTIONS_DEFAUT = ['Vice-président(e)', 'Trésorier(ère)', 'Secrétaire'];
export const MAX_FONCTIONS = 20;
export const fonctionsDe = etat => (Array.isArray(etat.fonctions) ? etat.fonctions : (etat.fonctions = [...FONCTIONS_DEFAUT]));

const scrypt = (mdp, sel) => new Promise((ok, ko) => crypto.scrypt(mdp.normalize('NFKC'), sel, 32, { N: 16384, r: 8, p: 1 }, (e, cle) => (e ? ko(e) : ok(cle))));

export async function hacherMdp(mdp) {
  const sel = crypto.randomBytes(16);
  return { sel: sel.toString('hex'), hash: (await scrypt(mdp, sel)).toString('hex') };
}

// Vérifie un mot de passe ; sans compte (compte = null), fait quand même le calcul pour que le temps de réponse ne révèle rien
const FAUX_SEL = Buffer.alloc(16, 7);
export async function mdpCorrect(mdp, compte) {
  const sel = compte && compte.sel ? Buffer.from(compte.sel, 'hex') : FAUX_SEL;
  const calcule = await scrypt(typeof mdp === 'string' ? mdp.slice(0, MDP_MAX) : '', sel);
  const attendu = compte && compte.hash ? Buffer.from(compte.hash, 'hex') : Buffer.alloc(32);
  return !!compte && !!compte.hash && attendu.length === calcule.length && crypto.timingSafeEqual(calcule, attendu);
}

export const mdpValide = mdp => typeof mdp === 'string' && mdp.length >= MDP_MIN && mdp.length <= MDP_MAX;
export const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
export const emailNormalise = v => (typeof v === 'string' ? v.trim().toLowerCase() : '');
export const sansAccent = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Identité d'une session « bureau » : change si le mot de passe change (les anciennes sessions s'arrêtent)
export const empreinteCompte = (secret, compte) => crypto.createHmac('sha256', secret).update(`compte|${compte.id}|${compte.sel}|${compte.hash}`).digest('hex').slice(0, 16);

/* ---------- Lecture de l'état ---------- */
export const comptesDe = etat => etat.comptes || (etat.comptes = []);
export const compteParId = (etat, id) => comptesDe(etat).find(c => c.id === id) || null;
export const compteParEmail = (etat, email) => comptesDe(etat).find(c => c.email === email) || null;
export const presidentDe = etat => comptesDe(etat).find(c => c.statut === 'actif' && c.president) || null;
export const estActif = c => !!c && c.statut === 'actif';

// Ce que le bureau voit de l'équipe. L'e-mail et les demandes ne sont montrés qu'à la présidence.
export function equipePour(etat, moiId) {
  const moi = compteParId(etat, moiId);
  const pres = !!moi && moi.statut === 'actif' && moi.president;
  const parNom = (a, b) => a.prenom.localeCompare(b.prenom, 'fr');
  const actifs = comptesDe(etat).filter(c => c.statut === 'actif');
  const sansCompte = etat.membres.filter(m => m.role === 'bureau' && !actifs.some(c => c.id === m.id));
  return {
    president: pres,
    ...(moi && moi.statut === 'actif' ? { moi: { email: moi.email, nom: moi.nom || '' } } : {}),   // chacun ne reçoit que ses propres coordonnées
    ...(pres ? { fonctions: [...fonctionsDe(etat)] } : {}),   // le catalogue n'est montré qu'à la présidence
    actifs: actifs.sort((a, b) => Number(b.president) - Number(a.president) || parNom(a, b)).map(c => ({ id: c.id, prenom: c.prenom, fonction: c.fonction, president: !!c.president, ...(c.avatar ? { avatar: c.avatar } : {}), ...(pres ? { email: c.email, ...(c.nom ? { nom: c.nom } : {}) } : {}) })),
    demandes: pres ? comptesDe(etat).filter(c => c.statut === 'attente').sort((a, b) => a.demande.localeCompare(b.demande)).map(c => ({ id: c.id, prenom: c.prenom, email: c.email, fonction: c.fonction, demande: c.demande })) : [],
    nbDemandes: comptesDe(etat).filter(c => c.statut === 'attente').length,
    sansCompte: sansCompte.map(m => ({ id: m.id, prenom: m.prenom, fonction: m.fonction || FONCTION_DEFAUT })),
  };
}

// Liste publique du bureau (page « Le comité ») : prénom et fonction, la présidence en premier
export function bureauPublic(etat) {
  const actifs = comptesDe(etat).filter(c => c.statut === 'actif');
  if (!actifs.length) return null;
  return actifs.sort((a, b) => Number(b.president) - Number(a.president) || a.prenom.localeCompare(b.prenom, 'fr')).map(c => ({ prenom: c.prenom, fonction: c.fonction, ...(c.avatar ? { avatar: c.avatar } : {}) }));
}
