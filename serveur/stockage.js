/* =====================================================================
   Stockage des données du site (espace bénévoles, messages, photos).
   - Sur Vercel : Vercel Blob (store privé), avec écriture conditionnelle
     (ETag) pour que deux personnes qui enregistrent en même temps ne
     s'écrasent jamais.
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
import { put, get, del, BlobPreconditionFailedError } from '@vercel/blob';

export class Conflit extends Error { constructor() { super('conflit de version'); this.name = 'Conflit'; } }
export class NonConfigure extends Error { constructor() { super('stockage non configuré'); this.name = 'NonConfigure'; } }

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

// « "abc" », « W/"abc" » et « abc » désignent la même version
const variantesEtag = v => { const nu = String(v).replace(/^W\//, '').replace(/^"|"$/g, ''); return [...new Set([v, nu, `"${nu}"`])]; };

/* ---------- Vercel Blob (site en ligne) ----------
   sdk : les fonctions de @vercel/blob (remplaçables dans les tests) */
export function stockageBlob(token, sdk = { put, get, del, BlobPreconditionFailedError }) {
  const { put, get, del, BlobPreconditionFailedError } = sdk;
  const options = { access: 'private', ...(token ? { token } : {}) };
  async function lireBlob(nom) {
    const r = await get(nom, { ...options, useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return { octets: Buffer.from(await new Response(r.stream).arrayBuffer()), version: r.blob.etag, type: r.blob.contentType };
  }
  return {
    async lire(nom) {
      const r = await lireBlob(nom);
      return r ? { valeur: JSON.parse(r.octets.toString('utf8')), version: r.version } : null;
    },
    async ecrire(nom, valeur, { si } = {}) {
      // L'ETag lu (en-tête HTTP, souvent entre guillemets) et celui qu'attend l'écriture conditionnelle peuvent
      // s'écrire différemment : on essaie les écritures usuelles. Sans risque : l'écriture n'a lieu que si l'ETag
      // correspond vraiment à la version lue, quelle que soit l'écriture qui le dit.
      const essais = typeof si === 'string' ? variantesEtag(si) : [undefined];
      for (const [k, ifMatch] of essais.entries()) {
        try {
          const r = await put(nom, JSON.stringify(valeur), {
            ...options, contentType: 'application/json', addRandomSuffix: false, cacheControlMaxAge: 60,
            allowOverwrite: si !== null, ...(ifMatch !== undefined ? { ifMatch } : {}),
          });
          return r.etag;
        } catch (e) {
          const refus = e instanceof BlobPreconditionFailedError;
          if (refus && k < essais.length - 1) continue;
          if (refus || /already exists/i.test(String(e && e.message))) throw new Conflit();
          throw e;
        }
      }
    },
    async lireOctets(nom) {
      const r = await lireBlob(nom);
      return r ? { octets: r.octets, type: r.type } : null;
    },
    async ecrireOctets(nom, octets, type) {
      await put(nom, octets, { ...options, contentType: type, addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });
    },
    async supprimer(noms) { await del([].concat(noms), token ? { token } : undefined); },
  };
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
  // PREFIXE_DONNEES (par exemple « essais ») : les aperçus de la branche de travail écrivent à part
  const prefixe = String(env.PREFIXE_DONNEES || '').replace(/[^\w-]/g, '');
  const nom = prefixe ? `${prefixe}/` : '';
  // Un stockage relié au projet s'annonce par un jeton (BLOB_READ_WRITE_TOKEN) ou, par défaut aujourd'hui,
  // par l'identifiant du stockage (BLOB_STORE_ID) : la connexion se fait alors toute seule, sans jeton
  if (env.BLOB_READ_WRITE_TOKEN || env.BLOB_STORE_ID) return avecPrefixe(stockageBlob(env.BLOB_READ_WRITE_TOKEN || undefined), nom);
  if (env.VERCEL) throw new NonConfigure();   // en ligne, jamais de repli sur un dossier : il serait perdu à chaque démarrage
  return avecPrefixe(stockageFichiers(env.DONNEES_LOCALES || path.resolve(process.cwd(), '.local-data')), nom);
}
