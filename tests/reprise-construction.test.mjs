/* Reprise des données à la construction de production (scripts/reprise-a-la-construction.mjs) :
   quand elle copie, quand elle s'abstient, et ce qu'elle laisse derrière elle. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { repriseALaConstruction, REPERE } from '../scripts/reprise-a-la-construction.mjs';
import { configSupabase } from '../scripts/migrer-blob-vers-supabase.mjs';
import { stockageSupabase } from '../serveur/stockage.js';
import { fauxSupabase } from './fixtures/fauxSupabase.mjs';

const json = o => Buffer.from(JSON.stringify(o));
const PRODUCTION = { VERCEL_ENV: 'production' };

function fauxBlob(blobs = {}) {
  const contenu = new Map(Object.entries(blobs));
  const lectures = [];
  return {
    contenu, lectures,
    async *lister() { for (const nom of [...contenu.keys()]) yield { nom }; },
    async lire(nom) { lectures.push(nom); return contenu.get(nom) || null; },
  };
}
const BLOBS = () => ({
  'espace/etat.json': { octets: json({ a: 1 }), type: 'application/json' },
  'journal/2026-12.json': { octets: json({ lignes: [1] }), type: 'application/json' },
  'photos/ph-1.jpg': { octets: Buffer.from([0xff, 0xd8, 0xff, 1]), type: 'image/jpeg' },
});

function monter({ source = fauxBlob(BLOBS()) } = {}) {
  const faux = fauxSupabase();
  const destination = { stockage: stockageSupabase(faux.client), existeFichier: async nom => faux.fichiers.has(nom) };
  const journal = [];
  const lancer = (env = PRODUCTION, extra = {}) => repriseALaConstruction({
    env, journal: m => journal.push(m), ouvrir: async () => ({ destination, source, hote: 'projet.supabase.co' }),
    maintenant: () => new Date('2026-12-09T08:00:00Z'), ...extra,
  });
  return { faux, source, destination, journal, lancer };
}

test('construction : seule la production copie (aperçus, CI et poste local n\'y touchent pas)', async () => {
  const { faux, source, lancer } = monter();
  for (const env of [{}, { VERCEL_ENV: 'preview' }, { VERCEL_ENV: 'development' }, { CI: 'true' }]) {
    assert.deepEqual(await lancer(env), { action: 'ignoree' });
  }
  assert.equal(faux.documents.size, 0);
  assert.equal(faux.fichiers.size, 0);
  assert.equal(source.lectures.length, 0);
});

test('construction : en production, copie tout puis laisse un repère', async () => {
  const { faux, lancer, journal } = monter();
  const r = await lancer();
  assert.equal(r.action, 'faite');
  assert.deepEqual([...faux.documents.keys()].sort(), ['espace/etat.json', 'journal/2026-12.json', REPERE]);
  assert.deepEqual([...faux.fichiers.keys()], ['photos/ph-1.jpg']);
  const repere = JSON.parse(faux.documents.get(REPERE).texte);
  assert.deepEqual({ v: repere.v, date: repere.date, total: repere.total, copies: repere.copies, ignores: repere.ignores }, { v: 1, date: '2026-12-09T08:00:00.000Z', total: 3, copies: 3, ignores: 0 });
  assert.ok(journal.some(l => /3 éléments dans Blob : 3 copiés/.test(l)), journal.join('\n'));
});

test('construction : avec le repère, plus rien n\'est copié, même ce que le site a supprimé depuis', async () => {
  const { faux, source, destination, lancer, journal } = monter();
  await lancer();
  await destination.stockage.supprimer('photos/ph-1.jpg');          // le site supprime une photo après la bascule
  await destination.stockage.ecrire('espace/etat.json', { a: 'plus récent' });
  source.lectures.length = 0;
  assert.deepEqual(await lancer(), { action: 'deja-faite' });
  assert.equal(faux.fichiers.size, 0, 'la photo supprimée ne revient pas');
  assert.deepEqual((await destination.stockage.lire('espace/etat.json')).valeur, { a: 'plus récent' });
  assert.equal(source.lectures.length, 0, 'Blob n\'est même pas relu');
  assert.ok(journal.at(-1).includes('déjà faite le 2026-12-09T08:00:00.000Z'), journal.at(-1));
});

test('construction : une erreur arrête la construction, sans repère ; la relance reprend et ne remplace rien', async () => {
  const { faux, source, destination, lancer } = monter();
  const lire = source.lire.bind(source);
  source.lire = async nom => { if (nom === 'journal/2026-12.json') throw new Error('Blob ne répond pas'); return lire(nom); };
  await assert.rejects(lancer(), err => /incomplète : 1 élément\(s\) en erreur sur 3/.test(err.message) && /journal\/2026-12\.json : Blob ne répond pas/.test(err.message) && /reste inchangé/.test(err.message));
  assert.equal(await destination.stockage.lire(REPERE), null, 'pas de repère après un échec');
  assert.ok(faux.documents.has('espace/etat.json'), 'ce qui avait été copié reste');

  source.lire = lire;                                                // Blob répond de nouveau
  const r = await lancer();
  assert.equal(r.action, 'faite');
  assert.deepEqual({ copies: r.bilan.copies, ignores: r.bilan.ignores }, { copies: 1, ignores: 2 }, 'seul le journal restait à copier');
  assert.ok(faux.documents.has(REPERE));
});

test('construction : sans stockage Blob relié, rien à reprendre et la construction continue', async () => {
  const { faux, lancer, journal } = monter({ source: null });
  assert.deepEqual(await lancer(), { action: 'sans-blob' });
  assert.equal(faux.documents.size, 0, 'pas de repère inutile');
  assert.match(journal.at(-1), /Aucun stockage Blob relié/);
});

test('construction : un repère écrit entre-temps par une autre construction n\'est pas une erreur', async () => {
  const { faux, destination, lancer } = monter();
  const ecrire = destination.stockage.ecrire.bind(destination.stockage);
  destination.stockage.ecrire = async (nom, valeur, opts) => {
    if (nom === REPERE) await ecrire(nom, { v: 1, date: 'avant' });  // l'autre construction passe la première
    return ecrire(nom, valeur, opts);
  };
  assert.equal((await lancer()).action, 'faite');
  assert.equal(JSON.parse(faux.documents.get(REPERE).texte).date, 'avant', 'le repère existant n\'est pas remplacé');
});

test('construction : sans configuration Supabase, la production ne se construit pas (message qui dit quoi corriger)', async () => {
  const sans = env => repriseALaConstruction({ env: { ...PRODUCTION, ...env }, journal: () => {} });
  await assert.rejects(sans({}), /SUPABASE_URL .* l'adresse est absente, la clé secrète est absente/);
  await assert.rejects(sans({ NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co' }), /la clé secrète est absente/);
  await assert.rejects(sans({ SUPABASE_SECRET_KEY: 'sb_secret_abc' }), /l'adresse est absente/);
  await assert.rejects(sans({ NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SECRET_KEY: 'sb_publishable_abc' }), /clé publiable/);
});

test('configSupabase : accepte les deux noms d\'adresse et de clé', () => {
  assert.deepEqual(configSupabase({ NEXT_PUBLIC_SUPABASE_URL: 'https://a.supabase.co', SUPABASE_SECRET_KEY: 'sb_secret_1' }), { url: 'https://a.supabase.co', cle: 'sb_secret_1' });
  assert.deepEqual(configSupabase({ SUPABASE_URL: 'https://b.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'eyJ.x.y' }), { url: 'https://b.supabase.co', cle: 'eyJ.x.y' });
});
