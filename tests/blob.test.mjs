/* L'adaptateur Vercel Blob, essayé contre un faux service qui reproduit ses règles :
   ETag à chaque écriture, écriture conditionnelle (ifMatch), refus d'écraser sans autorisation. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { creerApp } from '../serveur/app.js';
import { etatDepart, documentEvenements, ALBUMS_TEST } from './fixtures/donnees.mjs';
import { stockageBlob, stockageDeEnv, Conflit, NonConfigure } from '../serveur/stockage.js';

function fauxBlob({ etagCiteALaLecture = false } = {}) {
  const memoire = new Map();
  let n = 0;
  class PreconditionEchouee extends Error {}
  const appels = { put: 0, get: 0 };
  return {
    memoire, appels,
    sdk: {
      BlobPreconditionFailedError: PreconditionEchouee,
      async put(nom, corps, o) {
        appels.put++;
        assert.equal(o.access, 'private', 'toujours privé');
        assert.equal(o.token, 'jeton-test');
        await new Promise(r => setTimeout(r, Math.random() * 5));   // les requêtes se croisent
        const existant = memoire.get(nom);
        if (o.ifMatch !== undefined && (!existant || existant.etag !== o.ifMatch)) throw new PreconditionEchouee('Precondition failed');
        if (existant && !o.allowOverwrite && o.ifMatch === undefined) throw new Error('Vercel Blob: This blob already exists, use `allowOverwrite: true` to overwrite it.');
        const etag = etagCiteALaLecture ? `v${++n}` : `"v${++n}"`;
        memoire.set(nom, { octets: Buffer.from(corps), type: o.contentType, etag });
        return { etag, pathname: nom, contentType: o.contentType };
      },
      async get(nom, o) {
        appels.get++;
        assert.equal(o.access, 'private');
        assert.equal(o.useCache, false, 'lecture toujours à jour');
        await new Promise(r => setTimeout(r, Math.random() * 5));
        const e = memoire.get(nom);
        if (!e) return null;
        return { statusCode: 200, stream: new Blob([e.octets]).stream(), blob: { etag: etagCiteALaLecture ? `"${e.etag}"` : e.etag, contentType: e.type, size: e.octets.length } };
      },
      async del(noms) { for (const x of [].concat(noms)) memoire.delete(x); },
    },
  };
}

const ENV = { SESSION_SECRET: 'x'.repeat(40), CODE_BENEVOLE: 'ABCD-2345', CODE_BUREAU: 'WXYZ-6789-KLMN', PAUSE_ECHEC_MS: '0', LOGS_HTTP: '0' };

test('stockage Blob : lecture, création unique, écriture conditionnelle, octets, suppression', async () => {
  const faux = fauxBlob();
  const s = stockageBlob('jeton-test', faux.sdk);
  assert.equal(await s.lire('a.json'), null);
  const v1 = await s.ecrire('a.json', { x: 1 }, { si: null });
  await assert.rejects(() => s.ecrire('a.json', { x: 2 }, { si: null }), Conflit, 'création : refusée si le fichier existe déjà');
  const lu = await s.lire('a.json');
  assert.deepEqual(lu.valeur, { x: 1 });
  assert.equal(lu.version, v1);
  const v2 = await s.ecrire('a.json', { x: 3 }, { si: lu.version });
  await assert.rejects(() => s.ecrire('a.json', { x: 4 }, { si: v1 }), Conflit, 'version périmée refusée');
  assert.deepEqual((await s.lire('a.json')).valeur, { x: 3 });
  assert.notEqual(v1, v2);
  await assert.rejects(() => s.ecrire('absent.json', {}, { si: '"v99"' }), Conflit, 'mise à jour d’un fichier qui n’existe pas : refusée');
  await s.ecrireOctets('photos/p.jpg', Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]), 'image/jpeg');
  const p = await s.lireOctets('photos/p.jpg');
  assert.equal(p.type, 'image/jpeg');
  assert.deepEqual(p.octets, Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]));
  await s.supprimer(['photos/p.jpg']);
  assert.equal(await s.lireOctets('photos/p.jpg'), null);
});

test('API sur Blob : inscriptions simultanées sans perte, formulaires, boîte du bureau', async () => {
  const faux = fauxBlob();
  const stockage = stockageBlob('jeton-test', faux.sdk);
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
  assert.ok(faux.memoire.has('espace/etat.json') && faux.memoire.has('espace/boite.json'));
});

test('choix du stockage : jeton, identifiant de stockage, ou rien (jamais de repli sur un dossier en ligne)', () => {
  assert.equal(typeof stockageDeEnv({ VERCEL: '1', BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_x' }).lire, 'function');
  assert.equal(typeof stockageDeEnv({ VERCEL: '1', BLOB_STORE_ID: 'store_abc' }).lire, 'function', 'connexion sans jeton (OIDC)');
  assert.throws(() => stockageDeEnv({ VERCEL: '1' }), NonConfigure);
  assert.equal(typeof stockageDeEnv({ DONNEES_LOCALES: '/tmp/cdf-essai' }).lire, 'function', 'en local : un dossier');
});

test('ETag lu entre guillemets, attendu sans guillemets (et l\'inverse) : les mises à jour réussissent, les vrais conflits sont refusés', async () => {
  for (const cite of [true, false]) {
    const faux = fauxBlob({ etagCiteALaLecture: cite });
    const s = stockageBlob('jeton-test', faux.sdk);
    await s.ecrire('x.json', { n: 0 }, { si: null });
    const a = await s.lire('x.json');
    await s.ecrire('x.json', { n: 1 }, { si: a.version });                   // mise à jour d'un fichier existant
    assert.deepEqual((await s.lire('x.json')).valeur, { n: 1 }, `mise à jour (guillemets à la lecture : ${cite})`);
    await assert.rejects(() => s.ecrire('x.json', { n: 2 }, { si: a.version }), Conflit, 'version périmée : refusée');
    assert.deepEqual((await s.lire('x.json')).valeur, { n: 1 }, 'rien n\'a été écrasé');
  }
});
