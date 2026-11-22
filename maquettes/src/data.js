/* =====================================================================
   Données de démonstration — TOUS les noms, prix, horaires et lieux
   précis sont fictifs et à remplacer par les vraies informations.
   Les manifestations et étapes d'organisation reprennent les documents
   « SITE INTERNET » et « AGENDA PARTAGÉ CDF ».
   ===================================================================== */

// « Aujourd'hui » figé pour la maquette (comptes à rebours reproductibles)
const AUJOURDHUI = new Date(2026, 10, 22, 10, 0);

const CONTACT = {
  tel: '02 41 00 00 00', // espaces insécables : le numéro reste sur une ligne
  telHref: 'tel:+33241000000',
  telNom: 'Martine, présidente',
  email: 'contact@exemple.fr',
  adresse: 'Mairie de Soulaines-sur-Aubance',
  ville: '49610 Soulaines-sur-Aubance',
  facebook: 'https://www.facebook.com/',
  instagram: 'https://www.instagram.com/',
};

const EVENEMENTS = [
  {
    id: 'belote',
    categorie: 'Concours de cartes',
    titre: 'Concours de belote',
    affiche: ['Concours', 'de belote'],
    type: 'Concours de cartes en équipes de deux',
    date: '2027-01-23', debut: '14:00', fin: '19:00', heure: '14 h',
    lieu: 'Salle des fêtes',
    gratuit: false, prix: '10 €', prixDetail: 'par équipe',
    tarifs: ['10 € par équipe de deux joueurs', 'Des lots pour toutes les équipes'],
    cta: 'Je réserve ma place',
    statut: 'ouvert',
    couleur: 'terre', illu: 'cartes',
    resume: 'Quatre parties, des lots pour toutes les équipes et la buvette des bénévoles.',
    pourQui: 'Tout public, débutants bienvenus',
    acces: 'Plain-pied, parking à 50 m',
    deroule: [['13 h 30', 'Accueil et inscription des équipes'], ['14 h', 'Début des parties'], ['16 h 30', 'Pause goûter à la buvette'], ['18 h 30', 'Remise des lots']],
    benevoles: 'Il manque des bras à la buvette.',
  },
  {
    id: 'rando',
    categorie: 'Randonnée',
    titre: 'La Petite Vadrouille',
    affiche: ['La Petite', 'Vadrouille'],
    type: 'Randonnée, deux parcours de 5 ou 12 km',
    date: '2027-04-10', debut: '09:00', fin: '13:00', heure: '9 h',
    lieu: 'Départ de la salle des fêtes',
    gratuit: true, prix: 'Gratuit', prixDetail: 'ravitaillement offert',
    tarifs: ['Gratuit', 'Ravitaillement de produits locaux à mi-parcours'],
    cta: 'Je participe',
    statut: 'ouvert',
    couleur: 'vert', illu: 'rando',
    resume: 'Deux boucles balisées le long de l’Aubance, ravitaillement local à mi-chemin.',
    pourQui: 'Tous niveaux, poussettes sur le 5 km',
    acces: 'Bonnes chaussures pour le 12 km',
    deroule: [['8 h 30', 'Accueil, café et remise des plans'], ['9 h', 'Départ du 12 km'], ['10 h', 'Départ du 5 km'], ['12 h 30', 'Verre de l’amitié à l’arrivée']],
    benevoles: 'Il manque deux personnes au ravitaillement.',
  },
  {
    id: 'petanque',
    categorie: 'Concours de pétanque',
    titre: 'Pointer, tirer et partager !',
    affiche: ['Pointer,', 'tirer et', 'partager !'],
    type: 'Concours de pétanque en doublettes',
    date: '2027-05-01', debut: '14:00', fin: '19:00', heure: '14 h',
    lieu: 'Terrain de boules du bourg',
    gratuit: true, prix: 'Gratuit', prixDetail: 'inscription conseillée',
    tarifs: ['Gratuit', 'Doublettes formées entre amis ou tirées au sort'],
    cta: 'Je participe',
    statut: 'ouvert',
    couleur: 'creme', illu: 'boules',
    resume: 'Un après-midi de boules pour tous les âges, avec crêpes et buvette.',
    pourQui: 'Dès 8 ans',
    acces: 'Bancs à l’ombre, toilettes proches',
    deroule: [['13 h 30', 'Inscription des doublettes'], ['14 h', 'Premières parties'], ['17 h', 'Demi-finales et crêpes'], ['18 h 30', 'Finale et remise des prix']],
    benevoles: 'On cherche quelqu’un pour la table de marque.',
  },
  {
    id: 'vagabond',
    categorie: 'Concerts et animations',
    titre: 'Vagabond’arts',
    affiche: ['Vagabond’', 'arts'],
    type: 'Concerts et animations',
    date: '2027-06-27', debut: '15:00', fin: '23:00', heure: '15 h',
    lieu: 'Dans les rues du bourg',
    gratuit: false, prix: '8 €', prixDetail: 'par adulte',
    tarifs: ['8 € par adulte', 'Gratuit pour les moins de 12 ans'],
    cta: 'Je réserve ma place',
    statut: 'bientot', ouverture: '2027-03-01',
    couleur: 'terre', illu: 'guitare',
    resume: 'Musiciens, artistes de rue et ateliers pour les enfants, jusqu’à la nuit.',
    pourQui: 'Tous les âges',
    acces: 'Sans marches, espace calme',
    deroule: [['15 h', 'Ateliers pour les enfants'], ['17 h', 'Spectacles de rue'], ['19 h', 'Restauration sur place'], ['20 h 30', 'Concert du soir']],
    benevoles: 'Inscriptions des bénévoles en mars.',
  },
  {
    id: 'guinguette',
    categorie: 'Repas et bal populaire',
    titre: 'Guinguette de la Pièce de Colombe',
    affiche: ['Guinguette', 'de la Pièce', 'de Colombe'],
    type: 'Repas, bal et lampions',
    date: '2027-07-14', debut: '19:00', fin: '23:59', heure: '19 h',
    lieu: 'Pièce de Colombe',
    gratuit: false, prix: '15 €', prixDetail: 'le repas adulte',
    tarifs: ['Repas adulte : 15 €', 'Repas enfant : 7 €', 'Bal gratuit, ouvert à tous'],
    cta: 'Je réserve ma place',
    statut: 'bientot', ouverture: '2027-05-01',
    couleur: 'vert', illu: 'lampions',
    resume: 'Repas champêtre, bal jusqu’à minuit et défilé de lampions.',
    pourQui: 'Tout le village',
    acces: 'Tables accessibles, parking fléché',
    deroule: [['19 h', 'Apéritif en musique'], ['20 h', 'Repas champêtre'], ['22 h', 'Défilé des lampions'], ['22 h 30', 'Bal populaire']],
    benevoles: 'Inscriptions des bénévoles en mai.',
  },
  {
    id: 'ranconte',
    categorie: 'Balade contée',
    titre: 'Soulaines Ran’conte',
    affiche: ['Soulaines', 'Ran’conte'],
    type: 'Balade contée',
    date: '2027-10-16', debut: '15:00', fin: '17:30', heure: '15 h',
    lieu: 'Départ devant l’église',
    gratuit: true, prix: 'Gratuit', prixDetail: 'sur inscription',
    tarifs: ['Gratuit, sur inscription (60 places)'],
    cta: 'Je participe',
    statut: 'ouvert',
    couleur: 'creme', illu: 'livre',
    resume: 'Quatre kilomètres de chemins, une histoire à chaque halte.',
    pourQui: 'Familles, dès 5 ans',
    acces: 'Chemins plats, pauses assises',
    deroule: [['15 h', 'Départ devant l’église'], ['15 h 30', 'Premier conte au lavoir'], ['16 h 30', 'Goûter au bord de l’Aubance'], ['17 h 30', 'Retour au bourg']],
    benevoles: 'Inscriptions des bénévoles en septembre.',
  },
];

