/* Tests du back-end : stockage dans un dossier temporaire, requêtes simulées. Lancer : npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { creerApp } from '../serveur/app.js';
import { assembleeDepart } from '../serveur/evenements.js';
import { stockageFichiers, avecPrefixe, stockageDeEnv } from '../serveur/stockage.js';
import { graine, ALBUMS_TEST } from './fixtures/donnees.mjs';

const ENV = { SESSION_SECRET: 'x'.repeat(40), CODE_BENEVOLE: 'ABCD-2345', CODE_BUREAU: 'WXYZ-6789-KLMN', PAUSE_ECHEC_MS: '0', LOGS_HTTP: '0' };
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400, 7), Buffer.from([0xff, 0xd9])]);

function nouveau(extra = {}) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'cdf-'));
  graine(dossier);
  const horloge = { t: Date.parse('2026-11-23T10:00:00Z') };
  const app = creerApp({ stockage: stockageFichiers(dossier), env: { ...ENV, ...extra }, maintenant: () => horloge.t, albums: ALBUMS_TEST });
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
    if (type.includes('json')) donnees = await r.json(); else if (type.startsWith('text/html')) donnees = await r.text(); else if (type.startsWith('image/')) donnees = Buffer.from(await r.arrayBuffer());
    return { statut: r.status, donnees, cookie: set.length ? set[0].split(';')[0] : null, entetes: r.headers, set };
  };
  return { appel, dossier, horloge };
}

const CODE_BUREAU = 'WXYZ-6789-KLMN';
// Demande d'accès au bureau ; la toute première personne devient présidente et entre aussitôt
async function inscrireBureau(api, { prenom, email, fonction = 'Trésorier', motDePasse = 'un-mot-de-passe-solide', code = CODE_BUREAU, ip = '10.9.9.9' }) {
  return api.appel('POST', 'bureau/inscription', { corps: { prenom, email, fonction, motDePasse, code }, ip });
}
async function presidente(api) {
  const r = await inscrireBureau(api, { prenom: 'Martine', email: 'martine@exemple.fr', fonction: 'Présidente' });
  assert.equal(r.statut, 200);
  assert.equal(r.donnees.president, true, 'la première inscription occupe la présidence');
  return r.cookie;
}
async function connecterBureau(api, email, motDePasse = 'un-mot-de-passe-solide', ip = '10.9.9.9') {
  return api.appel('POST', 'bureau/connexion', { corps: { email, motDePasse }, ip });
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
  const cookie = await presidente(api);
  const boite = (await api.appel('GET', 'espace/boite', { cookie })).donnees;
  assert.deepEqual(boite.abonnes.map(a => a.email), ['ana@exemple.fr'], 'un seul abonné : le doublon et le robot sont écartés');
});

test('contact : e-mail ou téléphone valides acceptés', async () => {
  const api = nouveau();
  const bon = { nom: 'Léa Martin', sujet: 'info', message: 'Bonjour' };
  for (const joindre of ['06 12 34 56 78', '+33 6 12 34 56 78', '02.41.57.00.00', 'lea@exemple.fr']) {
    assert.equal((await api.appel('POST', 'contact', { corps: { ...bon, joindre } })).statut, 200, joindre);
  }
});

test('contact : enregistré, validé, piège, lisible par le bureau seulement', async () => {
  const api = nouveau();
  const bon = { nom: 'Léa Martin', joindre: 'lea@exemple.fr', sujet: 'benevole', message: 'Je peux aider\npour la buvette <b>gras</b>' };
  assert.equal((await api.appel('POST', 'contact', { corps: bon })).statut, 200);
  assert.equal((await api.appel('POST', 'contact', { corps: { ...bon, message: '' } })).statut, 400);
  assert.equal((await api.appel('POST', 'contact', { corps: { ...bon, joindre: '123' } })).statut, 400);
  for (const mauvais of ['abcdef', 'pas un mail', 'a@b', '123456', '12 34 56 78']) {
    assert.equal((await api.appel('POST', 'contact', { corps: { ...bon, joindre: mauvais } })).statut, 400, mauvais);
  }
  assert.equal((await api.appel('POST', 'contact', { corps: { ...bon, message: 'x'.repeat(3001) } })).statut, 400);
  assert.equal((await api.appel('POST', 'contact', { corps: { ...bon, site: 'x' } })).statut, 200);
  const benevole = await entrer(api, 'ABCD-2345', 'nadia');
  assert.equal((await api.appel('GET', 'espace/boite', { cookie: benevole })).statut, 403, 'un bénévole ne lit pas la boîte');
  assert.equal((await api.appel('GET', 'espace/boite')).statut, 401);
  const bureau = await presidente(api);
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
  const bureau = await presidente(api);
  const { photos } = (await api.appel('GET', 'espace/boite', { cookie: bureau })).donnees;
  assert.equal(photos.length, 1);
  assert.deepEqual(photos[0].photos.map(p => p.id), ['lot-abcdef-123-1', 'lot-abcdef-123-2']);
  assert.ok(photos[0].photos.every(p => p.approuvee.length === 0 && p.refusee === null), 'chaque photo arrive en attente');
  assert.equal(photos[0].traite, false);
  const p = await api.appel('GET', 'espace/photo/lot-abcdef-123-1', { cookie: bureau });
  assert.equal(p.statut, 200);
  assert.deepEqual(p.donnees, JPEG);
  assert.equal((await api.appel('GET', 'espace/photo/lot-abcdef-123-1')).statut, 401);
  assert.equal((await api.appel('GET', 'espace/photo/..%2F..%2Fetc', { cookie: bureau })).statut, 404);
});

test('photos : deux approbations du bureau pour publier, une décision par photo', async () => {
  const api = nouveau();
  const envoi = (n, lot = 'lot-ghijkl-456', fete = 'ranconte-2026') => {
    const f = new FormData();
    Object.entries({ lot, n: String(n), sur: '3', nom: 'Léa Martin', email: 'lea@exemple.fr', fete, site: '' }).forEach(([k, v]) => f.append(k, v));
    f.append('fichier', new Blob([JPEG], { type: 'image/jpeg' }), 'p.jpg');
    return api.appel('POST', 'photos', { formData: f });
  };
  for (const n of [1, 2, 3]) assert.equal((await envoi(n)).statut, 200);
  const pres = await presidente(api);
  await inscrireBureau(api, { prenom: 'Karim', email: 'karim@exemple.fr', fonction: 'Trésorier' });
  await api.appel('POST', 'espace/compte-accepter', { corps: { id: 'karim' }, cookie: pres });
  const karim = (await connecterBureau(api, 'karim@exemple.fr')).cookie;
  const benevole = await entrer(api, 'ABCD-2345', 'nadia');
  const decider = (cookie, decision, photos, lot = 'lot-ghijkl-456') => api.appel('POST', 'espace/photos', { corps: { lot, photos, decision }, cookie });
  const publiees = async () => (await api.appel('GET', 'photos-publiees')).donnees.albums;
  const [p1, p2, p3] = [1, 2, 3].map(n => `lot-ghijkl-456-${n}`);

  assert.equal((await decider(benevole, 'approuver', [p1])).statut, 403, 'un bénévole ne décide pas');
  assert.equal((await decider(null, 'approuver', [p1])).statut, 401);
  assert.equal((await decider(pres, 'publier', [p1])).statut, 400, 'décision inconnue');
  assert.equal((await decider(pres, 'approuver', ['autre'])).statut, 404);

  // Une approbation ne suffit pas, et la même personne ne compte qu'une fois
  await decider(pres, 'approuver', [p1, p2]);
  await decider(pres, 'approuver', [p1]);
  assert.deepEqual(await publiees(), {}, 'une seule approbation : rien de publié');
  assert.equal((await api.appel('GET', `photo/${p1}`)).statut, 404, 'pas encore visible du public');

  // La deuxième approbation (un autre membre) publie ; une autre photo du même envoi est refusée
  const r = await decider(karim, 'approuver', [p1]);
  assert.equal(r.statut, 200);
  await decider(karim, 'refuser', [p3]);
  assert.deepEqual(await publiees(), { 'ranconte-2026': [{ id: p1, auteur: 'Léa Martin' }] });
  const img = await api.appel('GET', `photo/${p1}`);
  assert.equal(img.statut, 200);
  assert.deepEqual(img.donnees, JPEG);
  assert.equal((await api.appel('GET', `photo/${p3}`)).statut, 404, 'une photo refusée n’est jamais servie');
  let lot = (await api.appel('GET', 'espace/boite', { cookie: pres })).donnees.photos[0];
  assert.equal(lot.traite, false, 'p2 attend encore sa deuxième approbation');
  assert.equal(JSON.stringify(lot).includes('lea@exemple.fr'), true, 'le bureau voit l’e-mail');
  assert.equal(JSON.stringify(await publiees()).includes('@'), false, 'le public ne voit jamais l’e-mail');

  // Annuler son approbation ; une fois toutes les photos décidées, l'envoi est traité
  await decider(pres, 'annuler', [p2]);
  lot = (await api.appel('GET', 'espace/boite', { cookie: pres })).donnees.photos[0];
  assert.deepEqual(lot.photos.find(p => p.id === p2).approuvee, []);
  await decider(pres, 'approuver', [p2]);
  await decider(karim, 'approuver', [p2]);
  lot = (await api.appel('GET', 'espace/boite', { cookie: pres })).donnees.photos[0];
  assert.equal(lot.traite, true);
  assert.equal((await publiees())['ranconte-2026'].length, 2);

  // Retirer du site, puis remettre en attente
  await decider(pres, 'refuser', [p1]);
  assert.deepEqual((await publiees())['ranconte-2026'].map(p => p.id), [p2]);
  await decider(pres, 'attente', [p1]);
  lot = (await api.appel('GET', 'espace/boite', { cookie: pres })).donnees.photos[0];
  assert.deepEqual(lot.photos.find(p => p.id === p1), { id: p1, approuvee: [], refusee: null });

  // Ranger l'envoi dans le bon album : les photos publiées suivent
  assert.equal((await api.appel('POST', 'espace/photos-album', { corps: { lot: 'lot-ghijkl-456', fete: 'inconnu' }, cookie: pres })).statut, 400);
  assert.equal((await api.appel('POST', 'espace/photos-album', { corps: { lot: 'lot-ghijkl-456', fete: 'guinguette-2026' }, cookie: benevole })).statut, 403);
  assert.equal((await api.appel('POST', 'espace/photos-album', { corps: { lot: 'lot-ghijkl-456', fete: 'guinguette-2026' }, cookie: pres })).statut, 200);
  assert.deepEqual(Object.keys(await publiees()), ['guinguette-2026']);

  // Les décisions sont notées au journal
  const mois = (await api.appel('GET', 'espace/journal', { cookie: pres })).donnees.entrees.map(x => `${x.qui.prenom}:${x.action}`);
  for (const attendu of ['Martine:photos.approuver', 'Karim:photos.approuver', 'Karim:photos.refuser', 'Martine:photos.annuler', 'Martine:photos.attente', 'Martine:photos.album']) assert.ok(mois.includes(attendu), attendu);
});

test('photos : un ancien envoi « vu » repasse en attente de décision', async () => {
  const api = nouveau();
  const { stockageFichiers } = await import('../serveur/stockage.js');
  await stockageFichiers(api.dossier).ecrire('espace/boite.json', { v: 1, messages: [], abonnes: [], photos: [{ id: 'lot-ancien-1', date: '2026-10-20T10:00:00Z', nom: 'Paul', email: 'p@exemple.fr', fete: 'ranconte-2026', photos: ['lot-ancien-1-1'], traite: true }] }, { si: null });
  const pres = await presidente(api);
  const lot = (await api.appel('GET', 'espace/boite', { cookie: pres })).donnees.photos[0];
  assert.deepEqual(lot.photos, [{ id: 'lot-ancien-1-1', approuvee: [], refusee: null }]);
  assert.equal(lot.traite, false);
});

test('boîte : suppression des messages et des photos refusées, alerte avant le plafond', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  const benevole = await entrer(api, 'ABCD-2345', 'nadia');
  const post = (corps, cookie = pres) => api.appel('POST', 'espace/boite', { corps, cookie });
  const bon = { nom: 'Léa', joindre: 'lea@exemple.fr', sujet: 'info', message: 'Bonjour' };
  await api.appel('POST', 'contact', { corps: bon });
  await api.appel('POST', 'contact', { corps: { ...bon, nom: 'Max' } });
  let { messages, alertes } = (await api.appel('GET', 'espace/boite', { cookie: pres })).donnees;
  assert.deepEqual(alertes, [], 'rien à signaler loin du plafond');
  // « traité » ne supprime rien ; « supprimer » efface, réservé au bureau
  assert.equal((await post({ type: 'messages', id: messages[0].id, traite: true })).donnees.messages.length, 2);
  assert.equal((await post({ type: 'messages', id: messages[0].id, supprimer: true }, benevole)).statut, 403);
  const sup = await post({ type: 'messages', id: messages[0].id, supprimer: true });
  assert.equal(sup.statut, 200);
  assert.deepEqual(sup.donnees.messages.map(m => m.nom), ['Léa']);
  assert.equal((await post({ type: 'messages', id: messages[0].id, supprimer: true })).statut, 404, 'déjà supprimé');

  // Photos : seule une photo refusée peut être supprimée ; fichier effacé, envoi vide retiré
  const envoi = n => { const f = new FormData(); Object.entries({ lot: 'lot-supp-1234', n: String(n), sur: '2', nom: 'Paul', email: 'paul@exemple.fr', fete: 'ranconte-2026', site: '' }).forEach(([k, v]) => f.append(k, v)); f.append('fichier', new Blob([JPEG], { type: 'image/jpeg' }), 'p.jpg'); return api.appel('POST', 'photos', { formData: f }); };
  await envoi(1); await envoi(2);
  const decider = (decision, photos, cookie = pres) => api.appel('POST', 'espace/photos', { corps: { lot: 'lot-supp-1234', photos, decision }, cookie });
  assert.equal((await decider('supprimer', ['lot-supp-1234-1'])).statut, 400, 'une photo en attente ne se supprime pas');
  await decider('refuser', ['lot-supp-1234-1']);
  assert.equal((await decider('supprimer', ['lot-supp-1234-1'], benevole)).statut, 403);
  let r = await decider('supprimer', ['lot-supp-1234-1']);
  assert.equal(r.statut, 200);
  assert.deepEqual(r.donnees.photos[0].photos.map(p => p.id), ['lot-supp-1234-2']);
  assert.equal((await api.appel('GET', 'espace/photo/lot-supp-1234-1', { cookie: pres })).statut, 404, 'le fichier est effacé');
  assert.equal((await api.appel('GET', 'espace/photo/lot-supp-1234-2', { cookie: pres })).statut, 200);
  await decider('refuser', ['lot-supp-1234-2']);
  r = await decider('supprimer', ['lot-supp-1234-2']);
  assert.deepEqual(r.donnees.photos, [], 'l’envoi vide disparaît');
  const mois = (await api.appel('GET', 'espace/journal', { cookie: pres })).donnees.entrees.map(x => x.action);
  assert.ok(mois.includes('boite.supprimer') && mois.includes('photos.supprimer'), 'les suppressions sont au journal');

  // Alerte : à 80 % du plafond, puis « plein » ; le visiteur reçoit un refus et le bureau voit l'alerte
  const faux = n => Array.from({ length: n }, (_, i) => ({ id: `m-${i}`, date: '2026-11-01T10:00:00Z', nom: 'X', joindre: 'x@exemple.fr', sujet: 'info', message: 'x', traite: true }));
  const brut = stockageFichiers(api.dossier);
  await brut.ecrire('espace/boite.json', { v: 1, messages: faux(400), abonnes: [], photos: [] });
  assert.deepEqual((await api.appel('GET', 'espace/boite', { cookie: pres })).donnees.alertes, [{ type: 'messages', n: 400, max: 500, plein: false }]);
  await brut.ecrire('espace/boite.json', { v: 1, messages: faux(500), abonnes: [], photos: [] });
  assert.equal((await api.appel('POST', 'contact', { corps: bon })).statut, 503, 'boîte pleine : refus');
  assert.equal((await api.appel('GET', 'espace/boite', { cookie: pres })).donnees.alertes[0].plein, true);
  const apres = await post({ type: 'messages', id: 'm-0', supprimer: true });
  assert.equal(apres.donnees.messages.length, 499);
  assert.equal((await api.appel('POST', 'contact', { corps: bon })).statut, 200, 'après suppression, le formulaire refonctionne');
});

test('planning : tâche avec participants, horaires, date limite, responsable et consignes', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  const etapes = [
    { titre: 'Commander les lots', date: '2027-01-10', acces: 'bureau', places: 1, echeance: '2027-01-08', referent: 'martine', note: 'Voir avec la boulangerie.' },
    { titre: 'Installer la salle', date: '2027-01-23', acces: 'tous', places: 4, heure: '9 h – 12 h' },
  ];
  const r = await api.appel('POST', 'espace/manifestation', { corps: { nom: 'Loto', date: '2027-01-23', lieu: 'Salle des fêtes', modele: 'vide', etapes }, cookie: pres });
  assert.equal(r.statut, 200);
  const liste = r.donnees.etat.orga[r.donnees.eid];
  assert.deepEqual(liste.map(x => [x.titre, x.places, x.echeance || null, x.referent || null]), [['Commander les lots', 1, '2027-01-08', 'martine'], ['Installer la salle', 4, null, null]]);
  assert.equal(liste[0].note, 'Voir avec la boulangerie.');
  assert.equal(liste[1].heure, '9 h – 12 h');
  const ko = (champs) => api.appel('POST', 'espace/manifestation', { corps: { nom: 'Loto', date: '2027-01-23', modele: 'vide', etapes: [{ titre: 'X', acces: 'tous', places: 2, ...champs }] }, cookie: pres });
  assert.equal((await ko({ echeance: '2027-13-40' })).statut, 400, 'date limite invalide');
  assert.equal((await ko({ referent: 'personne' })).statut, 400, 'responsable inconnu');
  // Modifier la tâche : la date limite peut être retirée
  const id = liste[0].id;
  const m = await api.appel('POST', 'espace/etape', { corps: { eid: r.donnees.eid, id, donnees: { titre: 'Commander les lots', date: '2027-01-10', acces: 'bureau', places: 1, inscrits: [] } }, cookie: pres });
  assert.equal(m.statut, 200);
  const apres = m.donnees.etat.orga[r.donnees.eid].find(x => x.id === id);
  assert.equal(apres.echeance, undefined);
  assert.equal(apres.referent, undefined);
});

test('suivi des tâches : avancement, commentaires et pièces jointes pour les personnes de la tâche', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  const nadia = await entrer(api, 'ABCD-2345', 'nadia', '10.1.1.1');
  const autre = await entrer(api, 'ABCD-2345', 'chloe', '10.1.1.2');
  const etat = (await api.appel('GET', 'espace/etat', { cookie: nadia })).donnees.etat;
  const s = etat.orga.belote.find(x => x.acces === 'tous' && x.inscrits.length < x.places);
  await api.appel('POST', 'espace/inscrire', { corps: { etape: s.id, oui: true }, cookie: nadia });
  const op = (cookie, nom, corps) => api.appel('POST', `espace/${nom}`, { corps, cookie });
  const trouver = r => r.donnees.etat.orga.belote.find(x => x.id === s.id);

  // Avancement : la personne inscrite oui, une personne non inscrite non
  assert.equal((await op(autre, 'etape-avancement', { id: s.id, statut: 'en-cours' })).statut, 403);
  assert.equal((await op(nadia, 'etape-avancement', { id: s.id, statut: 'fini' })).statut, 400);
  let r = await op(nadia, 'etape-avancement', { id: s.id, statut: 'en-cours' });
  assert.equal(r.statut, 200);
  assert.equal(trouver(r).statut, 'en-cours');

  // Commentaire texte
  assert.equal((await op(autre, 'etape-suivi', { id: s.id, texte: 'Je passe demain' })).statut, 403, 'pas inscrit : pas de commentaire');
  assert.equal((await op(nadia, 'etape-suivi', { id: s.id, texte: '' })).statut, 400, 'message vide');
  r = await op(nadia, 'etape-suivi', { id: s.id, texte: 'Tables installées <b>vite</b>\nIl manque 2 chaises.' });
  assert.equal(r.statut, 200);
  const msg = trouver(r).suivi[0];
  assert.equal(msg.qui, 'nadia');
  assert.equal(msg.texte, 'Tables installées bvite/b\nIl manque 2 chaises.', 'pas de balise, sauts de ligne gardés');
  assert.match(msg.le, /^2026-11-23T10:00/);

  // Pièce jointe : envoyée, signée, puis jointe à un commentaire ; lisible par les membres seulement
  const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(300, 32)]);
  const envoi = (cookie, octets, nom) => { const f = new FormData(); f.append('fichier', new Blob([octets]), nom); return api.appel('POST', 'espace/piece', { formData: f, cookie }); };
  assert.equal((await envoi(null, PDF, 'devis.pdf')).statut, 401);
  assert.equal((await envoi(nadia, Buffer.from('<html><script>alert(1)</script></html>'.repeat(5)), 'page.pdf')).statut, 415, 'le contenu décide, pas l’extension');
  const up = await envoi(nadia, PDF, 'Devis traiteur.pdf');
  assert.equal(up.statut, 200);
  const piece = up.donnees.piece;
  assert.equal(piece.type, 'application/pdf');
  assert.equal(piece.nom, 'Devis traiteur.pdf');
  assert.equal((await op(nadia, 'etape-suivi', { id: s.id, piece: { ...piece, nom: 'autre.pdf' } })).statut, 400, 'pièce modifiée : refusée');
  assert.equal((await op(nadia, 'etape-suivi', { id: s.id, piece: { ...piece, jeton: 'faux' } })).statut, 400);
  r = await op(nadia, 'etape-suivi', { id: s.id, texte: 'Le devis', piece });
  assert.equal(r.statut, 200);
  const avecPiece = trouver(r).suivi[1];
  assert.deepEqual(avecPiece.piece, { id: piece.id, nom: 'Devis traiteur.pdf', type: 'application/pdf', taille: PDF.length });
  const lu = await api.appel('GET', `espace/piece/${piece.id}`, { cookie: autre });
  assert.equal(lu.statut, 200, 'tout membre de l’espace peut ouvrir la pièce');
  assert.equal(lu.entetes.get('content-type'), 'application/pdf');
  assert.match(lu.entetes.get('content-security-policy'), /sandbox/);
  assert.equal((await api.appel('GET', `espace/piece/${piece.id}`)).statut, 401, 'jamais en public');
  assert.equal((await api.appel('GET', 'espace/piece/..%2Fespace%2Fetat', { cookie: autre })).statut, 404);

  // Retirer un message : son auteur ou le bureau ; la pièce est effacée
  assert.equal((await op(autre, 'etape-suivi-supprimer', { id: s.id, message: avecPiece.id })).statut, 403);
  assert.equal((await op(pres, 'etape-suivi-supprimer', { id: s.id, message: avecPiece.id })).statut, 200, 'le bureau peut retirer');
  assert.equal((await api.appel('GET', `espace/piece/${piece.id}`, { cookie: nadia })).statut, 404, 'la pièce est effacée');
  r = await op(nadia, 'etape-suivi-supprimer', { id: s.id, message: msg.id });
  assert.equal(r.statut, 200);
  assert.equal(trouver(r).suivi, undefined);

  // Le bureau suit toutes les tâches ; la modification d'une tâche garde son avancement
  r = await op(pres, 'etape-avancement', { id: s.id, statut: 'termine' });
  assert.equal(trouver(r).statut, 'termine');
  const t = trouver(r);
  r = await op(pres, 'etape', { eid: 'belote', id: s.id, donnees: { titre: t.titre, date: t.date, acces: t.acces, places: t.places, inscrits: t.inscrits } });
  assert.equal(trouver(r).statut, 'termine');
  const journal = (await api.appel('GET', 'espace/journal', { cookie: pres })).donnees.entrees.map(x => `${x.qui.prenom}:${x.action}`);
  for (const attendu of ['Nadia:etape.avancement', 'Nadia:etape.commentaire', 'Nadia:etape.piece', 'Martine:etape.commentaire-retirer']) assert.ok(journal.includes(attendu), attendu);
});

test('planning d’un événement privé : possible pour le bureau, jamais envoyé aux bénévoles s’il est réservé au bureau', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  const creer = extra => api.appel('POST', 'espace/evenement/creer', { corps: { donnees: ficheType(extra) }, cookie: pres });
  const bureau = await creer({ titre: 'Réunion du bureau', visibilite: 'bureau' });
  const equipe = await creer({ titre: 'Repas des bénévoles', visibilite: 'benevoles' });
  assert.equal(bureau.statut, 200);
  const tache = [{ titre: 'Préparer l’ordre du jour', date: '2027-02-10', acces: 'bureau', places: 1 }];
  for (const r of [bureau, equipe]) {
    const p = await api.appel('POST', 'espace/manifestation', { corps: { fete: r.donnees.id, modele: 'vide', etapes: tache }, cookie: pres });
    assert.equal(p.statut, 200, 'un événement privé peut avoir son planning');
  }
  const nadia = await entrer(api, 'ABCD-2345', 'nadia');
  const vue = (await api.appel('GET', 'espace/etat', { cookie: nadia })).donnees.etat;
  assert.equal(vue.orga[bureau.donnees.id], undefined, 'planning d’un événement réservé au bureau : jamais envoyé aux bénévoles');
  assert.ok(vue.orga[equipe.donnees.id], 'planning d’un événement « bureau et bénévoles » : visible');
  const r = await api.appel('POST', 'espace/inscrire', { corps: { etape: vue.orga.belote.find(x => x.acces === 'tous').id, oui: true }, cookie: nadia });
  assert.equal(r.donnees.etat.orga[bureau.donnees.id], undefined, 'pas non plus dans la réponse d’une opération');
  assert.ok((await api.appel('GET', 'espace/etat', { cookie: pres })).donnees.etat.orga[bureau.donnees.id], 'le bureau le voit');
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

test('code des bénévoles : la présidence le lit et le change depuis le site', async () => {
  const api = nouveau({ CODE_SECOURS: 'SECOURS-1234' });
  const pres = await presidente(api);
  const MDP = 'un-mot-de-passe-solide';
  // Au départ : le code de l'hébergement
  const lu = await api.appel('GET', 'espace/code-benevole', { cookie: pres });
  assert.deepEqual(lu.donnees, { code: 'ABCD-2345', personnalise: false });

  // Réservé à la présidence : ni les bénévoles, ni un autre membre du bureau, ni un visiteur
  const benevole = await entrer(api, 'ABCD-2345', 'nadia');
  assert.equal((await api.appel('GET', 'espace/code-benevole', { cookie: benevole })).statut, 403);
  assert.equal((await api.appel('POST', 'espace/code-benevole', { cookie: benevole, corps: { code: 'PIRATE-1234', motDePasse: MDP } })).statut, 403);
  assert.equal((await api.appel('GET', 'espace/code-benevole')).statut, 401);
  await inscrireBureau(api, { prenom: 'Paul', email: 'paul@exemple.fr' });
  await api.appel('POST', 'espace/compte-accepter', { cookie: pres, corps: { id: (await api.appel('GET', 'espace/etat', { cookie: pres })).donnees.etat.equipe.demandes[0].id } });
  const paul = (await connecterBureau(api, 'paul@exemple.fr')).cookie;
  assert.equal((await api.appel('GET', 'espace/code-benevole', { cookie: paul })).statut, 403, 'un membre du bureau n’est pas la présidence');

  // Confirmation par mot de passe, longueur minimale, pas le code du bureau ni celui de secours
  const change = corps => api.appel('POST', 'espace/code-benevole', { cookie: pres, corps });
  assert.equal((await change({ code: 'NOUVEAU-2027', motDePasse: 'mauvais-mot-de-passe' })).statut, 403);
  assert.equal((await change({ code: 'ab-1', motDePasse: MDP })).donnees.erreur, 'code-court');
  assert.equal((await change({ code: 'wxyz 6789 klmn', motDePasse: MDP })).donnees.erreur, 'code-pris', 'le code du bureau ne peut pas servir aux bénévoles');
  assert.equal((await change({ code: 'secours-1234', motDePasse: MDP })).donnees.erreur, 'code-pris');
  assert.equal((await api.appel('GET', 'espace/code-benevole', { cookie: pres })).donnees.code, 'ABCD-2345', 'rien n’a changé');

  // Changement : l'ancien code et les anciennes sessions s'arrêtent, le nouveau fonctionne
  const ok = await change({ code: ' Nouveau-2027 ', motDePasse: MDP });
  assert.equal(ok.statut, 200);
  assert.deepEqual((await api.appel('GET', 'espace/code-benevole', { cookie: pres })).donnees, { code: 'Nouveau-2027', personnalise: true });
  assert.equal((await api.appel('GET', 'espace/etat', { cookie: benevole })).statut, 401, 'les bénévoles connectés doivent ressaisir le code');
  assert.equal((await api.appel('POST', 'espace/connexion', { corps: { code: 'ABCD-2345' } })).statut, 401);
  assert.equal((await api.appel('GET', 'espace/etat', { cookie: pres })).statut, 200, 'la présidence reste connectée');
  const apres = await entrer(api, 'nouveau 2027', 'nadia');
  assert.equal((await api.appel('GET', 'espace/etat', { cookie: apres })).statut, 200);
  // Une opération de bénévole fonctionne avec le nouveau code
  assert.equal((await api.appel('GET', 'espace/session', { cookie: apres })).donnees.role, 'benevole');

  // Le code est gardé même si la variable de l'hébergement change ; jamais écrit dans le journal
  const meme = JSON.stringify((await api.appel('GET', 'espace/journal', { cookie: pres })).donnees);
  assert.match(meme, /acces\.code-benevole/);
  assert.doesNotMatch(meme, /ouveau-2027/i);
});

test('code du bureau : la présidence le change depuis le site', async () => {
  const api = nouveau({ CODE_SECOURS: 'SECOURS-1234' });
  const pres = await presidente(api);
  const MDP = 'un-mot-de-passe-solide';
  assert.deepEqual((await api.appel('GET', 'espace/code-bureau', { cookie: pres })).donnees, { code: CODE_BUREAU, personnalise: false });
  const benevole = await entrer(api, 'ABCD-2345', 'nadia');
  assert.equal((await api.appel('GET', 'espace/code-bureau', { cookie: benevole })).statut, 403);
  assert.equal((await api.appel('GET', 'espace/code-bureau')).statut, 401);
  const change = corps => api.appel('POST', 'espace/code-bureau', { cookie: pres, corps });
  assert.equal((await change({ code: 'BUREAU-2027', motDePasse: 'mauvais-mot-de-passe' })).statut, 403);
  assert.equal((await change({ code: 'abcd 2345', motDePasse: MDP })).donnees.erreur, 'code-pris', 'pas le code des bénévoles');
  assert.equal((await change({ code: 'secours-1234', motDePasse: MDP })).donnees.erreur, 'code-pris');
  assert.equal((await change({ code: 'court', motDePasse: MDP })).donnees.erreur, 'code-court');
  assert.equal((await change({ code: 'Bureau-2027', motDePasse: MDP })).statut, 200);
  // Ancien code refusé, nouveau accepté ; la présidence et les bénévoles restent connectés
  assert.equal((await inscrireBureau(api, { prenom: 'Paul', email: 'paul@exemple.fr', code: CODE_BUREAU })).statut, 401);
  assert.equal((await inscrireBureau(api, { prenom: 'Paul', email: 'paul@exemple.fr', code: 'bureau 2027' })).statut, 200);
  assert.equal((await api.appel('GET', 'espace/etat', { cookie: pres })).statut, 200);
  assert.equal((await api.appel('GET', 'espace/etat', { cookie: benevole })).statut, 200);
  // Le code des bénévoles ne peut plus être celui du bureau (nouveau)
  const r = await api.appel('POST', 'espace/code-benevole', { cookie: pres, corps: { code: 'BUREAU-2027', motDePasse: MDP } });
  assert.equal(r.donnees.erreur, 'code-pris');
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
  const bureau = await presidente(api);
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
  const bureau = await presidente(api);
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
  const bureau = await presidente(api);
  const a = await api.appel('POST', 'espace/membre-ajouter', { corps: { prenom: 'Zoé', role: 'benevole' }, cookie: bureau });
  assert.equal(a.statut, 200);
  assert.equal(a.donnees.id, 'zoe');
  assert.equal((await api.appel('POST', 'espace/membre-ajouter', { corps: { prenom: 'ZOE', role: 'benevole' }, cookie: bureau })).statut, 409, 'même prénom, sans tenir compte des accents ni de la casse');
  assert.equal((await api.appel('POST', 'espace/membre-ajouter', { corps: { prenom: 'Léon B.', role: 'bureau', fonction: 'Trésorier adjoint' }, cookie: bureau })).statut, 400, 'le bureau se constitue par comptes, pas par simple ajout');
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
  const app = creerApp({ stockage: stockageFichiers(dossier), env: ENV, albums: ALBUMS_TEST });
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

test('photos : la limite compte les envois complets, pas chaque photo', async () => {
  const api = nouveau();
  const envoi = (lot, n, ip) => {
    const f = new FormData();
    Object.entries({ lot, n: String(n), nom: 'Paul', email: 'paul@exemple.fr', fete: 'ranconte-2026', site: '' }).forEach(([k, v]) => f.append(k, v));
    f.append('fichier', new Blob([JPEG], { type: 'image/jpeg' }), 'p.jpg');
    return api.appel('POST', 'photos', { formData: f, ip });
  };
  // Deux personnes, même Wi-Fi, 12 photos chacune : 24 requêtes, 2 envois
  for (let n = 1; n <= 12; n++) {
    assert.equal((await envoi('lot-premier-01', n, '7.7.7.7')).statut, 200);
    assert.equal((await envoi('lot-second-002', n, '7.7.7.7')).statut, 200);
  }
  // Le message de contact passe encore (2 envois sur 25)
  assert.equal((await api.appel('POST', 'contact', { corps: { nom: 'Paul', joindre: 'paul@exemple.fr', message: 'Bonjour' }, ip: '7.7.7.7' })).statut, 200);
  // Les envois complets restent bornés
  let dernier;
  for (let i = 0; i < 30; i++) dernier = await envoi(`lot-boucle-${String(i).padStart(3, '0')}`, 1, '8.8.8.8');
  assert.equal(dernier.statut, 429);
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

test('données : les aperçus écrivent à part même si PREFIXE_DONNEES est oubliée ; la production jamais', async () => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'cdf-'));
  const ou = nom => [path.join(dossier, nom), path.join(dossier, 'essais', nom), path.join(dossier, 'recette', nom)].map(f => fs.existsSync(f));
  await stockageDeEnv({ DONNEES_LOCALES: dossier, VERCEL_ENV: 'preview' }).ecrire('a.json', {});
  assert.deepEqual(ou('a.json'), [false, true, false], 'aperçu sans variable : préfixe « essais » automatique');
  await stockageDeEnv({ DONNEES_LOCALES: dossier, VERCEL_ENV: 'production' }).ecrire('b.json', {});
  assert.deepEqual(ou('b.json'), [true, false, false], 'production : jamais de préfixe');
  await stockageDeEnv({ DONNEES_LOCALES: dossier }).ecrire('c.json', {});
  assert.deepEqual(ou('c.json'), [true, false, false], 'en local, hors Vercel : pas de préfixe');
  await stockageDeEnv({ DONNEES_LOCALES: dossier, VERCEL_ENV: 'preview', PREFIXE_DONNEES: 'recette' }).ecrire('d.json', {});
  assert.deepEqual(ou('d.json'), [false, false, true], 'la variable, si elle est là, l\'emporte');
  await stockageDeEnv({ DONNEES_LOCALES: dossier, VERCEL_ENV: 'production', PREFIXE_DONNEES: 'essais' }).ecrire('e.json', {});
  assert.deepEqual(ou('e.json'), [false, true, false], 'une variable posée par erreur sur la production est respectée (réglage explicite)');
});

/* ===================== Comptes du bureau, présidence, fêtes, journal ===================== */

