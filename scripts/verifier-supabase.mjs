#!/usr/bin/env node
/* Vérifie que la connexion à Supabase fonctionne vraiment : clé secrète, table « documents », bucket « donnees »,
   écriture conditionnelle. À lancer une fois après avoir renseigné SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL)
   et SUPABASE_SECRET_KEY (dans .env.local, ou dans l'environnement) :

     npm run verifier:supabase

   Écrit, relit puis efface quelques éléments sous « diagnostic/ » ; ne touche pas aux données du site. */
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { stockageSupabase, clientSupabase, TABLE_DOCUMENTS, Conflit } from '../serveur/stockage.js';

const env = process.env;
const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
const cle = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !cle) { console.error('Il faut SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL) et SUPABASE_SECRET_KEY (Supabase → Project Settings → API Keys → clé secrète).'); process.exit(2); }
if (/^sb_publishable_/.test(cle)) { console.error('SUPABASE_SECRET_KEY contient une clé publiable : il faut la clé secrète.'); process.exit(2); }

const client = clientSupabase(url, cle);
const s = stockageSupabase(client);
const id = crypto.randomBytes(4).toString('hex');
const doc = `diagnostic/${id}.json`;
const fichier = `diagnostic/${id}.jpg`;
let etape = '';
const ok = texte => console.log(`  ✓ ${texte}`);

console.log(`Vérification de ${new URL(url).host}`);
try {
  etape = 'documents';
  assert.equal(await s.lire(doc), null);
  ok('lecture d\'un document absent → rien');
  const v1 = await s.ecrire(doc, { zz: 1, a: 2, mm: { y: 1, b: 2 } }, { si: null });
  ok('création d\'un document');
  await assert.rejects(() => s.ecrire(doc, { x: 2 }, { si: null }), Conflit);
  ok('seconde création refusée (conflit)');
  const lu = await s.lire(doc);
  assert.equal(lu.version, v1);
  assert.deepEqual(Object.keys(lu.valeur), ['zz', 'a', 'mm']);
  ok('relecture identique, ordre des clés conservé');
  const v2 = await s.ecrire(doc, { n: 2 }, { si: v1 });
  assert.notEqual(v1, v2);
  await assert.rejects(() => s.ecrire(doc, { n: 3 }, { si: v1 }), Conflit);
  assert.deepEqual((await s.lire(doc)).valeur, { n: 2 });
  ok('écriture conditionnelle : bonne version acceptée, version périmée refusée, rien d\'écrasé');
  await s.ecrire(doc, { n: 4 });
  assert.deepEqual((await s.lire(doc)).valeur, { n: 4 });
  ok('écriture sans condition');

  etape = 'fichiers';
  assert.equal(await s.lireOctets(fichier), null);
  ok('lecture d\'un fichier absent → rien');
  const octets = crypto.randomBytes(2048);
  await s.ecrireOctets(fichier, octets, 'image/jpeg');
  const f = await s.lireOctets(fichier);
  assert.ok(f.octets.equals(octets));
  assert.equal(f.type, 'image/jpeg');
  ok('envoi puis relecture d\'un fichier (mêmes octets, même type)');
  await s.ecrireOctets(fichier, Buffer.from([1, 2, 3]), 'image/jpeg');
  assert.deepEqual((await s.lireOctets(fichier)).octets, Buffer.from([1, 2, 3]));
  ok('remplacement d\'un fichier');
  await s.supprimer(fichier);
  assert.equal(await s.lireOctets(fichier), null);
  ok('suppression d\'un fichier');

  etape = 'confidentialité';
  const reponse = await fetch(`${url}/storage/v1/object/public/donnees/${fichier}`);
  assert.notEqual(reponse.status, 200);
  ok(`le bucket n\'est pas public (accès sans clé : ${reponse.status})`);
  console.log('\nTout fonctionne.');
} catch (e) {
  console.error(`\n  ✗ Échec (${etape}) : ${e && e.message ? e.message : e}`);
  const m = String(e && e.message);
  if (/permission denied|not authorized|JWT|Invalid API key|apikey/i.test(m)) console.error('  → clé refusée ou non secrète : vérifier SUPABASE_SECRET_KEY.');
  if (/relation .*documents|PGRST205|schema cache|Could not find the table/i.test(m)) console.error('  → la table « documents » manque : appliquer supabase/migrations/.');
  if (/Bucket not found/i.test(m)) console.error('  → le bucket « donnees » manque : appliquer supabase/migrations/.');
  process.exitCode = 1;
} finally {
  await client.from(TABLE_DOCUMENTS).delete().eq('nom', doc).then(() => {}, () => {});
  await client.storage.from('donnees').remove([fichier]).then(() => {}, () => {});
}
