#!/usr/bin/env node
/* Reprise des données de Vercel Blob dans Supabase. À lancer une fois, depuis un poste de confiance.

     npm run migrer:blob -- [--simuler] [--ecraser]

   Variables (lues dans .env.vercel puis .env.local, ou dans l'environnement) :
   - SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL) et SUPABASE_SECRET_KEY : le projet Supabase (clé secrète) ;
   - l'accès à Blob, de l'une de ces deux façons :
       · BLOB_READ_WRITE_TOKEN (jeton du stockage), ou
       · stockage relié au projet par son identifiant : BLOB_STORE_ID + une connexion Vercel. Le plus simple :
         npx vercel link, puis  npx vercel env pull .env.vercel --environment=production  (écrit BLOB_STORE_ID et
         VERCEL_OIDC_TOKEN, valable 12 h ; le fichier est ignoré par git).

   - Copie tout le contenu du stockage Blob, avec les mêmes noms : les documents .json (espace/etat.json,
     espace/boite.json, journal/…) vont dans la table « documents », tout le reste (photos/, avatars/, pieces/,
     evenements/, partenaires/) dans le bucket « donnees ». Les dossiers d'aperçu (essais/…) suivent aussi.
   - Rien n'est effacé dans Blob. Rien n'est écrasé dans Supabase, sauf avec --ecraser (à éviter une fois le site
     passé sur Supabase : les données plus récentes seraient remplacées par les anciennes).
   - --simuler : dit ce qui serait copié, sans rien écrire.
   - Chaque élément copié est relu dans Supabase et comparé à l'original. Code de sortie 1 si une erreur survient ;
     on peut alors relancer la commande : ce qui est déjà copié est ignoré. */
import { pathToFileURL } from 'node:url';
import { stockageSupabase, clientSupabase, BUCKET_FICHIERS, Conflit } from '../serveur/stockage.js';

const estDocument = nom => nom.endsWith('.json');

/* source : { lister() → itérable asynchrone de { nom }, lire(nom) → { octets, type } | null }
   destination : { stockage (interface de serveur/stockage.js), existeFichier(nom) } */
export async function migrer({ source, destination, ecraser = false, simuler = false, parallele = 4, journal = () => {} }) {
  const { stockage, existeFichier } = destination;
  const bilan = { copies: 0, ignores: 0, erreurs: [], octets: 0 };
  const noms = [];
  for await (const b of source.lister()) noms.push(b.nom);

  async function traiter(nom) {
    const document = estDocument(nom);
    // Déjà dans Supabase : on ne télécharge même pas l'original (sauf --ecraser)
    if (!ecraser && (document ? await stockage.lire(nom) : await existeFichier(nom))) return 'ignore';
    const element = await source.lire(nom);
    if (!element) throw new Error('introuvable dans Blob (effacé pendant la copie ?)');
    if (document) {
      const valeur = JSON.parse(element.octets.toString('utf8'));
      if (!simuler) {
        try { await stockage.ecrire(nom, valeur, ecraser ? undefined : { si: null }); }
        catch (e) { if (e instanceof Conflit) return 'ignore'; throw e; }   // écrit entre-temps par quelqu'un d'autre
        const relu = await stockage.lire(nom);
        if (!relu || JSON.stringify(relu.valeur) !== JSON.stringify(valeur)) throw new Error('la relecture ne correspond pas à l\'original');
      }
    } else if (!simuler) {
      await stockage.ecrireOctets(nom, element.octets, element.type);
      const relu = await stockage.lireOctets(nom);
      if (!relu || !relu.octets.equals(element.octets)) throw new Error('la relecture ne correspond pas à l\'original');
    }
    bilan.octets += element.octets.length;
    return 'copie';
  }

  let suivant = 0;
  async function ouvrier() {
    while (suivant < noms.length) {
      const nom = noms[suivant++];
      try {
        const r = await traiter(nom);
        if (r === 'ignore') { bilan.ignores++; journal(`  déjà présent   ${nom}`); }
        else { bilan.copies++; journal(`  ${simuler ? 'à copier       ' : 'copié          '}${nom}`); }
      } catch (e) {
        bilan.erreurs.push({ nom, message: e && e.message ? e.message : String(e) });
        journal(`  ERREUR         ${nom} : ${e && e.message ? e.message : e}`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(parallele, noms.length)) }, ouvrier));
  bilan.total = noms.length;
  return bilan;
}

