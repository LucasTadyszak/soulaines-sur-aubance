#!/usr/bin/env node
/* Reprise des données de Vercel Blob dans Supabase, en dernière étape de la construction de production
   (vercel.json : « npm run build && npm run reprise:construction »).

   Pourquoi ici : la construction d'un déploiement de production reçoit l'accès au stockage Blob de la production
   (BLOB_STORE_ID + connexion Vercel), sans qu'on ait à créer ni à garder un jeton. Et l'ancien site reste en ligne
   tant que la nouvelle version n'est pas prête : si la copie échoue, la construction échoue et rien ne change.

   - Hors production (aperçus, CI, poste local) : ne fait rien.
   - Supabase doit être configuré (adresse + clé secrète) : sinon la construction échoue, car le site déployé ne
     pourrait pas fonctionner.
   - Copie une seule fois : une fois la copie réussie, un repère (document « systeme/reprise-blob.json ») est écrit
     dans Supabase et les constructions suivantes ne touchent plus à rien. C'est indispensable : sans lui, un
     redéploiement ferait réapparaître depuis Blob des fichiers que le site aurait supprimés depuis.
   - Ne remplace jamais ce qui existe déjà dans Supabase ; chaque élément copié est relu et comparé à l'original.
   - Aucun stockage Blob relié : rien à reprendre, la construction continue.
   - Pour la refaire malgré le repère : supprimer sa ligne dans la table « documents » (voir le README). */
import { pathToFileURL } from 'node:url';
import { Conflit, clientSupabase } from '../serveur/stockage.js';
import { migrer, configSupabase, destinationSupabase, sourceBlobDeEnv } from './migrer-blob-vers-supabase.mjs';

export const REPERE = 'systeme/reprise-blob.json';

/* Les vrais accès, d'après l'environnement : { destination, source (ou null sans Blob), hote } */
async function ouvrirDepuisEnv(env) {
  const { url, cle } = configSupabase(env);
  return { destination: destinationSupabase(clientSupabase(url, cle)), source: await sourceBlobDeEnv(env), hote: new URL(url).host };
}

/* ouvrir(env) → { destination, source, hote } : remplaçable dans les tests */
export async function repriseALaConstruction({ env = process.env, journal = console.log, ouvrir = ouvrirDepuisEnv, maintenant = () => new Date() } = {}) {
  if (env.VERCEL_ENV !== 'production') return { action: 'ignoree' };

  const { destination, source, hote } = await ouvrir(env);
  const { stockage } = destination;

  const repere = await stockage.lire(REPERE);
  if (repere) {
    journal(`Reprise des données de Blob déjà faite le ${repere.valeur && repere.valeur.date} : rien à copier.`);
    return { action: 'deja-faite' };
  }
  if (!source) {
    journal('Aucun stockage Blob relié à ce projet : rien à reprendre.');
    return { action: 'sans-blob' };
  }

  journal(`Reprise des données de Blob vers ${hote} (rien n'est remplacé, chaque copie est relue)`);
  const bilan = await migrer({ source, destination, journal });
  if (bilan.erreurs.length) {
    throw new Error(`Reprise des données incomplète : ${bilan.erreurs.length} élément(s) en erreur sur ${bilan.total}, la construction s'arrête et le site en ligne reste inchangé.\n`
      + bilan.erreurs.map(e => `  ${e.nom} : ${e.message}`).join('\n'));
  }
  journal(`${bilan.total} éléments dans Blob : ${bilan.copies} copiés (${(bilan.octets / 1024 / 1024).toFixed(1)} Mo), ${bilan.ignores} déjà présents dans Supabase.`);

  try {
    await stockage.ecrire(REPERE, { v: 1, date: maintenant().toISOString(), total: bilan.total, copies: bilan.copies, ignores: bilan.ignores, octets: bilan.octets }, { si: null });
  } catch (e) { if (!(e instanceof Conflit)) throw e; }   // une autre construction l'a écrit entre-temps : même résultat
  journal('Reprise terminée ; repère enregistré, les prochaines constructions ne copieront plus rien.');
  return { action: 'faite', bilan };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  repriseALaConstruction().catch(e => { console.error(e && e.message ? e.message : e); process.exit(1); });
}