const ALBUMS = [
  { id: 'ranconte-2026', annee: 2026, titre: 'Soulaines Ran’conte', date: '2026-10-17', photos: 36, videos: 1, illu: 'livre', couleur: 'creme',
    recit: 'Quatre conteurs et soixante-dix promeneurs.' },
  { id: 'guinguette-2026', annee: 2026, titre: 'Guinguette de la Pièce de Colombe', date: '2026-07-14', photos: 84, videos: 2, illu: 'lampions', couleur: 'vert',
    recit: '260 repas et un bal jusqu’à minuit.' },
  { id: 'vagabond-2026', annee: 2026, titre: 'Vagabond’arts', date: '2026-06-28', photos: 52, videos: 3, illu: 'guitare', couleur: 'terre',
    recit: 'Six groupes et des jongleurs place de l’église.' },
  { id: 'petanque-2026', annee: 2026, titre: 'Pointer, tirer et partager !', date: '2026-05-01', photos: 41, videos: 0, illu: 'boules', couleur: 'creme',
    recit: 'Trente-deux doublettes, une finale au dernier mène.' },
  { id: 'rando-2026', annee: 2026, titre: 'La Petite Vadrouille', date: '2026-04-11', photos: 63, videos: 1, illu: 'rando', couleur: 'vert',
    recit: '212 marcheurs sur deux parcours.' },
  { id: 'belote-2026', annee: 2026, titre: 'Concours de belote', date: '2026-01-24', photos: 28, videos: 0, illu: 'cartes', couleur: 'terre',
    recit: 'Quarante équipes, des lots pour tous.' },
  { id: 'guinguette-2025', annee: 2025, titre: 'Guinguette de la Pièce de Colombe', date: '2025-07-14', photos: 70, videos: 1, illu: 'lampions', couleur: 'vert', recit: '' },
  { id: 'vagabond-2025', annee: 2025, titre: 'Vagabond’arts', date: '2025-06-29', photos: 47, videos: 2, illu: 'guitare', couleur: 'terre', recit: '' },
  { id: 'rando-2025', annee: 2025, titre: 'La Petite Vadrouille', date: '2025-04-12', photos: 58, videos: 0, illu: 'rando', couleur: 'vert', recit: '' },
  { id: 'belote-2025', annee: 2025, titre: 'Concours de belote', date: '2025-01-25', photos: 22, videos: 0, illu: 'cartes', couleur: 'terre', recit: '' },
  { id: 'guinguette-2024', annee: 2024, titre: 'Guinguette de la Pièce de Colombe', date: '2024-07-14', photos: 65, videos: 1, illu: 'lampions', couleur: 'vert', recit: '' },
  { id: 'rando-2024', annee: 2024, titre: 'La Petite Vadrouille', date: '2024-04-13', photos: 40, videos: 0, illu: 'rando', couleur: 'vert', recit: '' },
  { id: 'belote-2024', annee: 2024, titre: 'Concours de belote', date: '2024-01-27', photos: 19, videos: 0, illu: 'cartes', couleur: 'terre', recit: '' },
];

