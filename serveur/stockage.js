/* =====================================================================
   Stockage des données du site (espace bénévoles, messages, photos).
   - En ligne : Supabase. Les documents JSON sont des lignes de la table
     « documents » (avec une version : l'écriture conditionnelle refuse tout
     enregistrement fait sur une version périmée, pour que deux personnes qui
     enregistrent en même temps ne s'écrasent jamais) ; les fichiers (photos,
     pièces jointes…) sont dans un bucket Storage privé. Schéma :
     supabase/migrations/.
   - En local (développement, tests) : un simple dossier.
   Interface commune :
     lire(nom)                      → { valeur, version } | null
     ecrire(nom, valeur, { si })    → version ; si : undefined (écrase), null (n'existe pas encore), « version » (inchangé depuis)
     lireOctets(nom)                → { octets, type } | null
     ecrireOctets(nom, octets, type)
     supprimer(noms)
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export class Conflit extends Error { constructor() { super('conflit de version'); this.name = 'Conflit'; } }
// detail : ce qui manque, en toutes lettres (noms de variables seulement, jamais de valeur), pour les journaux
export class NonConfigure extends Error { constructor(detail = 'stockage non configuré') { super('stockage non configuré'); this.name = 'NonConfigure'; this.detail = detail; } }

const empreinte = t => crypto.createHash('sha1').update(t).digest('hex');
const TYPES = {
  '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.odt': 'application/vnd.oasis.opendocument.text', '.ods': 'application/vnd.oasis.opendocument.spreadsheet',
  '.odp': 'application/vnd.oasis.opendocument.presentation',
};

/* ---------- Dossier (local) ---------- */
export function stockageFichiers(dossier) {
  const racine = path.resolve(dossier);
  const chemin = nom => {
    const p = path.resolve(racine, nom);
    if (!p.startsWith(racine + path.sep)) throw new Error('chemin invalide');
    return p;
  };
  const lireFichier = nom => { try { return fs.readFileSync(chemin(nom)); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
  return {
    async lire(nom) {
      const t = lireFichier(nom);
      return t ? { valeur: JSON.parse(t.toString('utf8')), version: empreinte(t) } : null;
    },
    async ecrire(nom, valeur, { si } = {}) {
      const actuel = lireFichier(nom);
      const version = actuel ? empreinte(actuel) : null;
      if (si === null && version !== null) throw new Conflit();
      if (typeof si === 'string' && si !== version) throw new Conflit();
      const t = Buffer.from(JSON.stringify(valeur));
      fs.mkdirSync(path.dirname(chemin(nom)), { recursive: true });
      fs.writeFileSync(chemin(nom), t);
      return empreinte(t);
    },
    async lireOctets(nom) {
      const t = lireFichier(nom);
      return t ? { octets: t, type: TYPES[path.extname(nom)] || 'application/octet-stream' } : null;
    },
    async ecrireOctets(nom, octets) {
      fs.mkdirSync(path.dirname(chemin(nom)), { recursive: true });
      fs.writeFileSync(chemin(nom), octets);
    },
    async supprimer(noms) {
      for (const n of [].concat(noms)) { try { fs.unlinkSync(chemin(n)); } catch (e) { if (e.code !== 'ENOENT') throw e; } }
    },
  };
}

/* ---------- Supabase (site en ligne) ----------
   client : un client @supabase/supabase-js avec la clé secrète (remplaçable dans les tests).
   Table « documents » (nom, valeur, version) et bucket privé « donnees » : voir supabase/migrations/. */
export const TABLE_DOCUMENTS = 'documents';
export const BUCKET_FICHIERS = 'donnees';
const SQL_DOUBLON = '23505';   // violation de clé unique : le document existe déjà

// Storage répond « Object not found » (400 ou 404 selon la version) ; « Bucket not found » est une vraie erreur
const fichierAbsent = e => !!e && (/object not found/i.test(e.message || '') || ((e.status === 404 || e.statusCode === '404') && !/bucket/i.test(e.message || '')));

export function stockageSupabase(client) {
  const echec = (action, e) => Object.assign(new Error(`Supabase (${action}) : ${(e && e.message) || e}`), { cause: e });
  const documents = () => client.from(TABLE_DOCUMENTS);
  const fichiers = () => client.storage.from(BUCKET_FICHIERS);
  return {
    async lire(nom) {
      const { data, error } = await documents().select('valeur, version').eq('nom', nom).maybeSingle();
      if (error) throw echec('lecture', error);
      return data ? { valeur: data.valeur, version: data.version } : null;
    },
    async ecrire(nom, valeur, { si } = {}) {
      // Chaque écriture renouvelle la version (un jeton au hasard). L'écriture conditionnelle est une seule requête
      // « UPDATE … WHERE version = … » : si le document a changé entre-temps, aucune ligne ne correspond et rien n'est écrit.
      const version = crypto.randomUUID();
      const ligne = { valeur, version, modifie_le: new Date().toISOString() };
      if (si === null) {
        const { error } = await documents().insert({ nom, ...ligne });
        if (error) throw error.code === SQL_DOUBLON ? new Conflit() : echec('écriture', error);
      } else if (typeof si === 'string') {
        const { data, error } = await documents().update(ligne).eq('nom', nom).eq('version', si).select('version');
        if (error) throw echec('écriture', error);
        if (!data || !data.length) throw new Conflit();   // version périmée, ou document disparu
      } else {
        const { error } = await documents().upsert({ nom, ...ligne }, { onConflict: 'nom' });
        if (error) throw echec('écriture', error);
      }
      return version;
    },
    async lireOctets(nom) {
      const { data, error } = await fichiers().download(nom);
      if (error) { if (fichierAbsent(error)) return null; throw echec('lecture du fichier', error); }
      return { octets: Buffer.from(await data.arrayBuffer()), type: data.type || TYPES[path.extname(nom)] || 'application/octet-stream' };
    },
    async ecrireOctets(nom, octets, type) {
      const { error } = await fichiers().upload(nom, octets, { contentType: type || TYPES[path.extname(nom)] || 'application/octet-stream', upsert: true, cacheControl: '60' });
      if (error) throw echec('envoi du fichier', error);
    },
    // Ne sert qu'aux fichiers : le site n'efface jamais un document JSON
    async supprimer(noms) {
      const { error } = await fichiers().remove([].concat(noms));
      if (error) throw echec('suppression', error);
    },
  };
}

/* Client pour le serveur : clé secrète (jamais la clé publiable, que les règles d'accès de la base refusent), sans session */
export function clientSupabase(url, cleSecrete) {
  return createClient(url, cleSecrete, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

/* ---------- Préfixe : plusieurs environnements (site publié, essais) peuvent partager un stockage sans se mélanger ---------- */
export function avecPrefixe(stockage, prefixe) {
  if (!prefixe) return stockage;
  const p = nom => `${prefixe}${nom}`;
  return {
    lire: nom => stockage.lire(p(nom)),
    ecrire: (nom, valeur, options) => stockage.ecrire(p(nom), valeur, options),
    lireOctets: nom => stockage.lireOctets(p(nom)),
    ecrireOctets: (nom, octets, type) => stockage.ecrireOctets(p(nom), octets, type),
    supprimer: noms => stockage.supprimer([].concat(noms).map(p)),
  };
}

/* ---------- Choix selon l'environnement ---------- */
export function stockageDeEnv(env = process.env) {
  // PREFIXE_DONNEES (par exemple « essais ») : les aperçus de la branche de travail écrivent à part, dans le même
  // projet Supabase. Hors production sur Vercel (aperçus, preprod comprise), « essais » s'applique tout seul si la variable
  // est absente : l'oublier ne mélange jamais les essais aux vraies données. Variable vide : aucun préfixe.
  const horsProduction = !!env.VERCEL_ENV && env.VERCEL_ENV !== 'production';
  const prefixe = String(env.PREFIXE_DONNEES ?? (horsProduction ? 'essais' : '')).replace(/[^\w-]/g, '');
  const nom = prefixe ? `${prefixe}/` : '';
  // Supabase : l'adresse du projet et la clé secrète (SUPABASE_SECRET_KEY ; SUPABASE_SERVICE_ROLE_KEY est l'ancien nom).
  // La clé publiable (sb_publishable_…) ne suffit pas : la base est fermée au public, seul le serveur y entre.
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && cle) {
    if (/^sb_publishable_/.test(cle)) throw new NonConfigure('SUPABASE_SECRET_KEY contient une clé publiable (sb_publishable_…) : il faut la clé secrète (sb_secret_…)');
    return avecPrefixe(stockageSupabase(clientSupabase(url, cle)), nom);
  }
  // en ligne, jamais de repli sur un dossier : il serait perdu à chaque démarrage
  if (env.VERCEL) throw new NonConfigure(!url && !cle ? 'Supabase non relié : NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SECRET_KEY absentes de cet environnement'
    : !url ? 'adresse du projet Supabase absente (NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_URL)' : 'clé secrète Supabase absente (SUPABASE_SECRET_KEY)');
  return avecPrefixe(stockageFichiers(env.DONNEES_LOCALES || path.resolve(process.cwd(), '.local-data')), nom);
}
