/* =====================================================================
   Création d'une fête, pas à pas (bureau) : on choisit d'abord le genre de fête,
   puis chaque étape pose les questions qui comptent pour ce genre-là
   (parcours d'une randonnée, format d'un concours, menu d'un repas…).
   Les réponses préparent seules le résumé, les tarifs, le déroulé et les infos pratiques ;
   tout reste modifiable. Les champs gardent les identifiants du formulaire de modification
   (ev-titre, ev-date…), si bien que l'enregistrement est le même.
   ===================================================================== */

const ETAPES_FETE = ['Quel genre de fête ?', 'L’essentiel', 'Les précisions', 'Tarif et réservation', 'Programme et bénévoles', 'Dernier coup d’œil'];

/* ---------- Petits outils d'heures et de phrases ---------- */
const minutesDe = h => { const [a, b] = String(h || '0:0').split(':').map(Number); return (a || 0) * 60 + (b || 0); };
const heureDe = m => { const x = Math.max(0, Math.min(1439, Math.round(m))); return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
const heureTexte = m => { const x = Math.max(0, Math.min(1439, Math.round(m))); return `${Math.floor(x / 60)} h${x % 60 ? ` ${String(x % 60).padStart(2, '0')}` : ''}`; };
const enListe = (l, mot = 'et') => l.length < 2 ? (l[0] || '') : `${l.slice(0, -1).join(', ')} ${mot} ${l[l.length - 1]}`;
const majuscule = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const unePhrase = l => { const t = enListe(l.filter(Boolean)); return t ? `${majuscule(t)}.` : ''; };

/* Déroulé proposé : [repère, décalage en minutes, texte]. Repères : d = début, m = milieu, f = fin.
   Les moments hors de la fête ou à la même heure qu'un autre sont écartés. */
function deroulePropose(c, lignes) {
  const base = { d: c.debut, m: Math.round((c.debut + c.fin) / 2 / 15) * 15, f: c.fin };
  const vus = new Set();
  return lignes.filter(Boolean)
    .map(([ref, dec, texte]) => [base[ref] + dec, texte])
    .filter(([t]) => t >= 0 && t <= c.fin)
    .sort((a, b) => a[0] - b[0])
    .filter(([t]) => !vus.has(t) && vus.add(t))
    .map(([t, texte]) => [heureTexte(t), texte]);
}
// Lignes de tarif : le prix saisi, puis les précisions propres à la fête
const tarifsPropose = (c, ligne, extras = []) => [c.gratuit ? 'Gratuit' : `${c.prix || '… €'} ${ligne}`.trim(), ...extras.filter(Boolean)];

const nombres = s => [...new Set((String(s).match(/\d+(?:[.,]\d+)?/g) || []).map(x => Number(x.replace(',', '.'))).filter(x => x > 0 && x < 200))].sort((a, b) => a - b).slice(0, 4);
const mots = ['', 'un', 'deux', 'trois', 'quatre'];

/* ---------- Les genres de fête et leurs questions ----------
   Une question : id, t (choix, oui, texte, long, nombre, heure), l (libellé), o (options [valeur, libellé]),
   d (réponse proposée), a (aide), f (facultatif), etape (3 : précisions, 4 : tarif), min/max (nombre).
   compose(réponses, contexte) renvoie ce que l'assistant propose pour les champs du formulaire. */
const CATEGORIES_FETE = [
  { cle: 'cartes', nom: 'Concours de cartes', ex: 'Belote, coinche, tarot…', illu: 'cartes', couleur: 'terre', debut: '14:00', duree: 300, lieu: 'Salle des fêtes', gratuit: false, prix: '10 €', titre: 'Concours de belote',
    intro: 'Le jeu, le format et les lots : de quoi écrire l’affiche et le programme.',
    questions: [
      { id: 'jeu', t: 'choix', l: 'À quel jeu joue-t-on ?', o: [['belote', 'Belote'], ['coinche', 'Coinche'], ['tarot', 'Tarot'], ['cartes', 'Autre jeu de cartes']], d: 'belote' },
      { id: 'format', t: 'choix', l: 'Comment joue-t-on ?', o: [['equipes', 'En équipes de deux'], ['solo', 'Chacun pour soi']], d: 'equipes' },
      { id: 'parties', t: 'nombre', l: 'Nombre de parties', d: 4, min: 1, max: 12 },
      { id: 'lots', t: 'oui', l: 'Des lots pour tous les participants', d: true },
      { id: 'buvette', t: 'oui', l: 'Buvette tenue par les bénévoles', d: true },
    ],
    compose(r, c) {
      const eq = r.format === 'equipes';
      const jeu = r.jeu === 'cartes' ? 'cartes' : { belote: 'belote', coinche: 'coinche', tarot: 'tarot' }[r.jeu];
      return {
        type: `Concours de ${jeu} ${eq ? 'en équipes de deux' : 'en individuel'}`,
        prixDetail: eq ? 'par équipe' : 'par joueur',
        tarifs: tarifsPropose(c, eq ? 'par équipe de deux joueurs' : 'par joueur', [r.lots && `Des lots pour ${eq ? 'toutes les équipes' : 'tous les joueurs'}`]),
        deroule: deroulePropose(c, [['d', -30, `Accueil et inscription des ${eq ? 'équipes' : 'joueurs'}`], ['d', 0, 'Début des parties'], r.buvette && ['m', 0, 'Pause goûter à la buvette'], r.lots && ['f', -30, 'Remise des lots']]),
        pourQui: 'Tout public, débutants bienvenus', acces: 'Plain-pied, parking à proximité',
        benevoles: r.buvette ? 'Il manque des bras à la buvette.' : '',
        resume: unePhrase([`${r.parties} parties`, r.lots && `des lots pour ${eq ? 'toutes les équipes' : 'tous les joueurs'}`, r.buvette && 'la buvette des bénévoles']),
      };
    } },
  { cle: 'petanque', nom: 'Concours de pétanque', ex: 'Doublettes, triplettes, mêlée…', illu: 'boules', couleur: 'creme', debut: '14:00', duree: 300, lieu: 'Terrain de boules du bourg', gratuit: true, prix: '5 €', titre: 'Concours de pétanque',
    intro: 'Le format du concours et ce qui est prévu autour.',
    questions: [
      { id: 'format', t: 'choix', l: 'Quel format ?', o: [['doublettes', 'Doublettes'], ['triplettes', 'Triplettes'], ['tete', 'Tête-à-tête'], ['melee', 'Mêlée (équipes tirées au sort)']], d: 'doublettes' },
      { id: 'inscription', t: 'oui', l: 'Inscription conseillée', d: true },
      { id: 'lots', t: 'oui', l: 'Des lots ou une remise de prix', d: true },
      { id: 'buvette', t: 'oui', l: 'Buvette sur place', d: true },
    ],
    compose(r, c) {
      const fmt = { doublettes: ['en doublettes', 'par doublette'], triplettes: ['en triplettes', 'par triplette'], tete: ['en tête-à-tête', 'par joueur'], melee: ['en mêlée', 'par joueur'] }[r.format];
      return {
        type: `Concours de pétanque ${fmt[0]}`,
        prixDetail: c.gratuit ? (r.inscription ? 'inscription conseillée' : '') : fmt[1],
        tarifs: tarifsPropose(c, fmt[1], [r.format === 'doublettes' || r.format === 'triplettes' ? 'Équipes formées entre amis ou tirées au sort' : r.format === 'melee' ? 'Équipes tirées au sort sur place' : '', r.inscription && 'Inscription conseillée']),
        deroule: deroulePropose(c, [['d', -30, 'Accueil et inscriptions'], ['d', 0, 'Début des parties'], r.buvette && ['m', 0, 'Pause à la buvette'], ['f', -30, r.lots ? 'Finale et remise des lots' : 'Finale']]),
        pourQui: 'Tout public, licenciés ou non', acces: 'Terrain de plein air, accès libre',
        benevoles: r.buvette ? 'Il manque du monde à la buvette.' : '',
        resume: unePhrase([`Concours ${fmt[0]}`, r.lots && 'des lots à gagner', r.buvette && 'la buvette sur place']),
      };
    } },
  { cle: 'rando', nom: 'Randonnée', ex: 'Parcours balisés à pied', illu: 'rando', couleur: 'vert', debut: '09:00', duree: 240, lieu: 'Départ de la salle des fêtes', gratuit: true, prix: '5 €', titre: 'La Petite Vadrouille',
    intro: 'Les parcours et les à-côtés, pour que chacun choisisse le sien.',
    questions: [
      { id: 'parcours', t: 'texte', l: 'Longueur des parcours, en km', a: 'Séparez-les par une virgule : « 5, 12 ».', d: '5, 12', e: 'Indiquez au moins une distance (5, 12).' },
      { id: 'ravitaillement', t: 'oui', l: 'Ravitaillement en cours de route', d: true },
      { id: 'poussettes', t: 'oui', l: 'Le plus court parcours convient aux poussettes', d: true },
      { id: 'verre', t: 'oui', l: 'Verre de l’amitié à l’arrivée', d: true },
    ],
    compose(r, c) {
      const km = nombres(r.parcours);
      const n = km.length;
      const txt = x => String(x).replace('.', ',');
      const liste = n ? enListe(km.map(txt), 'ou') : '';
      const dep = [['d', 0, n > 1 ? `Départ du ${txt(km[n - 1])} km` : 'Départ de la randonnée'], ...km.slice(0, -1).reverse().map((x, i) => ['d', 45 * (i + 1), `Départ du ${txt(x)} km`])];
      return {
        type: !n ? 'Randonnée' : n === 1 ? `Randonnée de ${liste} km` : `Randonnée, ${mots[n]} parcours de ${liste} km`,
        prixDetail: c.gratuit ? (r.ravitaillement ? 'ravitaillement offert' : '') : 'par personne',
        tarifs: tarifsPropose(c, 'par personne', [r.ravitaillement && 'Ravitaillement de produits locaux en cours de parcours']),
        deroule: deroulePropose(c, [['d', -30, 'Accueil, café et remise des plans'], ...dep, r.verre && ['f', -30, 'Verre de l’amitié à l’arrivée']]),
        pourQui: `Tous niveaux${r.poussettes && n ? `, poussettes sur le ${txt(km[0])} km` : ''}`,
        acces: `Bonnes chaussures${n && km[n - 1] >= 10 ? ` pour le ${txt(km[n - 1])} km` : ''}`,
        benevoles: r.ravitaillement ? 'Il manque du monde au ravitaillement.' : 'Il manque des baliseurs et des accompagnateurs.',
        resume: unePhrase([n ? `Parcours balisés de ${liste} km` : 'Une randonnée balisée', r.ravitaillement && 'ravitaillement local en route', r.verre && 'verre de l’amitié à l’arrivée']),
      };
    } },
  { cle: 'repas', nom: 'Repas et bal populaire', ex: 'Repas dansant, soirée, banquet', illu: 'lampions', couleur: 'vert', debut: '19:00', duree: 270, lieu: 'Salle des fêtes', gratuit: false, prix: '18 €', titre: 'Soirée guinguette',
    intro: 'Le menu, l’animation et la façon de réserver.',
    questions: [
      { id: 'menu', t: 'long', l: 'Au menu', a: 'Une ligne par plat, ou une phrase.', f: true, d: '', ph: 'Jambon à l’os, gratin dauphinois, fromage, dessert maison' },
      { id: 'bal', t: 'oui', l: 'Bal populaire après le repas', d: true },
      { id: 'anim', t: 'texte', l: 'Animation (orchestre, DJ, chanteur…)', f: true, d: '', ph: 'L’orchestre Les Joyeux Compères' },
      { id: 'reservation', t: 'oui', l: 'Réservation obligatoire (places limitées)', d: true },
      { id: 'prixEnfant', t: 'texte', l: 'Tarif enfant', f: true, d: '', ph: '9 €', etape: 4, max: 20 },
      { id: 'emporter', t: 'oui', l: 'Repas à emporter possible', d: false, etape: 4 },
    ],
    compose(r, c) {
      const menu = String(r.menu || '').split('\n').map(x => x.trim()).filter(Boolean);
      return {
        type: `Repas${r.bal ? ' et bal populaire' : ''}${r.anim ? ` avec ${r.anim}` : ''}`.slice(0, 100),
        prixDetail: c.gratuit ? '' : 'le repas, boissons en plus',
        tarifs: c.gratuit ? ['Gratuit'] : [`Adulte : ${c.prix || '… €'}`, r.prixEnfant && `Enfant : ${r.prixEnfant}`, r.emporter && 'Repas à emporter possible', r.reservation && 'Réservation obligatoire, places limitées', menu.length ? `Au menu : ${menu.join(', ')}` : ''].filter(Boolean),
        deroule: deroulePropose(c, [['d', 0, 'Accueil et apéritif'], ['d', 60, 'Service du repas'], r.bal && ['d', 180, r.anim ? `Bal avec ${r.anim}` : 'Bal populaire']]),
        pourQui: 'Tout public, en famille', acces: r.reservation ? 'Plain-pied, réservation obligatoire' : 'Plain-pied, parking à proximité',
        benevoles: 'Il manque des bras pour le service et la plonge.',
        resume: `Un repas convivial${r.bal ? ' suivi d’un bal populaire' : ''}${r.anim ? ` animé par ${r.anim}` : ''}.`.slice(0, 300),
      };
    } },
  { cle: 'concert', nom: 'Concerts et animations', ex: 'Concert, spectacle, soirée musicale', illu: 'guitare', couleur: 'terre', debut: '20:30', duree: 150, lieu: 'Salle des fêtes', gratuit: true, prix: '8 €', titre: 'Soirée musicale',
    intro: 'Qui joue, où, et ce qu’on peut manger ou boire.',
    questions: [
      { id: 'artistes', t: 'texte', l: 'Qui joue ?', f: true, d: '', ph: 'Nom du groupe ou de l’artiste' },
      { id: 'style', t: 'choix', l: 'Quel genre de musique ?', o: [['', 'Pour tous les goûts'], ['de variétés', 'Variétés'], ['rock', 'Rock et pop'], ['de chansons françaises', 'Chanson française'], ['de jazz', 'Jazz'], ['du monde', 'Musiques du monde']], d: '' },
      { id: 'lieu', t: 'choix', l: 'Où se passe-t-il ?', o: [['salle', 'En salle'], ['dehors', 'En plein air (repli en salle s’il pleut)']], d: 'salle' },
      { id: 'restauration', t: 'oui', l: 'Buvette et petite restauration', d: true },
    ],
    compose(r, c) {
      return {
        type: `Concert${r.style ? ` ${r.style}` : ''}${r.artistes ? ` avec ${r.artistes}` : ''}`.slice(0, 100),
        prixDetail: c.gratuit ? 'entrée libre' : 'l’entrée',
        tarifs: [c.gratuit ? 'Entrée libre' : `${c.prix || '… €'} l’entrée`, r.restauration && 'Buvette et petite restauration sur place'].filter(Boolean),
        deroule: deroulePropose(c, [['d', -30, 'Ouverture des portes'], ['d', 0, r.artistes ? `Concert : ${r.artistes}` : 'Début du concert'], r.restauration && ['m', 0, 'Entracte à la buvette']]),
        pourQui: 'Tout public', acces: r.lieu === 'dehors' ? 'En plein air, repli en salle en cas de pluie' : 'Plain-pied, parking à proximité',
        benevoles: r.restauration ? 'Il manque des bras à la buvette.' : '',
        resume: `${r.artistes ? `Une soirée avec ${r.artistes}` : 'Une soirée musicale'}${r.restauration ? ', buvette et petite restauration sur place' : ''}.`.slice(0, 300),
      };
    } },
  { cle: 'conte', nom: 'Balade contée', ex: 'Contes en chemin, en famille', illu: 'livre', couleur: 'creme', debut: '15:00', duree: 120, lieu: 'Rendez-vous devant la mairie', gratuit: true, prix: '5 €', titre: 'Balade contée',
    intro: 'Le conteur, le parcours et à qui s’adresse la balade.',
    questions: [
      { id: 'conteur', t: 'texte', l: 'Qui raconte ?', f: true, d: '', ph: 'Nom du conteur ou de la conteuse' },
      { id: 'distance', t: 'nombre', l: 'Longueur de la balade, en km', d: 3, min: 1, max: 20 },
      { id: 'age', t: 'choix', l: 'À partir de quel âge ?', o: [['tous', 'Tout public'], ['5', 'Dès 5 ans'], ['8', 'Dès 8 ans']], d: 'tous' },
      { id: 'lampe', t: 'oui', l: 'À la nuit tombée : prévoir une lampe de poche', d: false },
      { id: 'gouter', t: 'oui', l: 'Goûter ou verre offert à l’arrivée', d: true },
    ],
    compose(r, c) {
      return {
        type: `Balade contée${r.conteur ? ` avec ${r.conteur}` : ''}`.slice(0, 100),
        prixDetail: c.gratuit ? (r.gouter ? 'goûter offert' : '') : 'par personne',
        tarifs: tarifsPropose(c, 'par personne', [r.gouter && 'Goûter offert à l’arrivée']),
        deroule: deroulePropose(c, [['d', -15, 'Rendez-vous au point de départ'], ['d', 0, 'Départ de la balade'], r.gouter && ['f', -30, 'Goûter offert à l’arrivée']]),
        pourQui: r.age === 'tous' ? 'Tout public, en famille' : `En famille, dès ${r.age} ans`,
        acces: `Chemins de campagne (${r.distance} km), chaussures de marche${r.lampe ? ' et lampe de poche' : ''}`.slice(0, 120),
        benevoles: '',
        resume: `Une balade de ${r.distance} km, ponctuée de contes${r.conteur ? ` par ${r.conteur}` : ''}${r.gouter ? ' et suivie d’un goûter' : ''}.`.slice(0, 300),
      };
    } },
  { cle: 'loto', nom: 'Loto', ex: 'Quine, lots à gagner', illu: 'village', couleur: 'terre', debut: '14:00', duree: 270, lieu: 'Salle des fêtes', gratuit: false, prix: '4 €', titre: 'Grand loto du comité',
    intro: 'Les parties, les lots et la buvette.',
    questions: [
      { id: 'parties', t: 'nombre', l: 'Nombre de parties', d: 18, min: 1, max: 40 },
      { id: 'lots', t: 'texte', l: 'Les gros lots', f: true, d: '', ph: 'Bon d’achat, panier garni, électroménager…' },
      { id: 'enfants', t: 'oui', l: 'Une partie pour les enfants', d: false },
      { id: 'buvette', t: 'oui', l: 'Buvette et pâtisseries', d: true },
    ],
    compose(r, c) {
      return {
        type: `Loto, ${r.parties} parties`,
        prixDetail: c.gratuit ? '' : 'le carton',
        tarifs: tarifsPropose(c, 'le carton', [r.lots && `À gagner : ${r.lots}`, r.enfants && 'Une partie réservée aux enfants']),
        deroule: deroulePropose(c, [['d', -60, 'Ouverture des portes'], ['d', 0, 'Première partie'], r.buvette && ['m', 0, 'Entracte à la buvette'], ['f', 0, 'Dernière partie']]),
        pourQui: 'Tout public, en famille', acces: 'Plain-pied, parking à proximité',
        benevoles: r.buvette ? 'Il manque des bras à la buvette et à la vérification des cartons.' : 'Il manque des bras pour tenir les tables.',
        resume: unePhrase([`${r.parties} parties`, r.lots && `des lots à gagner : ${r.lots}`, r.enfants && 'une partie pour les enfants', r.buvette && 'buvette et pâtisseries']).slice(0, 300),
      };
    } },
  { cle: 'videgrenier', nom: 'Vide-greniers', ex: 'Brocante, marché, bourse', illu: 'village', couleur: 'vert', debut: '08:00', duree: 600, lieu: 'Place du bourg', gratuit: true, prix: '2 €', titre: 'Vide-greniers du village',
    intro: 'Les exposants et les visiteurs n’ont pas les mêmes tarifs : précisez ceux des exposants.',
    questions: [
      { id: 'emplacement', t: 'texte', l: 'Prix de l’emplacement exposant', d: '3 € le mètre', max: 40, e: 'Indiquez le prix de l’emplacement (3 € le mètre).' },
      { id: 'inscriptionExposants', t: 'oui', l: 'Inscription obligatoire pour les exposants', d: true },
      { id: 'installation', t: 'heure', l: 'Installation des exposants dès', d: '06:30' },
      { id: 'buvette', t: 'oui', l: 'Buvette et restauration rapide', d: true },
    ],
    compose(r, c) {
      return {
        type: 'Vide-greniers, entrée libre pour les visiteurs',
        prixDetail: c.gratuit ? 'entrée libre' : '',
        tarifs: [c.gratuit ? 'Entrée gratuite pour les visiteurs' : `Visiteurs : ${c.prix || '… €'}`, `Emplacement exposant : ${r.emplacement}`, r.inscriptionExposants && 'Inscription obligatoire pour les exposants'].filter(Boolean),
        deroule: deroulePropose(c, [r.installation && ['d', minutesDe(r.installation) - c.debut, 'Installation des exposants'], ['d', 0, 'Ouverture au public'], r.buvette && ['m', 0, 'Restauration rapide sur place'], ['f', 0, 'Fin de la journée']]),
        pourQui: 'Visiteurs et exposants, tout public', acces: `En plein air, parking à proximité${r.installation ? `, installation dès ${heureTexte(minutesDe(r.installation))}` : ''}`.slice(0, 120),
        benevoles: 'Il manque des bras à l’accueil des exposants.',
        resume: `Chinez à votre rythme${c.gratuit ? ', entrée libre pour les visiteurs' : ''}${r.buvette ? ', buvette et restauration rapide sur place' : ''}.`,
      };
    } },
  { cle: 'autre', nom: 'Autre fête', ex: 'Autre chose : à vous de la décrire', illu: 'village', couleur: 'creme', debut: '14:00', duree: 240, lieu: 'Salle des fêtes', gratuit: true, prix: '5 €', titre: '',
    intro: 'Dites-nous simplement de quoi il s’agit.',
    questions: [
      { id: 'categorie', t: 'texte', l: 'Quel genre de fête ?', d: '', ph: 'Soirée crêpes, bourse aux jouets…', max: 40, e: 'Indiquez le genre de fête (Soirée crêpes…).' },
      { id: 'description', t: 'texte', l: 'En une ligne, de quoi s’agit-il ?', d: '', ph: 'Crêpes sucrées et salées, cidre à volonté', max: 100, e: 'Décrivez la fête en une ligne.' },
      { id: 'public', t: 'texte', l: 'Pour qui ?', f: true, d: 'Tout public', max: 100 },
      { id: 'buvette', t: 'oui', l: 'Buvette sur place', d: false },
    ],
    compose(r, c) {
      return {
        categorie: r.categorie, type: r.description,
        prixDetail: '', tarifs: tarifsPropose(c, ''),
        deroule: [], pourQui: r.public || 'Tout public', acces: 'Plain-pied, parking à proximité',
        benevoles: r.buvette ? 'Il manque des bras à la buvette.' : '',
        resume: `${r.description}${r.description && !/[.!?]$/.test(r.description) ? '.' : ''}${r.buvette ? ' Buvette sur place.' : ''}`.trim().slice(0, 300),
      };
    } },
];

// Les champs que l'assistant prépare : tant qu'on n'y a pas touché, ils suivent les réponses
const CHAMPS_PROPOSES = ['categorie', 'type', 'resume', 'prixDetail', 'tarifs', 'deroule', 'pourQui', 'acces', 'benevoles'];
// Les champs de l'étape 2 qui reprennent les habitudes du genre de fête, tant qu'on n'y a pas touché
const CHAMPS_HABITUELS = ['debut', 'fin', 'lieu', 'prix'];

const categorieFete = f => CATEGORIES_FETE.find(c => c.cle === f.dataset.categorie) || null;

/* ---------- Questions ---------- */
function htmlQuestion(q) {
  const id = `q-${q.id}`;
  const aide = q.a ? `<p class="aide" id="${id}-aide">${q.a}</p>` : '';
  const err = `<p class="erreur" id="${id}-err" hidden>${q.e || 'À remplir.'}</p>`;
  const fac = q.f ? ' <span class="facultatif">(facultatif)</span>' : '';
  const dec = `${q.a ? `${id}-aide ` : ''}${id}-err`;
  if (q.t === 'oui') return `<label class="case"><input type="checkbox" id="${id}"${q.d ? ' checked' : ''}> <span>${q.l}</span></label>`;
  if (q.t === 'choix') return `<fieldset class="groupe"><legend class="legende">${q.l}</legend><div class="choix choix--2">${q.o.map(([k, l]) => `<label><input type="radio" name="${id}" value="${val(k)}"${q.d === k ? ' checked' : ''}> ${l}</label>`).join('')}</div></fieldset>`;
  if (q.t === 'long') return `<div class="champ"><label for="${id}">${q.l}${fac}</label><textarea id="${id}" rows="3" maxlength="300"${q.ph ? ` placeholder="${val(q.ph)}"` : ''} aria-describedby="${dec}">${val(q.d)}</textarea>${aide}${err}</div>`;
  const type = q.t === 'nombre' ? 'number' : q.t === 'heure' ? 'time' : 'text';
  const bornes = q.t === 'nombre' ? ` min="${q.min}" max="${q.max}" inputmode="numeric"` : ` maxlength="${q.max || 80}"`;
  return `<div class="champ"><label for="${id}">${q.l}${fac}</label><input id="${id}" type="${type}" value="${val(q.d)}"${bornes}${q.ph ? ` placeholder="${val(q.ph)}"` : ''}${q.f ? '' : ' required'} autocomplete="off" aria-describedby="${dec}">${aide}${err}</div>`;
}

function lireReponses(f, cat) {
  const r = {};
  for (const q of cat.questions) {
    const el = $(q.t === 'choix' ? `input[name="q-${q.id}"]:checked` : `#q-${q.id}`, f);
    r[q.id] = !el ? q.d : q.t === 'oui' ? el.checked : q.t === 'nombre' ? (Number(el.value) || q.d) : el.value.trim();
  }
  return r;
}

function lireContexte(f) {
  const debut = minutesDe($('#ev-debut', f).value);
  const fin = minutesDe($('#ev-fin', f).value);
  const plusieursJours = $('#ev-dateFin', f).value > $('#ev-date', f).value;
  return { debut, fin: plusieursJours ? 1439 : fin > debut ? fin : Math.min(1439, debut + 60), gratuit: $('#ev-gratuit', f).checked, prix: $('#ev-prix', f).value.trim(), titre: $('#ev-titre', f).value.trim(), lieu: $('#ev-lieu', f).value.trim() };
}

function recalculerFiche(f) {
  assistantDuree(f);
  const cat = categorieFete(f);
  if (!cat) return;
  const sortie = cat.compose(lireReponses(f, cat), lireContexte(f));
  for (const k of CHAMPS_PROPOSES) {
    const el = $(`#ev-${k}`, f);
    const v = sortie[k];
    if (!el || v === undefined || el.dataset.touche === '1') continue;
    if (k === 'deroule') { remplirDeroule(f, v.map(([h, x]) => ({ hm: hhmmDe(h), t: x }))); continue; }
    const t = Array.isArray(v) ? v.join('\n') : String(v);
    el.value = el.maxLength > 0 ? t.slice(0, el.maxLength) : t;
  }
}

/* ---------- Page ---------- */
function pageAssistantFete() {
  const cartes = CATEGORIES_FETE.map(c => `<label class="as-genre"><input type="radio" name="as-genre" value="${c.cle}"><span class="icone-tuile as-genre__illu" aria-hidden="true">${illu(c.illu)}</span><span class="as-genre__txt"><b>${c.nom}</b><span>${c.ex}</span></span></label>`).join('');
  const champ = (cle, libelle, valeur, opts = {}) => champTexte(`ev-${cle}`, libelle, valeur, { erreur: 'À remplir.', ...opts });
  const grandChamp = (cle, libelle, aide, { lignes = 3, erreur = 'À remplir.', max = 0, facultatif = false } = {}) => `<div class="champ"><label for="ev-${cle}">${libelle}${facultatif ? ' <span class="facultatif">(facultatif)</span>' : ''}</label><textarea id="ev-${cle}" rows="${lignes}"${max ? ` maxlength="${max}"` : ''} aria-describedby="ev-${cle}-err"></textarea>${aide ? `<p class="aide">${aide}</p>` : ''}<p class="erreur" id="ev-${cle}-err" hidden>${erreur}</p></div>`;
  return `${bandeCoulisses('nouvelle')}
  ${entete({ titre: 'Nouvelle fête', chapo: 'En quelques étapes : elle apparaît sur le site dès l’enregistrement.', retour: ['#/benevoles/evenements', 'Événements'] })}
  <section class="bloc bloc--serre"><div class="wrap--etroit">
    <form class="formulaire assistant" data-form="evenement" data-id="" data-etapes="${ETAPES_FETE.length}" data-etape="1" novalidate>
      <div class="assistant__tete">
        <p class="assistant__compteur" id="as-compteur" aria-live="polite">Étape 1 sur ${ETAPES_FETE.length} · ${ETAPES_FETE[0]}</p>
        <div class="assistant__barre" aria-hidden="true"><span id="as-barre" style="width:${100 / ETAPES_FETE.length}%"></span></div>
      </div>

      <section class="assistant__etape" data-etape="1" aria-labelledby="as-t1">
        <h2 class="h-moyen" id="as-t1" tabindex="-1">${ETAPES_FETE[0]}</h2>
        <p class="aide">Selon votre choix, nous posons les questions qui comptent pour ce genre de fête.</p>
        <fieldset class="groupe"><legend class="sr-only">Genre de fête</legend><div class="as-genres">${cartes}</div></fieldset>
        <p class="erreur" id="as-genre-err" hidden>Choisissez un genre de fête pour continuer.</p>
      </section>

      <section class="assistant__etape" data-etape="2" aria-labelledby="as-t2" hidden>
        <h2 class="h-moyen" id="as-t2" tabindex="-1">${ETAPES_FETE[1]}</h2>
        <input type="hidden" id="ev-categorie" value=""><input type="hidden" id="ev-illu" value="village">
        <div class="grille-champs">
          ${champ('titre', 'Nom de la fête', '', { max: 80, erreur: 'Donnez un nom à la fête.' })}
        </div>
        <fieldset class="groupe groupe--quand"><legend class="legende">Début</legend>
          <div class="grille-champs">
            <div class="champ"><label for="ev-date">Jour</label><input id="ev-date" type="date" value="${dateParDefaut()}" required aria-describedby="as-date-alerte ev-date-err"><p class="erreur" id="ev-date-err" hidden>Choisissez une date à venir.</p></div>
            ${champ('debut', 'Heure', '14:00', { type: 'time', erreur: 'Indiquez l’heure de début.' })}
          </div>
          <p class="aide as-alerte" id="as-date-alerte" hidden></p>
        </fieldset>
        <fieldset class="groupe groupe--quand"><legend class="legende">Fin</legend>
          <div class="grille-champs">
            <div class="champ"><label for="ev-dateFin">Jour</label><input id="ev-dateFin" type="date" value="${dateParDefaut()}" required aria-describedby="ev-dateFin-err"><p class="erreur" id="ev-dateFin-err" hidden>La fin ne peut pas précéder le début.</p></div>
            ${champ('fin', 'Heure', '18:00', { type: 'time', erreur: 'Indiquez l’heure de fin, après le début.' })}
          </div>
          <p class="aide" id="as-duree" aria-live="polite"></p>
        </fieldset>
        ${champLieu('ev-lieu', 'Salle des fêtes')}
      </section>

      <section class="assistant__etape" data-etape="3" aria-labelledby="as-t3" hidden>
        <h2 class="h-moyen" id="as-t3" tabindex="-1">${ETAPES_FETE[2]}</h2>
        <p class="aide" id="as-intro"></p>
        <div class="assistant__questions" id="as-questions"></div>
      </section>

      <section class="assistant__etape" data-etape="4" aria-labelledby="as-t4" hidden>
        <h2 class="h-moyen" id="as-t4" tabindex="-1">${ETAPES_FETE[3]}</h2>
        <label class="case"><input type="checkbox" id="ev-gratuit"> <span id="as-gratuit-txt">Gratuit</span></label>
        <div class="grille-champs">
          <div id="ev-prix-champ">${champTexte('ev-prix', 'Prix', '', { max: 20, erreur: 'Indiquez le prix (10 €).', facultatif: true })}</div>
          ${champTexte('ev-prixDetail', 'Précision du prix', '', { max: 40, facultatif: true })}
        </div>
        <div class="assistant__questions" id="as-questions-tarif"></div>
        ${grandChamp('tarifs', 'Détail des tarifs', 'Préparé pour vous, une ligne par tarif : modifiez-le si besoin.', { lignes: 3, erreur: 'Huit tarifs au plus, de 120 caractères chacun.', facultatif: true })}
        <div class="champ"><label for="ev-helloasso">Lien de la billetterie HelloAsso <span class="facultatif">(facultatif)</span></label>
          <input id="ev-helloasso" type="url" value="" maxlength="300" placeholder="https://www.helloasso.com/associations/…" aria-describedby="ev-helloasso-aide ev-helloasso-err">
          <p class="aide" id="ev-helloasso-aide">Copiez l’adresse de la page publique de la campagne HelloAsso. Sans lien, on réserve par téléphone.</p>
          <p class="erreur" id="ev-helloasso-err" hidden>Ce lien doit commencer par https://www.helloasso.com/</p></div>
        <fieldset class="groupe"><legend class="legende">Réservations</legend>
          <div class="choix choix--2"><label><input type="radio" name="ev-statut" value="ouvert" checked> Ouvertes dès maintenant</label><label><input type="radio" name="ev-statut" value="bientot"> Bientôt (s’ouvrent à une date)</label></div></fieldset>
        <div id="ev-ouverture-champ" hidden><fieldset class="groupe groupe--quand"><legend class="legende">Ouverture des réservations</legend>
          <div class="grille-champs">
            ${champTexte('ev-ouverture', 'Jour', '', { type: 'date', erreur: 'Choisissez un jour d’ouverture, avant la fête.', facultatif: true })}
            ${champTexte('ev-ouvertureHeure', 'Heure', '09:00', { type: 'time', erreur: 'Le jour de la fête, l’heure doit précéder le début.', facultatif: true })}
          </div></fieldset></div>
      </section>

      <section class="assistant__etape" data-etape="5" aria-labelledby="as-t5" hidden>
        <h2 class="h-moyen" id="as-t5" tabindex="-1">${ETAPES_FETE[4]}</h2>
        <p class="aide">Nous avons préparé une proposition à partir de vos réponses : changez ce que vous voulez.</p>
        ${champDeroule([])}
        <div class="grille-champs">
          ${champ('pourQui', 'Pour qui', '', { max: 100 })}
          ${champ('acces', 'Accès', '', { max: 120 })}
        </div>
        ${champTexte('ev-benevoles', 'Appel aux bénévoles', '', { max: 160, facultatif: true })}
      </section>

      <section class="assistant__etape" data-etape="6" aria-labelledby="as-t6" hidden>
        <h2 class="h-moyen" id="as-t6" tabindex="-1">${ETAPES_FETE[5]}</h2>
        <dl class="as-recap" id="as-recap"></dl>
        ${champ('type', 'En une ligne', '', { max: 100, erreur: 'Décrivez la fête en une ligne.' })}
        <div class="champ"><label for="ev-resume">Résumé (affiché sur l’affiche)</label><textarea id="ev-resume" rows="3" maxlength="300" required aria-describedby="ev-resume-err"></textarea><p class="erreur" id="ev-resume-err" hidden>Écrivez un court résumé.</p></div>
        <div class="champ"><label for="as-illu">Illustration</label><select id="as-illu">${ILLUS_FETES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
      </section>

      <p class="erreur erreur-envoi" id="ev-err" role="alert" hidden></p>
      <div class="boutons assistant__nav">
        <button class="btn" type="submit" id="as-suite">Continuer</button>
        <a class="btn btn--contour" id="as-annuler" href="#/benevoles/evenements">Annuler</a>
        <button class="btn btn--contour" type="button" id="as-retour" data-action="as-retour" hidden>${ICO.retour} Retour</button>
      </div>
    </form>
  </div></section>`;
}

/* ---------- Navigation ---------- */
function assistantAller(f, n, { focus = true } = {}) {
  const total = Number(f.dataset.etapes);
  f.dataset.etape = n;
  $$('.assistant__etape', f).forEach(s => { s.hidden = Number(s.dataset.etape) !== n; });
  $('#as-compteur', f).textContent = `Étape ${n} sur ${total} · ${ETAPES_FETE[n - 1]}`;
  $('#as-barre', f).style.width = `${(n / total) * 100}%`;
  $('#as-retour', f).hidden = n === 1;
  $('#as-annuler', f).hidden = n !== 1;
  $('#as-suite', f).innerHTML = n === total ? `${ICO.ok} Créer la fête` : 'Continuer';
  if (n === 2) assistantAlerteDate(f);
  if (n === 5) majJoursDeroule(f);
  if (n === total) assistantRecap(f);
  if (focus) { f.scrollIntoView({ block: 'start' }); $(`#as-t${n}`, f).focus({ preventScroll: true }); }
}

function assistantRecap(f) {
  const v = id => $(`#ev-${id}`, f).value.trim();
  const gratuit = $('#ev-gratuit', f).checked;
  const bientot = $('input[name=ev-statut]:checked', f).value === 'bientot';
  const lignes = [
    ['Genre', v('categorie')],
    ['Fête', v('titre')],
    ['Quand', v('dateFin') > v('date')
      ? `Du ${dateLongue(v('date'))} à ${heureTexte(minutesDe(v('debut')))} au ${dateLongue(v('dateFin'))} à ${heureTexte(minutesDe(v('fin')))}`
      : `${dateLongue(v('date'))}, de ${heureTexte(minutesDe(v('debut')))} à ${heureTexte(minutesDe(v('fin')))}`],
    ['Où', v('lieu')],
    ['Tarif', gratuit ? 'Gratuit' : `${v('prix')}${v('prixDetail') ? ` (${v('prixDetail')})` : ''}`],
    ['Réservation', `${v('helloasso') ? 'En ligne (HelloAsso)' : 'Par téléphone'}${bientot ? `, ouverte le ${dateLongue(v('ouverture'))}${v('ouvertureHeure') ? ` à ${heureTexte(minutesDe(v('ouvertureHeure')))}` : ''}` : ''}`],
    ['Programme', lireDeroule(f).length ? `${lireDeroule(f).length} moments au déroulé` : 'Pas de déroulé'],
  ];
  $('#as-recap', f).innerHTML = lignes.map(([k, t]) => `<div><dt>${k}</dt><dd>${echapper(t)}</dd></div>`).join('');
  $('#ev-illu', f).value = $('#as-illu', f).value;
}

// Contrôle les champs d'une étape ; renvoie vrai si tout est bon
function assistantVerifier(f, n) {
  if (n === 1) { const ko = !categorieFete(f); $('#as-genre-err', f).hidden = !ko; return !ko; }
  const ids = { 2: ['titre', 'date', 'debut', 'dateFin', 'fin', 'lieu'], 4: ['prix', 'tarifs', 'helloasso', 'ouverture', 'ouvertureHeure'], 5: ['deroule', 'pourQui', 'acces'], 6: ['type', 'resume'] }[n];
  const kos = ids ? verifierEvenement(f, lireFormEvenement(f), ids) : [];
  if (n === 3) {
    const cat = categorieFete(f);
    for (const q of cat.questions.filter(x => !x.etape || x.etape === 3)) {
      const el = $(`#q-${q.id}`, f);
      if (!el || q.t === 'oui' || q.t === 'choix') continue;
      const ko = (!q.f && !el.value.trim()) || (q.t === 'nombre' && (Number(el.value) < q.min || Number(el.value) > q.max)) || (q.id === 'parcours' && !nombres(el.value).length);
      if (marquer(el, $(`#q-${q.id}-err`, f), ko)) kos.push(`q-${q.id}`);
    }
  }
  if (kos.length) { const k = $(`#${kos[0].startsWith('q-') ? kos[0] : `ev-${kos[0]}`}`, f); if (k) k.focus(); }
  return !kos.length;
}

// Un champ en défaut dans une étape cachée : on y revient
function assistantMontrer(f, champ) {
  const etape = champ && champ.closest('.assistant__etape');
  if (etape && etape.hidden) assistantAller(f, Number(etape.dataset.etape), { focus: false });
}

function assistantSuivant(f) {
  const n = Number(f.dataset.etape);
  if (!assistantVerifier(f, n)) return;
  recalculerFiche(f);
  assistantAller(f, n + 1);
}

function assistantChoisir(f, cle) {
  const cat = CATEGORIES_FETE.find(c => c.cle === cle);
  if (!cat) return;
  f.dataset.categorie = cat.cle;
  f.dataset.couleur = cat.couleur;
  $('#as-genre-err', f).hidden = true;
  $('#ev-categorie', f).value = cat.cle === 'autre' ? '' : cat.nom;
  $('#ev-illu', f).value = cat.illu;
  $('#as-illu', f).value = cat.illu;
  $$('[data-touche]', f).forEach(x => { delete x.dataset.touche; });
  // Les habitudes du genre de fête, sauf pour ce que l'on a déjà saisi soi-même
  const libre = id => $(`#ev-${id}`, f).dataset.perso !== '1';
  if (libre('debut')) $('#ev-debut', f).value = cat.debut;
  if (libre('fin')) $('#ev-fin', f).value = heureDe(minutesDe(cat.debut) + cat.duree);
  if (libre('lieu')) $('#ev-lieu', f).value = cat.lieu;
  if (libre('prix')) $('#ev-prix', f).value = cat.prix;
  if ($('#ev-gratuit', f).dataset.perso !== '1') { $('#ev-gratuit', f).checked = cat.gratuit; $('#ev-prix-champ', f).hidden = cat.gratuit; }
  $('#ev-titre', f).placeholder = cat.titre;
  $('#ev-lieu', f).placeholder = cat.lieu;
  $('#as-intro', f).textContent = cat.intro;
  $('#as-questions', f).innerHTML = cat.questions.filter(q => !q.etape || q.etape === 3).map(htmlQuestion).join('');
  const tarif = cat.questions.filter(q => q.etape === 4);
  $('#as-questions-tarif', f).innerHTML = tarif.map(htmlQuestion).join('');
  $('#as-gratuit-txt', f).textContent = cat.cle === 'videgrenier' ? 'Entrée gratuite pour les visiteurs' : 'Gratuit';
  recalculerFiche(f);
}

/* ---------- Réactions de la page ---------- */
const dansAssistant = ev => ev.target.closest && ev.target.closest('form.assistant');
document.addEventListener('change', ev => {
  const f = dansAssistant(ev);
  if (!f) return;
  const t = ev.target;
  if (t.name === 'as-genre') { assistantChoisir(f, t.value); return; }
  if (t.id === 'as-illu') { $('#ev-illu', f).value = t.value; return; }
  if (t.id === 'ev-gratuit') t.dataset.perso = '1';
  if (t.closest('#ev-deroule')) { $('#ev-deroule', f).dataset.touche = '1'; return; }
  if (t.id === 'ev-date') { assistantAlerteDate(f); assistantSuivreFin(f); }
  if (t.id === 'ev-dateFin') t.dataset.perso = '1';
  if (t.id === 'ev-date' || t.id === 'ev-dateFin') majJoursDeroule(f);
  if (t.id === 'ev-debut' && $('#ev-fin', f).dataset.perso !== '1' && categorieFete(f)) $('#ev-fin', f).value = heureDe(minutesDe(t.value) + categorieFete(f).duree);
  recalculerFiche(f);
});
document.addEventListener('input', ev => {
  const f = dansAssistant(ev);
  if (!f) return;
  const t = ev.target;
  const cle = t.id && t.id.startsWith('ev-') ? t.id.slice(3) : '';
  if (t.closest('#ev-deroule')) { $('#ev-deroule', f).dataset.touche = '1'; return; }   // déroulé modifié à la main
  if (CHAMPS_PROPOSES.includes(cle)) { t.dataset.touche = '1'; return; }   // modifié à la main : on n'y retouche plus
  if (CHAMPS_HABITUELS.includes(cle)) t.dataset.perso = '1';
  if (t.id === 'ev-debut' && $('#ev-fin', f).dataset.perso !== '1' && categorieFete(f)) $('#ev-fin', f).value = heureDe(minutesDe(t.value) + categorieFete(f).duree);
  recalculerFiche(f);
});

// La date de fin suit la date de début tant qu'on n'y a pas touché (ou si elle passerait avant)
function assistantSuivreFin(f) {
  const fin = $('#ev-dateFin', f);
  const date = $('#ev-date', f).value;
  if (date && (fin.dataset.perso !== '1' || fin.value < date)) fin.value = date;
}

// Dit en clair la durée de la fête, pour repérer une erreur de jour
function assistantDuree(f) {
  const el = $('#as-duree', f);
  const date = $('#ev-date', f).value, dateFin = $('#ev-dateFin', f).value;
  const deb = $('#ev-debut', f).value, fin = $('#ev-fin', f).value;
  if (!date || !dateFin || !deb || !fin) { el.textContent = ''; return; }
  const jours = Math.round((new Date(dateFin) - new Date(date)) / 864e5);
  el.textContent = jours > 0 ? `La fête dure ${jours + 1} jours : elle se termine ${jours === 1 ? 'le lendemain' : `${jours} jours plus tard`}.` : '';
}

// Prévient si une autre fête a lieu le même jour
function assistantAlerteDate(f) {
  const date = $('#ev-date', f).value;
  const memes = date ? EVENEMENTS.filter(e => e.date === date) : [];
  const el = $('#as-date-alerte', f);
  el.hidden = !memes.length;
  el.textContent = memes.length ? `Attention : ${enListe(memes.map(e => `« ${e.titre} »`))} ${memes.length > 1 ? 'ont' : 'a'} déjà lieu ce jour-là.` : '';
}