test('bureau : demande d’accès, validation par la présidence, connexion', async () => {
  const api = nouveau();
  assert.equal((await inscrireBureau(api, { prenom: 'Martine', email: 'm@exemple.fr', code: 'FAUX' })).statut, 401, 'mauvais code du bureau');
  assert.equal((await inscrireBureau(api, { prenom: 'Martine', email: 'm@exemple.fr', motDePasse: 'court' })).statut, 400, 'mot de passe trop court');
  assert.equal((await inscrireBureau(api, { prenom: 'Martine', email: 'pas-un-mail' })).statut, 400);

  const cookiePres = await presidente(api);
  assert.equal((await api.appel('GET', 'espace/session', { cookie: cookiePres })).donnees.president, true);
  assert.equal((await inscrireBureau(api, { prenom: 'Martine', email: 'autre@exemple.fr' })).statut, 409, 'prénom déjà pris');
  assert.equal((await inscrireBureau(api, { prenom: 'Karim', email: 'MARTINE@exemple.fr' })).statut, 409, 'e-mail déjà pris (sans tenir compte de la casse)');

  const d = await inscrireBureau(api, { prenom: 'Karim', email: 'karim@exemple.fr', fonction: 'Trésorier' });
  assert.equal(d.statut, 200);
  assert.equal(d.donnees.statut, 'attente');
  assert.equal(d.cookie, null, 'pas de session tant que la présidence n’a pas accepté');
  assert.equal((await connecterBureau(api, 'karim@exemple.fr')).statut, 403, 'en attente de validation');
  assert.equal((await connecterBureau(api, 'karim@exemple.fr', 'mauvais-mot-de-passe')).statut, 401);
  assert.equal((await connecterBureau(api, 'inconnu@exemple.fr')).statut, 401, 'même réponse si l’adresse est inconnue');

  // la présidence voit la demande (avec l'e-mail), le bureau ne la voit pas en détail
  const etat = (await api.appel('GET', 'espace/etat', { cookie: cookiePres })).donnees.etat;
  assert.equal(etat.equipe.demandes.length, 1);
  assert.equal(etat.equipe.demandes[0].email, 'karim@exemple.fr');
  assert.ok(!JSON.stringify(etat).includes('"hash"') && !JSON.stringify(etat).includes('"sel"'), 'jamais de mot de passe dans les réponses');

  assert.equal((await api.appel('POST', 'espace/compte-accepter', { corps: { id: 'karim' }, cookie: cookiePres })).statut, 200);
  const k = await connecterBureau(api, 'karim@exemple.fr');
  assert.equal(k.statut, 200);
  assert.equal(k.donnees.president, false);
  const vueKarim = (await api.appel('GET', 'espace/etat', { cookie: k.cookie })).donnees.etat;
  assert.deepEqual(vueKarim.equipe.demandes, [], 'seule la présidence voit les demandes');
  assert.ok(vueKarim.equipe.actifs.every(a => a.email === undefined), 'ni les e-mails');
  assert.ok(vueKarim.membres.some(m => m.id === 'karim' && m.role === 'bureau' && m.fonction === 'Membre du bureau'), 'tout nouveau membre est « Membre du bureau »');
  assert.equal(vueKarim.equipe.fonctions, undefined, 'les membres ne voient pas le catalogue des fonctions');

  // un membre du bureau n'est pas la présidence
  const l = await inscrireBureau(api, { prenom: 'Léa', email: 'lea@exemple.fr' });
  assert.equal(l.donnees.statut, 'attente');
  for (const op of ['compte-accepter', 'compte-refuser', 'compte-fonction', 'fonction-ajouter', 'fonction-renommer', 'fonction-supprimer', 'compte-retirer', 'presidence-passer']) {
    assert.equal((await api.appel('POST', `espace/${op}`, { corps: { id: 'lea', successeur: 'lea', motDePasse: 'un-mot-de-passe-solide' }, cookie: k.cookie })).statut, 403, `${op} : réservé à la présidence`);
  }
  assert.equal((await api.appel('POST', 'espace/compte-refuser', { corps: { id: 'lea' }, cookie: cookiePres })).statut, 200);
  assert.equal((await connecterBureau(api, 'lea@exemple.fr')).statut, 401, 'demande refusée : le compte n’existe plus');
});