const MEMBRES = [
  { id: 'martine', prenom: 'Martine', role: 'bureau', fonction: 'Présidente' },
  { id: 'karim', prenom: 'Karim', role: 'bureau', fonction: 'Vice-président' },
  { id: 'bernard', prenom: 'Bernard', role: 'bureau', fonction: 'Trésorier' },
  { id: 'sophie', prenom: 'Sophie', role: 'bureau', fonction: 'Secrétaire' },
  { id: 'helene', prenom: 'Hélène', role: 'bureau', fonction: 'Secrétaire adjointe' },
  { id: 'jeanpaul', prenom: 'Jean-Paul', role: 'bureau', fonction: 'Membre du bureau' },
  { id: 'nadia', prenom: 'Nadia', role: 'benevole' },
  { id: 'chloe', prenom: 'Chloé', role: 'benevole' },
  { id: 'yann', prenom: 'Yann', role: 'benevole' },
  { id: 'christelle', prenom: 'Christelle', role: 'benevole' },
  { id: 'stephane', prenom: 'Stephane', role: 'benevole' },
  { id: 'elodie', prenom: 'Élodie', role: 'benevole' },
  { id: 'michel', prenom: 'Michel', role: 'benevole' },
  { id: 'agnes', prenom: 'Agnès', role: 'benevole' },
  { id: 'thomas', prenom: 'Thomas', role: 'benevole' },
  { id: 'fatou', prenom: 'Fatou', role: 'benevole' },
  { id: 'gerard', prenom: 'Gérard', role: 'benevole' },
];

