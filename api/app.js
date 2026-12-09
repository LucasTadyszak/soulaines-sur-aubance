/* Point d'entrée de la fonction sur Vercel (voir vercel.json) : tout ce qui commence par /api/,
   et les pages du site public écrites à chaque visite (/, /reservations, /evenement/xxx…, /sitemap.xml). */
import { creerApp } from '../serveur/app.js';
import { stockageDeEnv, NonConfigure } from '../serveur/stockage.js';

// Stockage Supabase non relié au projet : l'API répond 503 (configuration) ; les pages s'affichent avec les données de content/
const nonConfigure = async () => { throw new NonConfigure(); };
const SANS_STOCKAGE = { lire: nonConfigure, ecrire: nonConfigure, lireOctets: nonConfigure, ecrireOctets: nonConfigure, supprimer: nonConfigure };

let gerer = null;

export default {
  async fetch(request) {
    if (!gerer) {
      let stockage = SANS_STOCKAGE;
      try {
        stockage = stockageDeEnv(process.env);
      } catch (e) {
        console.error(JSON.stringify({ t: new Date().toISOString(), msg: 'api', statut: 503, erreur: 'configuration', detail: 'stockage Supabase non relié au projet (SUPABASE_URL ou SUPABASE_SECRET_KEY absent, ou clé publiable à la place de la clé secrète)' }));
      }
      gerer = creerApp({ stockage, env: process.env });
    }
    return gerer(request);
  },
};