test('bureau : le code du bureau seul n’ouvre plus rien ; les bénévoles n’ont pas la main sur les fêtes', async () => {
  const api = nouveau();
  assert.equal((await api.appel('POST', 'espace/connexion', { corps: { code: CODE_BUREAU } })).statut, 401);
  const pres = await presidente(api);
  const nadia = await entrer(api, 'ABCD-2345', 'nadia');
  const fiche = ficheType();
  for (const action of ['creer', 'modifier', 'supprimer']) {
    assert.equal((await api.appel('POST', `espace/evenement/${action}`, { corps: { id: 'belote', donnees: fiche }, cookie: nadia })).statut, 403, `un bénévole ne peut pas ${action}`);
    assert.equal((await api.appel('POST', `espace/evenement/${action}`, { corps: { id: 'belote', donnees: fiche } })).statut, 401, `un visiteur non plus (${action})`);
  }
  assert.equal((await api.appel('GET', 'espace/journal', { cookie: nadia })).statut, 403, 'le journal est réservé aux administrateurs');
  assert.equal((await api.appel('GET', 'espace/journal')).statut, 401);
  assert.equal((await api.appel('GET', 'espace/journal', { cookie: pres })).statut, 200);
});

const ficheType = (extra = {}) => ({
  titre: 'Soirée crêpes', categorie: 'Repas', type: 'Crêpes à volonté', date: '2027-02-20', debut: '19:00', fin: '23:00', lieu: 'Salle des fêtes',
  gratuit: false, prix: '6 €', prixDetail: 'par personne', tarifs: ['6 € par personne', ''], resume: 'Des crêpes sucrées et salées, du cidre.',
  pourQui: 'Toute la famille', acces: 'Plain-pied', deroule: [['19 h', 'Accueil'], ['', '']], benevoles: '', helloasso: null, statut: 'ouvert', illu: 'livre', ...extra,
});