// Codes de démonstration (le vrai code est remis par le bureau)
const CODES = { FETE27: 'benevole', BUREAU27: 'bureau' };

/* Étapes d'organisation. acces : 'info' (réunion, sans inscription),
   'bureau' (réservé aux membres du bureau), 'tous' (bureau + bénévoles). */
const ORGA = {
  belote: [
    { id: 'b1', titre: 'Réunion de préparation', date: '2026-11-20', acces: 'info' },
    { id: 'b2', titre: 'Réservation de la salle', date: '2026-11-20', acces: 'bureau', places: 1, inscrits: ['martine'] },
    { id: 'b3', titre: 'Communication papier', date: '2026-12-01', acces: 'bureau', places: 2, inscrits: ['sophie'], note: 'Affiches et flyers chez les commerçants' },
    { id: 'b4', titre: 'Communication en ligne', date: '2026-12-01', acces: 'bureau', places: 1, inscrits: [], note: 'Site, Facebook, Instagram' },
    { id: 'b5', titre: 'Réunion d’organisation', date: '2027-01-08', acces: 'info' },
    { id: 'b6', titre: 'Achats producteurs', date: '2027-01-11', acces: 'bureau', places: 2, inscrits: ['bernard'] },
    { id: 'b7', titre: 'Achats Hyper U', date: '2027-01-11', acces: 'bureau', places: 2, inscrits: [] },
    { id: 'b8', titre: 'Préparation de la restauration', date: '2027-01-22', heure: '17 h – 20 h', acces: 'tous', places: 4, inscrits: ['helene', 'agnes'] },
    { id: 'b9', titre: 'Installation de la salle', date: '2027-01-23', heure: '9 h – 12 h', acces: 'tous', places: 6, inscrits: ['karim', 'yann', 'thomas'] },
    { id: 'b10', titre: 'Point restauration', date: '2027-01-23', heure: '13 h – 19 h', acces: 'tous', places: 3, inscrits: ['chloe'] },
    { id: 'b11', titre: 'Point buvette', date: '2027-01-23', heure: '13 h – 19 h', acces: 'tous', places: 3, inscrits: ['christelle', 'nadia'] },
    { id: 'b12', titre: 'Pendant le concours : accueil et tables', date: '2027-01-23', heure: '13 h 30 – 19 h', acces: 'tous', places: 4, inscrits: ['martine', 'fatou'] },
    { id: 'b13', titre: 'Rangement', date: '2027-01-23', heure: '19 h – 21 h', acces: 'tous', places: 6, inscrits: ['gerard', 'stephane'] },
  ],
  rando: [
    { id: 'r1', titre: 'Réunion de préparation', date: '2027-01-15', acces: 'info' },
    { id: 'r2', titre: 'Réservation de la salle', date: '2027-01-15', acces: 'bureau', places: 1, inscrits: ['martine'] },
    { id: 'r3', titre: 'Communication papier', date: '2027-03-08', acces: 'bureau', places: 2, inscrits: [] },
    { id: 'r4', titre: 'Communication en ligne', date: '2027-03-08', acces: 'bureau', places: 1, inscrits: ['sophie'] },
    { id: 'r5', titre: 'Repérage des 2 parcours', date: null, acces: 'bureau', places: 3, inscrits: ['karim'] },
    { id: 'r6', titre: 'Réunion d’organisation', date: '2027-03-26', acces: 'info' },
    { id: 'r7', titre: 'Achats producteurs', date: '2027-04-06', acces: 'bureau', places: 2, inscrits: [] },
    { id: 'r8', titre: 'Achats Hyper U', date: '2027-04-06', acces: 'bureau', places: 2, inscrits: [] },
    { id: 'r9', titre: 'Installation du balisage', date: '2027-04-09', acces: 'bureau', places: 3, inscrits: ['karim'] },
    { id: 'r10', titre: 'Installation de la salle', date: '2027-04-09', heure: '17 h – 19 h', acces: 'tous', places: 4, inscrits: [] },
    { id: 'r11', titre: 'Pendant la randonnée : accueil et départs', date: '2027-04-10', heure: '8 h – 13 h', acces: 'tous', places: 4, inscrits: ['helene'] },
    { id: 'r12', titre: 'Point ravitaillement', date: '2027-04-10', heure: '9 h 30 – 12 h', acces: 'tous', places: 3, inscrits: ['agnes'] },
    { id: 'r13', titre: 'Voiture balai', date: '2027-04-10', heure: '9 h – 13 h', acces: 'tous', places: 1, inscrits: [] },
    { id: 'r14', titre: 'Point buvette', date: '2027-04-10', heure: '11 h – 13 h 30', acces: 'tous', places: 2, inscrits: ['nadia'] },
    { id: 'r15', titre: 'Rangement de la salle', date: '2027-04-10', heure: '13 h 30 – 15 h', acces: 'tous', places: 4, inscrits: [] },
    { id: 'r16', titre: 'Ramassage du balisage', date: '2027-04-11', acces: 'tous', places: 3, inscrits: [] },
  ],
  petanque: [
    { id: 'p1', titre: 'Réunion de préparation', date: '2027-02-12', acces: 'info' },
    { id: 'p2', titre: 'Communication papier', date: '2027-04-01', acces: 'bureau', places: 2, inscrits: [] },
    { id: 'p3', titre: 'Installation du terrain', date: '2027-05-01', heure: '10 h – 12 h', acces: 'tous', places: 4, inscrits: [] },
    { id: 'p4', titre: 'Table de marque', date: '2027-05-01', heure: '13 h 30 – 19 h', acces: 'tous', places: 2, inscrits: ['bernard'] },
    { id: 'p5', titre: 'Point buvette et crêpes', date: '2027-05-01', heure: '14 h – 19 h', acces: 'tous', places: 3, inscrits: ['nadia'] },
    { id: 'p6', titre: 'Rangement', date: '2027-05-01', heure: '19 h – 20 h', acces: 'tous', places: 4, inscrits: [] },
  ],
};

