/* L'adaptateur Supabase, essayé contre un faux client qui reproduit les règles de la base :
   clé unique, mise à jour conditionnelle (la version doit être celle qu'on a lue), erreurs de Storage. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { creerApp } from '../serveur/app.js';
import { etatDepart, documentEvenements, ALBUMS_TEST } from './fixtures/donnees.mjs';
import { fauxSupabase } from './fixtures/fauxSupabase.mjs';
import { stockageSupabase, stockageDeEnv, Conflit, NonConfigure } from '../serveur/stockage.js';

const ENV = { SESSION_SECRET: 'x'.repeat(40), CODE_BENEVOLE: 'ABCD-2345', CODE_BUREAU: 'WXYZ-6789-KLMN', PAUSE_ECHEC_MS: '0', LOGS_HTTP: '0' };

test('stockage Supabase : lecture, création unique, écriture conditionnelle, octets, suppression', async () => {
  const faux = fauxSupabase();
  const s = stockageSupabase(faux.client);
  assert.equal(await s.lire('a.json'), null);
  const v1 = await s.ecrire('a.json', { x: 1 }, { si: null });
  await assert.rejects(() => s.ecrire('a.json', { x: 2 }, { si: null }), Conflit, 'création : refusée si le document existe déjà');
  const lu = await s.lire('a.json');
  assert.deepEqual(lu.valeur, { x: 1 });
  assert.equal(lu.version, v1);
  const v2 = await s.ecrire('a.json', { x: 3 }, { si: lu.version });
  await assert.rejects(() => s.ecrire('a.json', { x: 4 }, { si: v1 }), Conflit, 'version périmée refusée');
  assert.deepEqual((await s.lire('a.json')).valeur, { x: 3 }, 'rien n\'a été écrasé');
  assert.notEqual(v1, v2);
  await assert.rejects(() => s.ecrire('absent.json', {}, { si: 'v99' }), Conflit, 'mise à jour d’un document qui n’existe pas : refusée');
  assert.equal(await s.lire('absent.json'), null, '… et rien n\'a été créé');
  const v3 = await s.ecrire('a.json', { x: 5 });   // sans condition : écrase
  assert.deepEqual((await s.lire('a.json')).valeur, { x: 5 });
  assert.notEqual(v3, v2);
  await s.ecrire('n.json', { zz: 1, a: 2, mm: { y: 1, b: 2 } });
  assert.deepEqual(Object.keys((await s.lire('n.json')).valeur), ['zz', 'a', 'mm'], 'ordre des clés conservé');

  await s.ecrireOctets('photos/p.jpg', Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]), 'image/jpeg');
  const p = await s.lireOctets('photos/p.jpg');
  assert.equal(p.type, 'image/jpeg');
  assert.deepEqual(p.octets, Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]));
  await s.ecrireOctets('photos/p.jpg', Buffer.from([0xff, 0xd8, 0xff, 9]), 'image/jpeg');
  assert.deepEqual((await s.lireOctets('photos/p.jpg')).octets, Buffer.from([0xff, 0xd8, 0xff, 9]), 'un fichier se remplace');
  await s.supprimer(['photos/p.jpg']);
  assert.equal(await s.lireOctets('photos/p.jpg'), null);
  await s.supprimer('photos/inconnu.jpg');   // effacer ce qui n'existe pas n'est pas une erreur
});

test('stockage Supabase : une vraie panne n\'est jamais prise pour un « conflit » ni pour un fichier absent', async () => {
  const panne = (retour) => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => retour }) }), insert: async () => retour, update: () => ({ eq: () => ({ eq: () => ({ select: async () => retour }) }) }), upsert: async () => retour }), storage: { from: () => ({ download: async () => retour, upload: async () => retour, remove: async () => retour }) } });
  const refus = { data: null, error: { code: '42501', message: 'permission denied for table documents' } };
  const s = stockageSupabase(panne(refus));
  await assert.rejects(() => s.lire('a.json'), /permission denied/);
  await assert.rejects(() => s.ecrire('a.json', {}, { si: null }), e => !(e instanceof Conflit) && /permission denied/.test(e.message));
  await assert.rejects(() => s.ecrire('a.json', {}, { si: 'v1' }), e => !(e instanceof Conflit) && /permission denied/.test(e.message));
  await assert.rejects(() => s.ecrire('a.json', {}), /permission denied/);
  await assert.rejects(() => s.supprimer('x.jpg'), /permission denied/);
  await assert.rejects(() => s.ecrireOctets('x.jpg', Buffer.from([1]), 'image/jpeg'), /permission denied/);
  const bucketAbsent = stockageSupabase(panne({ data: null, error: { message: 'Bucket not found', status: 404, statusCode: '404' } }));
  await assert.rejects(() => bucketAbsent.lireOctets('x.jpg'), /Bucket not found/, 'bucket absent : erreur, pas « fichier absent »');
  const objetAbsent = stockageSupabase(panne({ data: null, error: { message: 'Object not found', status: 404, statusCode: '404' } }));
  assert.equal(await objetAbsent.lireOctets('x.jpg'), null);
});

test('API sur Supabase : inscriptions simultanées sans perte, formulaires, boîte du bureau', async () => {
  const faux = fauxSupabase();
  const stockage = stockageSupabase(faux.client);
  await stockage.ecrire('espace/etat.json', etatDepart());
  await stockage.ecrire('espace/evenements.json', documentEvenements());
  const app = creerApp({ stockage, env: ENV, albums: ALBUMS_TEST });
  const appel = async (methode, chemin, { corps, cookie, ip = '10.0.0.1' } = {}) => {
    const h = new Headers({ host: 'localhost', 'x-forwarded-for': ip });
    if (cookie) h.set('cookie', cookie);
    if (corps !== undefined) h.set('content-type', 'application/json');
    const r = await app(new Request(`http://localhost/api/${chemin}`, { method: methode, headers: h, body: corps !== undefined ? JSON.stringify(corps) : undefined }));
    return { statut: r.status, donnees: await r.json().catch(() => null), cookie: (r.headers.getSetCookie()[0] || '').split(';')[0] || null };
  };
  const entrer = async (code, id, ip) => {
    const c = await appel('POST', 'espace/connexion', { corps: { code }, ip });
    return (await appel('POST', 'espace/membre', { corps: { id, souvenir: false }, cookie: c.cookie, ip })).cookie;
  };
  const membres = ['nadia', 'chloe', 'yann', 'christelle', 'stephane', 'elodie', 'michel', 'agnes'];
  const cookies = await Promise.all(membres.map((id, k) => entrer('ABCD-2345', id, `10.2.0.${k}`)));
  const etat = (await appel('GET', 'espace/etat', { cookie: cookies[0] })).donnees.etat;
  const cible = etat.orga.belote.find(s => s.acces === 'tous' && s.places === 3);
  const rep = await Promise.all(cookies.map(cookie => appel('POST', 'espace/inscrire', { corps: { etape: cible.id, oui: true }, cookie })));
  assert.equal(rep.filter(r => r.statut === 200).length, 3, 'exactement 3 places prises');
  assert.equal(rep.filter(r => r.statut === 409).length, membres.length - 3, 'les autres : complet');
  assert.equal(rep.filter(r => r.statut >= 500).length, 0, 'aucune erreur serveur malgré les écritures simultanées');
  const final = (await appel('GET', 'espace/etat', { cookie: cookies[0] })).donnees.etat.orga.belote.find(s => s.id === cible.id);
  assert.equal(new Set(final.inscrits).size, 3);

  // formulaires en parallèle : rien ne se perd
  const envois = await Promise.all(Array.from({ length: 12 }, (_, k) => appel('POST', k % 2 ? 'lettre' : 'contact', {
    ip: `10.3.0.${k}`, corps: k % 2 ? { email: `ami${k}@exemple.fr` } : { nom: `Visiteur ${k}`, joindre: `visiteur${k}@exemple.fr`, sujet: 'info', message: 'Bonjour' },
  })));
  assert.ok(envois.every(r => r.statut === 200), 'tous acceptés');
  const insc = await appel('POST', 'bureau/inscription', { ip: '10.4.0.1', corps: { prenom: 'Martine', email: 'martine@exemple.fr', fonction: 'Présidente', motDePasse: 'un-mot-de-passe-solide', code: 'WXYZ-6789-KLMN' } });
  assert.equal(insc.donnees.president, true);
  const bureau = insc.cookie;
  const boite = (await appel('GET', 'espace/boite', { cookie: bureau })).donnees;
  assert.equal(boite.abonnes.length, 6, 'les 6 abonnés sont là');
  assert.equal(boite.messages.length, 6, 'les 6 messages sont là');
  assert.ok(faux.documents.has('espace/etat.json') && faux.documents.has('espace/boite.json'));
});

test('choix du stockage : Supabase (adresse + clé secrète), ou rien (jamais de repli sur un dossier en ligne)', () => {
  const url = 'https://exemple.supabase.co';
  const cle = 'sb_secret_x';
  assert.equal(typeof stockageDeEnv({ VERCEL: '1', SUPABASE_URL: url, SUPABASE_SECRET_KEY: cle }).lire, 'function');
  assert.equal(typeof stockageDeEnv({ VERCEL: '1', NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: cle }).lire, 'function', 'adresse sous le nom donné par Supabase pour Next.js');
  assert.equal(typeof stockageDeEnv({ VERCEL: '1', SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: 'eyJ.x.y' }).lire, 'function', 'ancien nom de la clé secrète');
  assert.throws(() => stockageDeEnv({ VERCEL: '1' }), e => e instanceof NonConfigure && /NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SECRET_KEY absentes/.test(e.detail), 'rien du tout : le journal le dit');
  assert.throws(() => stockageDeEnv({ VERCEL: '1', NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' }), e => e instanceof NonConfigure && /clé secrète Supabase absente/.test(e.detail), 'la clé publiable seule ne donne aucun accès');
  assert.throws(() => stockageDeEnv({ VERCEL: '1', SUPABASE_URL: url, SUPABASE_SECRET_KEY: 'sb_publishable_x' }), e => e instanceof NonConfigure && /contient une clé publiable/.test(e.detail) && !e.detail.includes('sb_publishable_x'), 'clé publiable donnée à la place de la clé secrète : refusée tout de suite, sans afficher la valeur');
  assert.throws(() => stockageDeEnv({ VERCEL: '1', SUPABASE_SECRET_KEY: cle }), e => e instanceof NonConfigure && /adresse du projet Supabase absente/.test(e.detail) && !e.detail.includes(cle), 'adresse absente');
  assert.equal(typeof stockageDeEnv({ DONNEES_LOCALES: '/tmp/cdf-essai' }).lire, 'function', 'en local : un dossier');
});

test('préfixe de données : un aperçu écrit à part, sur les mêmes documents et fichiers', async () => {
  const faux = fauxSupabase();
  const reel = stockageSupabase(faux.client);
  const { avecPrefixe } = await import('../serveur/stockage.js');
  const essais = avecPrefixe(reel, 'essais/');
  await essais.ecrire('espace/etat.json', { n: 1 }, { si: null });
  await essais.ecrireOctets('photos/p.jpg', Buffer.from([1, 2, 3]), 'image/jpeg');
  assert.ok(faux.documents.has('essais/espace/etat.json') && faux.fichiers.has('essais/photos/p.jpg'));
  assert.equal(await reel.lire('espace/etat.json'), null, 'la production ne voit pas les essais');
});