test('fêtes : le bureau crée, modifie et supprime ; le site public suit', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  const publics = async () => (await api.appel('GET', 'evenements')).donnees;
  const depart = await publics();
  assert.equal(depart.evenements.length, 6, 'au départ : les fêtes du fichier de contenu');
  assert.equal(depart.bureau.length, 1);
  assert.deepEqual(depart.bureau[0], { prenom: 'Martine', fonction: 'Président(e)' }, 'le bureau public vient des comptes');

  const c = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: ficheType() }, cookie: pres });
  assert.equal(c.statut, 200);
  assert.equal(c.donnees.id, 'soiree-crepes');
  const cree = c.donnees.evenements.find(e => e.id === 'soiree-crepes');
  assert.equal(cree.heure, '19 h');
  assert.deepEqual(cree.tarifs, ['6 € par personne'], 'lignes vides ignorées');
  assert.equal(cree.benevoles, 'Un coup de main est le bienvenu.');
  assert.equal(cree.cta, 'Je réserve ma place');
  assert.equal((await publics()).evenements.length, 7, 'visible côté public');
  assert.ok((await publics()).evenements.map(e => e.date).every((d, i, l) => !i || l[i - 1] <= d), 'triées par date');

  // validations
  const mal = (extra, champ) => api.appel('POST', 'espace/evenement/creer', { corps: { donnees: ficheType(extra) }, cookie: pres }).then(r => { assert.equal(r.statut, 400, champ); assert.equal(r.donnees.champ, champ); });
  await mal({ titre: '' }, 'titre');
  await mal({ date: '2027-02-31' }, 'date');
  await mal({ fin: '18:00' }, 'fin');
  await mal({ prix: '' }, 'prix');
  await mal({ prix: 'dix euros' }, 'prix');
  await mal({ prix: '10 $' }, 'prix');
  await mal({ helloasso: 'https://autre-site.example/paiement' }, 'helloasso');
  await mal({ helloasso: 'http://www.helloasso.com/x' }, 'helloasso');
  await mal({ helloasso: 'https://helloasso.com.pirate.example/x' }, 'helloasso');
  await mal({ statut: 'bientot', ouverture: '2027-03-01' }, 'ouverture');

  const m = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'soiree-crepes', donnees: ficheType({ prix: '7 €', helloasso: 'https://www.helloasso.com/associations/comite/evenements/crepes', statut: 'bientot', ouverture: '2027-01-15' }) }, cookie: pres });
  assert.equal(m.statut, 200);
  const modif = m.donnees.evenements.find(e => e.id === 'soiree-crepes');
  assert.equal(modif.prix, '7 €');
  // Toujours en euros : le nombre suffit, la virgule ou le point aussi
  for (const [saisi, attendu] of [['12', '12 €'], ['7,5', '7,50 €'], ['8.25', '8,25 €'], [' 15 € ', '15 €']]) {
    const r = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'soiree-crepes', donnees: ficheType({ prix: saisi }) }, cookie: pres });
    assert.equal(r.donnees.evenements.find(e => e.id === 'soiree-crepes').prix, attendu, saisi);
  }
  assert.equal(modif.helloasso, 'https://www.helloasso.com/associations/comite/evenements/crepes');
  assert.equal(modif.id, 'soiree-crepes', 'l’identifiant ne change pas');

  // Payant « Ouvert » sans lien : passe d'office en « Bientôt » ; avec lien ou gratuit, reste « Ouvert »
  const sans = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'soiree-crepes', donnees: ficheType({ statut: 'ouvert', helloasso: null }) }, cookie: pres });
  assert.equal(sans.donnees.evenements.find(e => e.id === 'soiree-crepes').statut, 'bientot');
  const grat = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'soiree-crepes', donnees: ficheType({ statut: 'ouvert', gratuit: true, helloasso: null }) }, cookie: pres });
  assert.equal(grat.donnees.evenements.find(e => e.id === 'soiree-crepes').statut, 'ouvert');
  assert.equal((await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'inconnue', donnees: ficheType() }, cookie: pres })).statut, 404);

  // un planning rattaché à la fête : la suppression demande confirmation
  await api.appel('POST', 'espace/manifestation', { corps: { fete: 'soiree-crepes', modele: 'vide', etapes: [{ titre: 'Cuisine', date: '2027-02-20', acces: 'tous', places: 4 }] }, cookie: pres });
  const refus = await api.appel('POST', 'espace/evenement/supprimer', { corps: { id: 'soiree-crepes' }, cookie: pres });
  assert.equal(refus.statut, 409);
  assert.equal(refus.donnees.erreur, 'planning');
  const sup = await api.appel('POST', 'espace/evenement/supprimer', { corps: { id: 'soiree-crepes', avecPlanning: true }, cookie: pres });
  assert.equal(sup.statut, 200);
  assert.equal((await publics()).evenements.length, 6);
  assert.equal((await api.appel('GET', 'espace/etat', { cookie: pres })).donnees.etat.orga['soiree-crepes'], undefined, 'le planning part avec la fête');

  // on peut supprimer une fête du fichier de départ
  assert.equal((await api.appel('POST', 'espace/evenement/supprimer', { corps: { id: 'ranconte' }, cookie: pres })).statut, 200);
  assert.ok(!(await publics()).evenements.some(e => e.id === 'ranconte'));
});

test('fêtes : titre et description de la page écrits à la main, nouvelle adresse avec redirection de l’ancienne', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  const page = chemin => api.appel('GET', `app?_page=${encodeURIComponent(chemin)}`);
  // Une faute dans le nom à la création : l'adresse la garde
  const fiche = (extra = {}) => ficheType({ titre: 'La Petit Vadrouille', categorie: 'Randonnée', date: '2026-11-01', debut: '09:00', fin: '12:00', gratuit: true, ...extra });
  const c = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fiche() }, cookie: pres });
  assert.equal(c.donnees.id, 'la-petit-vadrouille');
  await api.appel('POST', 'espace/manifestation', { corps: { fete: 'la-petit-vadrouille', modele: 'vide', etapes: [{ titre: 'Balisage', date: '2026-11-01', acces: 'tous', places: 3 }] }, cookie: pres });
  const f = new FormData();
  Object.entries({ lot: 'lot-vadrouille-1', n: '1', sur: '1', nom: 'Paul', email: 'paul@exemple.fr', fete: 'la-petit-vadrouille-2026', site: '' }).forEach(([k, v]) => f.append(k, v));
  f.append('fichier', new Blob([JPEG], { type: 'image/jpeg' }), 'p.jpg');
  assert.equal((await api.appel('POST', 'photos', { formData: f })).statut, 200);

  // Sans titre ni description écrits : calculés depuis la fiche
  const auto = await page('evenement/la-petit-vadrouille');
  assert.match(auto.donnees, /<title>La Petit Vadrouille, 1er novembre 2026 – /);
  assert.match(auto.donnees, /<meta name="description" content="Randonnée le /);

  // Validations
  const mal = (extra, champ) => api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'la-petit-vadrouille', donnees: fiche(extra) }, cookie: pres }).then(r => { assert.equal(r.statut, 400, champ); assert.equal(r.donnees.champ, champ); });
  await mal({ seoTitre: 'x'.repeat(71) }, 'seoTitre');
  await mal({ seoDescription: 'x'.repeat(161) }, 'seoDescription');
  await mal({ adresse: 'vagabond' }, 'adresse');
  await mal({ adresse: 'ab' }, 'adresse');

  const titre = 'La Petite Vadrouille : randonnée à Soulaines';
  const description = 'Deux boucles balisées de 5 et 12 km au départ de la salle des fêtes, ravitaillement à mi-parcours. Gratuit, ouvert à tous.';
  const m = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'la-petit-vadrouille', donnees: fiche({ titre: 'La Petite Vadrouille', adresse: 'La Petite Vadrouille', seoTitre: ` ${titre} `, seoDescription: description }) }, cookie: pres });
  assert.equal(m.statut, 200);
  assert.equal(m.donnees.id, 'la-petite-vadrouille');
  const e = m.donnees.evenements.find(x => x.id === 'la-petite-vadrouille');
  assert.deepEqual(e.anciennes, ['la-petit-vadrouille']);
  assert.equal(e.seoTitre, titre);
  assert.ok(!m.donnees.evenements.some(x => x.id === 'la-petit-vadrouille'));

  // La page : le titre tel quel (sans le nom du comité), la description écrite
  const p = await page('evenement/la-petite-vadrouille');
  assert.equal(p.statut, 200);
  assert.ok(p.donnees.includes(`<title>${titre}</title>`));
  assert.ok(p.donnees.includes(`<meta name="description" content="${description}">`));
  assert.ok(p.donnees.includes(`<meta property="og:title" content="${titre}">`));

  // L'ancienne adresse et l'ancien album redirigent pour de bon
  const r1 = await page('evenement/la-petit-vadrouille');
  assert.equal(r1.statut, 308);
  assert.equal(r1.entetes.get('location'), '/evenement/la-petite-vadrouille');
  // Comme sur Vercel, qui ajoute « id » à la réécriture : il ne suit pas la redirection, les autres paramètres si
  const r3 = await api.appel('GET', 'app?_page=evenement/la-petit-vadrouille&id=la-petit-vadrouille&utm_source=affiche');
  assert.equal(r3.entetes.get('location'), '/evenement/la-petite-vadrouille?utm_source=affiche');
  const r2 = await page('album/la-petit-vadrouille-2026');
  assert.equal(r2.statut, 308);
  assert.equal(r2.entetes.get('location'), '/album/la-petite-vadrouille-2026');
  assert.equal((await page('evenement/inconnue')).statut, 404);

  // Le planning et les photos envoyées suivent la nouvelle adresse
  const etat = (await api.appel('GET', 'espace/etat', { cookie: pres })).donnees.etat;
  assert.equal(etat.orga['la-petit-vadrouille'], undefined);
  assert.equal(etat.orga['la-petite-vadrouille'].length, 1);
  const boite = JSON.parse(fs.readFileSync(path.join(api.dossier, 'espace', 'boite.json'), 'utf8'));
  assert.equal(boite.photos.find(l => l.id === 'lot-vadrouille-1').fete, 'la-petite-vadrouille-2026');

  // L'ancienne adresse reste réservée : une nouvelle fête du même nom ne la reprend pas
  const c2 = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fiche({ date: '2027-11-01' }) }, cookie: pres });
  assert.equal(c2.donnees.id, 'la-petit-vadrouille-2');

  // Sans précision, titre et description gardés ; vides, retour au calcul automatique
  const garde = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'la-petite-vadrouille', donnees: fiche({ titre: 'La Petite Vadrouille' }) }, cookie: pres });
  assert.equal(garde.donnees.evenements.find(x => x.id === 'la-petite-vadrouille').seoDescription, description);
  const vide = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'la-petite-vadrouille', donnees: fiche({ titre: 'La Petite Vadrouille', adresse: 'la-petite-vadrouille', seoTitre: '', seoDescription: '' }) }, cookie: pres });
  const v = vide.donnees.evenements.find(x => x.id === 'la-petite-vadrouille');
  assert.equal(v.seoTitre, undefined);
  assert.equal(v.seoDescription, undefined);
  assert.deepEqual(v.anciennes, ['la-petit-vadrouille'], 'la redirection reste');
  assert.match((await page('evenement/la-petite-vadrouille')).donnees, /<title>La Petite Vadrouille, 1er novembre 2026 – /);
});

const fichePrivee = (extra = {}) => ({
  visibilite: 'benevoles', titre: 'Réunion de préparation', categorie: '', date: '2027-02-10', debut: '18:30', fin: '20:00', lieu: 'Mairie',
  resume: 'On prépare la soirée crêpes.', deroule: [['18 h 30', 'Tour de table'], ['19 h', 'Répartition des stands']], benevoles: 'Le bureau et les responsables de stand',
  lien: 'https://visio.exemple.fr/salle-42', ...extra,
});