/* Coups de main déjà donnés en 2026 (page « Mes missions », partie « Déjà faites ») */
const HISTORIQUE = [
  { titre: 'Point buvette', fete: 'Soulaines Ran’conte', date: '2026-10-17', qui: ['nadia', 'christelle', 'martine', 'gerard'] },
  { titre: 'Service du repas', fete: 'Guinguette de la Pièce de Colombe', date: '2026-07-14', qui: ['nadia', 'chloe', 'yann', 'karim', 'helene', 'stephane'] },
  { titre: 'Accueil des musiciens', fete: 'Vagabond’arts', date: '2026-06-28', qui: ['martine', 'sophie', 'chloe', 'fatou'] },
  { titre: 'Point ravitaillement', fete: 'La Petite Vadrouille', date: '2026-04-11', qui: ['agnes', 'michel', 'elodie', 'bernard', 'nadia'] },
  { titre: 'Rangement', fete: 'Concours de belote', date: '2026-01-24', qui: ['gerard', 'stephane', 'thomas', 'karim'] },
];

/* Manifestations créées depuis l'espace bénévoles et plannings encore en brouillon
   (visibles du seul bureau). Remplis au fil des actions, enregistrés sur l'appareil. */
const PERSO = [];
const BROUILLONS = {};

/* Modèles : chaque étape est placée à J-n de la manifestation.
   Le bureau choisit un modèle, saisit la date : tout le planning se calcule. */
