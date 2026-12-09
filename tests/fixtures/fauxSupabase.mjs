/* Un faux client Supabase (la partie de @supabase/supabase-js que le stockage utilise), qui reproduit les règles
   de la vraie base : clé unique sur « nom », mise à jour conditionnelle faite d'un seul coup (comme un UPDATE … WHERE),
   valeurs JSON recopiées à l'écriture, erreurs de Storage de la forme { message, status, statusCode }. */
import assert from 'node:assert/strict';

export function fauxSupabase() {
  const documents = new Map();   // nom → { texte, version, modifie_le }
  const fichiers = new Map();    // chemin → { octets, type }
  const appels = { lecture: 0, insert: 0, update: 0, upsert: 0, upload: 0, download: 0, remove: 0 };
  const pause = () => new Promise(r => setTimeout(r, Math.random() * 5));   // les requêtes se croisent

  class Requete {
    constructor() { this.op = 'select'; this.filtres = {}; this.ligne = null; }
    select() { return this; }
    eq(colonne, valeur) { this.filtres[colonne] = valeur; return this; }
    maybeSingle() { this.unique = true; return this; }
    insert(ligne) { this.op = 'insert'; this.ligne = ligne; return this; }
    update(ligne) { this.op = 'update'; this.ligne = ligne; return this; }
    upsert(ligne, options) { this.op = 'upsert'; this.ligne = ligne; assert.equal(options && options.onConflict, 'nom'); return this; }
    then(ok, ko) { return this.executer().then(ok, ko); }
    async executer() {
      await pause();
      const { ligne, filtres } = this;
      const ranger = (nom, l) => documents.set(nom, { texte: JSON.stringify(l.valeur), version: l.version, modifie_le: l.modifie_le });
      if (this.op === 'select') {
        appels.lecture++;
        const d = documents.get(filtres.nom);
        return { data: d ? { valeur: JSON.parse(d.texte), version: d.version } : null, error: null };
      }
      assert.equal(typeof ligne.version, 'string', 'chaque écriture renouvelle la version');
      if (this.op === 'insert') {
        appels.insert++;
        if (documents.has(ligne.nom)) return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "documents_pkey"' } };
        ranger(ligne.nom, ligne);
        return { data: null, error: null };
      }
      if (this.op === 'update') {
        appels.update++;
        const d = documents.get(filtres.nom);
        if (!d || d.version !== filtres.version) return { data: [], error: null };
        ranger(filtres.nom, ligne);
        return { data: [{ version: ligne.version }], error: null };
      }
      appels.upsert++;
      ranger(ligne.nom, ligne);
      return { data: null, error: null };
    }
  }

  const bucket = nom => {
    assert.equal(nom, 'donnees', 'bucket privé « donnees »');
    return {
      async upload(chemin, octets, options) {
        appels.upload++;
        await pause();
        assert.equal(options.upsert, true);
        assert.equal(typeof options.contentType, 'string');
        fichiers.set(chemin, { octets: Buffer.from(octets), type: options.contentType });
        return { data: { path: chemin }, error: null };
      },
      async download(chemin) {
        appels.download++;
        await pause();
        const f = fichiers.get(chemin);
        if (!f) return { data: null, error: { name: 'StorageApiError', message: 'Object not found', status: 400, statusCode: '404' } };
        return { data: new Blob([f.octets], { type: f.type }), error: null };
      },
      async remove(chemins) {
        appels.remove++;
        await pause();
        for (const c of chemins) fichiers.delete(c);
        return { data: [], error: null };
      },
      // comme le vrai : un fichier absent donne { data: false, error } (et non une erreur levée)
      async exists(chemin) { return fichiers.has(chemin) ? { data: true, error: null } : { data: false, error: { name: 'StorageApiError', message: 'Object not found', status: 404 } }; },
    };
  };

  return {
    documents, fichiers, appels,
    client: { from: table => { assert.equal(table, 'documents'); return new Requete(); }, storage: { from: bucket } },
  };
}