test('événements privés : même modèle que les fêtes, visibles selon la visibilité choisie, jamais du public', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  const nadia = await entrer(api, 'ABCD-2345', 'nadia');
  const publics = async () => (await api.appel('GET', 'evenements')).donnees.evenements;
  const avant = (await publics()).length;

  // Création : pas de tarif ni de « pour qui » à fournir ; la catégorie est libre (facultative)
  const c = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fichePrivee() }, cookie: pres });
  assert.equal(c.statut, 200);
  const cree = c.donnees.prives.find(e => e.id === 'reunion-de-preparation');
  assert.equal(cree.visibilite, 'benevoles');
  assert.equal(cree.categorie, 'Événement', 'catégorie par défaut');
  assert.equal(cree.heure, '18 h 30');
  assert.equal(cree.lien, 'https://visio.exemple.fr/salle-42');
  assert.equal(cree.tarifs, undefined, 'un événement privé n’a pas de tarif');
  assert.equal(c.donnees.evenements.length, avant, 'la réponse « evenements » ne contient que les fêtes publiques');

  const b = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fichePrivee({ visibilite: 'bureau', titre: 'Point trésorerie' }) }, cookie: pres });
  assert.equal(b.statut, 200);

  // Le public ne voit jamais un événement privé
  assert.equal((await publics()).length, avant);
  assert.ok(!JSON.stringify((await api.appel('GET', 'evenements')).donnees).includes('Réunion de préparation'));
  // Un visiteur sans session n'a pas accès à l'état
  assert.equal((await api.appel('GET', 'espace/etat')).statut, 401);
  // Un bénévole voit « bureau et bénévoles », pas « bureau seulement » ; le bureau voit tout
  const sansAG = l => l.filter(e => e.id !== 'assemblee-generale');   // l'assemblée de départ (association) est aussi dans la liste
  const vuNadia = sansAG((await api.appel('GET', 'espace/etat', { cookie: nadia })).donnees.etat.prives).map(e => e.id);
  assert.deepEqual(vuNadia, ['reunion-de-preparation']);
  const vuBureau = sansAG((await api.appel('GET', 'espace/etat', { cookie: pres })).donnees.etat.prives).map(e => e.id).sort();
  assert.deepEqual(vuBureau, ['point-tresorerie', 'reunion-de-preparation']);

  // Validations propres au privé
  const mal = (extra, champ) => api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fichePrivee(extra) }, cookie: pres }).then(r => { assert.equal(r.statut, 400, champ); assert.equal(r.donnees.champ, champ); });
  await mal({ lien: 'http://pas-securise.example/x' }, 'lien');
  await mal({ lien: 'javascript:alert(1)' }, 'lien');
  await mal({ visibilite: 'tout-le-monde' }, 'visibilite');
  await mal({ resume: '' }, 'resume');
  await mal({ resume: '<p> </p><br>' }, 'resume');

  // Description : aucune limite de longueur, mise en forme gardée, le reste retiré
  const longue = `<p>${'Un long paragraphe. '.repeat(500)}</p><h2>Programme</h2><ul><li><b>Accueil</b></li><li>Bilan</li></ul>`;
  const rl = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fichePrivee({ titre: 'Assemblée longue', resume: longue }) }, cookie: pres });
  assert.equal(rl.statut, 200);
  const fl = rl.donnees.prives.find(e => e.titre === 'Assemblée longue');
  assert.ok(fl.resume.length > 9000 && fl.resume.includes('<h2>Programme</h2>') && fl.resume.includes('<li><strong>Accueil</strong></li>'));
  const rs = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fichePrivee({ titre: 'Assemblée piégée', resume: '<p onclick="x()">Bonjour <script>alert(1)</script><a href="javascript:alert(1)">piège</a> <a href="https://exemple.fr/a?b=1&c=2" onmouseover="y()">ok</a><img src=x onerror=z()></p>' }) }, cookie: pres });
  assert.equal(rs.statut, 200);
  const fs2 = rs.donnees.prives.find(e => e.titre === 'Assemblée piégée').resume;
  assert.equal(fs2, '<p>Bonjour piège <a href="https://exemple.fr/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">ok</a></p>');
  // Ancien texte brut : devient des paragraphes
  const rb = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fichePrivee({ titre: 'Assemblée brute', resume: 'Ligne un\nLigne deux\n\nPartie 2 <3' }) }, cookie: pres });
  assert.equal(rb.donnees.prives.find(e => e.titre === 'Assemblée brute').resume, '<p>Ligne un<br>Ligne deux</p><p>Partie 2 &lt;3</p>');
  for (const t of ['Assemblée longue', 'Assemblée piégée', 'Assemblée brute']) assert.equal((await api.appel('POST', 'espace/evenement/supprimer', { corps: { id: rb.donnees.prives.find(e => e.titre === t).id }, cookie: pres })).statut, 200);
  await mal({ fin: '17:00' }, 'fin');

  // Un bénévole ne peut rien modifier
  assert.equal((await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'reunion-de-preparation', donnees: fichePrivee() }, cookie: nadia })).statut, 403);

  // Modifier sans préciser la visibilité la conserve ; la rendre publique exige les champs d'une fête
  const m = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'reunion-de-preparation', donnees: fichePrivee({ visibilite: undefined, lieu: 'Foyer rural' }) }, cookie: pres });
  assert.equal(m.statut, 200);
  assert.equal(m.donnees.prives.find(e => e.id === 'reunion-de-preparation').visibilite, 'benevoles');
  const sansTarif = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'reunion-de-preparation', donnees: fichePrivee({ visibilite: 'public' }) }, cookie: pres });
  assert.equal(sansTarif.statut, 400);
  assert.equal(sansTarif.donnees.champ, 'pourQui');
  const publie = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'reunion-de-preparation', donnees: fichePrivee({ visibilite: 'public', pourQui: 'Tout public', acces: 'Plain-pied', gratuit: true, tarifs: [], statut: 'ouvert', lien: undefined }) }, cookie: pres });
  assert.equal(publie.statut, 200);
  assert.equal((await publics()).length, avant + 1, 'devenu public : sur le site');
  assert.equal(sansAG((await api.appel('GET', 'espace/etat', { cookie: nadia })).donnees.etat.prives).length, 0);

  // Suppression
  assert.equal((await api.appel('POST', 'espace/evenement/supprimer', { corps: { id: 'point-tresorerie' }, cookie: pres })).statut, 200);
  const fin = await api.appel('GET', 'espace/etat', { cookie: pres });
  assert.equal(sansAG(fin.donnees.etat.prives).length, 0);
});

test('événements « association » : sur le site dans la rubrique L’association seulement (ni agenda, ni lien, ni réservation)', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  const nadia = await entrer(api, 'ABCD-2345', 'nadia');
  const lire = async () => (await api.appel('GET', 'evenements')).donnees;
  const avant = await lire();
  assert.deepEqual(avant.association, []);
  // Au départ (aucune fiche enregistrée), l'assemblée générale de site.json devient un événement de la rubrique
  const depart = assembleeDepart({ assemblee: { date: '2027-11-05', heure: '18 h 30', lieu: 'salle Cortequisse' } });
  assert.deepEqual(depart.map(e => [e.id, e.visibilite, e.debut, e.heure, e.lieu]), [['assemblee-generale', 'association', '18:30', '18 h 30', 'salle Cortequisse']]);
  assert.deepEqual(assembleeDepart({ assemblee: null }), []);

  const c = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fichePrivee({ visibilite: 'association', titre: 'Pot des bénévoles', date: '2027-06-20', debut: '19:00', fin: '21:00', lieu: 'Salle Cortequisse', lien: 'https://visio.exemple.fr/x' }) }, cookie: pres });
  assert.equal(c.statut, 200);
  const cree = c.donnees.prives.find(e => e.id === 'pot-des-benevoles');
  assert.equal(cree.visibilite, 'association');
  assert.equal(cree.lien, null, 'pas de lien sur une page publique');
  assert.deepEqual(c.donnees.association.map(e => e.id), ['pot-des-benevoles'], 'une seule fiche « association »');

  // Public : dans la rubrique, avec seulement date, titre, heure et lieu ; jamais dans l'agenda des fêtes
  const apres = await lire();
  assert.equal(apres.evenements.length, avant.evenements.length);
  const pub = apres.association.find(e => e.id === 'pot-des-benevoles');
  assert.deepEqual(Object.keys(pub).sort(), ['date', 'debut', 'fin', 'heure', 'id', 'lieu', 'titre']);
  assert.ok(!JSON.stringify(apres).includes('On prépare la soirée'), 'la description reste interne');
  // Les bénévoles le voient dans l'espace
  assert.ok((await api.appel('GET', 'espace/etat', { cookie: nadia })).donnees.etat.prives.some(e => e.id === 'pot-des-benevoles'));

  // Le bureau peut le supprimer : il quitte la rubrique
  assert.equal((await api.appel('POST', 'espace/evenement/supprimer', { corps: { id: 'pot-des-benevoles' }, cookie: pres })).statut, 200);
  assert.deepEqual((await lire()).association, []);
});

test('illustration d’une fête : envoi par le bureau, lecture publique, nettoyage', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  const nadia = await entrer(api, 'ABCD-2345', 'nadia');
  const envoyer = (cookie, octets = JPEG) => { const fd = new FormData(); fd.append('fichier', new Blob([octets], { type: 'image/jpeg' }), 'x.jpg'); return api.appel('POST', 'espace/evenement-image', { formData: fd, cookie }); };
  assert.equal((await envoyer(nadia)).statut, 403, 'un bénévole ne peut pas envoyer');
  assert.equal((await envoyer(undefined)).statut, 401);
  assert.equal((await envoyer(pres, Buffer.from('pas une image du tout, juste du texte assez long pour passer la taille minimale de cent octets ......'))).statut, 400);
  const up = await envoyer(pres);
  assert.equal(up.statut, 200);
  const { image } = up.donnees;
  const lu = await api.appel('GET', `evenement-image/${image}`);
  assert.equal(lu.statut, 200, 'lisible sans connexion : c’est l’affiche d’une fête publique');
  assert.equal(lu.entetes.get('content-type'), 'image/jpeg');
  assert.equal((await api.appel('GET', 'evenement-image/inconnu-12345')).statut, 404);

  const c = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: ficheType({ image }) }, cookie: pres });
  assert.equal(c.statut, 200);
  assert.equal(c.donnees.evenements.find(e => e.id === 'soiree-crepes').image, image);
  assert.equal((await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: ficheType({ titre: 'Autre', image: '../../x' }) }, cookie: pres })).donnees.champ, 'image');
  // une modification sans précision garde l'image ; « null » la retire et efface le fichier
  const garde = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'soiree-crepes', donnees: ficheType() }, cookie: pres });
  assert.equal(garde.donnees.evenements.find(e => e.id === 'soiree-crepes').image, image);
  const retire = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'soiree-crepes', donnees: ficheType({ image: null }) }, cookie: pres });
  assert.equal(retire.donnees.evenements.find(e => e.id === 'soiree-crepes').image, undefined);
  assert.equal((await api.appel('GET', `evenement-image/${image}`)).statut, 404, 'fichier effacé');
});

test('fêtes publiques : la catégorie et la ligne de description deviennent facultatives', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  const r = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: ficheType({ categorie: '', type: '' }) }, cookie: pres });
  assert.equal(r.statut, 200);
  const e = r.donnees.evenements.find(x => x.id === 'soiree-crepes');
  assert.equal(e.categorie, 'Événement');
  assert.equal(e.type, 'Événement');
  assert.equal(e.visibilite, undefined, 'une fête publique ne porte pas de visibilité : le fichier reste compatible');
});

test('journal : qui a fait quoi, avec la date, sans données sensibles', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  await inscrireBureau(api, { prenom: 'Karim', email: 'karim@exemple.fr', fonction: 'Trésorier' });
  await api.appel('POST', 'espace/compte-accepter', { corps: { id: 'karim' }, cookie: pres });
  const karim = (await connecterBureau(api, 'karim@exemple.fr')).cookie;
  api.horloge.t += 60 * 1000;
  await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: ficheType() }, cookie: karim });
  api.horloge.t += 60 * 1000;
  await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'soiree-crepes', donnees: ficheType({ lieu: 'Foyer rural' }) }, cookie: pres });
  const nadia = await entrer(api, 'ABCD-2345', 'nadia');
  const libre = (await api.appel('GET', 'espace/etat', { cookie: nadia })).donnees.etat.orga.belote.find(s => s.acces === 'tous');
  await api.appel('POST', 'espace/inscrire', { corps: { etape: libre.id, oui: true }, cookie: nadia });
  await connecterBureau(api, 'karim@exemple.fr', 'mauvais-mot-de-passe');

  const j = (await api.appel('GET', 'espace/journal', { cookie: pres })).donnees;
  assert.equal(j.mois, '2026-11');
  const actions = j.entrees.map(e => `${e.qui.prenom}:${e.action}`);
  for (const attendu of ['Martine:bureau.premiere-presidence', 'Martine:bureau.accepter', 'Karim:connexion', 'Karim:evenement.creer', 'Martine:evenement.modifier', 'Nadia:inscription.ajout', 'Karim:connexion.echec']) {
    assert.ok(actions.includes(attendu), `journalisé : ${attendu} (reçu : ${actions.join(', ')})`);
  }
  const creation = j.entrees.find(e => e.action === 'evenement.creer');
  assert.equal(creation.qui.fonction, 'Membre du bureau');
  assert.equal(creation.cible.nom, 'Soirée crêpes');
  assert.match(creation.t, /^2026-11-23T10:01:00/, 'horodatage fourni par le serveur');
  const modification = j.entrees.find(e => e.action === 'evenement.modifier');
  assert.match(modification.detail, /lieu/, 'on sait quels champs ont changé');
  assert.ok(j.entrees[0].t >= j.entrees[j.entrees.length - 1].t, 'du plus récent au plus ancien');
  const brut = JSON.stringify(j);
  assert.ok(!/karim@exemple|martine@exemple|"hash"|"sel"|mot-de-passe/.test(brut), 'ni e-mail ni mot de passe dans le journal');

  assert.equal((await api.appel('GET', 'espace/journal?mois=2026-10', { cookie: pres })).donnees.entrees.length, 0);
  assert.equal((await api.appel('GET', 'espace/journal?mois=n-importe-quoi', { cookie: pres })).statut, 400);
  // le mois suivant a son propre fichier
  api.horloge.t += 40 * 24 * 3600 * 1000;
  const presBis = (await connecterBureau(api, 'martine@exemple.fr')).cookie;   // la session précédente a expiré
  await api.appel('POST', 'espace/fonction-ajouter', { corps: { nom: 'Trésorier adjoint' }, cookie: presBis });
  await api.appel('POST', 'espace/compte-fonction', { corps: { id: 'karim', fonction: 'Trésorier adjoint' }, cookie: presBis });
  const suivant = (await api.appel('GET', 'espace/journal', { cookie: presBis })).donnees;
  assert.equal(suivant.mois, '2027-01');
  assert.ok(suivant.entrees.some(e => e.action === 'bureau.fonction'));
  assert.equal(suivant.precedent, '2026-12');
});