/* La lecture de Blob : sdk = { list, get } de @vercel/blob ; sans jeton, le SDK se connecte par identité (BLOB_STORE_ID + OIDC) */
export function sourceBlob({ list, get }, jeton) {
  const acces = jeton ? { token: jeton } : {};
  return {
    async *lister() {
      let cursor;
      do {
        const page = await list({ ...acces, limit: 1000, cursor });
        for (const b of page.blobs) yield { nom: b.pathname };
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
    },
    async lire(nom) {
      const r = await get(nom, { ...acces, access: 'private', useCache: false });
      if (!r || r.statusCode !== 200) return null;
      return { octets: Buffer.from(await new Response(r.stream).arrayBuffer()), type: r.blob.contentType };
    },
  };
}

/* Adresse et clé secrète de Supabase, lues dans l'environnement ; lève une erreur qui dit quoi corriger */
export function configSupabase(env) {
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) {
    throw new Error('Il faut SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL) et SUPABASE_SECRET_KEY (clé secrète du projet Supabase) : '
      + `${!url ? 'l\'adresse est absente' : ''}${!url && !cle ? ', ' : ''}${!cle ? 'la clé secrète est absente' : ''}.`);
  }
  if (/^sb_publishable_/.test(cle)) throw new Error('SUPABASE_SECRET_KEY contient une clé publiable : il faut la clé secrète (Supabase → Project Settings → API Keys).');
  return { url, cle };
}

/* La destination : le stockage Supabase de l'application, plus de quoi savoir si un fichier y est déjà */
export function destinationSupabase(client) {
  return {
    stockage: stockageSupabase(client),
    async existeFichier(nom) {
      // Pour un fichier absent, exists() répond { data: false, error: « Object not found » } : seule une vraie panne est une erreur
      const { data, error } = await client.storage.from(BUCKET_FICHIERS).exists(nom);
      if (typeof data === 'boolean') return data;
      throw new Error(`Supabase (existence du fichier) : ${error ? error.message : 'réponse inattendue'}`);
    },
  };
}

/* La source : le stockage Blob relié au projet, ou null s'il n'y en a pas (ni jeton, ni identifiant de stockage) */
export async function sourceBlobDeEnv(env) {
  const jeton = env.BLOB_READ_WRITE_TOKEN || undefined;
  if (!jeton && !env.BLOB_STORE_ID) return null;
  const { list, get } = await import('@vercel/blob');   // seul usage de @vercel/blob : la reprise des données
  return sourceBlob({ list, get }, jeton);
}

async function principal() {
  const args = process.argv.slice(2);
  const inconnus = args.filter(a => !['--simuler', '--ecraser'].includes(a));
  if (inconnus.length) { console.error(`Option inconnue : ${inconnus.join(' ')}\nOptions : --simuler, --ecraser`); process.exit(2); }
  const simuler = args.includes('--simuler');
  const ecraser = args.includes('--ecraser');
  const env = process.env;
  let config;
  try { config = configSupabase(env); } catch (e) { console.error(e.message); process.exit(2); }
  const source = await sourceBlobDeEnv(env);
  if (!source) {
    console.error('Il faut l\'accès à Blob : BLOB_READ_WRITE_TOKEN, ou BLOB_STORE_ID avec une connexion Vercel (npx vercel env pull .env.vercel --environment=production).');
    process.exit(2);
  }
  const destination = destinationSupabase(clientSupabase(config.url, config.cle));

  console.log(`${simuler ? 'Simulation' : 'Reprise'} des données de Blob vers ${new URL(config.url).host}${ecraser ? ' (écrasement autorisé)' : ''}`);
  const bilan = await migrer({ source, destination, ecraser, simuler, journal: console.log });
  const ko = bilan.erreurs.length;
  console.log(`\n${bilan.total} éléments dans Blob : ${bilan.copies} ${simuler ? 'à copier' : 'copiés'} (${(bilan.octets / 1024 / 1024).toFixed(1)} Mo), ${bilan.ignores} déjà présents dans Supabase, ${ko} en erreur.`);
  if (ko) { console.error('\nÀ reprendre (relancer la même commande) :'); for (const e of bilan.erreurs) console.error(`  ${e.nom} : ${e.message}`); }
  process.exit(ko ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal().catch(e => { console.error(e && e.message ? e.message : e); process.exit(1); });
