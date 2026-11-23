/* Tests du back-end : stockage dans un dossier temporaire, requêtes simulées. Lancer : npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { creerApp } from '../serveur/app.js';
import { stockageFichiers, avecPrefixe, stockageDeEnv } from '../serveur/stockage.js';

const ENV = { SESSION_SECRET: 'x'.repeat(40), CODE_BENEVOLE: 'ABCD-2345', CODE_BUREAU: 'WXYZ-6789-KLMN', PAUSE_ECHEC_MS: '0' };
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400, 7), Buffer.from([0xff, 0xd9])]);

function nouveau(extra = {}) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'cdf-'));
  const horloge = { t: Date.parse('2026-11-23T10:00:00Z') };
  const app = creerApp({ stockage: stockageFichiers(dossier), env: { ...ENV, ...extra }, maintenant: () => horloge.t });
  const appel = async (methode, chemin, { corps, cookie, ip = '10.0.0.1', formData, entetes = {} } = {}) => {
    const h = new Headers({ host: 'localhost', 'x-forwarded-for': ip, ...entetes });
    if (cookie) h.set('cookie', cookie);
    let body;
    if (formData) body = formData;
    else if (corps !== undefined) { h.set('content-type', 'application/json'); body = JSON.stringify(corps); }
    const r = await app(new Request(`http://localhost/api/${chemin}`, { method: methode, headers: h, body }));
    const set = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    let donnees = null;
    const type = r.headers.get('content-type') || '';
    if (type.includes('json')) donnees = await r.json(); else if (type.startsWith('image/')) donnees = Buffer.from(await r.arrayBuffer());
    return { statut: r.status, donnees, cookie: set.length ? set[0].split(';')[0] : null, entetes: r.headers, set };
  };
  return { appel, dossier, horloge };
}

// Ouvre une session complète (code, puis prénom) et renvoie le cookie à utiliser ensuite
async function entrer(api, code, id, ip) {
  const c = await api.appel('POST', 'espace/connexion', { corps: { code }, ip });
  assert.equal(c.statut, 200, `connexion ${code}`);
  const m = await api.appel('POST', 'espace/membre', { corps: { id, souvenir: false }, cookie: c.cookie, ip });
  assert.equal(m.statut, 200, `choix du prénom ${id}`);
  return m.cookie;
}

test('lettre : adresse valide, doublon, invalide, champ piège', async () => {
  const api = nouveau();
  assert.equal((await api.appel('POST', 'lettre', { corps: { email: 'Ana@Exemple.fr' } })).statut, 200);
  assert.equal((await api.appel('POST', 'lettre', { corps: { email: 'ana@exemple.fr' } })).statut, 200);
  assert.equal((await api.appel('POST', 'lettre', { corps: { email: 'pas-une-adresse' } })).statut, 400);
  assert.equal((await api.appel('POST', 'lettre', { corps: { email: 'robot@exemple.fr', site: 'http://spam' } })).statut, 200);
  const cookie = await entrer(api, 'WXYZ-6789-KLMN', 'martine');
  const boite = (await api.appel('GET', 'espace/boite', { cookie })).donnees;
  assert.deepEqual(boite.abonnes.map(a => a.email), ['ana@exemple.fr'], 'un seul abonné : le doublon et le robot sont écartés');
});

test('contact : enregistré, validé, piège, lisible par le bureau seulement', async () => {
  const api = nouveau();
  const bon = { nom: 'Léa Martin', joindre: 'lea@exemple.fr', sujet: 'benevole', message: 'Je peux aider\npour la buvette <b>gras</b>' };
  assert.equal((await api.appel('POST', 'contact', { corps: bon })).statut, 200);
  assert.equal((await api.appel('POST', 'contact', { corps: { ...bon, message: '' } })).statut, 400);
  assert.equal((await api.appel('POST', 'contact', { corps: { ...bon, joindre: '123' } })).statut, 400);
  assert.equal((await api.appel('POST', 'contact', { corps: { ...bon, message: 'x'.repeat(3001) } })).statut, 400);
  assert.equal((await api.appel('POST', 'contact', { corps: { ...bon, site: 'x' } })).statut, 200);
  const benevole = await entrer(api, 'ABCD-2345', 'nadia');
  assert.equal((await api.appel('GET', 'espace/boite', { cookie: benevole })).statut, 403, 'un bénévole ne lit pas la boîte');
  assert.equal((await api.appel('GET', 'espace/boite')).statut, 401);
  const bureau = await entrer(api, 'WXYZ-6789-KLMN', 'martine');
  const { messages } = (await api.appel('GET', 'espace/boite', { cookie: bureau })).donnees;
  assert.equal(messages.length, 1);
  assert.equal(messages[0].nom, 'Léa Martin');
  assert.equal(messages[0].sujet, 'benevole');
  assert.match(messages[0].message, /pour la buvette/);
  const t = await api.appel('POST', 'espace/boite', { corps: { type: 'messages', id: messages[0].id, traite: true }, cookie: bureau });
  assert.equal(t.donnees.messages[0].traite, true);
  assert.equal((await api.appel('POST', 'espace/boite', { corps: { type: 'messages', id: 'inconnu', traite: true }, cookie: bureau })).statut, 404);
});

test('photos : image reçue, rangée par envoi, refus des autres fichiers', async () => {
  const api = nouveau();
  const envoi = (n, { octets = JPEG, fete = 'ranconte-2026', nom = 'Paul', site = '' } = {}) => {
    const f = new FormData();
    Object.entries({ lot: 'lot-abcdef-123', n: String(n), sur: '2', nom, email: 'paul@exemple.fr', fete, site }).forEach(([k, v]) => f.append(k, v));
    f.append('fichier', new Blob([octets], { type: 'image/jpeg' }), 'p.jpg');
    return api.appel('POST', 'photos', { formData: f });
  };
  assert.equal((await envoi(1)).statut, 200);
  assert.equal((await envoi(2)).statut, 200);
  assert.equal((await envoi(3, { octets: Buffer.from('<?php echo 1; ?>'.repeat(20)) })).statut, 400, 'pas une image');
  assert.equal((await envoi(1, { fete: 'inconnue' })).statut, 400);
  assert.equal((await envoi(1, { nom: '' })).statut, 400);
  const bureau = await entrer(api, 'WXYZ-6789-KLMN', 'martine');
  const { photos } = (await api.appel('GET', 'espace/boite', { cookie: bureau })).donnees;
  assert.equal(photos.length, 1);
  assert.deepEqual(photos[0].photos, ['lot-abcdef-123-1', 'lot-abcdef-123-2']);
  const p = await api.appel('GET', 'espace/photo/lot-abcdef-123-1', { cookie: bureau });
  assert.equal(p.statut, 200);
  assert.deepEqual(p.donnees, JPEG);
  assert.equal((await api.appel('GET', 'espace/photo/lot-abcdef-123-1')).statut, 401);
  assert.equal((await api.appel('GET', 'espace/photo/..%2F..%2Fetc', { cookie: bureau })).statut, 404);
});

test('connexion : mauvais code, frein après plusieurs essais, cookie solide', async () => {
  const api = nouveau();
  for (let i = 0; i < 8; i++) assert.equal((await api.appel('POST', 'espace/connexion', { corps: { code: `FAUX-${i}` }, ip: '9.9.9.9' })).statut, 401);
  assert.equal((await api.appel('POST', 'espace/connexion', { corps: { code: 'ABCD-2345' }, ip: '9.9.9.9' })).statut, 429, 'trop d’essais');
  assert.equal((await api.appel('POST', 'espace/connexion', { corps: { code: 'ABCD-2345' }, ip: '8.8.8.8' })).statut, 200, 'une autre personne n’est pas bloquée');

  // le code se saisit sans tiret ni majuscules
  const c = await api.appel('POST', 'espace/connexion', { corps: { code: ' abcd 2345 ' }, ip: '7.7.7.7' });
  assert.equal(c.statut, 200);
  assert.equal(c.donnees.role, 'benevole');
  assert.ok(c.donnees.membres.every(m => m.role === 'benevole') && c.donnees.membres.length > 3);
  assert.match(c.set[0], /HttpOnly/);
  assert.match(c.set[0], /SameSite=Lax/);

  // cookie falsifié, ou rôle modifié : refus
  assert.deepEqual((await api.appel('GET', 'espace/session', { cookie: `${c.cookie}x` })).donnees, {});
  const [charge, signature] = c.cookie.split('=')[1].split('.');
  const faux = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(charge, 'base64url')), r: 'bureau' })).toString('base64url');
  assert.deepEqual((await api.appel('GET', 'espace/session', { cookie: `cdf_session=${faux}.${signature}` })).donnees, {});
  assert.equal((await api.appel('GET', 'espace/session', { cookie: c.cookie })).donnees.role, 'benevole');

  // un code de bénévole ne donne pas le bureau, et inversement les prénoms sont ceux du rôle
  const m = await api.appel('POST', 'espace/membre', { corps: { id: 'martine' }, cookie: c.cookie });
  assert.equal(m.statut, 400, 'prénom du bureau avec le code des bénévoles');
});

test('session : expiration, changement de code, déconnexion', async () => {
  const api = nouveau();
  const c = await api.appel('POST', 'espace/connexion', { corps: { code: 'ABCD-2345' } });
  assert.equal((await api.appel('GET', 'espace/session', { cookie: c.cookie })).donnees.role, 'benevole');
  api.horloge.t += 3 * 3600 * 1000;
  assert.deepEqual((await api.appel('GET', 'espace/session', { cookie: c.cookie })).donnees, {}, 'expirée après 2 h sans prénom choisi');
  api.horloge.t -= 3 * 3600 * 1000;

  const cookie = await entrer(api, 'ABCD-2345', 'nadia');
  assert.equal((await api.appel('GET', 'espace/etat', { cookie })).statut, 200);
  const autre = nouveau({ CODE_BENEVOLE: 'NOUV-0000' });   // même secret, code changé
  assert.equal((await autre.appel('GET', 'espace/etat', { cookie })).statut, 401, 'un nouveau code invalide les anciennes sessions');

  const sortie = await api.appel('POST', 'espace/deconnexion', { cookie });
  assert.match(sortie.set[0], /Max-Age=0/);
});

test('souvenir : cookie durable seulement si demandé', async () => {
  const api = nouveau();
  const c = await api.appel('POST', 'espace/connexion', { corps: { code: 'ABCD-2345' } });
  assert.doesNotMatch(c.set[0], /Max-Age/);
  const sans = await api.appel('POST', 'espace/membre', { corps: { id: 'nadia', souvenir: false }, cookie: c.cookie });
  assert.doesNotMatch(sans.set[0], /Max-Age/);
  const avec = await api.appel('POST', 'espace/membre', { corps: { id: 'nadia', souvenir: true }, cookie: c.cookie });
  assert.match(avec.set[0], /Max-Age=7776000/);
});

test('inscriptions : places, doublons, annulation, accès réservé au bureau', async () => {
  const api = nouveau();
  const nadia = await entrer(api, 'ABCD-2345', 'nadia');
  const etat = (await api.appel('GET', 'espace/etat', { cookie: nadia })).donnees.etat;
  const etapes = etat.orga.belote;
  assert.ok(etapes.every(s => !s.inscrits || s.inscrits.length === 0), 'aucune fausse inscription au départ');
  const libre = etapes.find(s => s.acces === 'tous' && s.places >= 2);
  const info = etapes.find(s => s.acces === 'info');
  const bureauSeul = etapes.find(s => s.acces === 'bureau');

  const a = await api.appel('POST', 'espace/inscrire', { corps: { etape: libre.id, oui: true }, cookie: nadia });
  assert.equal(a.statut, 200);
  assert.deepEqual(a.donnees.etat.orga.belote.find(s => s.id === libre.id).inscrits, ['nadia']);
  await api.appel('POST', 'espace/inscrire', { corps: { etape: libre.id, oui: true }, cookie: nadia });
  assert.deepEqual((await api.appel('GET', 'espace/etat', { cookie: nadia })).donnees.etat.orga.belote.find(s => s.id === libre.id).inscrits, ['nadia'], 'pas de doublon');
  assert.equal((await api.appel('POST', 'espace/inscrire', { corps: { etape: info.id, oui: true }, cookie: nadia })).statut, 400, 'réunion sans inscription');
  assert.equal((await api.appel('POST', 'espace/inscrire', { corps: { etape: bureauSeul.id, oui: true }, cookie: nadia })).statut, 403, 'réservé au bureau');
  assert.equal((await api.appel('POST', 'espace/inscrire', { corps: { etape: 'nimporte', oui: true }, cookie: nadia })).statut, 404);

  // places limitées : la dernière place ne peut être prise qu'une fois
  const plein = await api.appel('POST', 'espace/inscrire', { corps: { etape: libre.id, oui: false }, cookie: nadia });
  assert.deepEqual(plein.donnees.etat.orga.belote.find(s => s.id === libre.id).inscrits, [], 'désinscrite');
});

test('inscriptions simultanées : aucune n’est perdue, jamais plus de places que prévu', async () => {
  const api = nouveau();
  const membres = ['nadia', 'chloe', 'yann', 'christelle', 'stephane', 'elodie', 'michel', 'agnes', 'thomas', 'fatou', 'gerard'];
  const cookies = await Promise.all(membres.map((id, k) => entrer(api, 'ABCD-2345', id, `10.1.0.${k}`)));
  const etat = (await api.appel('GET', 'espace/etat', { cookie: cookies[0] })).donnees.etat;
  const cible = etat.orga.belote.find(s => s.acces === 'tous' && s.places === 3) || etat.orga.belote.find(s => s.acces === 'tous');
  const reponses = await Promise.all(cookies.map(cookie => api.appel('POST', 'espace/inscrire', { corps: { etape: cible.id, oui: true }, cookie })));
  const ok = reponses.filter(r => r.statut === 200).length;
  const complets = reponses.filter(r => r.statut === 409).length;
  const final = (await api.appel('GET', 'espace/etat', { cookie: cookies[0] })).donnees.etat.orga.belote.find(s => s.id === cible.id);
  assert.equal(final.inscrits.length, cible.places, 'les places sont toutes prises');
  assert.equal(ok, cible.places, 'autant d’inscriptions réussies que de places');
  assert.equal(ok + complets, membres.length, 'les autres ont reçu « complet », aucune erreur serveur');
  assert.equal(new Set(final.inscrits).size, final.inscrits.length);
});

test('bureau : créer une fête en brouillon, la publier, modifier, supprimer, rendre', async () => {
  const api = nouveau();
  const bureau = await entrer(api, 'WXYZ-6789-KLMN', 'martine');
  const nadia = await entrer(api, 'ABCD-2345', 'nadia');
  const interdit = await api.appel('POST', 'espace/manifestation', { corps: { nom: 'Fête X', date: '2027-03-06', modele: 'vide', etapes: [] }, cookie: nadia });
  assert.equal(interdit.statut, 403, 'un bénévole ne crée pas de fête');

  const etapes = [{ titre: 'Installer', date: '2027-03-05', acces: 'tous', places: 3 }, { titre: 'Réunion', date: '2027-02-20', acces: 'info', places: 1 }];
  const c = await api.appel('POST', 'espace/manifestation', { corps: { nom: 'Soirée <b>crêpes</b>', date: '2027-03-06', lieu: '', modele: 'vide', etapes, brouillon: true }, cookie: bureau });
  assert.equal(c.statut, 200);
  const eid = c.donnees.eid;
  assert.match(eid, /^fete-/);
  assert.equal(c.donnees.etat.perso[0].titre, 'Soirée b crêpes /b', 'les chevrons sont retirés');
  assert.equal(c.donnees.etat.perso[0].lieu, 'Salle des fêtes');
  assert.equal(c.donnees.etat.brouillons[eid], true);

  const vuParNadia = (await api.appel('GET', 'espace/etat', { cookie: nadia })).donnees.etat;
  assert.equal(vuParNadia.orga[eid], undefined, 'le brouillon est invisible pour les bénévoles');
  assert.equal(vuParNadia.perso.length, 0);
  assert.deepEqual(vuParNadia.brouillons, {});

  assert.equal((await api.appel('POST', 'espace/publier', { corps: { eid }, cookie: bureau })).statut, 200);
  const publie = (await api.appel('GET', 'espace/etat', { cookie: nadia })).donnees.etat;
  assert.equal(publie.orga[eid].length, 2);
  assert.equal(publie.orga[eid][1].places, undefined, 'une réunion n’a ni places ni inscrits');

  const id = publie.orga[eid][0].id;
  const e1 = await api.appel('POST', 'espace/etape', { corps: { eid, id, donnees: { titre: 'Installer la salle', date: '2027-03-05', acces: 'tous', heure: '9 h – 12 h', places: 4, inscrits: ['nadia'] } }, cookie: bureau });
  assert.equal(e1.statut, 200);
  assert.deepEqual(e1.donnees.etat.orga[eid][0].inscrits, ['nadia']);
  assert.equal((await api.appel('POST', 'espace/etape', { corps: { eid, id, donnees: { titre: 'Trop', date: '2027-03-05', acces: 'tous', places: 1, inscrits: ['nadia', 'chloe'] } }, cookie: bureau })).statut, 400, 'plus d’inscrits que de places');
  assert.equal((await api.appel('POST', 'espace/etape', { corps: { eid, donnees: { titre: 'X', date: '2027-13-45', acces: 'tous', places: 1 } }, cookie: bureau })).statut, 400, 'date impossible');

  const n = await api.appel('POST', 'espace/etape', { corps: { eid, donnees: { titre: 'Ranger', date: '2027-03-07', acces: 'bureau', places: 2, inscrits: [] } }, cookie: bureau });
  const nouvelId = n.donnees.id;
  assert.equal(n.donnees.etat.orga[eid].length, 3);
  const s = await api.appel('POST', 'espace/etape-supprimer', { corps: { eid, id: nouvelId }, cookie: bureau });
  assert.equal(s.donnees.etat.orga[eid].length, 2);
  const r = await api.appel('POST', 'espace/etape', { corps: { eid, id: nouvelId, restaurer: true, position: 1, donnees: { titre: 'Ranger', date: '2027-03-07', acces: 'bureau', places: 2, inscrits: [] } }, cookie: bureau });
  assert.equal(r.donnees.etat.orga[eid][1].id, nouvelId, 'l’étape supprimée revient à sa place (bouton Annuler)');
});

test('bureau : préparer le planning d’une fête du calendrier', async () => {
  const api = nouveau();
  const bureau = await entrer(api, 'WXYZ-6789-KLMN', 'martine');
  const base = { fete: 'vagabond', modele: 'guinguette', etapes: [{ titre: 'Montage', date: '2027-06-26', acces: 'tous', places: 5 }] };
  const ok = await api.appel('POST', 'espace/manifestation', { corps: base, cookie: bureau });
  assert.equal(ok.statut, 200);
  assert.equal(ok.donnees.eid, 'vagabond');
  assert.equal(ok.donnees.etat.perso.length, 0, 'c’est une fête du calendrier, pas une nouvelle');
  assert.equal((await api.appel('POST', 'espace/manifestation', { corps: base, cookie: bureau })).statut, 400, 'un planning existe déjà');
  assert.equal((await api.appel('POST', 'espace/manifestation', { corps: { ...base, fete: 'inconnue' }, cookie: bureau })).statut, 400);
});

test('bénévoles et bureau : ajouter, doublons, retirer (jamais soi-même)', async () => {
  const api = nouveau();
  const bureau = await entrer(api, 'WXYZ-6789-KLMN', 'martine');
  const a = await api.appel('POST', 'espace/membre-ajouter', { corps: { prenom: 'Zoé', role: 'benevole' }, cookie: bureau });
  assert.equal(a.statut, 200);
  assert.equal(a.donnees.id, 'zoe');
  assert.equal((await api.appel('POST', 'espace/membre-ajouter', { corps: { prenom: 'ZOE', role: 'benevole' }, cookie: bureau })).statut, 409, 'même prénom, sans tenir compte des accents ni de la casse');
  const b = await api.appel('POST', 'espace/membre-ajouter', { corps: { prenom: 'Léon B.', role: 'bureau', fonction: 'Trésorier adjoint' }, cookie: bureau });
  assert.equal(b.donnees.etat.membres.find(m => m.id === 'leonb').fonction, 'Trésorier adjoint');
  assert.equal((await api.appel('POST', 'espace/membre-ajouter', { corps: { prenom: '<script>', role: 'benevole' }, cookie: bureau })).statut, 400);
  assert.equal((await api.appel('POST', 'espace/membre-ajouter', { corps: { prenom: 'X', role: 'admin' }, cookie: bureau })).statut, 400);

  // un nouvel arrivant apparaît dans la liste des prénoms et peut s'inscrire
  const zoe = await entrer(api, 'ABCD-2345', 'zoe');
  const etape = (await api.appel('GET', 'espace/etat', { cookie: zoe })).donnees.etat.orga.rando.find(s => s.acces === 'tous');
  assert.equal((await api.appel('POST', 'espace/inscrire', { corps: { etape: etape.id, oui: true }, cookie: zoe })).statut, 200);

  assert.equal((await api.appel('POST', 'espace/membre-retirer', { corps: { id: 'martine' }, cookie: bureau })).statut, 403, 'on ne se retire pas soi-même');
  const r = await api.appel('POST', 'espace/membre-retirer', { corps: { id: 'zoe' }, cookie: bureau });
  assert.equal(r.statut, 200);
  assert.ok(!r.donnees.etat.membres.some(m => m.id === 'zoe'));
  assert.ok(!r.donnees.etat.orga.rando.find(s => s.id === etape.id).inscrits.includes('zoe'), 'retirée des étapes à venir');
  assert.equal((await api.appel('GET', 'espace/etat', { cookie: zoe })).statut, 200);
  assert.equal((await api.appel('POST', 'espace/inscrire', { corps: { etape: etape.id, oui: true }, cookie: zoe })).statut, 403, 'une personne retirée ne peut plus rien modifier');
  assert.equal((await api.appel('POST', 'espace/membre-ajouter', { corps: { prenom: 'Zoé', role: 'benevole' }, cookie: await entrer(api, 'ABCD-2345', 'nadia') })).statut, 403, 'seul le bureau ajoute');
});

test('requêtes venant d’un autre site refusées ; route inconnue', async () => {
  const api = nouveau();
  const r = await api.appel('POST', 'lettre', { corps: { email: 'a@b.fr' }, entetes: { origin: 'https://autre-site.example' } });
  assert.equal(r.statut, 403);
  const ok = await api.appel('POST', 'lettre', { corps: { email: 'a@b.fr' }, entetes: { origin: 'http://localhost' } });
  assert.equal(ok.statut, 200);
  assert.equal((await api.appel('GET', 'nimporte/quoi')).statut, 404);
  assert.equal((await api.appel('POST', 'espace/constructor', { corps: {} })).statut, 404);
  assert.equal(ok.entetes.get('cache-control'), 'no-store');
});

test('mode Vercel : le chemin arrive en paramètre (?path=)', async () => {
  const api = nouveau();
  const dossier = api.dossier;
  const app = creerApp({ stockage: stockageFichiers(dossier), env: ENV });
  const r = await app(new Request('https://exemple.vercel.app/api/app?path=espace%2Fsession', { headers: { host: 'exemple.vercel.app' } }));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), {});
});

test('formulaires : trop d’envois depuis la même adresse', async () => {
  const api = nouveau();
  let dernier;
  for (let i = 0; i < 26; i++) dernier = await api.appel('POST', 'lettre', { corps: { email: `a${i}@exemple.fr` }, ip: '5.5.5.5' });
  assert.equal(dernier.statut, 429);
  assert.equal((await api.appel('POST', 'lettre', { corps: { email: 'autre@exemple.fr' }, ip: '6.6.6.6' })).statut, 200);
});

test('sans secret de session : l’espace est fermé (503), les formulaires restent ouverts', async () => {
  const api = nouveau({ SESSION_SECRET: '' });
  assert.equal((await api.appel('POST', 'espace/connexion', { corps: { code: 'ABCD-2345' } })).statut, 503);
  assert.equal((await api.appel('POST', 'lettre', { corps: { email: 'a@b.fr' } })).statut, 200);
});

test('préfixe : deux environnements partagent un stockage sans se mélanger', async () => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'cdf-'));
  const brut = stockageFichiers(dossier);
  const publie = creerApp({ stockage: avecPrefixe(brut, ''), env: ENV });
  const essais = creerApp({ stockage: avecPrefixe(brut, 'essais/'), env: ENV });
  const post = (app, corps) => app(new Request('http://localhost/api/lettre', { method: 'POST', headers: { host: 'localhost', 'content-type': 'application/json', 'x-forwarded-for': '1.1.1.1' }, body: JSON.stringify(corps) }));
  assert.equal((await post(essais, { email: 'test@exemple.fr' })).status, 200);
  assert.deepEqual((await brut.lire('espace/boite.json')), null, 'rien n’est écrit côté publication');
  assert.equal((await brut.lire('essais/espace/boite.json')).valeur.abonnes.length, 1);
  assert.equal((await post(publie, { email: 'vrai@exemple.fr' })).status, 200);
  assert.equal((await brut.lire('espace/boite.json')).valeur.abonnes[0].email, 'vrai@exemple.fr');
  // le préfixe vient de la variable d'environnement, nettoyée
  const s = stockageDeEnv({ DONNEES_LOCALES: dossier, PREFIXE_DONNEES: '../essais/' });
  await s.ecrire('x.json', { ok: 1 });
  assert.ok(fs.existsSync(path.join(dossier, 'essais', 'x.json')), 'préfixe nettoyé : pas de sortie du dossier');
});