test('présidence : passation en un geste, l’ancien perd la main aussitôt', async () => {
  for (const apres of ['bureau', 'benevole', 'aucun']) {
    const api = nouveau();
    const ancien = await presidente(api);
    await inscrireBureau(api, { prenom: 'Paul', email: 'paul@exemple.fr', fonction: 'Secrétaire' });
    await inscrireBureau(api, { prenom: 'Zoé', email: 'zoe@exemple.fr', fonction: 'Trésorière' });
    await api.appel('POST', 'espace/compte-accepter', { corps: { id: 'zoe' }, cookie: ancien });

    const passer = corps => api.appel('POST', 'espace/presidence-passer', { corps, cookie: ancien });
    assert.equal((await passer({ successeur: 'paul', motDePasse: 'mauvais' })).statut, 403, 'mot de passe de confirmation exigé');
    assert.equal((await passer({ successeur: 'martine', motDePasse: 'un-mot-de-passe-solide' })).statut, 400, 'pas à soi-même');
    assert.equal((await passer({ successeur: 'inconnu', motDePasse: 'un-mot-de-passe-solide' })).statut, 400);
    assert.equal((await api.appel('POST', 'espace/compte-retirer', { corps: { id: 'martine' }, cookie: ancien })).statut, 403, 'la présidence ne se retire pas sans passation');

    // Paul n'a pas encore été accepté : la passation l'accepte au passage
    await api.appel('POST', 'espace/fonction-ajouter', { corps: { nom: 'Ancienne présidente' }, cookie: ancien });
    const r = await passer({ successeur: 'paul', apres, fonctionAncien: 'Ancienne présidente', motDePasse: 'un-mot-de-passe-solide' });
    assert.equal(r.statut, 200, apres);

    const paul = await connecterBureau(api, 'paul@exemple.fr');
    assert.equal(paul.statut, 200);
    assert.equal(paul.donnees.president, true);
    const etat = (await api.appel('GET', 'espace/etat', { cookie: paul.cookie })).donnees.etat;
    assert.equal(etat.membres.find(m => m.id === 'paul').fonction, 'Président(e)');
    assert.equal(etat.equipe.actifs.filter(a => a.president).length, 1, 'une seule présidence');
    assert.deepEqual(etat.equipe.actifs[0].prenom, 'Paul', 'la présidence en tête');

    // l'ancienne présidente : plus aucun pouvoir de présidence, et selon le choix, plus d'accès du tout
    const encore = await api.appel('POST', 'espace/compte-refuser', { corps: { id: 'zoe' }, cookie: ancien });
    if (apres === 'bureau') {
      assert.equal(encore.statut, 403, 'reste au bureau mais n’est plus la présidence');
      assert.equal((await api.appel('GET', 'espace/etat', { cookie: ancien })).donnees.etat.equipe.president, false);
      assert.equal(etat.membres.find(m => m.id === 'martine').fonction, 'Ancienne présidente');
    } else {
      assert.equal(encore.statut, 401, 'son compte n’existe plus : sa session s’arrête tout de suite');
      assert.equal((await connecterBureau(api, 'martine@exemple.fr')).statut, 401);
      const m = etat.membres.find(x => x.id === 'martine');
      if (apres === 'benevole') assert.deepEqual(m, { id: 'martine', prenom: 'Martine', role: 'benevole' }, 'redevient bénévole, historique conservé');
      else assert.equal(m, undefined, 'a quitté l’espace');
      assert.ok(!JSON.stringify(etat).includes('martine@exemple.fr'), 'plus d’e-mail conservé');
    }

    // la nouvelle présidence gère l'équipe
    assert.equal((await api.appel('POST', 'espace/compte-retirer', { corps: { id: 'zoe', devient: 'benevole' }, cookie: paul.cookie })).statut, 200);
    const journal = (await api.appel('GET', 'espace/journal', { cookie: paul.cookie })).donnees.entrees;
    const passation = journal.find(e => e.action === 'presidence.passer');
    assert.equal(passation.qui.prenom, 'Martine');
    assert.equal(passation.cible.nom, 'Paul');
  }
});

test('présidence : mot de passe, accès de secours, jamais de poste vacant par accident', async () => {
  const api = nouveau({ CODE_SECOURS: 'SECOURS-1234' });
  const pres = await presidente(api);
  await inscrireBureau(api, { prenom: 'Paul', email: 'paul@exemple.fr' });
  await api.appel('POST', 'espace/compte-accepter', { corps: { id: 'paul' }, cookie: pres });
  const paul = (await connecterBureau(api, 'paul@exemple.fr')).cookie;

  // changement de mot de passe : les autres appareils sont déconnectés
  const autreAppareil = (await connecterBureau(api, 'paul@exemple.fr')).cookie;
  assert.equal((await api.appel('POST', 'bureau/mot-de-passe', { corps: { actuel: 'faux', nouveau: 'nouveau-mot-de-passe-1' }, cookie: paul })).statut, 403);
  assert.equal((await api.appel('POST', 'bureau/mot-de-passe', { corps: { actuel: 'un-mot-de-passe-solide', nouveau: 'court' }, cookie: paul })).statut, 400);
  const ch = await api.appel('POST', 'bureau/mot-de-passe', { corps: { actuel: 'un-mot-de-passe-solide', nouveau: 'nouveau-mot-de-passe-1' }, cookie: paul });
  assert.equal(ch.statut, 200);
  assert.equal((await api.appel('GET', 'espace/etat', { cookie: autreAppareil })).statut, 401, 'l’ancienne session ne marche plus');
  assert.equal((await api.appel('GET', 'espace/etat', { cookie: ch.cookie })).statut, 200, 'celle-ci continue');
  assert.equal((await connecterBureau(api, 'paul@exemple.fr', 'un-mot-de-passe-solide')).statut, 401);
  assert.equal((await connecterBureau(api, 'paul@exemple.fr', 'nouveau-mot-de-passe-1')).statut, 200);

  // la présidence réinitialise le mot de passe de quelqu'un
  assert.equal((await api.appel('POST', 'espace/compte-mdp', { corps: { id: 'paul', motDePasse: 'court' }, cookie: pres })).statut, 400);
  assert.equal((await api.appel('POST', 'espace/compte-mdp', { corps: { id: 'paul', motDePasse: 'provisoire-12345' }, cookie: pres })).statut, 200);
  assert.equal((await connecterBureau(api, 'paul@exemple.fr', 'provisoire-12345')).statut, 200);
  const paulBis = (await connecterBureau(api, 'paul@exemple.fr', 'provisoire-12345')).cookie;
  assert.equal((await api.appel('POST', 'espace/compte-mdp', { corps: { id: 'martine', motDePasse: 'provisoire-12345' }, cookie: paulBis })).statut, 403, 'seule la présidence');
  // un navigateur ne peut pas imposer son propre haché
  assert.equal((await api.appel('POST', 'espace/compte-mdp', { corps: { id: 'paul', mdp: { sel: 'aa', hash: 'bb' } }, cookie: pres })).statut, 400);

  // accès de secours : code détenu par la personne qui gère l'hébergement
  const secours = corps => api.appel('POST', 'bureau/secours', { corps, ip: '10.5.5.5' });
  assert.equal((await secours({ code: 'FAUX', email: 'paul@exemple.fr', president: true })).statut, 401);
  assert.equal((await secours({ code: 'SECOURS-1234', email: 'inconnu@exemple.fr', president: true })).statut, 404);
  assert.equal((await secours({ code: 'SECOURS-1234', email: 'paul@exemple.fr' })).statut, 400, 'rien à faire');
  assert.equal((await secours({ code: 'SECOURS-1234', email: 'paul@exemple.fr', president: true, motDePasse: 'apres-secours-123' })).statut, 200);
  const paul2 = await connecterBureau(api, 'paul@exemple.fr', 'apres-secours-123');
  assert.equal(paul2.donnees.president, true);
  const etat = (await api.appel('GET', 'espace/etat', { cookie: paul2.cookie })).donnees.etat;
  assert.equal(etat.equipe.actifs.filter(a => a.president).length, 1);
  assert.equal((await api.appel('GET', 'espace/etat', { cookie: pres })).donnees.etat.equipe.president, false, 'l’ancienne présidence n’a plus ce rôle');
  const j = (await api.appel('GET', 'espace/journal', { cookie: paul2.cookie })).donnees.entrees;
  assert.ok(j.some(e => e.action === 'bureau.secours' && e.qui.role === 'secours'), 'le secours est journalisé');
  assert.equal((await nouveau().appel('POST', 'bureau/secours', { corps: { code: 'SECOURS-1234', email: 'x@y.fr', president: true } })).statut, 503, 'sans CODE_SECOURS : fermé');
});

test('bureau : connexion freinée après plusieurs échecs, pas d’inscription sans configuration', async () => {
  const api = nouveau();
  await presidente(api);
  for (let i = 0; i < 8; i++) assert.equal((await connecterBureau(api, 'martine@exemple.fr', `faux-mot-de-passe-${i}`, '9.1.1.1')).statut, 401);
  assert.equal((await connecterBureau(api, 'martine@exemple.fr', 'un-mot-de-passe-solide', '9.1.1.1')).statut, 429, 'même le bon mot de passe est refusé pendant le blocage');
  // cibler une adresse e-mail depuis plusieurs adresses IP : freiné aussi
  const autre = nouveau();
  await presidente(autre);
  let dernier;
  for (let i = 0; i < 11; i++) dernier = await connecterBureau(autre, 'martine@exemple.fr', `faux-${i}-mot-de-passe`, `9.2.2.${i}`);
  assert.equal(dernier.statut, 429);
  const sans = nouveau({ CODE_BUREAU: '' });
  assert.equal((await inscrireBureau(sans, { prenom: 'Martine', email: 'm@exemple.fr' })).statut, 503);
  assert.equal((await inscrireBureau(api, { prenom: 'Robot', email: 'robot@exemple.fr' }).then(r => r.statut)), 200);
  const piege = await api.appel('POST', 'bureau/inscription', { corps: { prenom: 'Spam', email: 'spam@exemple.fr', motDePasse: 'un-mot-de-passe-solide', code: CODE_BUREAU, site: 'http://spam' } });
  assert.equal(piege.statut, 200);
  assert.equal((await connecterBureau(api, 'spam@exemple.fr')).statut, 401, 'le robot n’a pas de compte');
});

test('logs du serveur : une ligne par requête, sans donnée personnelle ; formulaires publics au journal', async () => {
  const lignes = [];
  const origine = { log: console.log, warn: console.warn, error: console.error };
  console.log = console.warn = console.error = (...a) => lignes.push(a.join(' '));
  try {
    const api = nouveau({ LOGS_HTTP: '1' });
    const pres = await presidente(api);
    await api.appel('POST', 'lettre', { corps: { email: 'visiteur@exemple.fr' } });
    await api.appel('POST', 'contact', { corps: { nom: 'Léa Secrète', joindre: 'lea@exemple.fr', sujet: 'info', message: 'Bonjour' } });
    await connecterBureau(api, 'martine@exemple.fr', 'mauvais-mot-de-passe-1');
    const j = (await api.appel('GET', 'espace/journal', { cookie: pres })).donnees.entrees.map(e => `${e.qui.prenom}:${e.action}`);
    assert.ok(j.includes('Visiteur:lettre.abonnement') && j.includes('Visiteur:contact.recu'), `formulaires publics journalisés (${j})`);
    const api2 = lignes.filter(l => l.startsWith('{')).map(l => JSON.parse(l));
    assert.ok(api2.length >= 5 && api2.every(l => l.msg === 'api' && typeof l.ms === 'number' && l.chemin), 'une ligne JSON par requête');
    const echec = api2.find(l => l.chemin === 'bureau/connexion');
    assert.equal(echec.statut, 401);
    assert.equal(echec.erreur, 'identifiants');
    assert.ok(api2.some(l => l.chemin === 'espace/journal' && l.role === 'bureau' && l.membre === 'martine'), 'le rôle et l’identifiant de la personne connectée');
    const brut = lignes.join('\n');
    assert.ok(!/visiteur@exemple|lea@exemple|martine@exemple|Secrète|mot-de-passe|un-mot-de-passe-solide|cdf_session/.test(brut), 'ni e-mail, ni nom saisi, ni mot de passe, ni cookie dans les logs');
  } finally { Object.assign(console, origine); }
});