const MODELES = {
  belote: { nom: 'Concours de belote', desc: '13 étapes, de J-64 au jour J', etapes: [
    ['Réunion de préparation', -64, 'info', 0], ['Réservation de la salle', -64, 'bureau', 1],
    ['Communication papier', -53, 'bureau', 2], ['Communication en ligne', -53, 'bureau', 1],
    ['Réunion d’organisation', -15, 'info', 0], ['Achats producteurs', -12, 'bureau', 2],
    ['Achats Hyper U', -12, 'bureau', 2], ['Préparation de la restauration', -1, 'tous', 4],
    ['Installation de la salle', 0, 'tous', 6], ['Point restauration', 0, 'tous', 3],
    ['Point buvette', 0, 'tous', 3], ['Pendant la manifestation', 0, 'tous', 4], ['Rangement', 0, 'tous', 6]] },
  rando: { nom: 'Randonnée', desc: '16 étapes, balisage compris', etapes: [
    ['Réunion de préparation', -85, 'info', 0], ['Réservation de la salle', -85, 'bureau', 1],
    ['Communication papier', -33, 'bureau', 2], ['Communication en ligne', -33, 'bureau', 1],
    ['Repérage des 2 parcours', -21, 'bureau', 3], ['Réunion d’organisation', -15, 'info', 0],
    ['Achats producteurs', -4, 'bureau', 2], ['Achats Hyper U', -4, 'bureau', 2],
    ['Installation du balisage', -1, 'bureau', 3], ['Installation de la salle', -1, 'tous', 4],
    ['Pendant la manifestation', 0, 'tous', 4], ['Point ravitaillement', 0, 'tous', 3],
    ['Voiture balai', 0, 'tous', 1], ['Point buvette', 0, 'tous', 2],
    ['Rangement de la salle', 0, 'tous', 4], ['Ramassage du balisage', 1, 'tous', 3]] },
  guinguette: { nom: 'Repas et bal', desc: '9 étapes, soirée en extérieur', etapes: [
    ['Réunion de préparation', -70, 'info', 0], ['Réservation du matériel', -60, 'bureau', 1],
    ['Communication papier', -40, 'bureau', 2], ['Communication en ligne', -40, 'bureau', 1],
    ['Achats producteurs', -3, 'bureau', 2], ['Montage des tables et lampions', 0, 'tous', 8],
    ['Service du repas', 0, 'tous', 6], ['Point buvette', 0, 'tous', 3], ['Rangement', 1, 'tous', 8]] },
  vide: { nom: 'Partir de zéro', desc: 'Une page blanche', etapes: [
    ['Réunion de préparation', -60, 'info', 0], ['Rangement', 0, 'tous', 4]] },
};

// Dessin proposé pour une nouvelle manifestation, selon le modèle choisi
const ILLU_MODELE = { belote: 'cartes', rando: 'rando', guinguette: 'lampions', vide: 'village' };
// Modèle proposé quand le bureau prépare le planning d'une fête déjà au programme
const MODELE_FETE = { cartes: 'belote', rando: 'rando', boules: 'vide', guitare: 'guinguette', lampions: 'guinguette', livre: 'rando' };

const PARTENAIRES = ['Mairie de Soulaines', 'Boulangerie', 'Ferme du coin', 'Supérette', 'Cave', 'Votre logo ici'];
