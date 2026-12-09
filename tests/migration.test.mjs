/* Reprise des données de Vercel Blob dans Supabase (scripts/migrer-blob-vers-supabase.mjs),
   essayée avec un faux Blob (la source) et un faux Supabase (la destination). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { migrer, sourceBlob } from '../scripts/migrer-blob-vers-supabase.mjs';
import { stockageSupabase } from '../serveur/stockage.js';
import { fauxSupabase } from './fixtures/fauxSupabase.mjs';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const PDF = Buffer.from('%PDF-1.4 essai');
const json = o => Buffer.from(JSON.stringify(o));

function fauxBlob() {
  const blobs = new Map([
    ['espace/etat.json', { octets: json({ zz: 1, a: [1, 2, { k: 'é' }], mm: { y: 1, b: 2 } }), type: 'application/json' }],
    ['espace/boite.json', { octets: json({ messages: [], abonnes: ['a@exemple.fr'] }), type: 'application/json' }],
    ['journal/2026-12.json', { octets: json({ lignes: [1, 2, 3] }), type: 'application/json' }],
    ['essais/espace/etat.json', { octets: json({ essai: true }), type: 'application/json' }],
    ['photos/ph-1.jpg', { octets: JPEG, type: 'image/jpeg' }],
    ['pieces/pc-abc.pdf', { octets: PDF, type: 'application/pdf' }],
  ]);
  return {
    blobs,
    async *lister() { for (const nom of [...blobs.keys()]) yield { nom }; },
    async lire(nom) { return blobs.get(nom) || null; },
  };
}

function monter(options = {}) {
  const faux = fauxSupabase();
  const stockage = options.stockage ? options.stockage(stockageSupabase(faux.client)) : stockageSupabase(faux.client);
  const source = options.source || fauxBlob();
  const destination = { stockage, existeFichier: async nom => faux.fichiers.has(nom) };
  return { faux, source, stockage, lancer: opts => migrer({ source, destination, ...opts }) };
}

test('reprise : documents dans la table, fichiers dans le bucket, mêmes noms, mêmes contenus', async () => {
  const { faux, source, stockage, lancer } = monter();
  const bilan = await lancer({});
  assert.deepEqual({ total: bilan.total, copies: bilan.copies, ignores: bilan.ignores, erreurs: bilan.erreurs.length }, { total: 6, copies: 6, ignores: 0, erreurs: 0 });
  assert.deepEqual([...faux.documents.keys()].sort(), ['espace/boite.json', 'espace/etat.json', 'essais/espace/etat.json', 'journal/2026-12.json']);
  assert.deepEqual([...faux.fichiers.keys()].sort(), ['photos/ph-1.jpg', 'pieces/pc-abc.pdf']);
  const etat = await stockage.lire('espace/etat.json');
  assert.equal(JSON.stringify(etat.valeur), source.blobs.get('espace/etat.json').octets.toString('utf8'), 'document identique, ordre des clés compris');
  const photo = await stockage.lireOctets('photos/ph-1.jpg');
  assert.deepEqual(photo.octets, JPEG);
  assert.equal(photo.type, 'image/jpeg');
  assert.equal((await stockage.lireOctets('pieces/pc-abc.pdf')).type, 'application/pdf');
  assert.equal(source.blobs.size, 6, 'rien n\'est effacé dans Blob');
});

test('reprise : relancée, elle n\'écrase rien (ni documents ni fichiers) ; --ecraser remplace', async () => {
  const { faux, stockage, lancer } = monter();
  await lancer({});
  await stockage.ecrire('espace/etat.json', { plus: 'recent' });                                  // le site a vécu depuis
  await stockage.ecrireOctets('photos/ph-1.jpg', Buffer.from([0xff, 0xd8, 0xff, 7]), 'image/jpeg');
  const bilan = await lancer({});
  assert.deepEqual({ copies: bilan.copies, ignores: bilan.ignores, erreurs: bilan.erreurs.length }, { copies: 0, ignores: 6, erreurs: 0 });
  assert.deepEqual((await stockage.lire('espace/etat.json')).valeur, { plus: 'recent' });
  assert.deepEqual((await stockage.lireOctets('photos/ph-1.jpg')).octets, Buffer.from([0xff, 0xd8, 0xff, 7]));
  const forcee = await lancer({ ecraser: true });
  assert.equal(forcee.copies, 6);
  assert.deepEqual((await stockage.lire('espace/etat.json')).valeur.zz, 1);
  assert.deepEqual((await stockage.lireOctets('photos/ph-1.jpg')).octets, JPEG);
  assert.equal(faux.documents.size, 4);
});

test('reprise : la simulation n\'écrit rien et annonce ce qui serait copié', async () => {
  const { faux, stockage, lancer } = monter();
  const bilan = await lancer({ simuler: true });
  assert.equal(bilan.copies, 6);
  assert.equal(faux.documents.size + faux.fichiers.size, 0);
  await lancer({});
  await stockage.ecrire('espace/boite.json', { messages: ['nouveau'] });
  const apres = await lancer({ simuler: true });
  assert.deepEqual({ copies: apres.copies, ignores: apres.ignores }, { copies: 0, ignores: 6 }, 'la simulation voit ce qui est déjà là');
  assert.deepEqual((await stockage.lire('espace/boite.json')).valeur, { messages: ['nouveau'] });
});

test('reprise : une erreur sur un élément n\'arrête pas les autres, et se rattrape à la relance', async () => {
  const source = fauxBlob();
  source.blobs.set('espace/casse.json', { octets: Buffer.from('{pas du json'), type: 'application/json' });
  const lireInitial = source.lire;
  source.lire = async nom => nom === 'photos/ph-1.jpg' ? null : lireInitial(nom);   // effacée de Blob pendant la copie
  const { faux, lancer } = monter({ source });
  const bilan = await lancer({});
  assert.equal(bilan.copies, 5);
  assert.deepEqual(bilan.erreurs.map(e => e.nom).sort(), ['espace/casse.json', 'photos/ph-1.jpg']);
  assert.ok(bilan.erreurs.every(e => e.message));
  assert.ok(!faux.documents.has('espace/casse.json'));
  source.lire = lireInitial;
  source.blobs.set('espace/casse.json', { octets: json({ repare: true }), type: 'application/json' });
  const reprise = await lancer({});
  assert.deepEqual({ copies: reprise.copies, ignores: reprise.ignores, erreurs: reprise.erreurs.length }, { copies: 2, ignores: 5, erreurs: 0 });
});

test('reprise : une copie qui ne ressemble pas à l\'original est signalée', async () => {
  const { lancer } = monter({
    stockage: vrai => ({ ...vrai, ecrireOctets: (nom, octets, type) => vrai.ecrireOctets(nom, Buffer.concat([octets, Buffer.from([0])]), type) }),
  });
  const bilan = await lancer({});
  assert.deepEqual(bilan.erreurs.map(e => e.nom).sort(), ['photos/ph-1.jpg', 'pieces/pc-abc.pdf']);
  assert.match(bilan.erreurs[0].message, /relecture/);
});

test('lecture de Blob : pages suivantes, fichiers privés, avec jeton ou par identité (sans jeton)', async () => {
  const pages = { undefined: { blobs: [{ pathname: 'a.json' }, { pathname: 'photos/b.jpg' }], hasMore: true, cursor: 'c1' }, c1: { blobs: [{ pathname: 'pieces/c.pdf' }], hasMore: false } };
  const appels = [];
  const sdk = {
    async list(o) { appels.push(['list', o]); return pages[o.cursor]; },
    async get(nom, o) {
      appels.push(['get', o]);
      if (nom === 'absent') return null;
      if (nom === 'inchange') return { statusCode: 304, stream: null };
      return { statusCode: 200, stream: new Blob([`contenu de ${nom}`]).stream(), blob: { contentType: 'text/plain' } };
    },
  };
  for (const jeton of ['jeton-test', undefined]) {
    appels.length = 0;
    const source = sourceBlob(sdk, jeton);
    const noms = []; for await (const b of source.lister()) noms.push(b.nom);
    assert.deepEqual(noms, ['a.json', 'photos/b.jpg', 'pieces/c.pdf'], 'toutes les pages sont lues');
    const lu = await source.lire('photos/b.jpg');
    assert.equal(lu.octets.toString(), 'contenu de photos/b.jpg');
    assert.equal(lu.type, 'text/plain');
    assert.equal(await source.lire('absent'), null);
    assert.equal(await source.lire('inchange'), null);
    for (const [, o] of appels) assert.equal('token' in o, jeton !== undefined, jeton ? 'le jeton est transmis' : 'pas de jeton : le SDK se connecte par identité');
    assert.ok(appels.filter(([k]) => k === 'get').every(([, o]) => o.access === 'private' && o.useCache === false));
  }
});