test('fonctions du bureau : catalogue géré par la présidence, attribué aux membres', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  await inscrireBureau(api, { prenom: 'Karim', email: 'karim@exemple.fr' });
  await api.appel('POST', 'espace/compte-accepter', { corps: { id: 'karim' }, cookie: pres });
  const karim = (await connecterBureau(api, 'karim@exemple.fr')).cookie;
  const appel = (op, corps, cookie = pres) => api.appel('POST', `espace/${op}`, { corps, cookie });
  const etat = async () => (await api.appel('GET', 'espace/etat', { cookie: pres })).donnees.etat;
  const fonctionDe = async id => (await etat()).equipe.actifs.find(a => a.id === id).fonction;

  assert.equal(await fonctionDe('martine'), 'Président(e)');
  assert.equal(await fonctionDe('karim'), 'Membre du bureau');
  assert.ok((await etat()).equipe.fonctions.length > 0, 'des fonctions sont proposées au départ');

  assert.equal((await appel('compte-fonction', { id: 'karim', fonction: 'Vice-président(e)' })).statut, 200);
  assert.equal(await fonctionDe('karim'), 'Vice-président(e)');
  assert.equal((await appel('compte-fonction', { id: 'karim', fonction: 'Chef de la buvette' })).statut, 400, 'hors catalogue');
  assert.equal((await appel('compte-fonction', { id: 'martine', fonction: 'Secrétaire' })).statut, 403, 'la présidence ne change que par passation');
  assert.equal((await appel('compte-fonction', { id: 'karim', fonction: 'Secrétaire' }, karim)).statut, 403, 'un membre ne gère pas les fonctions');

  assert.equal((await appel('fonction-ajouter', { nom: 'Chef de la buvette' })).statut, 200);
  assert.equal((await appel('fonction-ajouter', { nom: 'chef de la buvette' })).statut, 409, 'doublon');
  assert.equal((await appel('fonction-ajouter', { nom: 'Président(e)' })).statut, 409, 'fonctions réservées');
  assert.equal((await appel('fonction-ajouter', { nom: 'Membre du bureau' })).statut, 409);
  assert.equal((await appel('compte-fonction', { id: 'karim', fonction: 'Chef de la buvette' })).statut, 200);

  assert.equal((await appel('fonction-renommer', { ancien: 'Chef de la buvette', nom: 'Responsable buvette' })).statut, 200);
  assert.equal(await fonctionDe('karim'), 'Responsable buvette', 'le renommage suit les membres');
  assert.equal((await appel('fonction-supprimer', { nom: 'Responsable buvette' })).statut, 200);
  assert.equal(await fonctionDe('karim'), 'Membre du bureau', 'fonction supprimée : retour à « Membre du bureau »');
  assert.equal((await appel('fonction-supprimer', { nom: 'Responsable buvette' })).statut, 404);
  assert.equal((await etat()).equipe.actifs.filter(a => a.president).length, 1, 'il reste toujours une présidence');
});

test('partenaires : vides au départ, gérés par la présidence seule, visibles du public', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  await inscrireBureau(api, { prenom: 'Karim', email: 'karim@exemple.fr', fonction: 'Trésorier' });
  await api.appel('POST', 'espace/compte-accepter', { corps: { id: 'karim' }, cookie: pres });
  const karim = (await connecterBureau(api, 'karim@exemple.fr')).cookie;
  const publics = async () => (await api.appel('GET', 'evenements')).donnees.partenaires;
  assert.deepEqual(await publics(), [], 'aucun partenaire au départ : la rubrique est masquée');

  // Seule la présidence : ni le bureau, ni les bénévoles, ni le public
  const donnees = { nom: 'Boulangerie du bourg', site: 'boulangerie.exemple.fr' };
  assert.equal((await api.appel('POST', 'espace/partenaire/creer', { corps: { donnees }, cookie: karim })).statut, 403);
  assert.equal((await api.appel('POST', 'espace/partenaire/creer', { corps: { donnees } })).statut, 401);
  const fd = () => { const f = new FormData(); f.append('fichier', new Blob([JPEG], { type: 'image/jpeg' }), 'logo.jpg'); return f; };
  assert.equal((await api.appel('POST', 'espace/partenaire-image', { formData: fd(), cookie: karim })).statut, 403);

  const { image } = (await api.appel('POST', 'espace/partenaire-image', { formData: fd(), cookie: pres })).donnees;
  assert.match(image, /^lg-/);
  const c = await api.appel('POST', 'espace/partenaire/creer', { corps: { donnees: { ...donnees, image } }, cookie: pres });
  assert.equal(c.statut, 200);
  const [p] = await publics();
  assert.deepEqual(p, { id: c.donnees.id, nom: 'Boulangerie du bourg', site: 'https://boulangerie.exemple.fr/', image }, 'adresse complétée en https');
  assert.equal((await api.appel('GET', `partenaire-image/${image}`)).statut, 200, 'le logo est public');

  // Adresses refusées
  for (const site of ['javascript:alert(1)', 'https://u:p@exemple.fr', 'pas une adresse']) {
    const r = await api.appel('POST', 'espace/partenaire/creer', { corps: { donnees: { nom: 'Cave', site } }, cookie: pres });
    assert.equal(r.statut, 400, site);
    assert.equal(r.donnees.champ, 'site');
  }
  assert.equal((await api.appel('POST', 'espace/partenaire/creer', { corps: { donnees: { nom: '' } }, cookie: pres })).statut, 400);

  // Modification (changer de logo supprime l'ancien), puis suppression : la rubrique redevient vide
  const m = await api.appel('POST', 'espace/partenaire/modifier', { corps: { id: p.id, donnees: { nom: 'Boulangerie', site: '' } }, cookie: pres });
  assert.equal(m.statut, 200);
  assert.deepEqual(m.donnees.partenaires.map(x => [x.nom, x.site, x.image]), [['Boulangerie', '', '']]);
  assert.equal((await api.appel('GET', `partenaire-image/${image}`)).statut, 404, 'ancien logo effacé');
  assert.equal((await api.appel('POST', 'espace/partenaire/supprimer', { corps: { id: p.id }, cookie: pres })).statut, 200);
  assert.deepEqual(await publics(), []);
  assert.equal((await api.appel('POST', 'espace/partenaire/supprimer', { corps: { id: p.id }, cookie: pres })).statut, 404);
});

test('albums : un par fête publique déjà commencée, jamais pour une fête à venir ou privée', async () => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'cdf-'));
  const fete = (id, date, visibilite) => ({ id, titre: `Fête ${id}`, categorie: 'Test', date, illu: 'cartes', couleur: 'terre', ...(visibilite ? { visibilite } : {}) });
  fs.mkdirSync(path.join(dossier, 'espace'), { recursive: true });
  fs.writeFileSync(path.join(dossier, 'espace', 'evenements.json'), JSON.stringify({ v: 1, modifie: true, liste: [
    fete('vieille', '2026-05-01'), fete('aujourdhui', '2026-11-23'), fete('demain', '2026-11-24'), fete('privee', '2026-05-02', 'bureau'),
  ] }));
  const horloge = { t: Date.parse('2026-11-23T10:00:00Z') };
  const app = creerApp({ stockage: stockageFichiers(dossier), env: ENV, maintenant: () => horloge.t, albums: [] });
  const appel = async (methode, chemin, formData) => {
    const r = await app(new Request(`http://localhost/api/${chemin}`, { method: methode, headers: { host: 'localhost', 'x-forwarded-for': '10.0.0.1' }, body: formData }));
    return { statut: r.status, donnees: await r.json().catch(() => null) };
  };
  const envoi = fetes => {
    const f = new FormData();
    Object.entries({ lot: 'lot-album-123', n: '1', sur: '1', nom: 'Paul', email: 'paul@exemple.fr', fete: fetes, site: '' }).forEach(([k, v]) => f.append(k, v));
    f.append('fichier', new Blob([JPEG], { type: 'image/jpeg' }), 'p.jpg');
    return appel('POST', 'photos', f);
  };
  const ids = async () => (await appel('GET', 'evenements')).donnees.albums.map(a => a.id).sort();
  assert.deepEqual(await ids(), ['aujourdhui-2026', 'vieille-2026'], 'fêtes publiques commencées seulement');
  const a = (await appel('GET', 'evenements')).donnees.albums.find(x => x.id === 'vieille-2026');
  assert.deepEqual({ annee: a.annee, titre: a.titre, date: a.date, photos: a.photos, illu: a.illu }, { annee: 2026, titre: 'Fête vieille', date: '2026-05-01', photos: 0, illu: 'cartes' });
  assert.equal((await envoi('vieille-2026')).statut, 200, 'photos acceptées pour une fête passée');
  assert.equal((await envoi('aujourdhui-2026')).statut, 200, 'et dès le jour de la fête');
  assert.equal((await envoi('demain-2026')).statut, 400, 'pas avant la fête');
  assert.equal((await envoi('privee-2026')).statut, 400, 'jamais pour une fête privée');
  horloge.t = Date.parse('2026-11-24T10:00:00Z');
  assert.deepEqual(await ids(), ['aujourdhui-2026', 'demain-2026', 'vieille-2026'], 'l’album apparaît tout seul le jour venu');
  assert.equal((await envoi('demain-2026')).statut, 200);
});

test('profil du bureau : prénom, nom, e-mail, photo', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  await inscrireBureau(api, { prenom: 'Paul', email: 'paul@exemple.fr' });
  await api.appel('POST', 'espace/compte-accepter', { corps: { id: 'paul' }, cookie: pres });
  const paul = (await connecterBureau(api, 'paul@exemple.fr')).cookie;

  // sans connexion : refusé
  assert.equal((await api.appel('POST', 'bureau/profil', { corps: { prenom: 'X', email: 'x@exemple.fr' } })).statut, 401);
  // prénom déjà pris, champs invalides
  assert.equal((await api.appel('POST', 'bureau/profil', { corps: { prenom: 'Paul', nom: '<b>', email: 'paul@exemple.fr' }, cookie: paul })).statut, 400);
  // nom et prénom : sans mot de passe tant que l'e-mail ne change pas
  const ok = await api.appel('POST', 'bureau/profil', { corps: { prenom: 'Paulo', nom: 'Martin', email: 'paul@exemple.fr' }, cookie: paul });
  assert.equal(ok.statut, 200);
  const etat = (await api.appel('GET', 'espace/etat', { cookie: paul })).donnees.etat;
  assert.equal(etat.equipe.moi.email, 'paul@exemple.fr'); assert.equal(etat.equipe.moi.nom, 'Martin');
  assert.equal(etat.equipe.actifs.find(a => a.id === 'paul').prenom, 'Paulo');
  assert.equal(etat.membres.find(m => m.id === 'paul').prenom, 'Paulo');
  // changer d'e-mail demande le mot de passe, et refuse une adresse déjà prise
  assert.equal((await api.appel('POST', 'bureau/profil', { corps: { prenom: 'Paulo', email: 'nouveau@exemple.fr', actuel: 'faux' }, cookie: paul })).statut, 403);
  const pris = await api.appel('POST', 'bureau/profil', { corps: { prenom: 'Paulo', email: 'paul@exemple.fr'.replace('paul', 'x'), actuel: 'un-mot-de-passe-solide' }, cookie: paul });
  assert.equal(pris.statut, 200);
  assert.equal((await connecterBureau(api, 'x@exemple.fr')).statut, 200, 'la nouvelle adresse sert à se connecter');
  assert.equal((await connecterBureau(api, 'paul@exemple.fr')).statut, 401);

  // photo : JPEG seulement, visible des personnes connectées, remplacée puis retirée
  const envoyer = fichier => { const fd = new FormData(); fd.append('fichier', new Blob([fichier], { type: 'image/jpeg' }), 'p.jpg'); return api.appel('POST', 'bureau/avatar', { formData: fd, cookie: paul }); };
  assert.equal((await envoyer(Buffer.from('pas une image'.repeat(20)))).statut, 400);
  const a1 = await envoyer(JPEG);
  assert.equal(a1.statut, 200);
  const id1 = a1.donnees.avatar;
  assert.equal((await api.appel('GET', `avatar/${id1}`)).statut, 401, 'réservé aux connectés');
  assert.equal((await api.appel('GET', `avatar/${id1}`, { cookie: paul })).statut, 200);
  const a2 = await envoyer(JPEG);
  assert.equal((await api.appel('GET', `avatar/${id1}`, { cookie: paul })).statut, 404, 'l’ancienne photo est effacée');
  assert.equal((await api.appel('GET', 'espace/etat', { cookie: paul })).donnees.etat.membres.find(m => m.id === 'paul').avatar, a2.donnees.avatar);
  // page publique « Le comité » : la photo actuelle y est servie sans connexion, l'ancienne non
  const pub = (await api.appel('GET', 'evenements')).donnees.bureau.find(b => b.prenom === 'Paulo');
  assert.equal(pub.avatar, a2.donnees.avatar);
  assert.equal((await api.appel('GET', `bureau-photo/${a2.donnees.avatar}`)).statut, 200);
  assert.equal((await api.appel('GET', `bureau-photo/${id1}`)).statut, 404);
  assert.equal((await api.appel('POST', 'bureau/avatar', { corps: {}, cookie: paul })).statut, 200);
  assert.equal((await api.appel('GET', `bureau-photo/${a2.donnees.avatar}`)).statut, 404);
  assert.equal((await api.appel('GET', `avatar/${a2.donnees.avatar}`, { cookie: paul })).statut, 404);
});

test('partenaires : recherche du logo à partir du site (présidence seule, jamais d’adresse interne)', async () => {
  const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 3)]);
  const pages = {
    'https://boulangerie.exemple.fr/': () => new Response('<html><head><link rel="icon" href="/petit.png" sizes="16x16"><link rel="apple-touch-icon" sizes="180x180" href="/grand.png"></head></html>', { headers: { 'content-type': 'text/html' } }),
    'https://boulangerie.exemple.fr/grand.png': () => new Response(PNG, { headers: { 'content-type': 'image/png' } }),
    'https://vide.exemple.fr/': () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } }),
    'https://redirige.exemple.fr/': () => new Response(null, { status: 302, headers: { location: 'http://192.168.0.1/' } }),
  };
  const demandes = [];
  const recuperer = async url => { demandes.push(url); const f = pages[url]; return f ? f() : new Response('', { status: 404 }); };
  const resoudre = async h => (h === 'interne.exemple.fr' ? ['10.0.0.5'] : ['93.184.216.34']);
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'cdf-'));
  const app = creerApp({ stockage: stockageFichiers(dossier), env: { ...ENV }, maintenant: () => Date.parse('2026-11-23T10:00:00Z'), externe: { recuperer, resoudre } });
  const appel = async (chemin, cookie) => { const r = await app(new Request(`http://localhost/api/${chemin}`, { headers: { host: 'localhost', ...(cookie ? { cookie } : {}) } })); return { statut: r.status, donnees: await r.json() }; };
  const ins = await app(new Request('http://localhost/api/bureau/inscription', { method: 'POST', headers: { host: 'localhost', 'content-type': 'application/json', 'x-forwarded-for': '10.9.9.9' }, body: JSON.stringify({ prenom: 'Martine', email: 'martine@exemple.fr', fonction: 'Présidente', motDePasse: 'un-mot-de-passe-solide', code: CODE_BUREAU }) }));
  const pres = ins.headers.getSetCookie()[0].split(';')[0];

  assert.equal((await appel('espace/partenaire-logo?site=boulangerie.exemple.fr')).statut, 401, 'sans session');
  const ok = await appel('espace/partenaire-logo?site=boulangerie.exemple.fr', pres);
  assert.equal(ok.statut, 200);
  assert.equal(ok.donnees.type, 'image/png');
  assert.equal(ok.donnees.source, 'https://boulangerie.exemple.fr/grand.png', 'l’apple-touch-icon passe avant la petite icône');
  assert.deepEqual(Buffer.from(ok.donnees.donnees, 'base64'), PNG);

  assert.equal((await appel('espace/partenaire-logo?site=vide.exemple.fr', pres)).statut, 404, 'aucune icône : introuvable');
  assert.equal((await appel('espace/partenaire-logo?site=redirige.exemple.fr', pres)).statut, 404);
  const avant = demandes.length;
  for (const site of ['interne.exemple.fr', 'http://127.0.0.1/', 'http://[::1]/', 'localhost', 'javascript:alert(1)', '']) {
    assert.notEqual((await appel(`espace/partenaire-logo?site=${encodeURIComponent(site)}`, pres)).statut, 200, site);
  }
  assert.ok(!demandes.slice(avant).some(u => /interne|127\.0|::1|192\.168/.test(u)), 'aucune requête vers une adresse interne');
});

test('albums : le bureau crée un album à la main, les photos y sont acceptées, la suppression protège les photos', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  await inscrireBureau(api, { prenom: 'Karim', email: 'karim@exemple.fr', fonction: 'Trésorier' });
  await api.appel('POST', 'espace/compte-accepter', { corps: { id: 'karim' }, cookie: pres });
  const karim = (await connecterBureau(api, 'karim@exemple.fr')).cookie;
  const benevole = await entrer(api, 'ABCD-2345', 'nadia');
  const albums = async () => (await api.appel('GET', 'evenements')).donnees.albums;
  const creer = (donnees, cookie = pres) => api.appel('POST', 'espace/album/creer', { corps: { donnees }, cookie });
  const envoi = fete => {
    const f = new FormData();
    Object.entries({ lot: 'lot-album-001', n: '1', sur: '1', nom: 'Paul', email: 'paul@exemple.fr', fete, site: '' }).forEach(([k, v]) => f.append(k, v));
    f.append('fichier', new Blob([JPEG], { type: 'image/jpeg' }), 'p.jpg');
    return api.appel('POST', 'photos', { formData: f });
  };
  const donnees = { titre: 'Fête de l’école 2019', date: '2019-06-29', recit: 'Kermesse et spectacle' };

  // Réservé au bureau
  assert.equal((await creer(donnees, benevole)).statut, 403);
  assert.equal((await creer(donnees, null)).statut, 401);
  // Champs invalides, avec le champ en cause
  const sansTitre = await creer({ ...donnees, titre: '' });
  assert.equal(sansTitre.statut, 400);
  assert.equal(sansTitre.donnees.champ, 'titre');
  assert.equal((await creer({ ...donnees, date: '2030-01-01' })).donnees.champ, 'date', 'pas de date à venir');
  assert.equal((await creer({ ...donnees, date: '2019-02-30' })).donnees.champ, 'date');
  assert.equal((await envoi('fete-de-l-ecole-2019-2019')).statut, 400, 'pas d’album avant sa création');

  const c = await creer(donnees, karim);
  assert.equal(c.statut, 200);
  assert.equal(c.donnees.id, 'fete-de-l-ecole-2019-2019');
  const cree = (await albums()).find(a => a.id === c.donnees.id);
  assert.equal(cree.titre, 'Fête de l’école 2019');
  assert.equal(cree.annee, 2019);
  assert.equal(cree.recit, 'Kermesse et spectacle');
  assert.equal(cree.manuel, true);
  // Un titre identique reçoit un autre identifiant
  assert.equal((await creer(donnees)).donnees.id, 'fete-de-l-ecole-2019-2019-2');

  // Le public peut y envoyer des photos
  assert.equal((await envoi(c.donnees.id)).statut, 200);
  // Tant que des photos y sont rangées, on ne le supprime pas
  const retrait = id => api.appel('POST', 'espace/album/supprimer', { corps: { id }, cookie: pres });
  assert.equal((await retrait(c.donnees.id)).statut, 409);
  assert.ok((await albums()).some(a => a.id === c.donnees.id));
  // Un album vide se supprime ; un album qui n'est pas à la main (fixe ou de fête) est introuvable
  assert.equal((await retrait('fete-de-l-ecole-2019-2019-2')).statut, 200);
  assert.ok(!(await albums()).some(a => a.id === 'fete-de-l-ecole-2019-2019-2'));
  assert.equal((await retrait('ranconte-2026')).statut, 404);
  assert.equal((await api.appel('POST', 'espace/album/supprimer', { corps: { id: c.donnees.id }, cookie: benevole })).statut, 403);
});

test('alerte push : envoyée au bureau, sans donnée personnelle, et sans bloquer le visiteur', async () => {
  const envoyes = [];
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'cdf-'));
  const creer = http => creerApp({ stockage: stockageFichiers(dossier), env: { ...ENV, NTFY_URL: 'https://ntfy.example/sujet' }, http });
  const post = (app, chemin, corps, ip) => app(new Request(`http://localhost/api/${chemin}`, { method: 'POST', headers: { host: 'localhost', 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(corps) }));
  const app = creer(async (url, o) => { envoyes.push({ url, ...o }); return { ok: true, status: 200 }; });
  const msg = { nom: 'Léa Secrète', joindre: 'lea@exemple.fr', sujet: 'info', message: 'Bonjour confidentiel' };
  assert.equal((await post(app, 'contact', msg, '10.1.1.1')).status, 200);
  assert.equal((await post(app, 'contact', { ...msg, sujet: 'photo' }, '10.1.1.2')).status, 200);
  assert.equal(envoyes.length, 2);
  assert.equal(envoyes[1].headers.Priority, '4', 'retrait de photo : alerte urgente');
  assert.ok(!JSON.stringify(envoyes).match(/Léa|lea@|confidentiel/), 'aucune donnée personnelle dans l\'alerte');
  const enPanne = creer(async () => { throw new Error('réseau'); });
  assert.equal((await post(enPanne, 'contact', msg, '10.1.1.3')).status, 200, 'une panne du service n\'empêche pas l\'envoi');
});

test('événements : documents et liens (PDF…) joints à une fête publique ou privée, jamais sur « association »', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  const docs = [['Programme (PDF)', 'https://exemple.fr/programme.pdf'], ['', ''], ['Affiche', 'https://drive.exemple.fr/affiche']];
  const c = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fichePrivee({ documents: docs }) }, cookie: pres });
  assert.equal(c.statut, 200);
  const cree = c.donnees.prives.find(e => e.id === 'reunion-de-preparation');
  assert.deepEqual(cree.documents, [['Programme (PDF)', 'https://exemple.fr/programme.pdf'], ['Affiche', 'https://drive.exemple.fr/affiche']], 'ligne vide ignorée');

  // Sans précision à la modification, les documents sont conservés ; une liste vide les retire
  const m = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'reunion-de-preparation', donnees: fichePrivee({ titre: 'Réunion de préparation' }) }, cookie: pres });
  assert.equal(m.donnees.prives.find(e => e.id === 'reunion-de-preparation').documents.length, 2);
  const v = await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'reunion-de-preparation', donnees: fichePrivee({ documents: [] }) }, cookie: pres });
  assert.equal(v.donnees.prives.find(e => e.id === 'reunion-de-preparation').documents, undefined);

  // Refus : adresse non https, ligne à moitié remplie, trop de documents
  const mal = documents => api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fichePrivee({ titre: 'Autre réunion', documents }) }, cookie: pres }).then(r => { assert.equal(r.statut, 400); assert.equal(r.donnees.champ, 'documents'); });
  await mal([['Doc', 'http://exemple.fr/x.pdf']]);
  await mal([['Doc', 'javascript:alert(1)']]);
  await mal([['Doc', '']]);
  await mal([['', 'https://exemple.fr/x.pdf']]);
  await mal(Array.from({ length: 6 }, (_, i) => [`Doc ${i}`, 'https://exemple.fr/x']));

  // Association : pas de document (page publique minimale)
  const a = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fichePrivee({ visibilite: 'association', titre: 'Pot des bénévoles', documents: docs }) }, cookie: pres });
  assert.equal(a.statut, 200);
  assert.equal(a.donnees.association.find(e => e.id === 'pot-des-benevoles').documents, undefined);
});

test('événements : un document déposé est servi en public (fête publique) ou aux seuls membres (événement privé), et effacé avec la fiche', async () => {
  const api = nouveau();
  const pres = await presidente(api);
  const nadia = await entrer(api, 'ABCD-2345', 'nadia');
  const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
  const envoi = (octets, nom, cookie = pres) => { const f = new FormData(); f.append('fichier', new Blob([octets]), nom); return api.appel('POST', 'espace/piece', { formData: f, cookie }); };
  const piece = (await envoi(PDF, 'programme.pdf')).donnees.piece;

  // Pièce inventée ou modifiée : refusée
  const faux = { ...piece, nom: 'autre.pdf' };
  const r0 = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fichePrivee({ documents: [['Doc', '', faux]] }) }, cookie: pres });
  assert.equal(r0.statut, 400);
  assert.equal(r0.donnees.champ, 'documents');

  const c = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fichePrivee({ titre: 'Réunion pièces', documents: [['Programme', '', piece]] }) }, cookie: pres });
  assert.equal(c.statut, 200);
  const cree = c.donnees.prives.find(e => e.id === 'reunion-pieces');
  const url = `/api/evenement-document/${piece.id}`;
  assert.deepEqual(cree.documents, [['Programme', url]]);
  assert.ok(!JSON.stringify(cree.documents).includes(piece.jeton), 'le jeton de signature n’est pas conservé');

  // Événement privé : jamais en public, lisible par un bénévole connecté
  assert.equal((await api.appel('GET', `evenement-document/${piece.id}`)).statut, 401);
  const lu = await api.appel('GET', `evenement-document/${piece.id}`, { cookie: nadia });
  assert.equal(lu.statut, 200);
  assert.equal(lu.entetes.get('content-type'), 'application/pdf');
  assert.equal((await api.appel('GET', 'evenement-document/pc-inconnu00000-pdf', { cookie: nadia })).statut, 404);

  // Bureau seulement : le bénévole n'y a pas accès
  await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'reunion-pieces', donnees: fichePrivee({ titre: 'Réunion pièces', visibilite: 'bureau', documents: [['Programme', url]] }) }, cookie: pres });
  assert.equal((await api.appel('GET', `evenement-document/${piece.id}`, { cookie: nadia })).statut, 403);
  assert.equal((await api.appel('GET', `evenement-document/${piece.id}`, { cookie: pres })).statut, 200);

  // Retirer le document de la fiche efface le fichier
  await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'reunion-pieces', donnees: fichePrivee({ titre: 'Réunion pièces', visibilite: 'bureau', documents: [] }) }, cookie: pres });
  assert.equal((await api.appel('GET', `evenement-document/${piece.id}`, { cookie: pres })).statut, 404);

  // Une adresse de document d'une autre fiche ne peut pas être recopiée
  const p2 = (await envoi(PDF, 'autre.pdf')).donnees.piece;
  await api.appel('POST', 'espace/evenement/modifier', { corps: { id: 'reunion-pieces', donnees: fichePrivee({ titre: 'Réunion pièces', visibilite: 'bureau', documents: [['Autre', '', p2]] }) }, cookie: pres });
  const vole = await api.appel('POST', 'espace/evenement/creer', { corps: { donnees: fichePrivee({ titre: 'Autre fiche', documents: [['Copie', `/api/evenement-document/${p2.id}`]] }) }, cookie: pres });
  assert.equal(vole.statut, 400);
});
