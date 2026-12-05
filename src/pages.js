/* =====================================================================
   Pages (rendu HTML). Chaque fonction renvoie le contenu de <main>.
   Principe : peu de mots, une information par ligne, les détails
   seulement là où on en a besoin.
   ===================================================================== */

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MOIS_TUILE = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

const d = iso => { const [y, m, j] = iso.split('-').map(Number); return new Date(y, m - 1, j); };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const jourTxt = x => (x.getDate() === 1 ? '1er' : String(x.getDate()));
const dateLongue = iso => { const x = d(iso); return `${JOURS[x.getDay()]} ${jourTxt(x)} ${MOIS[x.getMonth()]} ${x.getFullYear()}`; };
const dateCourte = iso => { const x = d(iso); return `${jourTxt(x)} ${MOIS[x.getMonth()]}`; };
const dateAbregee = iso => { const x = d(iso); return `${jourTxt(x)} ${MOIS_COURT[x.getMonth()]} ${x.getFullYear()}`; };
const dateMois = iso => { const x = d(iso); return `${cap(MOIS[x.getMonth()])} ${x.getFullYear()}`; };
const jourZero = () => new Date(AUJOURDHUI.getFullYear(), AUJOURDHUI.getMonth(), AUJOURDHUI.getDate());
const joursAvant = iso => Math.round((d(iso) - jourZero()) / 86400000);
// Un événement sur plusieurs jours reste « en cours » jusqu'à son dernier jour : on se fie à la date de fin, pas à celle de début
const finEvt = e => e.dateFin && e.dateFin > e.date ? e.dateFin : e.date;
const evtTermine = e => joursAvant(finEvt(e)) < 0;
const statutEvt = e => { const j = joursAvant(e.date); return j > 0 ? `J-${j}` : evtTermine(e) ? '' : 'Aujourd’hui'; };
const evt = id => EVENEMENTS.find(e => e.id === id);
// Public ou privé (le bureau gère les deux)
const evtTous = id => evt(id) || PRIVES.find(e => e.id === id);
const estPrive = e => !!e.visibilite && e.visibilite !== 'public';
// Illustration d'une fête : l'image envoyée par le bureau, sinon le dessin du village
const imagePerso = (id, alt = '') => `<img class="illu-perso" src="/api/evenement-image/${echapper(id)}" alt="${alt}" loading="lazy" decoding="async">`;
// Itinéraire vers le lieu affiché dans le bloc « Où » (la commune est ajoutée si elle n'y figure pas)
const urlItineraire = lieu => {
  const l = String(lieu || '').trim();
  const dest = /soulaines/i.test(l) ? l : `${l}, Soulaines-sur-Aubance`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
};
// Dans des liens ou blocs masqués aux lecteurs d'écran (le titre est écrit à côté) : le texte alternatif sert aux moteurs d'images
const illuEvt = (e, cls = '') => (e.image ? imagePerso(e.image, e.titre) : illu(e.illu, cls));
const badgeVisibilite = e => (e.visibilite === 'association' ? ' <span class="badge badge--gris">Association</span>' : estPrive(e) ? ` <span class="badge badge--gris">Privé : ${e.visibilite === 'bureau' ? 'bureau' : 'bureau et bénévoles'}</span>` : '');
const membre = id => MEMBRES.find(m => m.id === id);
const prenomDe = id => (membre(id) || { prenom: 'Ancien bénévole' }).prenom;
const pluriel = (n, s, p) => `${n} ${n > 1 ? (p || s + 's') : s}`;

const SAISONS = [
  { nom: 'Hiver', mois: [0, 1, 2], plage: 'de janvier à mars' },
  { nom: 'Printemps', mois: [3, 4, 5], plage: 'd’avril à juin' },
  { nom: 'Été', mois: [6, 7, 8], plage: 'de juillet à septembre' },
  { nom: 'Automne', mois: [9, 10, 11], plage: 'd’octobre à décembre' },
];

/* ---------- Dates : ce qui est à venir, ce qui est passé ---------- */
const parDateEvt = (a, b) => a.date.localeCompare(b.date);
const prochainsEvenements = () => EVENEMENTS.filter(e => !evtTermine(e)).sort(parDateEvt);
const anneesAlbums = () => [...new Set(albumsPublics().map(a => a.annee))].sort((a, b) => b - a);
const anneeDe = liste => (liste[0] ? d(liste[0].date) : AUJOURDHUI).getFullYear();
// Site en ligne : l'agenda (programmation annuelle) est réservé aux membres du bureau et aux bénévoles
const AGENDA_RESERVE = MODE === 'production';
// La lettre du comité n'est que sur l'accueil : « Être prévenu » y mène, jusqu'au formulaire
const LIEN_LETTRE = '#/?ancre=lettre';
const versReservations = () => (AGENDA_RESERVE ? ['#/reservations', 'Voir les réservations'] : ['#/agenda', 'Voir l’agenda']);
// « Bientôt » devient « ouvert » à la date d'ouverture, sans rien modifier dans les contenus
const statutDe = e => (e.statut === 'bientot' && e.ouverture && new Date(`${e.ouverture}T${e.ouvertureHeure || '00:00'}`) <= new Date() ? 'ouvert' : e.statut);
// « le 1 mars » ou « le 1 mars à 18 h »
const ouvertureTexte = e => (e.ouverture
  ? `Ouverture le ${dateCourte(e.ouverture)}${e.ouvertureHeure ? ` à ${e.ouvertureHeure.replace(':00', ' h').replace(':', ' h ')}` : ''}`
  : 'Ouverture prochainement');
const echapper = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* Description d'un événement : du HTML déjà nettoyé par le serveur (mise en forme du bureau), ou un ancien texte brut */
const resumeHtml = r => { const t = String(r == null ? '' : r).trim(); return /<\/?[a-z][^>]*>/i.test(t) ? t : !t ? '' : t.split(/\n{2,}/).map(x => `<p>${echapper(x.trim()).replace(/\n/g, '<br>')}</p>`).join(''); };
// Le même texte sans mise en forme (agenda, résumé pour les moteurs de recherche) ; lignes : garde les retours à la ligne
const resumeTexte = (r, lignes = false) => {
  const t = String(r == null ? '' : r).replace(/<(br|\/p|\/li|\/h2|\/h3|\/blockquote|hr)\b[^>]*>/gi, lignes ? '\n' : ' ').replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m, c) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': '’', nbsp: ' ' }[c]));
  return (lignes ? t.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n') : t.replace(/\s+/g, ' ')).trim();
};
// Réservation en ligne : toujours « ouverte » dans les maquettes ; sur le site, seulement si un lien HelloAsso est renseigné
const enLigne = e => MODE !== 'production' || !!e.helloasso;
// Carte de profil d'un réseau social : logo, nom, identifiant et petite icône qui renvoie vers le réseau
function integrationReseau(reseau, nom, url) {
  let u;
  try { u = new URL(url); } catch { u = null; }
  const ok = !!u && u.protocol === 'https:';
  const identifiant = reseau === 'instagram' && ok ? '@' + u.pathname.split('/').filter(Boolean)[0] : 'Page Facebook';
  const titre = reseau === 'instagram' ? 'CDF Soulaines-sur-Aubance' : 'Comité des Fêtes de Soulaines-sur-Aubance';
  const texte = reseau === 'instagram' ? 'Les coulisses en images' : 'Les nouvelles du comité';
  const carte = `<img class="reseau__logo" src="${LOGO}" alt="" width="64" height="64">
    <div class="reseau__texte"><b>${titre}</b><span>${identifiant}</span><span>${texte}</span></div>
    <span class="reseau__ico reseau__ico--${reseau}" aria-hidden="true">${ICO[reseau]}</span>`;
  return ok
    ? `<a class="reseau carte-blanche" href="${url}" target="_blank" rel="noopener" aria-label="${nom} : ${titre} (ouvre ${nom} dans un nouvel onglet)">${carte}</a>`
    : `<div class="reseau carte-blanche">${carte}</div>`;
}

// Adresse du formulaire HelloAsso à intégrer (iframe) : uniquement une page https helloasso.com, sinon rien
function urlWidgetHelloAsso(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !/^(www\.)?helloasso\.com$/.test(u.hostname)) return null;
    u.search = ''; u.hash = '';
    u.hostname = 'www.helloasso.com';
    u.pathname = u.pathname.replace(/\/+$/, '').replace(/\/widget(-bouton)?$/, '') + '/widget';
    return u.href;
  } catch { return null; }
}
// Champ caché que seuls les robots remplissent (site)
const piegeHtml = () => (API_ACTIVE ? '<div class="piege" aria-hidden="true"><label>Ne pas remplir<input type="text" name="site" tabindex="-1" autocomplete="off"></label></div>' : '');

/* ---------- Composants ---------- */

// Date façon icône de l'app Calendrier : le mois en rouge, le jour en grand (décoratif : la date est aussi écrite en toutes lettres)
function tuile(iso, grande = false) {
  const x = d(iso);
  return `<span class="tuile${grande ? ' tuile--grande' : ''}" aria-hidden="true"><span class="tuile__mois">${MOIS_TUILE[x.getMonth()]}</span><span class="tuile__jour">${x.getDate()}</span></span>`;
}

// Petit carré coloré qui porte le dessin d'une fête
function icone(nom, sombre = false) {
  return `<span class="icone-tuile${sombre ? ' icone-tuile--sombre' : ''}" aria-hidden="true">${illu(nom)}</span>`;
}

function prixPastille(e) {
  return e.gratuit ? '<span class="pastille pastille--menthe">Gratuit</span>' : `<span class="pastille">${e.prix}</span>`;
}

// Réserver : le prix avec son unité, puis le bouton (ou la date d'ouverture et « Être prévenu »)
function boutonResa(e, petit = false) {
  const taille = petit ? ' btn--petit' : '';
  if (statutDe(e) === 'bientot') {
    return `<div class="resa-ligne"><p class="prix prix--attente">${ICO.heure}<span>${ouvertureTexte(e)}</span></p>
      <a class="btn btn--contour${taille}" href="${LIEN_LETTRE}">${ICO.lettre} Être prévenu<span class="sr-only"> : ${e.titre}</span></a></div>`;
  }
  return `<div class="resa-ligne">${prixBloc(e)}<a class="btn${taille}" href="#/reserver/${e.id}">${e.cta}<span class="sr-only"> : ${e.titre}</span></a></div>`;
}

// Fil d'Ariane des pages publiques (voir filDe, src/shell.js) : la page en cours est écrite sans lien
function filHtml(fil) {
  if (!fil) return '';
  return `<nav class="wrap fil" aria-label="Fil d’Ariane"><ol>${fil.map(([h, nom]) => `<li>${h ? `<a href="${h}">${nom}</a>` : `<span aria-current="page">${nom}</span>`}</li>`).join('')}</ol></nav>`;
}

function entete({ titre, chapo, fil, retour, actions, illuNom, extra = '' }) {
  return `
  ${fil ? filHtml(fil) : retour ? `<div class="wrap"><a class="lien-retour" href="${retour[0]}">${ICO.retour} ${retour[1]}</a></div>` : ''}
  <header class="entete-page">
    <div class="wrap entete-page__grille${illuNom ? ' entete-page__grille--illu' : ''}">
      <div>
        <h1 class="titre-page" id="titre-page" tabindex="-1">${titre}</h1>
        ${chapo ? `<p class="chapo">${chapo}</p>` : ''}
        ${actions ? `<div class="boutons ne-pas-imprimer">${actions}</div>` : ''}
        ${extra}
      </div>
      ${illuNom ? `<div class="entete-page__illu">${illu(illuNom, 'illu--vivant')}</div>` : ''}
    </div>
  </header>`;
}

// Photos publiées d'un album (deux approbations du bureau) : [{ id, auteur }]
const photosAlbum = id => PHOTOS_PUBLIEES[id] || [];
// Site en ligne : seuls les albums qui ont de vraies photos publiées sont montrés (jamais de vignettes dessinées ni de compteurs inventés)
const albumsPublics = () => (MODE === 'production' ? ALBUMS.filter(a => photosAlbum(a.id).length) : ALBUMS);
function carteAlbum(a) {
  const vraies = photosAlbum(a.id);
  return `<li><a class="album" href="#/album/${a.id}">
    <span class="album__couv">${vraies.length ? `<img class="album__photo" src="/api/photo/${vraies[0].id}" alt="" loading="lazy" decoding="async">` : photo(a.illu, 'doux', 0, false)}</span>
    <span class="album__titre">${a.titre}</span>
    <span class="album__meta">${dateMois(a.date)}</span>
  </a></li>`;
}

function plan() {
  return `<svg class="carte-plan" viewBox="0 0 400 240" role="img" aria-label="Plan du bourg, schématique : le repère est placé entre l’église et la mairie. L’adresse exacte est indiquée au-dessus.">
    <rect width="400" height="240" fill="var(--doux)"/>
    <g fill="none" stroke="var(--vert)" stroke-width="2.5">
      <path d="M-10 190C60 166 120 222 200 196S330 146 410 164"/><path d="M-10 204C60 180 120 236 200 210S330 160 410 178"/>
    </g>
    <text x="292" y="196" fill="var(--vert)" font-family="var(--texte)" font-size="14" font-style="italic">L’Aubance</text>
    <g fill="none" stroke-linecap="round">
      <path d="M-10 96H410M184 -10V170M184 96L330 18" stroke="var(--trait)" stroke-width="18"/>
      <path d="M-10 96H410M184 -10V170M184 96L330 18" stroke="var(--blanc)" stroke-width="13"/>
    </g>
    <rect x="206" y="110" width="66" height="40" rx="6" fill="var(--terre)"/>
    <rect x="112" y="112" width="48" height="32" rx="6" fill="var(--blanc)" stroke="var(--trait)" stroke-width="2"/>
    <path d="M140 40h14v-12h6v12h14v6h-14v24h-6v-24h-14z" fill="var(--vert)"/>
    <g transform="translate(239 104)"><path d="M0 0C-12-16-18-24-18-33a18 18 0 0 1 36 0C18-24 12-16 0 0z" fill="var(--nuit)"/><circle cy="-33" r="7" fill="var(--blanc)"/></g>
    <g fill="var(--nuit)" font-family="var(--texte)" font-weight="700" font-size="15">
      <text x="280" y="135">Repère</text><text x="112" y="164">Mairie</text><text x="88" y="56">Église</text>
      <text x="318" y="86" font-weight="400" font-size="13">Vers Angers</text>
    </g>
  </svg>`;
}

/* ---------- Accueil ---------- */
function aucuneDate() {
  return `<p class="vide-titre">Les prochaines dates arrivent bientôt…</p>`;
}

// Mois sur le drapeau des cartes : en entier quand il est court
const MOIS_DRAPEAU = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

// Assemblée générale à venir : événement purement associatif, montré sur l'accueil et sur « Le comité »
const assoAVenir = () => ASSOCIATION.filter(x => joursAvant(x.dateFin || x.date) >= 0).sort((a, b) => a.date.localeCompare(b.date) || a.debut.localeCompare(b.debut));
const carteAsso = x => `<div class="ag carte-blanche">${tuile(x.date)}<div><p class="ag__titre">${x.titre}</p><p class="meta">${x.heure} / ${x.lieu}</p></div></div>`;

/* Chiffres de l'accueil : tirés des données publiques, jamais d'exemple. La rubrique ne s'affiche que s'il y a de quoi
   montrer au moins trois chiffres non nuls ; chaque chiffre garde sa petite courbe quand elle dit quelque chose. */
function courbe(valeurs, libelle) {
  if (valeurs.length < 2 || !valeurs.some(Boolean)) return '';
  const max = Math.max(...valeurs, 1);
  const pas = 96 / (valeurs.length - 1);
  const pts = valeurs.map((v, i) => `${(i * pas).toFixed(1)},${(22 - (v / max) * 18).toFixed(1)}`).join(' ');
  return `<svg class="chiffre__courbe" viewBox="-2 0 100 26" role="img" aria-label="${libelle}"><polyline points="${pts}"/></svg>`;
}
function chiffresAccueil() {
  const prochains = prochainsEvenements();
  const albums = albumsPublics();
  const photos = albums.reduce((n, a) => n + photosAlbum(a.id).length, 0);
  const debut = jourZero();
  const parMois = Array.from({ length: 12 }, (_, i) => {
    const m = new Date(debut.getFullYear(), debut.getMonth() + i, 1);
    return prochains.filter(e => { const x = d(e.date); return x.getFullYear() === m.getFullYear() && x.getMonth() === m.getMonth(); }).length;
  });
  const annees = anneesAlbums().slice(0, 5).reverse();
  const items = [
    { n: prochains.length, l: prochains.length > 1 ? 'fêtes à venir' : 'fête à venir', c: courbe(parMois, 'Fêtes à venir, mois par mois sur douze mois'), t: 'sur les douze prochains mois' },
    { n: albums.length, l: albums.length > 1 ? 'albums photo' : 'album photo', c: courbe(annees.map(an => albums.filter(x => x.annee === an).length), 'Albums par année'), t: annees.length > 1 ? `de ${annees[0]} à ${annees[annees.length - 1]}` : '' },
    { n: photos, l: photos > 1 ? 'photos partagées' : 'photo partagée', c: '', t: 'envoyées par les habitants' },
    { n: BUREAU.length, l: BUREAU.length > 1 ? 'membres du bureau' : 'membre du bureau', c: '', t: 'élus en assemblée générale' },
    { n: PARTENAIRES.length, l: PARTENAIRES.length > 1 ? 'partenaires' : 'partenaire', c: '', t: 'commerces et artisans du coin' },
  ].filter(x => x.n > 0).slice(0, 4);
  if (items.length < 3) return '';
  return `<section class="bloc accueil-chiffres" aria-labelledby="t-chiffres"><div class="wrap">
    <h2 class="titre-section titre-section--centre" id="t-chiffres">Le comité en chiffres</h2>
    <ul class="chiffres" style="--n:${items.length}">${items.map(x => `<li class="chiffre"><p class="chiffre__n">${x.n}</p><p class="chiffre__l">${x.l}</p>${x.c}${x.t ? `<p class="chiffre__t">${x.t}</p>` : ''}</li>`).join('')}</ul>
  </div></section>`;
}

// Date courte, en tuile : le mois en vert au-dessus du jour
const tuileDate = iso => { const x = d(iso); return `<span class="date-tuile" aria-hidden="true"><small>${MOIS_DRAPEAU[x.getMonth()]}</small>${jourTxt(x)}</span>`; };

// Prochain rendez-vous sous les boutons du haut : la prochaine fête, sinon l'assemblée générale
function rendezVous(e, asso) {
  if (e) {
    return `<p class="hero__rdv">${tuileDate(e.date)}<span>Prochain rendez-vous&nbsp;: <a href="#/evenement/${e.id}">${e.titre}</a><br>${cap(dateLongue(e.date))}${e.heure ? ` · ${e.heure}` : ''}${e.lieu ? ` · ${e.lieu}` : ''}</span></p>`;
  }
  if (asso) {
    return `<p class="hero__rdv">${tuileDate(asso.date)}<span>Prochain rendez-vous&nbsp;: <b>${asso.titre}</b><br>${cap(dateLongue(asso.date))} · ${asso.heure} · ${asso.lieu}</span></p>`;
  }
  return '';
}

// Retour en images : les dernières photos publiées, une par album d'abord ; rien tant qu'il y en a moins de deux
function photosAccueil() {
  const albums = albumsPublics().slice().sort((a, b) => b.date.localeCompare(a.date));
  const choix = [];
  for (let tour = 0; choix.length < 4 && tour < 4; tour++) {
    for (const a of albums) { const p = photosAlbum(a.id)[tour]; if (p && choix.length < 4) choix.push([a, p]); }
  }
  if (choix.length < 2) return '';
  return `<section class="bloc" aria-labelledby="t-souvenirs"><div class="wrap">
    <div class="entete-section"><h2 class="titre-section" id="t-souvenirs">Retour en images</h2><a class="lien-fleche" href="#/retour-en-images">Tous les albums</a></div>
    <ul class="mosaique mosaique--${choix.length}">${choix.map(([a, p]) => `<li><a href="#/album/${a.id}">
      <img src="/api/photo/${p.id}" alt="" loading="lazy" decoding="async">
      <span class="mosaique__legende">${a.titre}<small>${p.auteur ? `Photo : ${p.auteur}` : dateMois(a.date)}</small></span></a></li>`).join('')}</ul>
  </div></section>`;
}

// Le bureau : visages ronds (photo, sinon l'initiale), nom et fonction
function bureauAccueil() {
  if (!BUREAU.length) return '';
  return `<section class="bloc" aria-labelledby="t-bureau-accueil"><div class="wrap">
    <h2 class="titre-section titre-section--centre" id="t-bureau-accueil">Le bureau</h2>
    <p class="sous-titre">Élus en assemblée générale, ils coordonnent les fêtes et les bénévoles.</p>
    <ul class="visages">${BUREAU.map(m => `<li>
      <span class="visage" aria-hidden="true">${m.photo ? `<img src="${m.photo}" alt="" loading="lazy" decoding="async">` : m.nom[0]}</span>
      <span class="visages__nom">${m.nom}</span><span class="visages__role">${m.fonction}</span></li>`).join('')}</ul>
  </div></section>`;
}

// Prochains événements : image encadrée, date, titre, lieu ; la réservation est sur la fiche
function carteProchain(e, k) {
  return `<li class="prochain-evt">
    <a class="prochain-evt__img${e.image ? ' prochain-evt__img--photo' : ''}" href="#/evenement/${e.id}" tabindex="-1" aria-hidden="true">${illuEvt(e)}</a>
    <p class="prochain-evt__meta"><time datetime="${e.date}">${cap(dateCourte(e.date))} ${d(e.date).getFullYear()}</time>${e.categorie ? ` · ${e.categorie}` : ''}</p>
    <h3 class="prochain-evt__titre"><a href="#/evenement/${e.id}">${e.titre}</a></h3>
    ${e.lieu ? `<p class="prochain-evt__lieu">${e.lieu}${e.heure ? `, ${e.heure}` : ''}</p>` : ''}
    ${statutDe(e) === 'bientot' ? `<p class="prochain-evt__etat">Réservations bientôt ouvertes</p>` : ''}
  </li>`;
}

function pageAccueil() {
  const asso = assoAVenir();
  const prochains = prochainsEvenements();
  const [lienFetes] = versReservations();
  return `
  <section class="hero" aria-labelledby="titre-page">
    ${BANDEAU ? `<img class="hero__photo" src="${BANDEAU}"${BANDEAU_SRCSET ? ` srcset="${BANDEAU_SRCSET}" sizes="100vw"` : ''} alt="Soulaines-sur-Aubance : l’église, les toits d’ardoise et les vignes sous le ciel bleu" width="2296" height="1534" fetchpriority="high">` : ''}
    <div class="hero__plaque"><div class="hero__grille">
      <h1 class="hero__titre" id="titre-page" tabindex="-1"><span class="ligne">Des moments de partage,</span> <span class="ligne">des souvenirs à créer.</span></h1>
      <div class="hero__suite">
        <p class="hero__intro">Fêtes de village, repas, concours et balades&nbsp;: des bénévoles les préparent toute l’année, pour tous les habitants.</p>
        <div class="boutons">
          <a class="btn" href="${lienFetes}">Voir les prochaines fêtes</a>
          <a class="btn btn--contour" href="#/contact?sujet=benevole&ancre=t-form">Devenir bénévole</a>
        </div>
        ${rendezVous(prochains[0], asso[0])}
      </div>
    </div></div>
  </section>

  <section class="bloc accueil-apropos" aria-labelledby="t-apropos"><div class="wrap apropos">
    <h2 class="titre-section" id="t-apropos">Une association faite par et pour le village</h2>
    <div class="apropos__texte">
      <p>Porté par des bénévoles, le Comité des Fêtes de Soulaines-sur-Aubance crée du lien entre toutes les générations. Chaque rendez-vous, du concours de belote à la fête de l’été, est une occasion de se retrouver entre voisins, anciens et nouveaux habitants.</p>
      <p>Les tarifs restent doux et beaucoup de choses sont gratuites. Nous travaillons avec les producteurs, les artistes et les commerçants d’ici, et chaque coup de main compte&nbsp;: deux heures au montage d’un stand font déjà la différence.</p>
      <a class="lien-fleche" href="#/le-comite">Découvrir le comité</a>
    </div>
  </div></section>

  ${chiffresAccueil()}
  ${photosAccueil()}
  ${bureauAccueil()}

  ${prochains.length ? `<section class="bloc" aria-labelledby="t-prochains"><div class="wrap">
    <div class="entete-section"><h2 class="titre-section" id="t-prochains">Prochains événements</h2><a class="lien-fleche" href="${lienFetes}">Tous les événements</a></div>
    <ul class="prochains">${prochains.slice(0, 3).map(carteProchain).join('')}</ul>
  </div></section>` : ''}

  <section class="bloc accueil-fin ne-pas-imprimer" id="lettre" aria-labelledby="t-aide"><div class="wrap fin">
    <div class="fin__texte">
      <h2 class="titre-section" id="t-aide">Envie de donner un coup de main&nbsp;?</h2>
      <p class="fin__intro">Même deux heures, ça compte. Dites-nous ce qui vous plaît, on vous trouve une place.</p>
      <div class="boutons"><a class="btn" href="#/contact?sujet=benevole&ancre=t-form">Je deviens bénévole</a><a class="btn btn--contour" href="#/le-comite">Rencontrer le comité</a></div>
      <form class="formulaire fin__lettre" data-form="lettre" novalidate>
        <div class="champ">
          <label for="lettre-email">Ou recevez la lettre du comité&nbsp;: les dates et l’ouverture des réservations</label>
          <div class="champ-pilule">
            <input id="lettre-email" name="email" type="email" autocomplete="email" required placeholder="prenom.nom@exemple.fr" aria-describedby="lettre-err lettre-note">
            <button class="btn btn--petit" type="submit">Je m’abonne</button>
          </div>
          <p class="erreur" id="lettre-err" hidden>Vérifiez l’adresse : il manque peut-être le @ ou le point.</p>
          ${piegeHtml()}
        </div>
        <p class="message-ok" role="status" hidden>${ICO.ok}<span>C’est noté : la prochaine lettre arrivera à <b data-email></b>.</span></p>
        <p class="lettre__note" id="lettre-note">Votre adresse ne sert qu’à la lettre, et nous la retirons sur simple demande.</p>
      </form>
    </div>
    <div class="fin__photo"><img src="/benevoles.webp" alt="Des bénévoles du comité, en t-shirt « Bénévole », accueillent le public à leur stand" width="695" height="520" loading="lazy" decoding="async"></div>
  </div></section>`;
}

/* ---------- Agenda ---------- */
function ligneAgenda(e) {
  return `<li class="agenda-ligne">
    ${tuile(e.date)}
    <div class="agenda-ligne__texte">
      <h3 class="agenda-ligne__titre"><a href="#/evenement/${e.id}">${e.titre}<span class="sr-only">, ${dateLongue(e.date)}</span></a></h3>
      <p class="meta">${e.lieu} / ${e.heure}</p>
    </div>
    <div class="agenda-ligne__action">${boutonResa(e, true)}</div>
  </li>`;
}

// Mission du bénévole connecté, affichée dans l'agenda parmi les événements
function ligneAgendaMission(s) {
  return `<li class="agenda-ligne agenda-ligne--mission">
    ${tuile(s.date)}
    <div class="agenda-ligne__texte">
      <h3 class="agenda-ligne__titre"><a href="#/benevoles/manifestation/${s.evt.id}">${s.titre}<span class="sr-only">, ${s.evt.titre}, ${dateLongue(s.date)}</span></a></h3>
      <p class="meta"><span class="badge">Ma mission</span> ${s.evt.titre}${s.heure ? ` / ${s.heure}` : ''}</p>
    </div>
    <div class="agenda-ligne__action"><button class="lien-ico" type="button" data-action="agenda-etape" data-id="${s.id}">${ICO.agenda} Agenda<span class="sr-only"> : ${s.titre}</span></button></div>
  </li>`;
}

function pageAgenda() {
  const moi = typeof moiConnecte === 'function' ? moiConnecte() : null;
  const missions = moi ? toutesEtapes(moi).filter(s => s.date && !passee(s) && s.inscrits && s.inscrits.includes(moi.id)) : [];
  const prochains = prochainsEvenements().map(e => ({ ...e, ligne: ligneAgenda }))
    .concat(missions.map(s => ({ ...s, ligne: ligneAgendaMission })))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.ligne === ligneAgenda ? -1 : 1));
  const annee = anneeDe(prochains);
  const saisons = [];
  prochains.forEach(e => {
    const x = d(e.date);
    const modele = SAISONS.find(k => k.mois.includes(x.getMonth()));
    let g = saisons.find(k => k.nom === modele.nom && k.annee === x.getFullYear());
    if (!g) { g = { ...modele, annee: x.getFullYear(), liste: [] }; saisons.push(g); }
    g.liste.push(e);
  });
  return `
  ${entete({
    titre: `Agenda ${annee}`,
    fil: filDe('agenda'),
    actions: prochains.length ? `<button class="btn btn--contour btn--petit" type="button" data-action="imprimer-agenda">${ICO.imprimer} Imprimer</button>
      <button class="btn btn--contour btn--petit" type="button" data-action="agenda-tout">${ICO.agenda} Tout ajouter à mon agenda</button>` : '',
    extra: `<p class="impression-seule">Comité des Fêtes de Soulaines-sur-Aubance. Réservations en ligne sur HelloAsso.</p>`,
  })}
  <section class="bloc bloc--serre"><div class="wrap">
    ${saisons.length ? saisons.map((s, k) => `<section class="saison" aria-labelledby="saison-${k}">
      <h2 class="saison__titre" id="saison-${k}">${s.nom}${s.annee !== annee ? ` ${s.annee}` : ''}<span class="sr-only">, ${s.plage}</span></h2>
      <ul class="agenda-liste carte-blanche">${s.liste.map(e => e.ligne(e)).join('')}</ul>
    </section>`).join('') : aucuneDate()}
  </div></section>`;
}

/* ---------- Fiche d'une fête ---------- */
function pageEvenement(id) {
  const e = evt(id);
  if (!e) return null;
  const passee = evtTermine(e);
  const album = albumsPublics().find(a => a.id === `${e.id}-${d(e.date).getFullYear()}`);
  const fh = h => h === '23:59' ? 'minuit' : h.replace(':00', ' h').replace(':', ' h ');
  const quand = e.dateFin && e.dateFin > e.date
    ? `Du ${dateLongue(e.date)}, ${e.heure}<br>au ${dateLongue(e.dateFin)}, ${fh(e.fin)}`
    : `${cap(dateLongue(e.date))}<br>${e.heure} à ${fh(e.fin)}`;
  const action = passee
    ? `<div class="resa-ligne"><p class="prix prix--attente">${ICO.ok}<span>Cet événement a eu lieu</span></p>
        ${album ? `<a class="btn btn--contour" href="#/album/${album.id}">${ICO.photo} Revoir les photos</a>` : `<a class="btn btn--contour" href="${versReservations()[0]}">${versReservations()[1]}</a>`}</div>`
    : boutonResa(e);
  return `
  ${filHtml(filDe(`evenement/${e.id}`))}
  <section class="bloc bloc--serre sans-haut"><div class="wrap">
    <article class="affiche carte-blanche impression" aria-labelledby="titre-page">
      <div class="affiche__corps">
        <div class="affiche__haut">
          ${tuile(e.date, true)}
          <div>
            <p class="vedette__sur">${e.categorie}${passee ? ' <span class="statut statut--passee">Terminée</span>' : ` <span class="statut">${statutEvt(e)}</span>`}</p>
            <h1 class="affiche__titre" id="titre-page" tabindex="-1">${e.titre}</h1>
          </div>
        </div>
        <div class="affiche__resume riche">${resumeHtml(e.resume)}</div>
        <div class="affiche__actions">
          ${action}
          ${passee ? '' : `<button class="lien-ico" type="button" data-action="agenda" data-id="${e.id}">${ICO.agenda} Ajouter à mon agenda</button>`}
          <button class="lien-ico" type="button" data-action="partager" data-id="${e.id}">${ICO.partage} Partager</button>
        </div>
      </div>
    </article>
  </div></section>

  <section class="bloc bloc--serre"><div class="wrap fiche">
    <div>
      <h2 class="sr-only">En bref</h2>
      <dl class="infos">
        <div>${ICO.date}<dt>Quand</dt><dd>${quand}</dd></div>
        <div>${ICO.lieu}<dt>Où</dt><dd>${e.lieu}<br><a class="lien-ico" href="${urlItineraire(e.lieu)}" target="_blank" rel="noopener">Itinéraire<span class="sr-only"> (nouvel onglet)</span></a></dd></div>
        <div>${ICO.euro}<dt>Tarif</dt><dd>${e.tarifs.join('<br>')}</dd></div>
        <div>${ICO.public}<dt>Pour qui</dt><dd>${e.pourQui}</dd></div>
        <div>${ICO.acces}<dt>Accès</dt><dd>${e.acces}</dd></div>
      </dl>
      ${e.deroule && e.deroule.length ? `<h2 class="titre-bloc espace-haut-l">Le déroulé</h2>
      <ol class="deroule espace-haut">${e.deroule.map(([h, t]) => `<li><b>${h}</b><span>${t}</span></li>`).join('')}</ol>` : ''}
    </div>
    <aside class="cote" aria-label="Documents, venir et aider">
      ${e.documents && e.documents.length ? `<div class="panneau-doux panneau-doux--petit">
        <h2 class="titre-panneau"><b>Documents</b></h2>
        <ul class="docs">${e.documents.map(([nom, url]) => `<li><a class="lien-ico" href="${echapper(url)}" target="_blank" rel="noopener">${ICO.externe} ${echapper(nom)}<span class="sr-only"> (nouvel onglet)</span></a></li>`).join('')}</ul>
      </div>` : ''}
      <div class="panneau-doux panneau-doux--petit">
        <p><b>Un coup de main ?</b> ${e.benevoles}</p>
        <a class="lien-ico" href="#/contact?sujet=benevole&ancre=t-form">${ICO.benevole} Je propose mon aide</a>
      </div>
    </aside>
  </div></section>
  ${blocHelloAsso(e, passee)}
  ${statutDe(e) === 'ouvert' && !passee ? `<div class="barre-resa">${boutonResa(e)}</div>` : ''}`;
}

// Réservation HelloAsso directement dans la fiche (site publié, lien renseigné, fête à venir et ouverte)
function blocHelloAsso(e, passee) {
  if (MODE !== 'production' || passee || statutDe(e) !== 'ouvert' || !e.helloasso) return '';
  const widget = urlWidgetHelloAsso(e.helloasso);
  return `<section class="bloc bloc--serre" id="reserver-ici" aria-labelledby="t-ha-evt"><div class="wrap--etroit">
    <div class="cadre-helloasso carte-blanche">
      <h2 id="t-ha-evt">${e.gratuit ? 'M’inscrire' : 'Réserver ma place'}</h2>
      <p>Paiement sécurisé par HelloAsso, la plateforme des associations. La contribution à HelloAsso est facultative : vous pouvez la mettre à 0 €.</p>
      ${widget ? `<iframe class="helloasso-cadre" src="${echapper(widget)}" title="Réservation HelloAsso : ${echapper(e.titre)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>` : ''}
      <a class="lien-ico" href="${echapper(e.helloasso)}" target="_blank" rel="noopener">${ICO.externe} ${widget ? 'Le formulaire ne s’affiche pas ? Ouvrir' : 'Ouvrir'} la page HelloAsso<span class="sr-only"> : ${echapper(e.titre)} (nouvel onglet)</span></a>
    </div>
  </div></section>`;
}

/* ---------- Réservations ---------- */
// Prix et unité, l'un sous l'autre : « 10 € par équipe », « Gratuit ravitaillement offert »
// « 10 » saisi sans unité devient « 10 € »
const prixAffiche = p => (/^\d+([,.]\d{1,2})?$/.test(String(p || '').trim()) ? `${String(p).trim()} €` : p);
function prixBloc(e, extra = '') {
  return `<p class="prix${extra ? ' ' + extra : ''}"><span class="prix-gros${e.gratuit ? ' prix-gros--gratuit' : ''}">${e.gratuit ? 'Gratuit' : prixAffiche(e.prix)}</span>${e.prixDetail ? ` <span class="prix-detail">${e.prixDetail}</span>` : ''}</p>`;
}

// Ligne de réservation, dans l'esprit de l'accueil : image colorée à drapeau, infos pratiques, prix et bouton
function ticket(e, k = 0) {
  const x = d(e.date);
  const talon = statutDe(e) === 'bientot'
    ? `<p class="prix prix--attente ticket__prix">${ICO.heure}<span>${ouvertureTexte(e)}</span></p>
       <div class="ticket__action"><a class="btn btn--contour btn--petit" href="${LIEN_LETTRE}">${ICO.lettre} Être prévenu<span class="sr-only"> : ${e.titre}</span></a></div>`
    : `${prixBloc(e, 'ticket__prix')}
       <div class="ticket__action"><a class="btn btn--petit" href="#/reserver/${e.id}">${e.cta}<span class="sr-only"> : ${e.titre}</span></a></div>`;
  return `<li class="ticket-cont"><article class="ticket">
    <a class="ticket__img fond-fete fond-fete--${k % 5}" href="#/evenement/${e.id}" tabindex="-1" aria-hidden="true">${illuEvt(e)}
      <span class="drapeau"><b>${jourTxt(x)}</b>${MOIS_DRAPEAU[x.getMonth()]}</span></a>
    <div class="ticket__corps">
      <h3 class="ticket__titre"><a href="#/evenement/${e.id}">${e.titre}<span class="sr-only">, ${dateLongue(e.date)}</span></a></h3>
      <ul class="ticket__infos">
        <li>${ICO.date}<span>${cap(dateCourte(e.date))}</span></li>
        ${e.heure ? `<li>${ICO.heure}<span>${e.heure}</span></li>` : ''}
        ${e.lieu ? `<li>${ICO.lieu}<span>${e.lieu}</span></li>` : ''}
      </ul>
    </div>
    <div class="ticket__talon">${talon}</div>
  </article></li>`;
}

function ticketSoutien(s, k = 0) {
  return `<li class="ticket-cont"><article class="ticket">
    <span class="ticket__img fond-fete fond-fete--${k % 5}" aria-hidden="true">${illu(s.illu)}</span>
    <div class="ticket__corps">
      <h3 class="ticket__titre">${s.titre}</h3>
      <p class="ticket__texte">${s.texte}</p>
    </div>
    <div class="ticket__talon">
      ${prixBloc(s, 'ticket__prix')}
      <div class="ticket__action"><a class="btn btn--petit" href="#/reserver/${s.id}">${s.cta}<span class="sr-only"> : ${s.titre}</span></a></div>
    </div>
  </article></li>`;
}

function pageReservations() {
  const prochains = prochainsEvenements();
  const enligne = MODE !== 'production' || [...prochains, ...Object.values(SOUTIENS)].some(e => e.helloasso);
  return `
  ${entete({ titre: 'Réservations', fil: filDe('reservations'), chapo: enligne ? 'Paiement sécurisé avec HelloAsso.' : '' })}
  <section class="bloc bloc--serre" aria-labelledby="t-billets"><div class="wrap">
    <h2 class="sr-only" id="t-billets">Les événements à réserver</h2>
    ${prochains.length ? `<ul class="tickets">${prochains.map((e, k) => ticket(e, k)).join('')}</ul>` : aucuneDate()}
  </div></section>
  ${MODE !== 'production' || SOUTIENS.don.helloasso ? `<section class="bloc sans-haut" id="soutenir" aria-labelledby="t-soutenir"><div class="wrap">
    <h2 class="titre-bloc espace-bas" id="t-soutenir">Soutenir le comité</h2>
    <ul class="tickets tickets--solo">${ticketSoutien(SOUTIENS.don, 2)}</ul>
  </div></section>` : ''}`;
}

// Récapitulatif (Réserver, Merci) : image colorée à drapeau, titre, infos pratiques, prix
function recapBillet(e) {
  const soutien = !!SOUTIENS[e.id];
  const x = soutien ? null : d(e.date);
  const image = soutien ? illu(e.illu) : illuEvt(e);
  return `<div class="recap">
    <div class="recap__img fond-fete fond-fete--${soutien ? (e.id === 'don' ? 2 : 4) : 1}" aria-hidden="true">${image}
      ${soutien ? '' : `<span class="drapeau"><b>${jourTxt(x)}</b>${MOIS_DRAPEAU[x.getMonth()]}</span>`}</div>
    <div class="recap__corps">
      <p class="une__etiquette">${soutien ? 'Votre soutien' : 'Votre événement'}</p>
      <p class="recap__titre">${e.titre}</p>
      ${soutien ? `<p class="recap__texte">${e.texte}</p>` : `<ul class="ticket__infos recap__infos">
        <li>${ICO.date}<span>${cap(dateLongue(e.date))}</span></li>
        ${e.heure ? `<li>${ICO.heure}<span>${e.heure}</span></li>` : ''}
        ${e.lieu ? `<li>${ICO.lieu}<span>${e.lieu}</span></li>` : ''}
      </ul>`}
      <div class="recap__prix">${prixBloc(e)}</div>
    </div>
  </div>`;
}

function pageReserver(id) {
  const s = SOUTIENS[id];
  const e = s || evt(id);
  if (!e) return null;
  const retour = ['#/reservations', 'Réservations'];
  if (!s && evtTermine(e)) {
    return `
  ${entete({ titre: 'Réserver', retour })}
  <section class="bloc bloc--serre"><div class="wrap--etroit">
    <div class="vide carte-blanche"><span class="icone-tuile icone-tuile--grande" aria-hidden="true">${illu('village')}</span><p>Cet événement a déjà eu lieu.</p><a class="btn btn--petit" href="${versReservations()[0]}">${versReservations()[1]}</a></div>
  </div></section>`;
  }
  const ligne = enLigne(e);
  const etapes = `<ul class="puces">
        <li>${ICO.public}<span>${s ? 'Vos coordonnées' : 'Les participants'}</span></li>
        ${s ? '' : `<li>${ICO.groupe}<span>Le nombre de places</span></li>`}
        <li>${ICO.email}<span>Votre e-mail</span></li>
        <li>${e.gratuit ? ICO.ok : ICO.carte}<span>${e.gratuit ? 'Une validation, sans paiement' : 'Le paiement par carte'}</span></li>
      </ul>`;
  let cadre;
  if (MODE !== 'production') {
    cadre = `<div class="cadre-helloasso carte-blanche" role="region" aria-labelledby="t-ha">
      <h2 id="t-ha">Votre réservation</h2>
      ${etapes}
      <button class="btn btn--large" type="button" data-action="valider-resa" data-id="${e.id}">${s ? 'Je continue' : e.gratuit ? 'Je valide mon inscription' : 'Je réserve et je paie'}</button>
      <a class="lien-ico" href="#" data-action="ouvrir-helloasso">${ICO.externe} Ouvrir la page HelloAsso</a>
    </div>`;
  } else if (e.helloasso) {
    const libelle = s ? (id === 'don' ? 'Faire un don' : 'Adhérer en ligne') : e.gratuit ? 'M’inscrire en ligne' : 'Réserver et payer en ligne';
    cadre = `<div class="cadre-helloasso carte-blanche" role="region" aria-labelledby="t-ha">
      <h2 id="t-ha">Votre réservation</h2>
      ${etapes}
      <a class="btn btn--large" href="${e.helloasso}" target="_blank" rel="noopener">${libelle}<span class="sr-only"> : ${e.titre} (HelloAsso, nouvel onglet)</span></a>
      <p class="aide">Vous passez sur HelloAsso, la plateforme de paiement des associations. Vous revenez ensuite sur ce site.</p>
    </div>`;
  } else {
    cadre = `<div class="cadre-helloasso carte-blanche" role="region" aria-labelledby="t-ha">
      <h2 id="t-ha">Réservations bientôt ouvertes</h2>
      <p>${s ? 'Le paiement en ligne n’est pas encore ouvert.' : 'La réservation en ligne n’est pas encore ouverte.'} Laissez-nous votre e-mail : nous vous prévenons dès l’ouverture.</p>
      <a class="btn btn--large" href="${LIEN_LETTRE}">${ICO.lettre} Être prévenu</a>
    </div>`;
  }
  return `
  ${entete({ titre: s ? e.titre : 'Réserver', retour })}
  <section class="bloc bloc--serre"><div class="wrap resa">
    <div class="resa__recap">${recapBillet(e)}</div>
    ${cadre}
    <div class="resa__aide">
      ${ligne ? `<ul class="garanties">
        <li>${ICO.cadenas}<span>Paiement sécurisé par HelloAsso.</span></li>
        <li>${ICO.info}<span>La contribution à HelloAsso est facultative : vous pouvez la mettre à 0 €.</span></li>
      </ul>` : ''}
      <p class="aide">Besoin d’aide ? <a href="mailto:${CONTACT.email}">${CONTACT.email}</a></p>
    </div>
  </div></section>`;
}

// Confirmation de démonstration : elle n'existe que dans les maquettes (sur le site, la confirmation vient de HelloAsso)
function pageMerci(id) {
  if (MODE === 'production') return null;
  const s = SOUTIENS[id];
  const e = s || evt(id);
  if (!e) return null;
  return `
  <section class="bloc"><div class="wrap--etroit merci">
    <span class="succes tampon-inscrit" aria-hidden="true">${ICO.ok}</span>
    <h1 class="titre-page" id="titre-page" tabindex="-1">${s ? (id === 'don' ? 'Merci pour votre don !' : 'Bienvenue parmi nous !') : 'C’est réservé !'}</h1>
    <p class="chapo">La confirmation arrive par e-mail.</p>
    ${recapBillet(e)}
    ${s ? '' : `<div class="boutons">
      <button class="btn" type="button" data-action="agenda" data-id="${e.id}">${ICO.agenda} Ajouter à mon agenda</button>
      <button class="btn btn--contour" type="button" data-action="partager" data-id="${e.id}">${ICO.partage} Prévenir mes amis</button>
    </div>`}
    <a class="lien-ico" href="#/">${ICO.retour} Accueil</a>
  </div></section>`;
}

/* ---------- Retour en images ---------- */
let ANNEE_SOUVENIRS = null;
const anneeAlbumsChoisie = () => (anneesAlbums().includes(ANNEE_SOUVENIRS) ? ANNEE_SOUVENIRS : anneesAlbums()[0]);
function grilleAlbums(annee) {
  return `<ul class="albums">${albumsPublics().filter(a => a.annee === annee).map(carteAlbum).join('')}</ul>`;
}
function pageSouvenirs() {
  const annees = anneesAlbums();
  const choisie = anneeAlbumsChoisie();
  return `
  ${entete({ titre: 'Retour en images', fil: filDe('retour-en-images') })}
  <section class="bloc bloc--serre"><div class="wrap">
    ${annees.length ? `<div class="onglets" role="tablist" aria-label="Choisir l’année">
      ${annees.map(a => `<button class="onglet" type="button" role="tab" id="onglet-${a}" aria-selected="${a === choisie}" aria-controls="panneau-albums" tabindex="${a === choisie ? 0 : -1}" data-action="annee" data-annee="${a}">${a}</button>`).join('')}
    </div>
    <div id="panneau-albums" role="tabpanel" aria-labelledby="onglet-${choisie}">${grilleAlbums(choisie)}</div>` : '<p class="vide-titre">Les premiers albums arrivent bientôt...</p>'}
  </div></section>
  ${annees.length ? `<section class="bloc sans-haut"><div class="wrap"><div class="bandeau-photos panneau-doux">
    <h2 class="titre-bloc">Vous y étiez ?</h2>
    <a class="btn" href="#/partager-mes-photos">${ICO.photo} Envoyer mes photos</a>
  </div></div></section>` : ''}`;
}

const RATIOS = ['4 / 5', '4 / 3', '1 / 1', '3 / 4', '16 / 11', '4 / 5', '1 / 1', '4 / 3'];
function pageAlbum(id) {
  const a = ALBUMS.find(x => x.id === id);
  if (!a) return null;
  const vraies = photosAlbum(a.id);
  const n = 14;
  const items = Array.from({ length: n }, (_, k) => ({ k, ratio: RATIOS[k % RATIOS.length], video: a.videos > 0 && (k === 2 || (a.videos > 1 && k === 9)) }));
  const grille = !vraies.length && !a.photos
    ? '<div class="vide carte-blanche"><span class="icone-tuile icone-tuile--grande" aria-hidden="true">' + illu('village') + '</span><p>Pas encore de photos : soyez le premier à partager les vôtres !</p></div>'
    : vraies.length
    ? `<ul class="photos">${vraies.map((p, k) => `<li>
      <button class="vignette" type="button" data-action="voir" data-album="${a.id}" data-index="${k}">
        <span class="sr-only">Agrandir : </span>
        <img class="vignette__img" src="/api/photo/${p.id}" alt="${a.titre}, photo ${k + 1} sur ${vraies.length}${p.auteur ? `, de ${p.auteur}` : ''}" loading="lazy" decoding="async">
      </button></li>`).join('')}</ul>`
    : MODE === 'production'
      ? '<p class="vide-titre">Les photos de cet événement arrivent bientôt.</p>'
      : `<ul class="photos">${items.map(it => `<li>
      <button class="vignette" type="button" data-action="voir" data-album="${a.id}" data-index="${it.k}">
        <span class="sr-only">${it.video ? 'Lire la vidéo' : 'Agrandir la photo'} ${it.k + 1} sur ${a.photos}</span>
        <span class="photo-cadre" style="aspect-ratio:${it.ratio}">${photo(a.illu, 'doux', it.k, false)}</span>
        ${it.video ? `<span class="vignette__lecture" aria-hidden="true"><span>${ICO.lecture}</span></span><span class="vignette__duree" aria-hidden="true">1:24</span>` : ''}
      </button></li>`).join('')}</ul>`;
  return `
  ${entete({
    titre: a.titre,
    chapo: `${cap(dateCourte(a.date))} ${d(a.date).getFullYear()}${vraies.length || MODE !== 'production' ? ` / ${pluriel(vraies.length || a.photos, 'photo')}` : ''}`,
    fil: filDe(`album/${a.id}`),
    extra: a.recit ? `<p class="recit">${a.recit}</p>` : '',
  })}
  <section class="bloc bloc--serre"><div class="wrap">
    ${grille}
    <div class="pied-album">
      <a class="btn" href="#/partager-mes-photos?fete=${a.id}">${ICO.photo} Ajouter mes photos</a>
      <p class="aide">Une photo à retirer ? <a href="#/contact?sujet=photo&ancre=t-form">Écrivez-nous</a>.</p>
    </div>
  </div></section>`;
}

function pagePartager(params) {
  const derniere = Math.max(...ALBUMS.map(a => a.annee));   // on peut envoyer des photos même dans un album encore vide
  const demande = params.get('fete');
  const recents = ALBUMS.filter(a => a.annee === derniere || a.manuel || a.id === demande).sort((a, b) => b.date.localeCompare(a.date));
  const choix = params.get('fete') || (recents.slice().sort((a, b) => b.date.localeCompare(a.date))[0] || {}).id;
  return `
  ${entete({ titre: 'Vos photos', chapo: 'Le bureau les regarde avant de les publier.', fil: filDe('partager-mes-photos') })}
  <section class="bloc bloc--serre"><div class="wrap--etroit">
    <form class="formulaire carte-blanche carte-blanche--form" data-form="photos" novalidate>
      <div class="champ">
        <label for="ph-nom">Prénom et nom</label>
        <input id="ph-nom" name="nom" type="text" autocomplete="name" required aria-describedby="ph-nom-err">
        <p class="erreur" id="ph-nom-err" hidden>Indiquez votre nom : il apparaîtra sous vos photos.</p>
      </div>
      <div class="champ">
        <label for="ph-email">E-mail</label>
        <input id="ph-email" name="email" type="email" autocomplete="email" required aria-describedby="ph-email-err">
        <p class="erreur" id="ph-email-err" hidden>Vérifiez l’adresse : il manque peut-être le @ ou le point.</p>
      </div>
      <div class="champ">
        <label for="ph-fete">L’événement</label>
        <select id="ph-fete" name="fete">${recents.map(a => `<option value="${a.id}"${a.id === choix ? ' selected' : ''}>${a.titre}, ${dateCourte(a.date)} ${d(a.date).getFullYear()}</option>`).join('')}</select>
      </div>
      <div class="champ">
        <span class="legende" id="ph-fichiers-l">${API_ACTIVE ? 'Photos' : 'Photos et vidéos'}</span>
        <label class="depot">${ICO.photo}<strong>Choisir des photos</strong><span>${API_ACTIVE ? 'Jusqu’à 12 photos' : 'Jusqu’à 20 fichiers'}</span>
          <input type="file" name="fichiers" accept="${API_ACTIVE ? 'image/*' : 'image/*,video/*'}" multiple aria-labelledby="ph-fichiers-l" aria-describedby="ph-fichiers-err"></label>
        <ul class="fichiers" aria-live="polite"></ul>
        <p class="erreur" id="ph-fichiers-err" hidden>Ajoutez au moins une photo.</p>
      </div>
      <fieldset class="groupe">
        <legend class="legende">Autorisations</legend>
        <label class="case"><input type="checkbox" name="auteur" required> <span>J’ai pris ces photos et j’accepte leur publication.</span></label>
        <label class="case"><input type="checkbox" name="accord" required> <span>Les personnes visibles sont d’accord.</span></label>
        <p class="erreur" id="ph-cases-err" hidden>Cochez les deux cases pour envoyer vos photos.</p>
      </fieldset>
      ${piegeHtml()}
      <button class="btn btn--large" type="submit">${ICO.photo} Envoyer mes photos</button>
      <p class="message-ok" role="status" hidden>${ICO.ok}<span>Merci ! Le bureau les publiera après les avoir regardées.</span></p>
    </form>
  </div></section>`;
}

/* ---------- Le comité ---------- */
function pageComite() {
  const docs = DOCUMENTS.filter(x => x.url || MODE !== 'production');
  const asso = assoAVenir();
  return `
  ${filHtml(filDe('le-comite'))}
  <header class="entete-page entete-page--photo">
    <div class="wrap intro-comite">
      <div>
        <h1 class="titre-page" id="titre-page" tabindex="-1">Le comité</h1>
        <h2 class="intro-comite__titre">Une association engagée pour son village</h2>
        <p class="intro-comite__texte">Porté par l’énergie de bénévoles passionnés, le Comité des fêtes de Soulaines-sur-Aubance a à cœur de créer du lien entre toutes les générations. Chaque événement est l’occasion de partager des moments de joie, de rire et de convivialité, tout en faisant vivre l’esprit chaleureux qui anime notre village.</p>
      </div>
      ${VILLAGE ? `<div class="intro-comite__photo"><img src="${VILLAGE}" alt="Le bourg de Soulaines-sur-Aubance et ses vignes" width="972" height="667" loading="lazy" decoding="async"></div>` : ''}
    </div>
  </header>
  <section class="bloc bloc--serre" aria-labelledby="t-valeurs"><div class="wrap">
    <h2 class="sr-only" id="t-valeurs">Ce qui nous tient à cœur</h2>
    <ul class="valeurs">
      <li class="valeur">${icone('foule')}<h3>Se retrouver</h3><p>Entre voisins, anciens et nouveaux.</p></li>
      <li class="valeur">${icone('boules')}<h3>Pour tous les âges</h3><p>Des tarifs doux, beaucoup de gratuit.</p></li>
      <li class="valeur">${icone('rando')}<h3>Avec les gens d’ici</h3><p>Producteurs et artistes du coin.</p></li>
      <li class="valeur">${icone('lampions')}<h3>Donner un coup de main</h3><p>Deux heures comptent déjà.</p></li>
    </ul>
  </div></section>
  ${BUREAU.length ? `<section class="bloc bloc--creme" aria-labelledby="t-bureau"><div class="wrap">
    <h2 class="titre-bloc espace-bas" id="t-bureau">Le bureau</h2>
    <ul class="bureau">${BUREAU.map(m => `<li class="portrait">
      <span class="portrait__visage" aria-hidden="true">${m.photo ? `<img src="${m.photo}" alt="" loading="lazy" decoding="async">` : `<b>${m.nom[0]}</b>`}</span>
      <span class="portrait__nom">${m.nom}</span><span class="portrait__role">${m.fonction}</span></li>`).join('')}</ul>
  </div></section>` : ''}
  <section class="bloc" aria-labelledby="t-benevoles"><div class="wrap deux-col">
    <div class="flux">
      <h2 class="titre-bloc" id="t-benevoles">Les bénévoles</h2>
      <p><a class="btn" href="#/contact?sujet=benevole&ancre=t-form">${ICO.benevole} Je deviens bénévole</a></p>
    </div>
    <div class="groupe-photo"><img src="/benevoles.webp" alt="Des bénévoles du Comité des Fêtes en t-shirt « Bénévole » accueillent le public à leur stand" width="695" height="520" loading="lazy" decoding="async"></div>
  </div></section>
  ${asso.length || docs.length ? `<section class="bloc bloc--creme" aria-labelledby="t-asso"><div class="wrap deux-col">
    <div class="flux">
      <h2 class="titre-bloc" id="t-asso">L’association</h2>
      ${asso.map(carteAsso).join('')}
    </div>
    ${docs.length ? `<ul class="documents">${docs.map(x => `<li><a href="${x.url || '#'}"${x.url ? ' download' : ' data-action="doc"'}>${ICO.telecharger}<span>${x.titre}<small>${x.detail}</small></span></a></li>`).join('')}</ul>` : ''}
  </div></section>` : ''}`;
}

/* ---------- Contact ---------- */
const SUJETS = [['info', 'Un renseignement'], ['benevole', 'Devenir bénévole'], ['partenaire', 'Devenir partenaire'], ['idee', 'Une idée d’événement'], ['photo', 'Une photo à retirer'], ['autre', 'Autre chose']];
// Rubrique « Nos partenaires » : absente tant que la présidence n'en a ajouté aucun
function sectionPartenaires() {
  if (!PARTENAIRES.length) return '';
  const carte = p => {
    const contenu = p.image
      ? `<img class="partenaire__logo" src="/api/partenaire-image/${echapper(p.image)}" alt="${echapper(p.nom)}" loading="lazy" decoding="async">`
      : `<span>${echapper(p.nom)}</span>`;
    return `<li class="partenaire">${p.site ? `<a href="${echapper(p.site)}" target="_blank" rel="noopener noreferrer">${contenu}<span class="sr-only"> (site de ${echapper(p.nom)}, nouvelle fenêtre)</span></a>` : contenu}</li>`;
  };
  return `<section class="bloc sans-haut" aria-labelledby="t-partenaires"><div class="wrap">
    <div class="entete-bloc"><h2 class="titre-bloc" id="t-partenaires">Nos partenaires</h2><a class="lien-ico" href="#/contact?sujet=partenaire&ancre=t-form">Devenir partenaire</a></div>
    <ul class="partenaires">${PARTENAIRES.map(carte).join('')}</ul>
  </div></section>`;
}

function pageContact(params) {
  const sujet = params.get('sujet') || 'info';
  return `
  ${entete({ titre: 'Nous contacter', fil: filDe('contact') })}
  <section class="bloc bloc--serre" aria-labelledby="t-joindre"><div class="wrap">
    <h2 class="sr-only" id="t-joindre">Nous joindre directement</h2>
    <ul class="joindre">
      <li><a class="carte-blanche" href="mailto:${CONTACT.email}">${ICO.email}<b>E-mail</b><span>${CONTACT.email}</span></a></li>
      <li><div class="carte-blanche">${ICO.courrier}<b>Courrier</b><span>${CONTACT.adresse}<br>${CONTACT.ville}</span></div></li>
      <li><a class="carte-blanche" href="${CONTACT.facebook}" target="_blank" rel="noopener">${ICO.facebook}<b>Facebook</b><span>Les nouvelles du comité</span></a></li>
      <li><a class="carte-blanche" href="${CONTACT.instagram}" target="_blank" rel="noopener">${ICO.instagram}<b>Instagram</b><span>Les coulisses en images</span></a></li>
    </ul>
  </div></section>
  <section class="bloc bloc--creme" aria-labelledby="t-form"><div class="wrap--etroit">
    <h2 class="titre-bloc espace-bas" id="t-form" tabindex="-1">Nous écrire</h2>
    <form class="formulaire" data-form="contact" novalidate>
      <div class="champ">
        <label for="ct-nom">Prénom et nom</label>
        <input id="ct-nom" name="nom" type="text" autocomplete="name" required aria-describedby="ct-nom-err">
        <p class="erreur" id="ct-nom-err" hidden>Indiquez votre nom pour que l’on sache qui vous répondre.</p>
      </div>
      <div class="champ">
        <label for="ct-joindre">E-mail ou téléphone</label>
        <input id="ct-joindre" name="joindre" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" required aria-describedby="ct-joindre-err">
        <p class="erreur" id="ct-joindre-err" hidden>Indiquez un e-mail valide (nom@exemple.fr) ou un numéro de téléphone (10 chiffres) pour que l’on puisse vous répondre.</p>
      </div>
      <fieldset class="groupe">
        <legend class="legende">C’est pour…</legend>
        <div class="choix choix--2">${SUJETS.map(([v, l]) => `<label><input type="radio" name="sujet" value="${v}"${v === sujet ? ' checked' : ''}> ${l}</label>`).join('')}</div>
      </fieldset>
      <div class="champ">
        <label for="ct-message">Message</label>
        <textarea id="ct-message" name="message" required aria-describedby="ct-message-err"></textarea>
        <p class="erreur" id="ct-message-err" hidden>Écrivez quelques mots avant d’envoyer.</p>
      </div>
      <label class="case"><input type="checkbox" name="rgpd" required aria-describedby="ct-rgpd-err"> <span>J’accepte que le comité garde ces informations le temps de me répondre.</span></label>
      <p class="erreur" id="ct-rgpd-err" hidden>Cochez la case pour que nous puissions vous répondre.</p>
      ${piegeHtml()}
      <button class="btn" type="submit">${ICO.email} Envoyer</button>
      <p class="message-ok" role="status" hidden>${ICO.ok}<span>Message envoyé. Le bureau vous répond rapidement.</span></p>
    </form>
  </div></section>
  <section class="bloc" id="benevole" aria-labelledby="t-benevole"><div class="wrap">
    <h2 class="titre-bloc espace-bas" id="t-benevole">Devenir bénévole</h2>
    <div class="deux-voies">
      <div class="voie carte-blanche"><h3>Participer</h3><p class="meta">Installer, servir, accueillir, ranger.</p>
        <a class="btn" href="#/contact?sujet=benevole&ancre=t-form">${ICO.benevole} Je propose mon aide</a></div>
      <div class="voie carte-blanche"><h3>Soutenir</h3><p class="meta">Donner, prêter du matériel.</p>
        <div class="boutons"><a class="btn" href="#/reserver/don">${ICO.coeur} Je fais un don</a></div></div>
    </div>
  </div></section>
  ${sectionPartenaires()}`;
}

/* ---------- Espace bénévoles ---------- */
// Dans prototype-benevoles.html, l'espace bénévoles s'ouvre seul, comme une petite application
const ESPACE = typeof MODE !== 'undefined' && MODE === 'benevoles';

// Événements qui peuvent avoir un planning : ceux du site, les privés (visibles de la personne connectée) et les manifestations internes
const fete = id => evt(id) || PRIVES.find(e => e.id === id) || PERSO.find(e => e.id === id);
const fetes = () => [...EVENEMENTS, ...PRIVES, ...PERSO].sort((a, b) => a.date.localeCompare(b.date));
// Bureau : événements à venir qui n'ont pas encore de planning
const sansPlanning = () => [...EVENEMENTS, ...PRIVES].filter(e => !ORGA[e.id] && !evtTermine(e)).sort((a, b) => a.date.localeCompare(b.date));
const moiConnecte = () => (SESSION && SESSION.membre ? membre(SESSION.membre) : null);
const estBureau = m => !!m && m.role === 'bureau';
const enBrouillon = eid => !!BROUILLONS[eid];
// Un planning en brouillon n'est visible que du bureau
const planningVisible = (eid, m) => !!ORGA[eid] && !!fete(eid) && (!enBrouillon(eid) || estBureau(m));
function prochaineFete(m) {
  const v = fetes().filter(x => planningVisible(x.id, m));
  return v.find(x => !evtTermine(x)) || v[0] || null;
}
function dansTxt(iso) {
  const n = joursAvant(iso);
  if (n < 0) return 'Terminé';
  return n === 0 ? 'Aujourd’hui' : n === 1 ? 'Demain' : `Dans ${n} jours`;
}

// [clé, adresse, libellé, libellé court (site), icône, réservé au bureau, site seulement]
const ONGLETS = [
  ['accueil', '#/benevoles', 'Accueil', 'Accueil', 'accueil'],
  ['agenda', '#/benevoles/agenda', 'Agenda', 'Agenda', 'agenda', false, true],
  ['planning', '#/benevoles/planning', 'Planning', 'Planning', 'date'],
  ['missions', '#/benevoles/missions', 'Mes missions', 'Missions', 'missions'],
  ['evenements', '#/benevoles/evenements', 'Événements', 'Événements', 'agenda', true, true],
  ['equipe', '#/benevoles/equipe', 'Équipe', 'Équipe', 'groupe', true, true],
  ['partenaires', '#/benevoles/partenaires', 'Partenaires', 'Partenaires', 'coeur', true, true, true],
  ['gestion', '#/benevoles/gestion', 'Gestion', 'Gestion', 'reglages', true, true],
];
function bandeCoulisses(actif = '') {
  const m = moiConnecte();
  const titre = '';
  const qui = m ? `<p class="coulisses-bande__moi">${API_ACTIVE && estBureau(m) ? `<a class="coulisses-bande__profil" href="#/benevoles/profil"${actif === 'profil' ? ' aria-current="page"' : ''}>${pastilleDe(m)}<span>${m.prenom}, ${m.fonction.toLowerCase()}<span class="sr-only"> : mon profil</span></span></a>` : `${pastilleDe(m)}<span>${m.prenom}, ${estBureau(m) ? m.fonction.toLowerCase() : 'bénévole'}</span>`} <button class="lien-ico" type="button" data-action="deconnexion">${API_ACTIVE && estBureau(m) ? 'Se déconnecter' : 'Ce n’est pas moi'}</button></p>` : '';
  let onglets = '';
  if (m) {
    // Sur téléphone : 4 onglets principaux + « Plus » qui ouvre une feuille avec le reste (réservé au bureau)
    const PRINCIPAUX = ['accueil', 'agenda', 'planning', 'missions'];
    const visibles = ONGLETS.filter(o => (!o[5] || estBureau(m)) && (!o[6] || API_ACTIVE) && (!o[7] || (SESSION && SESSION.president)));
    const demandes = EQUIPE && EQUIPE.president && EQUIPE.demandes.length ? EQUIPE.demandes.length : 0;
    const pastille = k => k === 'equipe' && demandes ? ` <b class="pastille-n" aria-label="${pluriel(demandes, 'demande')} en attente">${demandes}</b>` : '';
    const lien = ([k, h, l, c, ic]) => `<li><a href="${h}"${k === actif ? ' aria-current="page"' : ''}><span class="onglets-espace__pic">${ICO[ic]}</span><span>${API_ACTIVE ? c : l}${pastille(k)}</span></a></li>`;
    const principaux = visibles.filter(o => PRINCIPAUX.includes(o[0]));
    const autres = visibles.filter(o => !PRINCIPAUX.includes(o[0]));
    const plusActif = autres.some(o => o[0] === actif);
    const plus = autres.length ? `<li class="onglets-espace__plus"><button type="button" data-action="plus-onglets" aria-expanded="false" aria-controls="onglets-feuille"${plusActif ? ' data-actif="1"' : ''}><span class="onglets-espace__pic"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg></span><span>Plus${demandes ? ` <b class="pastille-n pastille-n--point" aria-label="${pluriel(demandes, 'demande')} en attente">${demandes}</b>` : ''}</span></button></li>` : '';
    onglets = `<nav class="onglets-espace" aria-label="Espace bénévoles"><ul>${principaux.map(lien).join('')}${plus}</ul>${autres.length ? `<ul class="onglets-espace__feuille" id="onglets-feuille">${autres.map(lien).join('')}</ul>` : ''}</nav>`;
  }
  if (!titre && !qui) return '';
  return `<div class="coulisses-bande${onglets ? ' coulisses-bande--onglets' : ''}"><div class="wrap">${titre}${qui}${onglets}</div></div>`;
}

// L'agenda, réservé aux membres : s'ouvre une fois le prénom choisi
function pageAgendaEspace() {
  if (!AGENDA_RESERVE) return null;
  const moi = moiConnecte();
  if (!moi) return SESSION && SESSION.role ? pageQui() : pageCode();
  return `${bandeCoulisses('agenda')}${pageAgenda()}${sectionPrives()}`;
}

function pageCode() {
  const pourAgenda = typeof RETOUR_CONNEXION !== 'undefined' && RETOUR_CONNEXION === 'benevoles/agenda';
  return `${bandeCoulisses()}
  <section class="bloc"><div class="wrap--etroit">
    <div class="entree carte-blanche">
      <span class="icone-tuile icone-tuile--grande" aria-hidden="true">${illu('cadenas')}</span>
      <h1 class="titre-page" id="titre-page" tabindex="-1">Espace bénévoles</h1>
      ${pourAgenda ? '<p class="aide">L’agenda est réservé aux membres du bureau et aux bénévoles.</p>' : ''}
      <form class="formulaire" data-form="code" novalidate>
        <div class="champ code-champ">
          <label for="code">Code donné par le bureau</label>
          <input id="code" name="code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" required aria-describedby="code-err">
          <p class="erreur" id="code-err" hidden>Ce code ne fonctionne pas. Demandez-le à ${CONTACT.responsable}.</p>
        </div>
        <button class="btn btn--large" type="submit">Entrer</button>
      </form>
      <p class="aide">Code oublié ? <a href="mailto:${CONTACT.email}">${CONTACT.email}</a></p>
      ${API_ACTIVE ? `<div class="entree__bureau"><p class="meta">Vous êtes membre du bureau ?</p><a class="btn btn--contour" href="#/benevoles/bureau">${ICO.cadenas} Accès du bureau</a></div>` : ''}
    </div>
  </div></section>`;
}

function pageQui() {
  if (!SESSION || !SESSION.role) return pageCode();
  const liste = MEMBRES.filter(m => m.role === SESSION.role);
  return `${bandeCoulisses()}
  <section class="bloc"><div class="wrap">
    <h1 class="titre-page" id="titre-page" tabindex="-1">Qui êtes-vous ?</h1>
    <ul class="noms espace-haut">${liste.map(m => `<li><button class="nom-btn" type="button" data-action="choisir" data-id="${m.id}"><span class="initiale" aria-hidden="true">${m.prenom[0]}</span>${m.prenom}</button></li>`).join('')}</ul>
    <label class="case espace-haut"><input type="checkbox" id="souvenir" checked> <span>Se souvenir de moi sur cet appareil</span></label>
    <p class="aide espace-haut-s">${ESPACE ? `Prénom absent ? Écrivez au bureau : <a href="mailto:${CONTACT.email}">${CONTACT.email}</a>.` : 'Prénom absent ? <a href="#/contact?sujet=benevole&ancre=t-form">Prévenez le bureau</a>.'}</p>
  </div></section>`;
}

function toutesEtapes(m) {
  return Object.entries(ORGA).filter(([eid]) => planningVisible(eid, m)).flatMap(([eid, liste]) => liste.map(s => ({ ...s, evt: fete(eid) })));
}
const passee = s => s.date && joursAvant(s.date) < 0;
const peutSinscrire = (s, m) => s.acces === 'tous' || (s.acces === 'bureau' && m.role === 'bureau');
const parDate = (a, b) => (a.date || '9999').localeCompare(b.date || '9999');

function pastillesPlaces(s) {
  return `<span class="places" aria-hidden="true">${Array.from({ length: s.places }, (_, k) => `<span class="place${k < s.inscrits.length ? ' place--prise' : ''}"></span>`).join('')}</span>`;
}

function mission(s, moi, mienne) {
  const libres = s.places - s.inscrits.length;
  return `<li class="mission${mienne ? ' mission--moi' : ''}">
    ${s.date ? tuile(s.date) : '<span class="tuile tuile--vide" aria-hidden="true">?</span>'}
    <div class="mission__texte">
      <p class="mission__titre">${s.titre}</p>
      <p class="meta">${s.evt.titre}${s.heure ? ` / ${s.heure}` : ''}<span class="sr-only">${s.date ? `, ${dateLongue(s.date)}` : ', date à fixer'}</span></p>
    </div>
    <div class="mission__actions">
      ${mienne
        ? `${s.date ? `<button class="lien-ico" type="button" data-action="agenda-etape" data-id="${s.id}">${ICO.agenda} Agenda<span class="sr-only"> : ${s.titre}</span></button>` : '<span class="meta">Date à fixer</span>'}
           <button class="lien-ico" type="button" data-action="desinscrire" data-id="${s.id}">Me désinscrire<span class="sr-only"> : ${s.titre}</span></button>`
        : `<span class="meta">${pluriel(libres, 'place', 'places')}</span>
           <button class="btn btn--petit" type="button" data-action="inscrire" data-id="${s.id}">Je m’inscris<span class="sr-only"> : ${s.titre}, ${s.evt.titre}</span></button>`}
    </div>
  </li>`;
}

// Carte « Votre prochaine mission » (accueil)
function prochaine(s, n) {
  return `<article class="prochaine carte-blanche">
    <div class="prochaine__haut">
      ${s.date ? tuile(s.date, true) : '<span class="tuile tuile--grande tuile--vide" aria-hidden="true">?</span>'}
      <div class="prochaine__texte">
        <h3 class="prochaine__titre">${s.titre}</h3>
        <p class="meta">${s.evt.titre}<span class="sr-only">${s.date ? `, ${dateLongue(s.date)}` : ', date à fixer'}</span></p>
      </div>
    </div>
    <p class="prochaine__infos">
      <span class="statut">${s.date ? dansTxt(s.date) : 'Date à fixer'}</span>
      ${s.heure ? `<span>${ICO.heure} ${s.heure}</span>` : ''}
      <span>${ICO.lieu} ${s.evt.lieu}</span>
    </p>
    <div class="boutons">
      ${s.date ? `<button class="btn btn--petit" type="button" data-action="agenda-etape" data-id="${s.id}">${ICO.agenda} Ajouter à mon agenda</button>` : ''}
      <a class="btn btn--contour btn--petit" href="#/benevoles/manifestation/${s.evt.id}">Voir le planning</a>
    </div>
    ${n > 1 ? `<a class="lien-ico prochaine__toutes" href="#/benevoles/missions">Toutes mes missions (${n}) ${ICO.suivant}</a>` : ''}
  </article>`;
}

function compte(eid) {
  const l = (ORGA[eid] || []).filter(s => s.acces !== 'info');
  const total = l.reduce((t, s) => t + s.places, 0);
  const pris = l.reduce((t, s) => t + Math.min(s.inscrits.length, s.places), 0);
  return { total, pris, pct: total ? Math.round(100 * pris / total) : 0 };
}

function carteManif(e, actif, m) {
  if (!planningVisible(e.id, m)) {
    if (estBureau(m) && !ORGA[e.id]) {
      return `<li><a class="manif-carte manif-carte--preparer" href="#/benevoles/nouvelle?fete=${e.id}">
        ${icone(e.illu)}
        <span class="manif-carte__texte"><span class="manif-carte__titre">${e.titre}</span><span class="manif-carte__date">${dateAbregee(e.date)}</span><span class="manif-carte__action">${ICO.plus} Préparer le planning</span></span>
        <span class="chevron" aria-hidden="true">${ICO.suivant}</span></a></li>`;
    }
    return `<li class="manif-carte manif-carte--vide">${icone(e.illu)}<span class="manif-carte__texte"><span class="manif-carte__titre">${e.titre}</span><span class="manif-carte__date">Planning à venir</span></span></li>`;
  }
  const c = compte(e.id);
  const brouillon = enBrouillon(e.id);
  return `<li><a class="manif-carte" href="#/benevoles/manifestation/${e.id}"${actif ? ' aria-current="page"' : ''}>
    ${icone(e.illu, actif)}
    <span class="manif-carte__texte"><span class="manif-carte__titre">${e.titre}</span><span class="manif-carte__date">${dateAbregee(e.date)}${brouillon ? ' <span class="badge">Brouillon</span>' : ''}</span>${brouillon ? '' : `<span class="mini-jauge" aria-hidden="true"><span style="width:${c.pct}%"></span></span><span class="sr-only">${c.pris} postes pourvus sur ${c.total}</span>`}</span>
    <span class="chevron" aria-hidden="true">${ICO.suivant}</span>
  </a></li>`;
}

function pageTableau() {
  const moi = moiConnecte();
  if (!moi) return pageCode();
  const bureau = estBureau(moi);
  const toutes = toutesEtapes(moi);
  const miennes = toutes.filter(s => s.inscrits && s.inscrits.includes(moi.id) && !passee(s)).sort(parDate);
  const manque = toutes.filter(s => s.acces !== 'info' && peutSinscrire(s, moi) && !s.inscrits.includes(moi.id) && s.inscrits.length < s.places && !passee(s)).sort(parDate).slice(0, 4);
  const liste = fetes().filter(e => !PERSO.includes(e) || planningVisible(e.id, moi));
  return `${bandeCoulisses('accueil')}
  <section class="bloc bloc--serre"><div class="wrap">
    <div class="salut"><h1 class="titre-page" id="titre-page" tabindex="-1">Bonjour ${moi.prenom}</h1><span class="statut">${bureau ? moi.fonction : 'Bénévole'}</span></div>
    ${bureau ? bandeauBoite(ALERTES_BOITE) : ''}
  </div></section>
  <section class="bloc bloc--serre sans-haut"><div class="wrap cartes-tdb">
    <section aria-labelledby="t-prochaine">
      <h2 class="titre-bloc espace-bas-s" id="t-prochaine">Votre prochaine mission</h2>
      ${miennes.length ? prochaine(miennes[0], miennes.length) : `<div class="vide carte-blanche"><span class="icone-tuile icone-tuile--grande" aria-hidden="true">${illu('foule')}</span><p>Aucune mission pour l’instant.</p></div>`}
    </section>
    <section aria-labelledby="t-manque">
      <h2 class="titre-bloc espace-bas-s" id="t-manque" tabindex="-1">Il manque du monde</h2>
      ${manque.length ? `<ul class="missions">${manque.map(s => mission(s, moi, false)).join('')}</ul>` : '<p class="panneau-doux panneau-doux--petit">Tous les postes sont pourvus.</p>'}
    </section>
  </div></section>
  <section class="bloc bloc--creme" aria-labelledby="t-manifs"><div class="wrap">
    <div class="entete-bloc"><h2 class="titre-bloc" id="t-manifs">Les manifestations</h2>
      ${bureau ? `<a class="btn" href="#/benevoles/nouvelle">${ICO.plus} Nouveau planning</a>` : ''}</div>
    <ul class="manifs manifs--grille">${liste.map(e => carteManif(e, false, moi)).join('')}</ul>
  </div></section>`;
}

function pageMissions() {
  const moi = moiConnecte();
  if (!moi) return pageCode();
  const toutes = toutesEtapes(moi);
  const avenir = toutes.filter(s => s.inscrits && s.inscrits.includes(moi.id) && !passee(s)).sort(parDate);
  const faites = [
    ...toutes.filter(s => s.inscrits && s.inscrits.includes(moi.id) && passee(s)).map(s => ({ titre: s.titre, fete: s.evt.titre, date: s.date })),
    ...HISTORIQUE.filter(h => h.qui.includes(moi.id)),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const datees = avenir.filter(s => s.date).length;
  return `${bandeCoulisses('missions')}
  <section class="bloc bloc--serre"><div class="wrap colonne">
    <div class="salut"><h1 class="titre-page" id="titre-page" tabindex="-1">Mes missions</h1>${avenir.length ? `<span class="statut">${avenir.length} à venir</span>` : ''}</div>
    ${datees ? `<div class="boutons espace-haut ne-pas-imprimer">
      <button class="btn btn--contour btn--petit" type="button" data-action="agenda-missions">${ICO.agenda} Tout ajouter à mon agenda</button>
      <button class="btn btn--contour btn--petit" type="button" data-action="imprimer">${ICO.imprimer} Imprimer</button>
    </div>` : ''}
  </div></section>
  <section class="bloc bloc--serre sans-haut" aria-labelledby="t-avenir"><div class="wrap colonne">
    <h2 class="titre-bloc espace-bas-s" id="t-avenir">À venir</h2>
    ${avenir.length ? `<ul class="missions missions--grille">${avenir.map(s => mission(s, moi, true)).join('')}</ul>`
      : `<div class="vide carte-blanche"><span class="icone-tuile icone-tuile--grande" aria-hidden="true">${illu('foule')}</span><p>Aucune mission pour l’instant.</p><a class="btn btn--petit" href="#/benevoles?ancre=t-manque">Voir ce qui manque</a></div>`}
  </div></section>
  ${faites.length ? `<section class="bloc bloc--creme" aria-labelledby="t-faites"><div class="wrap colonne">
    <div class="entete-bloc"><h2 class="titre-bloc" id="t-faites">Déjà faites</h2><p class="remerciement">${ICO.coeur} Merci pour ${faites.length > 1 ? `ces ${faites.length} coups de main` : 'ce coup de main'} !</p></div>
    <ul class="faites">${faites.map(f => `<li class="faite">${tuile(f.date)}<div><p class="faite__titre">${f.titre}</p><p class="meta">${f.fete}<span class="sr-only">, ${dateLongue(f.date)}</span></p></div></li>`).join('')}</ul>
  </div></section>` : ''}`;
}

const BADGES = {
  info: () => '',
  bureau: () => '<span class="badge">Bureau</span>',
  tous: () => '',
};

let FILTRE_ORGA = 'tout';
const SUIVI_OUVERT = new Set();   // tâches dont le fil de suivi est déplié (gardé d'un affichage à l'autre)
const TERMINEES_OUVERTES = new Set();   // plannings dont le tiroir des étapes terminées est ouvert (fermé par défaut)
const AVANCEMENTS = [['a-faire', 'À faire'], ['en-cours', 'En cours'], ['termine', 'Terminé']];
// Peut suivre une tâche (avancement, commentaires, pièces) : les personnes inscrites, sa ou son responsable, le bureau
const peutSuivre = (s, moi) => estBureau(moi) || (s.inscrits || []).includes(moi.id) || s.referent === moi.id;
const tailleTxt = o => (o > 1048576 ? `${(o / 1048576).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(o / 1024))} Ko`);
function quandCourt(iso) {
  const x = new Date(iso);
  if (isNaN(x)) return '';
  return `${jourTxt(x)} ${MOIS_COURT[x.getMonth()]}, ${x.getHours()} h ${String(x.getMinutes()).padStart(2, '0')}`;
}
function pieceSuivi(p) {
  const url = `/api/espace/piece/${p.id}`;
  if (p.type.startsWith('image/')) return `<a class="suivi__image" href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="${p.nom}" loading="lazy"><span class="sr-only"> (ouvrir dans un nouvel onglet)</span></a>`;
  return `<a class="suivi__fichier" href="${url}" target="_blank" rel="noopener">${ICO.telecharger}<span><b>${p.nom}</b><small>${p.type === 'application/pdf' ? 'PDF' : 'Document'}, ${tailleTxt(p.taille)}</small></span></a>`;
}
function filSuivi(s, moi) {
  const liste = s.suivi || [];
  const peut = peutSuivre(s, moi);
  const ouvert = SUIVI_OUVERT.has(s.id);
  return `<details class="suivi" data-suivi="${s.id}"${ouvert ? ' open' : ''}>
    <summary>${ICO.lettre} Suivi${liste.length ? ` <span class="suivi__compte">${liste.length}</span>` : ''}<span class="sr-only"> : ${s.titre}</span></summary>
    ${liste.length ? `<ol class="suivi__liste">${liste.map(c => `<li class="suivi__message${c.qui === moi.id ? ' suivi__message--moi' : ''}">
      <p class="suivi__qui"><b>${c.qui === moi.id ? 'Vous' : prenomDe(c.qui)}</b> <span class="meta">${quandCourt(c.le)}</span>
        ${c.qui === moi.id || estBureau(moi) ? `<button class="btn-icone btn-icone--petit" type="button" data-action="suivi-supprimer" data-etape="${s.id}" data-id="${c.id}">${ICO.corbeille}<span class="sr-only">Retirer ce message</span></button>` : ''}</p>
      ${c.texte ? `<p class="suivi__texte">${c.texte}</p>` : ''}
      ${c.piece ? pieceSuivi(c.piece) : ''}
    </li>`).join('')}</ol>` : '<p class="meta">Aucun message pour l’instant.</p>'}
    ${peut ? `<form class="suivi__form" data-form="suivi" data-etape="${s.id}" novalidate>
      <label class="sr-only" for="suivi-${s.id}">Votre message</label>
      <textarea id="suivi-${s.id}" name="texte" rows="2" maxlength="1000" placeholder="Où en est la tâche ? Une question, une info…"></textarea>
      <div class="suivi__bas">
        ${API_ACTIVE ? `<label class="suivi__joindre">${ICO.photo}<span>Joindre une photo ou un fichier</span><input type="file" name="piece" accept="image/*,.pdf,.docx,.xlsx,.pptx,.odt,.ods,.odp"></label>` : '<span class="meta">Pièces jointes : sur le site en ligne.</span>'}
        <button class="btn btn--petit" type="submit">Envoyer</button>
      </div>
      <p class="suivi__fichier-choisi meta" hidden></p>
      <p class="erreur" hidden></p>
    </form>` : '<p class="meta">Inscrivez-vous à la tâche pour participer au suivi.</p>'}
  </details>`;
}
const estTerminee = s => (s.statut || 'a-faire') === 'termine';
const numEtape = n => String(n).padStart(2, '0');
// suivante : c'est la prochaine étape à faire (elle porte une pastille) ; k : rang dans le tiroir des terminées (apparition en cascade)
function etape(s, moi, n, { suivante = false, k = 0 } = {}) {
  const finie = passee(s);
  const libres = (s.places || 0) - (s.inscrits || []).length;
  const inscrit = (s.inscrits || []).includes(moi.id);
  const statut = s.statut || 'a-faire';
  const limite = s.echeance || s.date;
  const enRetard = !!limite && statut !== 'termine' && joursAvant(limite) < 0;
  const pastilleRetard = enRetard ? '<span class="pastille-retard">Retard</span>' : '';
  let action;
  if (s.acces === 'info') action = '<span class="verrou">Sans inscription</span>';
  else if (statut === 'termine') action = `<span class="verrou">${ICO.ok} Terminé</span>`;
  else if (finie) action = '<span class="verrou">Inscriptions closes</span>';
  else if (!peutSinscrire(s, moi)) action = `<span class="verrou">${ICO.cadenas} Réservé au bureau</span>`;
  else if (inscrit) action = `<button class="btn btn--contour btn--petit" type="button" data-action="desinscrire" data-id="${s.id}">Me désinscrire<span class="sr-only"> : ${s.titre}</span></button>`;
  else if (libres <= 0) action = `<span class="verrou">${ICO.ok} Complet</span>`;
  else action = `<button class="btn btn--petit" type="button" data-action="inscrire" data-id="${s.id}">Je m’inscris<span class="sr-only"> : ${s.titre}</span></button>`;
  const modifier = estBureau(moi) ? `<button class="btn-icone" type="button" data-action="modifier-etape" data-id="${s.id}">${ICO.crayon}<span class="sr-only">Modifier : ${s.titre}</span></button>` : '';
  const manque = s.acces !== 'info' && !finie && libres > 0;
  const avancement = peutSuivre(s, moi)
    ? `<label class="avancement avancement--${statut}"><span class="sr-only">Avancement de « ${s.titre} »</span><select data-action="avancement" data-id="${s.id}">${AVANCEMENTS.map(([v, l]) => `<option value="${v}"${v === statut ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`
    : `<span class="avancement avancement--${statut}">${AVANCEMENTS.find(x => x[0] === statut)[1]}</span>`;
  return `<li class="etape${statut === 'termine' ? ' etape--passee' : ''}${statut === 'termine' ? ' etape--terminee' : ''}${suivante ? ' etape--prochaine' : ''}" style="--k:${k}" data-etape="${s.id}" data-manque="${manque}" data-moi="${inscrit}">
    <span class="etape__num" aria-hidden="true">${numEtape(n)}</span>
    <div class="etape__corps">
      <h3 class="etape__titre"><span class="etape__intitule">${s.titre}</span> ${BADGES[s.acces]()} ${avancement}${suivante ? '<span class="pastille-suite">Prochaine étape</span>' : ''}${pastilleRetard}</h3>
      ${s.note ? `<p class="etape__consignes">${s.note}</p>` : ''}
      <p class="etape__infos">
        <span>${ICO.date} ${s.date ? dateAbregee(s.date) : 'Date à fixer'}</span>
        ${s.heure ? `<span>${ICO.heure} ${s.heure}</span>` : ''}
        ${s.echeance ? `<span class="etape__echeance${enRetard ? ' etape__echeance--retard' : ''}">${ICO.info} Avant le ${dateCourte(s.echeance)}</span>` : ''}
        ${s.referent ? `<span>${ICO.benevole} Responsable : ${s.referent === moi.id ? 'vous' : prenomDe(s.referent)}</span>` : ''}
        ${s.acces !== 'info' ? `<span>${pastillesPlaces(s)} ${s.inscrits.length} sur ${s.places} participant${s.places > 1 ? 's' : ''}</span>` : ''}
      </p>
      ${s.acces !== 'info' && s.inscrits.length ? `<p class="etape__inscrits">${s.inscrits.map(id => `<span class="nom-puce${id === moi.id ? ' nom-puce--moi' : ''}" data-nom="${id}">${id === moi.id ? 'Vous' : prenomDe(id)}</span>`).join('')}</p>` : ''}
      ${filSuivi(s, moi)}
    </div>
    <div class="etape__action">${action}${modifier}</div>
  </li>`;
}

/* Planning : avancement (une case par étape, dans l'ordre du calendrier) et postes pourvus */
function avanceHtml(ordre, numeros, suivante, c) {
  const total = ordre.length, faites = ordre.filter(estTerminee).length;
  const enCours = ordre.filter(s => s.statut === 'en-cours').length;
  const s_ = total > 1 ? 's' : '';
  const texte = `${faites} sur ${total} étape${s_} terminée${s_}`;
  const cases = ordre.map((s, k) => `<span class="seg${estTerminee(s) ? ' seg--fait' : s.statut === 'en-cours' ? ' seg--cours' : ''}${suivante && suivante.id === s.id ? ' seg--suite' : ''}" style="--i:${k}" data-action="aller-etape" data-id="${s.id}" data-nom="${numEtape(numeros[s.id])} · ${s.titre}"><i></i></span>`).join('');
  const suite = suivante
    ? `<span class="suite__lib">Prochaine étape</span><button class="suite__btn" type="button" data-action="aller-etape" data-id="${suivante.id}">${numEtape(numeros[suivante.id])} · ${suivante.titre}</button>${suivante.date ? `<span class="suite__date">${dateCourte(suivante.date)}</span>` : ''}`
    : '<span class="suite__lib">Toutes les étapes sont terminées</span>';
  return `<section class="avance" aria-labelledby="titre-avance">
          <div class="avance__tete">
            <h2 class="avance__titre" id="titre-avance">Avancement</h2>
            <p class="avance__chiffres"><b>${faites} sur ${total}</b> étape${s_} terminée${s_}<span aria-hidden="true"> · ${Math.round(100 * faites / total)} %</span></p>
          </div>
          <div class="segs" role="progressbar" aria-labelledby="titre-avance" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${faites}" aria-valuetext="${texte}${enCours ? `, ${enCours} en cours` : ''}">${cases}</div>
          <p class="avance__suite">${suite}</p>
          <p class="avance__postes"><span class="mini-jauge" aria-hidden="true"><span style="width:${c.pct}%"></span></span><b>${c.pris} postes pourvus sur ${c.total}</b></p>
        </section>`;
}

/* Planning : les étapes terminées sont rangées dans un tiroir fermé, pour garder les prochaines étapes en tête */
function tiroirHtml(finies, numeros, moi, eid) {
  const n = finies.length, ouvert = TERMINEES_OUVERTES.has(eid);
  const puces = finies.slice(0, 4).map((s, k) => `<span class="puce" data-s="${s.id}" style="--k:${k}">${numEtape(numeros[s.id])}</span>`).join('') + (n > 4 ? `<span class="puce puce--plus">+${n - 4}</span>` : '');
  return `<section class="termines" data-ouvert="${ouvert}" aria-labelledby="titre-termines">
        <h2 class="termines__titre" id="titre-termines"><button class="termines__bascule" type="button" data-action="tiroir" data-id="${eid}" aria-expanded="${ouvert}" aria-controls="zone-termines">
          <span class="termines__puces" aria-hidden="true">${puces}</span>
          <span class="termines__texte"><b><span class="termines__n">${n}</span> ${n > 1 ? 'étapes terminées' : 'étape terminée'}</b><small>${finies.map(s => s.titre).join(', ')}</small></span>
          <span class="termines__chevron" aria-hidden="true">${ICO.suivant}</span>
        </button></h2>
        <div class="termines__zone" id="zone-termines"><div class="termines__interieur"><ol class="etapes etapes--finies">${finies.map((s, k) => etape(s, moi, numeros[s.id], { k })).join('')}</ol></div></div>
      </section>`;
}

function pageManif(id) {
  const moi = moiConnecte();
  if (!moi) return pageCode();
  const bureau = estBureau(moi);
  const e = (id && planningVisible(id, moi) && fete(id)) || prochaineFete(moi);
  const aPreparer = bureau ? sansPlanning() : [];
  if (!e) {
    return `${bandeCoulisses('planning')}<section class="bloc"><div class="wrap${aPreparer.length ? '' : '--etroit'}">
      <div class="vide carte-blanche"><span class="icone-tuile icone-tuile--grande" aria-hidden="true">${illu('village')}</span><h1 class="titre-page" id="titre-page" tabindex="-1">Planning</h1><p>Aucun planning pour l’instant.</p></div>
      ${aPreparer.length ? `<h2 class="titre-bloc espace-haut espace-bas-s">Préparer le planning d’un événement</h2><ul class="manifs manifs--grille">${aPreparer.map(x => carteManif(x, false, moi)).join('')}</ul>` : ''}
    </div></section>`;
  }
  const liste = ORGA[e.id].slice().sort(parDate);
  const isoVeille = isoPlus(e.date, -1);
  const parPhase = l => [
    { titre: 'Avant l’événement', l: l.filter(s => !s.date || s.date < isoVeille) },
    { titre: 'La veille', l: l.filter(s => s.date === isoVeille) },
    { titre: 'Le jour J', l: l.filter(s => s.date === e.date) },
    { titre: 'Le lendemain', l: l.filter(s => s.date && s.date > e.date) },
  ].filter(p => p.l.length);
  // Les numéros suivent le calendrier, terminées comprises : une étape garde son numéro quand elle passe dans le tiroir
  const ordre = parPhase(liste).flatMap(p => p.l);
  const numeros = Object.fromEntries(ordre.map((s, k) => [s.id, k + 1]));
  const finies = ordre.filter(estTerminee);
  const phases = parPhase(liste.filter(s => !estTerminee(s)));
  const suivante = phases.length ? phases[0].l[0] : null;
  const c = compte(e.id);
  const brouillon = enBrouillon(e.id);
  return `${bandeCoulisses('planning')}
  <section class="bloc bloc--serre"><div class="wrap orga">
    <nav class="orga__liste" aria-label="Manifestations">
      <ul class="manifs">${fetes().filter(x => planningVisible(x.id, moi)).map(x => carteManif(x, x.id === e.id, moi)).join('')}</ul>
      ${aPreparer.length ? `<p class="orga__liste-titre">Sans planning</p><ul class="manifs">${aPreparer.map(x => carteManif(x, false, moi)).join('')}</ul>` : ''}
    </nav>
    <div class="orga__panneau carte-blanche">
      <header class="orga__entete">
        <div class="orga__haut">
          ${tuile(e.date, true)}
          <div>
            <h1 class="orga__titre" id="titre-page" tabindex="-1">${e.titre}</h1>
            <p class="meta">${e.lieu} / ${pluriel(liste.length, 'étape')}<span class="sr-only">, ${dateLongue(e.date)}</span></p>
            ${e.helloasso ? `<p><a class="lien-ico" href="${echapper(e.helloasso)}" target="_blank" rel="noopener">${ICO.externe} Billetterie HelloAsso<span class="sr-only"> (nouvel onglet)</span></a></p>` : ''}
          </div>
          <span class="statut orga__statut${brouillon ? ' statut--brouillon' : ''}">${brouillon ? 'Brouillon' : 'Inscriptions ouvertes'}</span>
        </div>
        ${brouillon ? `<div class="orga__brouillon"><p>${ICO.cadenas} Seul le bureau voit ce planning.</p><button class="btn btn--petit" type="button" data-action="publier" data-id="${e.id}">${ICO.ok} Ouvrir les inscriptions</button></div>` : ''}
        ${ordre.length ? avanceHtml(ordre, numeros, suivante, c) : ''}
        <div class="filtres" role="group" aria-label="Afficher les étapes">
          ${[['tout', 'Toutes'], ['manque', 'À pourvoir'], ['moi', 'Mes inscriptions']].map(([v, l]) => `<button class="filtre" type="button" aria-pressed="${FILTRE_ORGA === v}" data-action="filtre" data-filtre="${v}">${l}</button>`).join('')}
        </div>
      </header>
      <div class="liste-etapes" data-filtre="${FILTRE_ORGA}">
        ${finies.length ? tiroirHtml(finies, numeros, moi, e.id) : ''}
        ${phases.length ? phases.map(p => `<section class="phase"><h2 class="phase__titre">${p.titre}</h2><ol class="etapes">${p.l.map(s => etape(s, moi, numeros[s.id], { suivante: !!suivante && s.id === suivante.id })).join('')}</ol></section>`).join('')
          : finies.length ? '<p class="orga__vide orga__vide--bravo">Toutes les étapes sont terminées : bravo à l’équipe !</p>'
          : '<p class="orga__vide">Aucune étape pour l’instant.</p>'}
      </div>
      <footer class="orga__pied">
        ${bureau ? `<button class="btn btn--contour btn--petit" type="button" data-action="ajouter-etape" data-id="${e.id}">${ICO.plus} Ajouter une étape</button>
          <a class="lien-ico" href="#/benevoles/nouvelle">${ICO.plus} Nouveau planning</a>` : ''}
        <button class="lien-ico" type="button" data-action="imprimer">${ICO.imprimer} Imprimer la feuille de route</button>
      </footer>
    </div>
  </div></section>`;
}

/* Bureau : formulaire d'une étape, dans une feuille (ajout ou modification) */
const ACCES = [['tous', 'Bureau et bénévoles'], ['bureau', 'Le bureau seulement'], ['info', 'Réunion, sans inscription']];
const versHeure = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`; };
const depuisHeure = txt => { const r = /(\d{1,2})\s*h\s*(\d{2})?/.exec(txt || ''); return r ? `${r[1].padStart(2, '0')}:${r[2] || '00'}` : ''; };
function heuresDe(s) { const [a, b] = (s.heure || '').split('–'); return [depuisHeure(a), depuisHeure(b)]; }

function formEtape(s, eid) {
  const [deb, fin] = heuresDe(s);
  const acces = s.acces || 'tous';
  return `<form class="formulaire form-etape" id="form-etape" data-form="etape" novalidate>
    <input type="hidden" id="fe-eid" value="${eid}"><input type="hidden" id="fe-id" value="${s.id || ''}">
    <div class="groupe-ios">
      <div class="champ"><label for="fe-titre">Nom de la tâche</label>
        <input id="fe-titre" type="text" value="${s.titre || ''}" required aria-describedby="fe-titre-err">
        <p class="erreur" id="fe-titre-err" hidden>Donnez un nom à l’étape.</p></div>
      <div class="champ"><label for="fe-note">Consignes <span class="facultatif">(facultatif)</span></label>
        <textarea id="fe-note" rows="2" maxlength="300">${s.note || ''}</textarea></div>
    </div>
    <div class="groupe-ios">
      <div class="champ"><label for="fe-date">Date</label>
        <input id="fe-date" type="date" value="${s.date || ''}" aria-describedby="fe-date-aide">
        <p class="aide" id="fe-date-aide">Vide si la date n’est pas encore fixée.</p></div>
      <div class="duo">
        <div class="champ"><label for="fe-debut">De</label><input id="fe-debut" type="time" value="${deb}"></div>
        <div class="champ"><label for="fe-fin">À</label><input id="fe-fin" type="time" value="${fin}"></div>
      </div>
      <div class="champ"><label for="fe-echeance">À terminer avant le <span class="facultatif">(facultatif)</span></label>
        <input id="fe-echeance" type="date" value="${s.echeance || ''}"></div>
      <div class="champ"><label for="fe-referent">Responsable <span class="facultatif">(facultatif)</span></label>
        <select id="fe-referent">${optionsReferent(s.referent)}</select></div>
    </div>
    <fieldset class="groupe"><legend class="groupe-ios__titre">Qui peut s’inscrire ?</legend>
      <div class="choix choix--liste">${ACCES.map(([v, l]) => `<label><input type="radio" name="fe-acces" value="${v}"${v === acces ? ' checked' : ''}><span>${l}</span><span class="coche" aria-hidden="true">${ICO.ok}</span></label>`).join('')}</div>
    </fieldset>
    <div class="groupe-ios fe-inscription"${acces === 'info' ? ' hidden' : ''}>
      <div class="champ fe-places"><label for="fe-places">Participants</label>
        <input id="fe-places" type="number" min="1" max="30" inputmode="numeric" value="${s.places || 2}" aria-describedby="fe-places-err">
        <p class="erreur" id="fe-places-err" hidden></p></div>
      <div class="fe-inscrits" id="fe-inscrits">${blocInscrits()}</div>
    </div>
    ${s.id ? `<div class="groupe-ios groupe-ios--plat feuille__pied"><button class="lien-ico lien-ico--danger" type="button" data-action="suppr-etape">${ICO.corbeille} Supprimer l’étape</button></div>` : ''}
  </form>`;
}

// Inscrits de l'étape en cours de modification : retirer quelqu'un, inscrire quelqu'un qui a appelé
function blocInscrits() {
  const ed = EDITION;
  if (!ed) return '';
  const acces = ed.acces;
  const places = ed.places;
  const candidats = MEMBRES.filter(m => !ed.inscrits.includes(m.id) && (acces === 'tous' || m.role === 'bureau'));
  const plein = ed.inscrits.length >= places;
  return `<p class="legende">Inscrits <span class="meta">${ed.inscrits.length} sur ${places}</span></p>
    ${ed.inscrits.length ? `<ul class="puces-retirer">${ed.inscrits.map(id => `<li><button class="puce-retirer" type="button" data-action="fe-retirer" data-id="${id}">${prenomDe(id)}${ICO.fermer}<span class="sr-only"> : retirer de la liste</span></button></li>`).join('')}</ul>` : '<p class="meta">Personne pour l’instant.</p>'}
    ${plein ? '<p class="meta">Complet : ajoutez des places pour inscrire quelqu’un.</p>' : `<div class="champ"><label for="fe-ajout">Inscrire quelqu’un</label>
      <div class="champ-ligne"><select id="fe-ajout"><option value="">Choisir un prénom</option>${candidats.map(m => `<option value="${m.id}">${m.prenom}${m.role === 'bureau' ? ' (bureau)' : ''}</option>`).join('')}</select>
      <button class="btn btn--contour" type="button" data-action="fe-inscrire">${ICO.plus} Inscrire</button></div></div>`}`;
}

function isoPlus(iso, n) {
  const x = d(iso); x.setDate(x.getDate() + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
// Étapes du modèle, toujours dans l'ordre du calendrier
function lignesEtapes(modele, dateIso) {
  return MODELES[modele].etapes.slice().sort((a, b) => a[1] - b[1])
    .map(([nom, j, acces, places], k) => ligneEtape(k, nom, dateIso ? isoPlus(dateIso, j) : '', acces, places, dateIso)).join('');
}
// « J-64 », « Jour J », « J+1 » : écart entre la date de l'étape et celle de la fête
function repereJour(date, fete) {
  if (!date || !fete) return '';
  const j = Math.round((d(date) - d(fete)) / 86400000);
  return j === 0 ? 'Jour J' : j < 0 ? `J${j}` : `J+${j}`;
}
// Responsable possible d'une tâche : les membres du bureau puis les bénévoles
const optionsReferent = choisi => `<option value="">Personne en particulier</option>${['bureau', 'benevole'].map(r => MEMBRES.filter(m => m.role === r)
  .map(m => `<option value="${m.id}"${m.id === choisi ? ' selected' : ''}>${m.prenom}${r === 'bureau' ? ' (bureau)' : ''}</option>`).join('')).join('')}`;
// Une tâche du planning, dans le formulaire « Nouvel événement » : l'essentiel sur une ligne, le détail dans « Plus de détails »
function ligneEtape(k, nom = '', date = '', acces = 'tous', places = 2, fete = '', plus = {}) {
  const rel = repereJour(date, fete);
  const detail = !!(plus.echeance || plus.referent || plus.note || plus.debut);
  return `<div class="ligne-etape">
    <div class="champ le-nom"><label for="le-nom-${k}">Tâche <span class="ligne-etape__rel">${rel ? `(${rel})` : ''}</span></label><input id="le-nom-${k}" type="text" value="${nom}" maxlength="80"></div>
    <div class="champ le-date"><label for="le-date-${k}">Date</label><input id="le-date-${k}" type="date" value="${date}"></div>
    <div class="champ le-qui"><label for="le-acces-${k}">Qui peut s’inscrire</label><select id="le-acces-${k}">
      <option value="info"${acces === 'info' ? ' selected' : ''}>Personne : c’est une réunion</option>
      <option value="bureau"${acces === 'bureau' ? ' selected' : ''}>Le bureau</option>
      <option value="tous"${acces === 'tous' ? ' selected' : ''}>Le bureau et les bénévoles</option></select></div>
    <div class="champ le-places"><label for="le-places-${k}">Participants</label><input id="le-places-${k}" type="number" min="1" max="30" value="${places || 1}" inputmode="numeric" aria-describedby="le-places-aide-${k}"><span class="sr-only" id="le-places-aide-${k}">Nombre de personnes attendues sur cette tâche</span></div>
    <button class="btn-icone le-suppr" type="button" data-action="suppr-ligne">${ICO.corbeille}<span class="sr-only">Supprimer la tâche ${nom}</span></button>
    <details class="le-plus"${detail ? ' open' : ''}><summary>${ICO.plus} Plus de détails <span class="meta">horaires, date limite, responsable, consignes</span></summary>
      <div class="le-plus__grille">
        <div class="champ le-debut"><label for="le-debut-${k}">De</label><input id="le-debut-${k}" type="time" value="${plus.debut || ''}"></div>
        <div class="champ le-fin"><label for="le-fin-${k}">À</label><input id="le-fin-${k}" type="time" value="${plus.fin || ''}"></div>
        <div class="champ le-echeance"><label for="le-echeance-${k}">À terminer avant le</label><input id="le-echeance-${k}" type="date" value="${plus.echeance || ''}"></div>
        <div class="champ le-referent"><label for="le-referent-${k}">Responsable</label><select id="le-referent-${k}">${optionsReferent(plus.referent)}</select></div>
        <div class="champ le-note"><label for="le-note-${k}">Consignes <span class="facultatif">(facultatif)</span></label><textarea id="le-note-${k}" rows="2" maxlength="300" placeholder="Ce qu’il faut savoir ou apporter">${plus.note || ''}</textarea></div>
      </div>
    </details>
  </div>`;
}

function pageReserveBureau() {
  return `${bandeCoulisses()}<section class="bloc"><div class="wrap--etroit flux"><h1 class="titre-page" id="titre-page" tabindex="-1">Réservé au bureau</h1><p><a class="btn" href="#/benevoles">Accueil de l’espace bénévoles</a></p></div></section>`;
}

// Date proposée pour une nouvelle fête : le samedi qui suit de huit semaines
function dateParDefaut() {
  const x = jourZero();
  x.setDate(x.getDate() + 56);
  x.setDate(x.getDate() + ((6 - x.getDay() + 7) % 7));
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

function pageNouvelle(params) {
  const moi = moiConnecte();
  if (!moi) return pageCode();
  if (!estBureau(moi)) return pageReserveBureau();
  const fid = params && params.get ? params.get('fete') : null;
  const existante = fid && evtTous(fid) && !ORGA[fid] ? evtTous(fid) : null;
  const modele = existante ? (MODELE_FETE[existante.illu] || 'vide') : 'belote';
  const date = existante ? existante.date : dateParDefaut();
  const nom = existante ? existante.titre : MODELES.belote.nom;
  return `${bandeCoulisses('planning')}
  ${entete({ titre: existante ? 'Préparer le planning' : 'Nouveau planning', chapo: existante ? 'Un modèle : les tâches se placent toutes seules. Vous pourrez tout ajuster ensuite.' : 'Le planning des bénévoles : les tâches, les participants, les inscriptions.' })}
  ${existante ? `<div class="wrap"><p class="aide">Pas maintenant ? <a href="#/benevoles/evenements">Préparer le planning plus tard</a>, depuis la liste des événements.</p></div>` : ''}
  ${!existante && sansPlanning().length ? `<section class="bloc bloc--serre" aria-labelledby="t-pour"><div class="wrap">
    <h2 class="legende h-moyen" id="t-pour">Pour un événement déjà créé</h2>
    <p class="meta espace-bas-s">Ces événements n’ont pas encore de planning.</p>
    <ul class="manifs manifs--grille">${sansPlanning().map(e => carteManif(e, false, moi)).join('')}</ul>
  </div></section>` : ''}
  <section class="bloc bloc--serre"><div class="wrap">
    ${!existante ? `<h2 class="legende h-moyen">${sansPlanning().length ? 'Ou une manifestation interne' : 'Une manifestation interne'}</h2>
    <p class="aide espace-bas-s">Réunion, chantier, rangement… Elle n’apparaît pas sur le site public. Pour un événement public, créez-le d’abord dans <a href="#/benevoles/evenements">Événements</a>, puis préparez son planning.</p>` : ''}
    <form class="formulaire" data-form="nouvelle" novalidate>
      <fieldset class="groupe"><legend class="legende h-moyen">1. Le modèle</legend>
        <div class="modeles">${Object.entries(MODELES).map(([k, m]) => `<label><input type="radio" name="modele" value="${k}"${k === modele ? ' checked' : ''}><b>${m.nom}</b><span>${m.desc}</span></label>`).join('')}</div>
      </fieldset>
      <fieldset class="groupe"><legend class="legende h-moyen">2. La manifestation</legend>
        ${existante ? `<input type="hidden" id="nm-fete" value="${existante.id}"><input type="hidden" id="nm-date" value="${date}">
          <div class="fete-choisie">${tuile(date, true)}<div><p class="fete-choisie__titre">${existante.titre}</p><p class="meta">${existante.lieu}<span class="sr-only">, ${dateLongue(date)}</span></p></div></div>`
        : `<div class="grille-champs">
          <div class="champ"><label for="nm-nom">Nom</label><input id="nm-nom" type="text" value="${nom}" required aria-describedby="nm-nom-err"><p class="erreur" id="nm-nom-err" hidden>Donnez un nom à la manifestation.</p></div>
          <div class="champ"><label for="nm-date">Date de l’événement</label><input id="nm-date" type="date" value="${date}" required aria-describedby="nm-date-err"><p class="erreur" id="nm-date-err" hidden>Choisissez la date de l’événement.</p></div>
          <div class="champ champ--lieu"><label for="nm-lieu">Lieu</label>
            <div class="combo"><input id="nm-lieu" type="text" value="Salle des fêtes" maxlength="160" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="nm-lieu-liste" aria-autocomplete="list" aria-describedby="nm-lieu-aide">
              <ul class="combo__liste" id="nm-lieu-liste" role="listbox" aria-label="Adresses proposées" hidden></ul></div>
            <p class="aide" id="nm-lieu-aide">Choisissez l’adresse exacte dans la liste. Pour garder un nom : « Salle des fêtes, rue du Stade ».</p></div>
          <div class="champ champ--large"><label for="nm-helloasso">Lien de la billetterie HelloAsso <span class="facultatif">(facultatif)</span></label>
            <input id="nm-helloasso" type="url" maxlength="300" placeholder="https://www.helloasso.com/associations/…" autocomplete="off" aria-describedby="nm-helloasso-aide nm-helloasso-err">
            <p class="aide" id="nm-helloasso-aide">Copiez l’adresse de la page publique de la campagne HelloAsso.</p>
            <p class="erreur" id="nm-helloasso-err" hidden>Ce lien doit commencer par https://www.helloasso.com/</p></div>
        </div>`}
      </fieldset>
      <fieldset class="groupe"><legend class="legende h-moyen">3. Les étapes</legend>
        <div class="editeur" id="editeur">${lignesEtapes(modele, date)}</div>
        <p><button class="btn btn--contour" type="button" data-action="ajouter-ligne">${ICO.plus} Ajouter une étape</button></p>
      </fieldset>
      <div class="boutons">
        <button class="btn" type="submit">${ICO.ok} Ouvrir les inscriptions</button>
        <button class="btn btn--contour" type="button" data-action="brouillon">Enregistrer en brouillon</button>
      </div>
    </form>
  </div></section>`;
}

/* ---------- Bureau : gestion du site (en ligne seulement) ---------- */
function quand(iso) {
  const x = new Date(iso);
  if (isNaN(x)) return '';
  return `${jourTxt(x)} ${MOIS_COURT[x.getMonth()]} ${x.getFullYear()}, ${x.getHours()} h ${String(x.getMinutes()).padStart(2, '0')}`;
}
const libelleSujet = v => (SUJETS.find(x => x[0] === v) || [0, 'Autre chose'])[1];
const lienReponse = j => (/^[^\s@]+@[^\s@]+$/.test(j) ? `mailto:${j}` : `tel:${String(j).replace(/[^\d+]/g, '')}`);

// Prévient le bureau quand un compartiment de la boîte approche de son plafond (ou l'a atteint : le formulaire concerné refuse alors les envois)
const CONSEIL_BOITE = {
  messages: ['messages reçus', 'le formulaire de contact', 'Supprimez les messages auxquels vous avez répondu.'],
  abonnes: ['abonnés à la lettre', 'l’inscription à la lettre', 'Retirez les adresses qui ne sont plus utiles.'],
  photos: ['envois de photos', 'l’envoi de photos', 'Supprimez les photos refusées.'],
};
function bandeauBoite(alertes) {
  const l = (alertes || []).filter(a => CONSEIL_BOITE[a.type]);
  if (!l.length) return '';
  const plein = l.some(a => a.plein);
  return `<div class="alerte-boite${plein ? ' alerte-boite--pleine' : ''}" role="${plein ? 'alert' : 'status'}">
    <p><b>${plein ? 'La boîte du site est pleine.' : 'La boîte du site se remplit.'}</b> ${plein ? 'Les visiteurs ne peuvent plus envoyer ce qui est plein.' : 'Quand elle est pleine, les visiteurs ne peuvent plus envoyer.'}</p>
    <ul>${l.map(a => { const [nom, quoi, conseil] = CONSEIL_BOITE[a.type]; return `<li>${a.n} ${nom} sur ${a.max}${a.plein ? ` : ${quoi} est fermé` : ''}. ${conseil}</li>`; }).join('')}</ul>
    ${estBureau(moiConnecte()) && ROUTE !== '#/benevoles/gestion' ? `<p><a href="#/benevoles/gestion">Ouvrir la gestion</a></p>` : ''}
  </div>`;
}

function boiteBoutonTraiter(type, x, libelle = ['Marquer comme traité', 'Remettre à traiter']) {
  return `<button class="btn btn--contour btn--petit" type="button" data-action="traiter" data-type="${type}" data-id="${x.id}" data-traite="${x.traite ? 'non' : 'oui'}">${x.traite ? libelle[1] : libelle[0]}</button>`;
}

function boiteMessage(x) {
  const mail = /^[^\s@]+@[^\s@]+$/.test(x.joindre);
  return `<li class="boite__entree${x.traite ? ' boite__entree--traitee' : ''}">
    <div class="boite__corps">
      <p class="boite__titre">${echapper(x.nom)} <span class="badge">${libelleSujet(x.sujet)}</span>${x.traite ? ' <span class="badge badge--gris">Traité</span>' : ''}</p>
      <p class="meta">${quand(x.date)} / ${echapper(x.joindre)}</p>
      <p class="boite__texte">${echapper(x.message)}</p>
    </div>
    <div class="boite__actions">
      <a class="lien-ico" href="${echapper(lienReponse(x.joindre))}">${mail ? ICO.email : ICO.tel} Répondre<span class="sr-only"> à ${echapper(x.nom)}</span></a>
      ${boiteBoutonTraiter('messages', x)}
      <button class="lien-ico lien-ico--danger" type="button" data-action="message-supprimer" data-id="${x.id}">${ICO.corbeille} Supprimer<span class="sr-only"> le message de ${echapper(x.nom)}</span></button>
    </div>
  </li>`;
}

// Photos reçues : deux approbations de membres différents du bureau pour publier, une décision par photo
const APPROBATIONS = 2;
const nomMembre = id => (membre(id) || {}).prenom || 'un membre du bureau';
const photoPubliee = p => !p.refusee && p.approuvee.length >= APPROBATIONS;
const photoDecidee = p => !!p.refusee || photoPubliee(p);
const photosAdecider = b => b.photos.reduce((n, l) => n + l.photos.filter(p => !photoDecidee(p)).length, 0);
function boutonPhoto(x, ids, decision, libelle, cls = 'btn btn--petit', ico = '') {
  return `<button class="${cls}" type="button" data-action="photo-decision" data-lot="${x.id}" data-photos="${ids.join(',')}" data-decision="${decision}">${ico}${libelle}</button>`;
}
function tuilePhoto(x, p, k, moi) {
  const moiOk = p.approuvee.includes(moi);
  let etat; let actions;
  if (p.refusee) {
    etat = `<span class="etat-photo etat-photo--refusee">${ICO.fermer} Refusée par ${nomMembre(p.refusee)}</span>`;
    actions = `${boutonPhoto(x, [p.id], 'attente', 'Remettre en attente', 'lien-ico')}${boutonPhoto(x, [p.id], 'supprimer', `${ICO.corbeille} Supprimer`, 'lien-ico lien-ico--danger')}`;
  } else if (photoPubliee(p)) {
    etat = `<span class="etat-photo etat-photo--publiee">${ICO.ok} Publiée sur le site</span>`;
    actions = boutonPhoto(x, [p.id], 'refuser', 'Retirer du site', 'lien-ico lien-ico--danger');
  } else {
    const qui = p.approuvee.map(nomMembre).join(', ');
    etat = `<span class="etat-photo">${p.approuvee.length}/${APPROBATIONS} approbation${p.approuvee.length > 1 ? 's' : ''}${qui ? ` · ${qui}` : ''}</span>`;
    actions = moiOk
      ? `<span class="meta">Vous avez approuvé.</span>${boutonPhoto(x, [p.id], 'annuler', 'Annuler', 'lien-ico')}${boutonPhoto(x, [p.id], 'refuser', 'Refuser', 'lien-ico lien-ico--danger')}`
      : `${boutonPhoto(x, [p.id], 'approuver', 'Approuver', 'btn btn--petit', ICO.ok)}${boutonPhoto(x, [p.id], 'refuser', 'Refuser', 'btn btn--petit btn--contour btn--refus')}`;
  }
  return `<li class="tuile-photo${p.refusee ? ' tuile-photo--refusee' : photoPubliee(p) ? ' tuile-photo--publiee' : ''}">
    <a class="tuile-photo__img" href="/api/espace/photo/${p.id}" target="_blank" rel="noopener"><img src="/api/espace/photo/${p.id}" alt="Photo ${k + 1} de ${echapper(x.nom)}" loading="lazy"><span class="sr-only"> (agrandir, nouvel onglet)</span></a>
    <div class="tuile-photo__corps">${etat}<div class="tuile-photo__actions">${actions}</div></div>
  </li>`;
}
function boitePhotos(x) {
  const moi = SESSION && SESSION.membre;
  const attente = x.photos.filter(p => !photoDecidee(p));
  const aApprouver = attente.filter(p => !p.approuvee.includes(moi)).map(p => p.id);
  const publiees = x.photos.filter(photoPubliee).length;
  const refusees = x.photos.filter(p => p.refusee).length;
  const idsRefusees = x.photos.filter(p => p.refusee).map(p => p.id);
  const albums = ALBUMS.slice().sort((a, b) => b.date.localeCompare(a.date));
  const resume = [`${pluriel(x.photos.length, 'photo')}`, publiees ? `${publiees} publiée${publiees > 1 ? 's' : ''}` : '', refusees ? `${refusees} refusée${refusees > 1 ? 's' : ''}` : '', attente.length ? `${attente.length} en attente` : ''].filter(Boolean).join(' · ');
  return `<li class="boite__entree lot-photos${x.traite ? ' boite__entree--traitee' : ''}">
    <div class="lot-photos__haut">
      <div class="boite__corps">
        <p class="boite__titre">${echapper(x.nom)}${x.traite ? ' <span class="badge badge--gris">Traité</span>' : ''}</p>
        <p class="meta">${quand(x.date)} / <a href="mailto:${echapper(x.email)}">${echapper(x.email)}</a></p>
        <p class="meta">${resume}</p>
      </div>
      <div class="champ lot-photos__album"><label for="album-${x.id}">Album</label>
        <select id="album-${x.id}" data-action="photos-album" data-lot="${x.id}">${albums.map(a => `<option value="${a.id}"${a.id === x.fete ? ' selected' : ''}>${a.titre} (${d(a.date).getFullYear()})</option>`).join('')}</select></div>
    </div>
    <ul class="tuiles-photos">${x.photos.map((p, k) => tuilePhoto(x, p, k, moi)).join('')}</ul>
    ${refusees > 1 ? `<div class="boite__actions">${boutonPhoto(x, idsRefusees, 'supprimer', `${ICO.corbeille} Supprimer les photos refusées (${refusees})`, 'btn btn--petit btn--contour btn--refus')}</div>` : ''}
    ${attente.length > 1 ? `<div class="boite__actions">
      ${aApprouver.length ? boutonPhoto(x, aApprouver, 'approuver', `Tout approuver (${aApprouver.length})`, 'btn btn--petit', ICO.ok) : ''}
      ${boutonPhoto(x, attente.map(p => p.id), 'refuser', `Tout refuser (${attente.length})`, 'btn btn--petit btn--contour btn--refus')}
    </div>` : ''}
  </li>`;
}

function pageGestion() {
  if (!API_ACTIVE) return null;
  const moi = moiConnecte();
  if (!moi) return pageCode();
  if (!estBureau(moi)) return pageReserveBureau();
  const b = BOITE || { messages: [], abonnes: [], photos: [], alertes: [] };
  const aTraiter = b.messages.filter(x => !x.traite).length + photosAdecider(b);
  const adresses = b.abonnes.map(x => x.email).join(', ');
  const vide = t => `<p class="panneau-doux panneau-doux--petit">${t}</p>`;
  return `${bandeCoulisses('gestion')}
  <section class="bloc bloc--serre"><div class="wrap colonne">
    <div class="salut"><h1 class="titre-page" id="titre-page" tabindex="-1">Gestion</h1>${aTraiter ? `<span class="statut">${aTraiter} à traiter</span>` : ''}</div>
    ${bandeauBoite(b.alertes)}
  </div></section>
  <section class="bloc bloc--serre sans-haut" aria-labelledby="t-messages"><div class="wrap colonne">
    <h2 class="titre-bloc espace-bas-s" id="t-messages">Messages reçus</h2>
    ${b.messages.length ? `<ul class="boite">${b.messages.map(boiteMessage).join('')}</ul>` : vide('Aucun message pour l’instant.')}
  </div></section>
  <section class="bloc bloc--serre sans-haut" aria-labelledby="t-photos"><div class="wrap colonne">
    <h2 class="titre-bloc espace-bas-s" id="t-photos">Photos reçues</h2>
    <p class="meta espace-bas-s">Une photo est publiée dans son album dès que deux membres du bureau l’ont approuvée. Un refus la retire.</p>
    ${b.photos.length ? `<ul class="boite">${b.photos.map(boitePhotos).join('')}</ul>` : vide('Aucune photo pour l’instant.')}
  </div></section>
  <section class="bloc bloc--serre sans-haut" aria-labelledby="t-albums"><div class="wrap colonne">
    <div class="entete-bloc"><h2 class="titre-bloc" id="t-albums">Albums</h2>
      <button class="btn btn--contour btn--petit" type="button" data-action="album-creer">${ICO.plus} Créer un album</button></div>
    <p class="meta espace-bas-s">L’album d’une fête du site existe dès le jour de la fête. Créez-en un à la main pour un événement ancien ou sans fiche sur le site.</p>
    ${ALBUMS.some(a => a.manuel) ? `<ul class="boite boite--liste">${ALBUMS.filter(a => a.manuel).map(a => `<li class="boite__entree boite__entree--ligne"><div class="boite__corps"><p class="boite__titre">${echapper(a.titre)}</p><p class="meta">${cap(dateLongue(a.date))}</p></div>
      <div class="boite__actions"><button class="btn-icone" type="button" data-action="album-retirer" data-id="${echapper(a.id)}">${ICO.corbeille}<span class="sr-only">Retirer l’album ${echapper(a.titre)}</span></button></div></li>`).join('')}</ul>` : vide('Aucun album créé à la main.')}
  </div></section>
  <section class="bloc bloc--serre sans-haut" aria-labelledby="t-lettre-bureau"><div class="wrap colonne">
    <div class="entete-bloc"><h2 class="titre-bloc" id="t-lettre-bureau">La lettre du comité</h2>
      ${b.abonnes.length ? `<button class="btn btn--contour btn--petit" type="button" data-action="copier-adresses" data-adresses="${echapper(adresses)}">${ICO.lien} Copier les adresses</button>` : ''}</div>
    ${b.abonnes.length ? `<p class="meta espace-bas-s">${pluriel(b.abonnes.length, 'abonné')}. Collez les adresses dans le champ « Cci » de votre messagerie.</p>
      <ul class="boite boite--liste">${b.abonnes.map(x => `<li class="boite__entree boite__entree--ligne"><div class="boite__corps"><p class="boite__titre">${echapper(x.email)}</p><p class="meta">${quand(x.date)}</p></div>
        <div class="boite__actions"><button class="btn-icone" type="button" data-action="traiter" data-type="abonnes" data-id="${x.id}" data-traite="oui">${ICO.corbeille}<span class="sr-only">Retirer ${echapper(x.email)}</span></button></div></li>`).join('')}</ul>` : vide('Personne ne s’est encore abonné.')}
  </div></section>
  <section class="bloc bloc--creme" aria-labelledby="t-membres"><div class="wrap colonne">
    <h2 class="titre-bloc" id="t-membres">Bénévoles</h2>
    <p class="meta espace-bas-s">Ces prénoms apparaissent quand on entre dans l’espace bénévoles. Le bureau se gère dans l’onglet <a href="#/benevoles/equipe">Équipe</a>.</p>
    <ul class="boite boite--liste">${MEMBRES.filter(m => m.role === 'benevole').map(m => `<li class="boite__entree boite__entree--ligne"><span class="initiale initiale--petite" aria-hidden="true">${m.prenom[0]}</span>
      <div class="boite__corps"><p class="boite__titre">${m.prenom}</p></div>
      <div class="boite__actions"><button class="btn-icone" type="button" data-action="retirer-benevole" data-id="${m.id}">${ICO.corbeille}<span class="sr-only">Retirer ${m.prenom}</span></button></div></li>`).join('')}</ul>
    <form class="formulaire form-membre carte-blanche carte-blanche--form" data-form="benevole" novalidate>
      <h3 class="titre-bloc titre-bloc--petit">Ajouter un bénévole</h3>
      <div class="champ"><label for="gb-prenom">Prénom</label>
        <input id="gb-prenom" type="text" autocomplete="off" maxlength="30" required aria-describedby="gb-prenom-err">
        <p class="erreur" id="gb-prenom-err" hidden>Indiquez un prénom.</p></div>
      <button class="btn" type="submit">${ICO.plus} Ajouter</button>
    </form>
  </div></section>`;
}


/* ---------- Bureau : comptes personnels (en ligne seulement) ---------- */
const FONCTION_DEFAUT = 'Membre du bureau';
const optionsFonctions = (liste, choisie) => [FONCTION_DEFAUT, ...liste, ...(choisie && choisie !== FONCTION_DEFAUT && !liste.includes(choisie) ? [choisie] : [])].map(f => `<option value="${val(f)}"${f === choisie ? ' selected' : ''}>${f}</option>`).join('');
const val = v => echapper(v == null ? '' : v);
const estPresident = () => !!(SESSION && SESSION.president);
// Pastille d'une personne : sa photo si elle en a une, sinon son initiale
const pastilleDe = (m, classe = 'initiale--petite') => m.avatar && /^av-[\w-]+$/.test(m.avatar)
  ? `<img class="initiale ${classe} initiale--photo" src="/api/avatar/${m.avatar}" alt="" width="38" height="38" loading="lazy" decoding="async">`
  : `<span class="initiale ${classe}" aria-hidden="true">${m.prenom[0]}</span>`;
const champMdp = (id, libelle, aide = '', auto = 'current-password') => `<div class="champ"><label for="${id}">${libelle}</label>
  <input id="${id}" type="password" autocomplete="${auto}" maxlength="128" required aria-describedby="${id}-err">${aide ? `<p class="aide">${aide}</p>` : ''}
  <p class="erreur" id="${id}-err" hidden></p></div>`;
// Prix : toujours en euros. On tape le nombre (10, 7,50), le site affiche « 10 € »
const prixEuros = t => {
  const m = /^(\d{1,5})(?:[,.](\d{1,2}))?$/.exec(String(t || '').replace(/€|\s|\u00a0|\u202f/g, ''));
  if (!m) return '';
  return m[2] ? `${m[1]},${m[2].padEnd(2, '0')} €` : `${m[1]} €`;
};
const champPrix = (valeur = '', cache = false) => `<div id="ev-prix-champ"${cache ? ' hidden' : ''}><div class="champ"><label for="ev-prix">Prix</label>
  <div class="champ-euros"><input id="ev-prix" type="text" inputmode="decimal" value="${val(String(valeur || '').replace(/\s*€\s*$/, ''))}" maxlength="8" autocomplete="off" placeholder="10" aria-describedby="ev-prix-err"><span aria-hidden="true">€</span></div>
  <p class="erreur" id="ev-prix-err" hidden>Indiquez le prix en euros, par exemple 10 ou 7,50.</p></div></div>`;
const champTexte = (id, libelle, valeur = '', { type = 'text', erreur = 'À remplir.', max = 80, liste = '', facultatif = false, auto = 'off' } = {}) => `<div class="champ"><label for="${id}">${libelle}${facultatif ? ' <span class="facultatif">(facultatif)</span>' : ''}</label>
  <input id="${id}" type="${type}" value="${val(valeur)}" maxlength="${max}" autocomplete="${auto}"${liste ? ` list="${liste}"` : ''}${facultatif ? '' : ' required'} aria-describedby="${id}-err">
  <p class="erreur" id="${id}-err" hidden>${erreur}</p></div>`;

// Déroulé : une ligne par moment (jour si la fête dure plusieurs jours, heure, description), à ajouter ou retirer
const hhmmDe = h => { const m = /^(\d{1,2}) h(?: (\d{2}))?$/.exec(h || ''); return m ? `${m[1].padStart(2, '0')}:${m[2] || '00'}` : ''; };
const heureDeHhmm = hm => { const [a, b] = hm.split(':'); return `${Number(a)} h${b === '00' ? '' : ` ${b}`}`; };
const ligneDeroule = ({ hm = '', t = '', jour = '' } = {}) => `<li class="ligne-deroule">
  <div class="champ ld-jour" hidden><label>Jour<select class="ld-jour-sel" data-jour="${val(jour)}"></select></label></div>
  <div class="champ ld-heure"><label>Heure<input type="time" class="ld-heure-champ" value="${val(hm)}"></label></div>
  <div class="champ ld-texte"><label>Description<input type="text" class="ld-texte-champ" value="${val(t)}" maxlength="120" placeholder="Accueil des participants"></label></div>
  <button class="btn-icone ld-suppr" type="button" data-action="deroule-retirer">${ICO.corbeille}<span class="sr-only">Retirer ce moment</span></button>
</li>`;
const champDeroule = (lignes, libelle = 'Déroulé') => `<div class="champ champ--deroule"><span class="etiquette" id="ev-deroule-titre">${libelle} <span class="facultatif">(facultatif)</span></span>
  <div id="ev-deroule" tabindex="-1" role="group" aria-labelledby="ev-deroule-titre" aria-describedby="ev-deroule-err">
    <ol class="deroule-editeur">${lignes.map(ligneDeroule).join('')}</ol>
    <button class="btn btn--contour btn--petit" type="button" data-action="deroule-ajouter">${ICO.plus} Ajouter un moment</button></div>
  <p class="erreur" id="ev-deroule-err" hidden>Chaque moment a besoin d’une heure et d’une description : remplissez-les ou retirez la ligne.</p></div>`;
// Documents et liens : une ligne par document, soit un lien (nom + adresse https), soit un fichier déposé (nom seulement)
const DOC_PREFIXE = '/api/evenement-document/';
const ligneDoc = ([nom = '', url = '', piece = null, etiquette = ''] = []) => {
  const fichier = !!piece || url.startsWith(DOC_PREFIXE);
  const type = (piece ? piece.id : url).split('-').pop().toUpperCase();
  return `<li class="ligne-doc${fichier ? ' ligne-doc--fichier' : ''}"${fichier ? ` data-fichier="1" data-url="${val(piece ? '' : url)}" data-piece="${val(piece ? JSON.stringify(piece) : '')}"` : ''}>
  <div class="champ ld-texte"><label>Nom du document<input type="text" class="doc-nom" value="${val(nom)}" maxlength="60" placeholder="Programme (PDF)"></label></div>
  ${fichier
    ? `<div class="champ ld-texte doc-fichier"><span class="doc-fichier__lib">Fichier joint</span><span class="doc-fichier__nom">${ICO.externe} ${echapper(etiquette || `Document ${type}`)}</span></div>`
    : `<div class="champ ld-texte"><label>Adresse du document<input type="url" class="doc-url" value="${val(url)}" maxlength="300" placeholder="https://" inputmode="url" autocomplete="off"></label></div>`}
  <button class="btn-icone ld-suppr" type="button" data-action="doc-retirer">${ICO.corbeille}<span class="sr-only">Retirer ce document</span></button>
</li>`;
};
const champDocuments = (docs = []) => `<div class="champ champ--deroule champ--docs"><span class="etiquette" id="ev-documents-titre">Documents et liens <span class="facultatif">(facultatif)</span></span>
  <div id="ev-documents" tabindex="-1" role="group" aria-labelledby="ev-documents-titre" aria-describedby="ev-documents-err">
    <div class="depot depot--doc" id="ev-doc-depot"${docs.length >= 5 ? ' hidden' : ''}>
      <div class="depot__texte"><p class="depot__titre">Glissez un document ici</p><span class="meta">PDF, photo, Word, Excel, LibreOffice : 5 Mo au plus</span></div>
      <label class="btn btn--contour btn--petit depot__choix"><input type="file" id="ev-doc-fichier" accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx,.pptx,.odt,.ods,.odp" multiple class="sr-only"> ${ICO.plus} Choisir un fichier</label>
    </div>
    <p class="erreur" id="ev-doc-depot-err" role="alert" hidden></p>
    <ol class="deroule-editeur doc-editeur">${docs.map(d => ligneDoc(d)).join('')}</ol>
    <button class="btn btn--contour btn--petit" type="button" data-action="doc-ajouter"${docs.length >= 5 ? ' hidden' : ''}>${ICO.plus} Ajouter un lien</button></div>
  <p class="erreur" id="ev-documents-err" hidden>Chaque document a besoin d’un nom (et, pour un lien, d’une adresse commençant par https://) : remplissez-les ou retirez la ligne.</p></div>`;
// Documents d'une fiche, affichés (site public ou espace) : liens vers des adresses https
const blocDocuments = e => e.documents && e.documents.length ? `<h2 class="titre-bloc espace-haut-l">Documents</h2>
      <ul class="docs espace-haut">${e.documents.map(([nom, url]) => `<li><a class="lien-ico" href="${echapper(url)}" target="_blank" rel="noopener">${ICO.externe} ${echapper(nom)}<span class="sr-only"> (nouvel onglet)</span></a></li>`).join('')}</ul>` : '';
const lignesDeroule = e => e.deroule.map(([h, t, jour, hm]) => ({ hm: hm || hhmmDe(h), t, jour: jour || '' }));

// Champ « Lieu » avec suggestions de lieux et d'adresses (voir saisies.js)
const champLieu = (id, valeur = '', { max = 80, erreur = 'À remplir.' } = {}) => `<div class="champ champ--lieu"><label for="${id}">Lieu</label>
  <div class="combo"><input id="${id}" type="text" value="${val(valeur)}" maxlength="${max}" autocomplete="off" required role="combobox" aria-expanded="false" aria-controls="${id}-liste" aria-autocomplete="list" aria-describedby="${id}-aide ${id}-err">
    <ul class="combo__liste" id="${id}-liste" role="listbox" aria-label="Lieux et adresses proposés" hidden></ul></div>
  <p class="aide" id="${id}-aide">Tapez un nom ou une adresse et choisissez dans la liste, ou écrivez le lieu à votre façon.</p>
  <p class="erreur" id="${id}-err" hidden>${erreur}</p></div>`;

function pageBureau() {
  if (!API_ACTIVE) return null;
  if (SESSION && SESSION.membre) return pageTableau();
  return `${bandeCoulisses()}
  <section class="bloc"><div class="wrap--etroit">
    <div class="entree carte-blanche">
      <span class="icone-tuile icone-tuile--grande" aria-hidden="true">${illu('cadenas')}</span>
      <h1 class="titre-page" id="titre-page" tabindex="-1">Accès du bureau</h1>
      <form class="formulaire" data-form="bureau-connexion" novalidate>
        ${champTexte('bc-email', 'Adresse e-mail', '', { type: 'email', erreur: 'Indiquez votre adresse e-mail.', max: 254, auto: 'username' })}
        ${champMdp('bc-mdp', 'Mot de passe')}
        <label class="case"><input type="checkbox" id="bc-souvenir"> <span>Rester connecté sur cet appareil (30 jours)</span></label>
        <p class="erreur erreur-envoi" id="bc-err" role="alert" hidden></p>
        <button class="btn btn--large" type="submit">Me connecter</button>
      </form>
      <p class="aide"><a href="#/benevoles/bureau/inscription">Demander l’accès au bureau</a> · <a href="#/benevoles/bureau/secours">Accès perdu ?</a></p>
      <p class="aide">Bénévole ? <a href="#/benevoles">Entrer avec le code</a>.</p>
    </div>
  </div></section>`;
}

function pageInscriptionBureau() {
  if (!API_ACTIVE) return null;
  return `${bandeCoulisses()}
  ${entete({ titre: 'Rejoindre le bureau', chapo: 'Votre demande est examinée par la présidence. Le code d’inscription vous est donné par le bureau.', retour: ['#/benevoles/bureau', 'Accès du bureau'] })}
  <section class="bloc bloc--serre"><div class="wrap--etroit">
    <form class="formulaire carte-blanche carte-blanche--form" data-form="bureau-inscription" novalidate>
      ${champTexte('bi-prenom', 'Prénom', '', { erreur: 'Indiquez votre prénom.', max: 30, auto: 'given-name' })}
      ${champTexte('bi-email', 'Adresse e-mail', '', { type: 'email', erreur: 'Indiquez une adresse e-mail valide.', max: 254, auto: 'username' })}
      ${champMdp('bi-mdp', 'Mot de passe', 'Au moins 10 caractères. Une phrase facile à retenir convient très bien.', 'new-password')}
      ${champMdp('bi-mdp2', 'Mot de passe, une seconde fois', '', 'new-password')}
      ${champTexte('bi-code', 'Code d’inscription du bureau', '', { erreur: 'Ce code ne fonctionne pas.', max: 64 })}
      <div class="piege" aria-hidden="true"><label>Ne pas remplir<input type="text" name="site" tabindex="-1" autocomplete="off"></label></div>
      <p class="aide">Vous serez « Membre du bureau » ; la présidence pourra ensuite vous attribuer une fonction. Votre prénom et votre fonction apparaîtront dans la liste du bureau dès que la présidence vous aura accepté.</p>
      <p class="erreur erreur-envoi" id="bi-err" role="alert" hidden></p>
      <button class="btn btn--large" type="submit">Envoyer ma demande</button>
      <p class="message-ok" role="status" hidden>${ICO.ok}<span>Demande envoyée. La présidence va l’examiner : vous pourrez vous connecter dès qu’elle l’aura acceptée.</span></p>
    </form>
  </div></section>`;
}

function pageSecours() {
  if (!API_ACTIVE) return null;
  return `${bandeCoulisses()}
  ${entete({ titre: 'Accès perdu', chapo: 'Mot de passe perdu, ou présidence injoignable ? Le code de secours est détenu par la personne qui gère l’hébergement du site.', retour: ['#/benevoles/bureau', 'Accès du bureau'] })}
  <section class="bloc bloc--serre"><div class="wrap--etroit">
    <p class="panneau-doux panneau-doux--petit espace-bas-s">Mot de passe perdu d’un membre du bureau ? La présidence peut le remplacer depuis <b>Équipe</b>. Ce formulaire sert si la présidence elle-même a perdu son accès.</p>
    <form class="formulaire carte-blanche carte-blanche--form" data-form="bureau-secours" novalidate>
      ${champTexte('bs-code', 'Code de secours', '', { erreur: 'Ce code ne fonctionne pas.', max: 64 })}
      ${champTexte('bs-email', 'Adresse e-mail du compte concerné', '', { type: 'email', erreur: 'Indiquez l’adresse e-mail du compte.', max: 254 })}
      <div class="champ"><label for="bs-mdp">Nouveau mot de passe <span class="facultatif">(facultatif)</span></label>
        <input id="bs-mdp" type="password" autocomplete="new-password" maxlength="128" aria-describedby="bs-mdp-err"><p class="erreur" id="bs-mdp-err" hidden>Au moins 10 caractères.</p></div>
      <label class="case"><input type="checkbox" id="bs-pres"> <span>Nommer ce compte président(e) (l’éventuelle présidence actuelle devient simple membre)</span></label>
      <p class="erreur erreur-envoi" id="bs-err" role="alert" hidden></p>
      <button class="btn btn--large" type="submit">Appliquer</button>
      <p class="message-ok" role="status" hidden>${ICO.ok}<span>C’est fait. Vous pouvez vous connecter.</span></p>
    </form>
  </div></section>`;
}

/* ---------- Bureau : équipe et présidence ---------- */
function pageEquipe() {
  if (!API_ACTIVE) return null;
  const moi = moiConnecte();
  if (!moi) return pageCode();
  if (!estBureau(moi)) return pageReserveBureau();
  const eq = EQUIPE || { president: false, actifs: [], demandes: [], sansCompte: [] };
  const pres = eq.president;
  const successeurs = [...eq.actifs.filter(a => !a.president), ...eq.demandes];
  const demandes = eq.demandes.length ? `<section class="bloc bloc--serre sans-haut" aria-labelledby="t-demandes"><div class="wrap colonne">
    <h2 class="titre-bloc espace-bas-s" id="t-demandes">Demandes d’accès <span class="statut">${eq.demandes.length}</span></h2>
    <ul class="boite">${eq.demandes.map(c => `<li class="boite__entree"><div class="boite__corps">
        <p class="boite__titre">${c.prenom} <span class="badge">${c.fonction}</span></p>
        <p class="meta">${quand(c.demande)} / <a href="mailto:${c.email}">${c.email}</a></p></div>
      <div class="boite__actions">
        <button class="btn btn--petit" type="button" data-action="compte-accepter" data-id="${c.id}">${ICO.ok} Accepter<span class="sr-only"> ${c.prenom}</span></button>
        <button class="btn btn--contour btn--petit" type="button" data-action="compte-refuser" data-id="${c.id}">Refuser<span class="sr-only"> ${c.prenom}</span></button>
      </div></li>`).join('')}</ul>
  </div></section>` : '';
  const blocCode = (type, titre, aide, apres) => {
    const actuel = CODES && CODES[type];
    return `<div class="carte-blanche carte-blanche--form">
      <h3 class="titre-bloc titre-bloc--petit">${titre}</h3>
      <p class="meta">${aide}</p>
      <p class="espace-bas-s">Code actuel : ${actuel ? `<strong class="code-acces" id="cd-${type}-actuel" data-type="${type}" data-masque="1">••••••••</strong> <button class="btn-lien" type="button" data-action="code-voir" data-type="${type}" aria-controls="cd-${type}-actuel" aria-pressed="false">Afficher</button>${actuel.personnalise ? '' : ' <span class="meta">(défini par l’hébergement)</span>'}` : '<span class="meta">indisponible pour le moment</span>'}</p>
      <form class="formulaire" data-form="code-acces" data-type="${type}" novalidate>
        <div class="champ"><label for="cd-${type}-nouveau">Nouveau code</label>
          <input id="cd-${type}-nouveau" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="64" required aria-describedby="cd-${type}-nouveau-aide cd-${type}-nouveau-err">
          <p class="aide" id="cd-${type}-nouveau-aide">Au moins 6 caractères. ${apres}</p>
          <p class="erreur" id="cd-${type}-nouveau-err" hidden></p></div>
        ${champMdp(`cd-${type}-mdp`, 'Votre mot de passe, pour confirmer')}
        <p class="erreur erreur-envoi" id="cd-${type}-err" role="alert" hidden></p>
        <button class="btn btn--contour" type="submit">Changer ce code</button>
      </form></div>`;
  };
  const actions = a => !pres ? '' : `<div class="boite__actions">
      ${a.president ? '' : `<button class="btn-icone" type="button" data-action="compte-fonction" data-id="${a.id}" data-fonction="${val(a.fonction)}">${ICO.crayon}<span class="sr-only">Changer la fonction de ${a.prenom}</span></button>`}
      <button class="btn-icone" type="button" data-action="compte-mdp" data-id="${a.id}">${ICO.cadenas}<span class="sr-only">Nouveau mot de passe pour ${a.prenom}</span></button>
      ${a.president ? '' : `<button class="btn-icone" type="button" data-action="compte-retirer" data-id="${a.id}">${ICO.corbeille}<span class="sr-only">Retirer ${a.prenom} du bureau</span></button>`}</div>`;
  return `${bandeCoulisses('equipe')}
  <section class="bloc bloc--serre"><div class="wrap colonne">
    <div class="salut"><h1 class="titre-page" id="titre-page" tabindex="-1">Équipe</h1>${pres ? '<span class="statut">Présidence</span>' : ''}</div>
    ${pres ? '' : '<p class="meta">Seule la présidence accepte les demandes et gère l’équipe.</p>'}
  </div></section>
  ${demandes}
  <section class="bloc bloc--serre sans-haut" aria-labelledby="t-bureau"><div class="wrap colonne">
    <h2 class="titre-bloc espace-bas-s" id="t-bureau">Le bureau</h2>
    <ul class="boite boite--liste">${eq.actifs.map(a => `<li class="boite__entree boite__entree--ligne">${pastilleDe(a)}
      <div class="boite__corps"><p class="boite__titre">${a.prenom} <span class="badge${a.president ? '' : ' badge--gris'}">${a.fonction}</span>${a.id === moi.id ? ' <span class="badge badge--gris">Vous</span>' : ''}</p>${a.email ? `<p class="meta">${a.email}</p>` : ''}</div>
      ${actions(a)}</li>`).join('')}</ul>
    ${eq.sansCompte.length ? `<h3 class="titre-bloc titre-bloc--petit espace-haut">Sans compte</h3>
      <p class="meta espace-bas-s">Anciens membres du bureau, sans accès personnel. Ils ne se connectent pas et ne sont pas affichés sur le site.</p>
      <ul class="boite boite--liste">${eq.sansCompte.map(a => `<li class="boite__entree boite__entree--ligne"><span class="initiale initiale--petite" aria-hidden="true">${a.prenom[0]}</span>
        <div class="boite__corps"><p class="boite__titre">${a.prenom} <span class="badge badge--gris">${a.fonction}</span></p></div>
        <div class="boite__actions"><button class="btn-icone" type="button" data-action="retirer-benevole" data-id="${a.id}">${ICO.corbeille}<span class="sr-only">Retirer ${a.prenom}</span></button></div></li>`).join('')}</ul>` : ''}
  </div></section>
  ${pres ? `<section class="bloc bloc--creme" aria-labelledby="t-passation"><div class="wrap colonne">
    <h2 class="titre-bloc" id="t-passation">Passer la présidence</h2>
    <p class="meta espace-bas-s">Changement de présidence : la nouvelle personne prend la main, vous perdez celle de la présidence au même instant. Si elle a déjà demandé l’accès, elle est acceptée au passage.</p>
    ${successeurs.length ? `<form class="formulaire carte-blanche carte-blanche--form" data-form="passation" novalidate>
      <div class="champ"><label for="ps-qui">Nouvelle présidence</label>
        <select id="ps-qui" required aria-describedby="ps-qui-err"><option value="">Choisir une personne</option>${successeurs.map(c => `<option value="${c.id}">${c.prenom} (${c.fonction}${c.demande ? ', demande en attente' : ''})</option>`).join('')}</select>
        <p class="erreur" id="ps-qui-err" hidden>Choisissez la personne qui reprend la présidence.</p></div>
      <fieldset class="groupe"><legend class="legende">Et vous, ensuite ?</legend>
        <div class="choix">
          <label><input type="radio" name="ps-apres" value="bureau" checked> Je reste au bureau</label>
          <label><input type="radio" name="ps-apres" value="benevole"> Je deviens simple bénévole</label>
          <label><input type="radio" name="ps-apres" value="aucun"> Je quitte l’espace (mon compte est supprimé)</label>
        </div></fieldset>
      <div class="champ" id="ps-fonction-champ"><label for="ps-fonction">Ma fonction ensuite</label><select id="ps-fonction">${optionsFonctions(eq.fonctions || [], FONCTION_DEFAUT)}</select></div>
      ${champMdp('ps-mdp', 'Votre mot de passe, pour confirmer')}
      <p class="erreur erreur-envoi" id="ps-err" role="alert" hidden></p>
      <button class="btn" type="submit">Passer la présidence</button>
    </form>` : '<p class="panneau-doux panneau-doux--petit">Pour passer la présidence, la personne qui vous succède doit d’abord demander l’accès (Accès du bureau → Demander l’accès). Sa demande apparaîtra ici.</p>'}
  </div></section>` : ''}
  ${pres ? `<section class="bloc bloc--serre" aria-labelledby="t-codes"><div class="wrap colonne">
    <h2 class="titre-bloc espace-bas-s" id="t-codes">Codes d’accès</h2>
    <p class="meta espace-bas-s">Ces deux codes se changent ici : inutile de passer par l’hébergement. Ils doivent rester différents l’un de l’autre. Ne les communiquez qu’aux bonnes personnes.</p>
    ${blocCode('benevole', 'Code des bénévoles', 'Celui que tous les bénévoles saisissent pour entrer dans l’espace.', 'Les bénévoles connectés devront saisir le nouveau code.')}
    ${blocCode('bureau', 'Code d’inscription au bureau', 'Il permet de demander un compte du bureau, que vous acceptez ensuite dans « Demandes d’accès ». Il ne suffit pas pour entrer.', 'Les personnes déjà inscrites ne sont pas touchées.')}
  </div></section>` : ''}`;
}

/* ---------- Bureau : mon profil (photo, nom, e-mail, mot de passe) ---------- */
function pageProfil() {
  if (!API_ACTIVE) return null;
  const moi = moiConnecte();
  if (!moi) return pageCode();
  if (!estBureau(moi)) return pageReserveBureau();
  const p = { prenom: moi.prenom, ...((EQUIPE && EQUIPE.moi) || {}) };
  return `${bandeCoulisses('profil')}
  <section class="bloc bloc--serre"><div class="wrap colonne">
    <div class="salut"><h1 class="titre-page" id="titre-page" tabindex="-1">Mon profil</h1><span class="statut">${moi.fonction}</span></div>
  </div></section>
  <section class="bloc bloc--serre sans-haut" aria-labelledby="t-photo"><div class="wrap colonne">
    <h2 class="titre-bloc espace-bas-s" id="t-photo">Photo de profil</h2>
    <div class="carte-blanche carte-blanche--form profil-photo">
      <span id="profil-apercu">${pastilleDe(moi, 'initiale--grande')}</span>
      <div class="profil-photo__actions">
        <label class="btn btn--contour btn--petit"><input type="file" id="profil-fichier" accept="image/*" class="sr-only"> ${ICO.photo} Choisir une photo</label>
        <button class="lien-ico" type="button" data-action="profil-photo-retirer"${moi.avatar ? '' : ' hidden'} id="profil-retirer">${ICO.corbeille} Retirer la photo</button>
        <p class="erreur" id="profil-photo-err" role="alert" hidden>Cette image n’a pas pu être utilisée. Essayez une autre photo.</p>
      </div>
    </div>
  </div></section>
  <section class="bloc bloc--serre sans-haut" aria-labelledby="t-identite"><div class="wrap colonne">
    <h2 class="titre-bloc espace-bas-s" id="t-identite">Mes informations</h2>
    <form class="formulaire carte-blanche carte-blanche--form" data-form="profil" novalidate>
      <div class="champ"><label for="pf-prenom">Prénom</label>
        <input id="pf-prenom" type="text" autocomplete="given-name" maxlength="30" required value="${p.prenom}" aria-describedby="pf-prenom-err"><p class="erreur" id="pf-prenom-err" hidden></p></div>
      <div class="champ"><label for="pf-nom">Nom <span class="facultatif">(facultatif)</span></label>
        <input id="pf-nom" type="text" autocomplete="family-name" maxlength="30" value="${p.nom || ''}" aria-describedby="pf-nom-err"><p class="erreur" id="pf-nom-err" hidden></p></div>
      <div class="champ"><label for="pf-email">Adresse e-mail</label>
        <input id="pf-email" type="email" autocomplete="email" maxlength="254" required value="${p.email || ''}" aria-describedby="pf-email-aide pf-email-err"><p class="aide" id="pf-email-aide">C’est votre identifiant de connexion. Seule la présidence la voit.</p><p class="erreur" id="pf-email-err" hidden></p></div>
      <div class="champ" id="pf-actuel-champ" hidden>${champMdp('pf-actuel', 'Mot de passe actuel, pour confirmer le changement d’adresse').replace('required', '')}</div>
      <p class="erreur erreur-envoi" id="pf-err" role="alert" hidden></p>
      <button class="btn" type="submit">Enregistrer</button>
    </form>
  </div></section>
  <section class="bloc bloc--serre sans-haut" aria-labelledby="t-compte"><div class="wrap colonne">
    <h2 class="titre-bloc espace-bas-s" id="t-compte">Mot de passe</h2>
    <form class="formulaire carte-blanche carte-blanche--form" data-form="mdp" novalidate>
      ${champMdp('mp-actuel', 'Mot de passe actuel')}
      ${champMdp('mp-nouveau', 'Nouveau mot de passe', 'Au moins 10 caractères. Vos autres appareils seront déconnectés.', 'new-password')}
      <p class="erreur erreur-envoi" id="mp-err" role="alert" hidden></p>
      <button class="btn btn--contour" type="submit">Changer mon mot de passe</button>
    </form>
  </div></section>`;
}

/* ---------- Présidence : les partenaires du site ---------- */
function pagePartenaires() {
  if (!API_ACTIVE) return null;
  const moi = moiConnecte();
  if (!moi) return pageCode();
  if (!estBureau(moi) || !(SESSION && SESSION.president)) return pageReserveBureau();
  const ligne = p => `<li class="boite__entree boite__entree--ligne">
      <div class="boite__corps part-ligne">
        <span class="part-ligne__logo" aria-hidden="true">${p.image ? `<img src="/api/partenaire-image/${echapper(p.image)}" alt="">` : ICO.coeur}</span>
        <div><p class="boite__titre">${echapper(p.nom)}</p>
        <p class="meta">${p.site ? echapper(p.site.replace(/^https?:\/\//, '').replace(/\/$/, '')) : 'Sans lien vers un site'}</p></div>
      </div>
      <div class="boite__actions">
        <button class="btn btn--contour btn--petit" type="button" data-action="partenaire-modifier" data-id="${echapper(p.id)}">${ICO.crayon}<span class="lib-texte"> Modifier</span><span class="sr-only"> : ${echapper(p.nom)}</span></button>
        <button class="lien-ico lien-ico--rouge" type="button" data-action="partenaire-supprimer" data-id="${echapper(p.id)}">${ICO.corbeille}<span class="lib-texte">Supprimer</span><span class="sr-only"> : ${echapper(p.nom)}</span></button>
      </div></li>`;
  return `${bandeCoulisses('partenaires')}
  <section class="bloc bloc--serre"><div class="wrap colonne">
    <div class="entete-bloc"><h1 class="titre-page" id="titre-page" tabindex="-1">Partenaires</h1>
      <button class="btn" type="button" data-action="partenaire-ajouter">${ICO.plus} Ajouter un partenaire</button></div>
    <p class="meta">Les partenaires s’affichent sur la page « Nous contacter », avec leur logo qui mène à leur site. Tant qu’il n’y en a aucun, la rubrique n’apparaît pas sur le site.</p>
  </div></section>
  <section class="bloc bloc--serre sans-haut" aria-labelledby="t-liste-part"><div class="wrap colonne">
    <h2 class="titre-bloc espace-bas-s" id="t-liste-part">Sur le site</h2>
    ${PARTENAIRES.length ? `<ul class="boite boite--liste">${PARTENAIRES.map(ligne).join('')}</ul>` : '<p class="panneau-doux panneau-doux--petit">Aucun partenaire pour le moment : la rubrique est masquée sur le site.</p>'}
  </div></section>`;
}

/* ---------- Bureau : les fêtes du site ---------- */

function pageEvenements() {
  if (!API_ACTIVE) return null;
  const moi = moiConnecte();
  if (!moi) return pageCode();
  if (!estBureau(moi)) return pageReserveBureau();
  const liste = [...EVENEMENTS, ...PRIVES].sort(parDateEvt);
  const fini = e => evtTermine(e);
  const aVenir = liste.filter(e => !fini(e));
  const passees = liste.filter(fini).reverse();
  const ligne = e => `<li class="boite__entree${fini(e) ? ' boite__entree--traitee' : ''}">
      <div class="boite__corps">
        <p class="boite__titre">${e.titre}${badgeVisibilite(e)}${!estPrive(e) && statutDe(e) === 'bientot' ? ' <span class="badge badge--gris">Bientôt</span>' : ''}${e.helloasso ? ' <span class="badge">HelloAsso</span>' : ''}</p>
        <p class="meta">${cap(dateCourte(e.date))} ${d(e.date).getFullYear()}, ${e.heure} / ${e.lieu}${estPrive(e) ? '' : ` / ${e.gratuit ? 'Gratuit' : e.prix}`}</p>
      </div>
      <div class="boite__actions">
        ${ORGA[e.id] ? `<a class="lien-ico" href="#/benevoles/manifestation/${e.id}">${ICO.date}<span class="lib-texte">Planning</span><span class="sr-only"><span class="lib-mobile">Planning</span> : ${e.titre}</span></a>`
          : !fini(e) ? `<a class="lien-ico" href="#/benevoles/nouvelle?fete=${e.id}">${ICO.plus}<span class="lib-texte">Préparer le planning</span><span class="sr-only"><span class="lib-mobile">Préparer le planning</span> : ${e.titre}</span></a>` : ''}
        <a class="btn btn--contour btn--petit" href="#/benevoles/evenements/${e.id}">${ICO.crayon}<span class="lib-texte"> Modifier</span><span class="sr-only"><span class="lib-mobile">Modifier</span> : ${e.titre}</span></a>
        ${estPrive(e) ? `<a class="lien-ico lien-voir" href="#/benevoles/evenement/${e.id}">${ICO.suivant}<span class="lib-texte">Voir</span><span class="sr-only"><span class="lib-mobile">Voir</span> : ${e.titre}</span></a>` : `<a class="lien-ico lien-voir" href="#/evenement/${e.id}">${ICO.externe}<span class="lib-texte">Voir le site</span><span class="sr-only"><span class="lib-mobile">Voir sur le site</span> : ${e.titre}</span></a>`}
        <button class="lien-ico lien-ico--rouge" type="button" data-action="evenement-supprimer" data-id="${e.id}">${ICO.corbeille}<span class="lib-texte">Supprimer</span><span class="sr-only"><span class="lib-mobile">Supprimer</span> : ${e.titre}</span></button>
      </div></li>`;
  return `${bandeCoulisses('evenements')}
  <section class="bloc bloc--serre"><div class="wrap colonne">
    <div class="entete-bloc"><h1 class="titre-page" id="titre-page" tabindex="-1">Événements</h1>
      <a class="btn" href="#/benevoles/evenements/nouveau">${ICO.plus} Nouvel événement</a></div>
    <p class="meta">Les événements publics sont ceux du site (agenda, réservations). Les événements privés ne sont visibles que de l’équipe. Chaque événement peut avoir son planning de bénévoles.</p>
  </div></section>
  <section class="bloc bloc--serre sans-haut" aria-labelledby="t-avenir"><div class="wrap colonne">
    <h2 class="titre-bloc espace-bas-s" id="t-avenir">À venir</h2>
    ${aVenir.length ? `<ul class="boite liste-evenements">${aVenir.map(ligne).join('')}</ul>` : '<p class="panneau-doux panneau-doux--petit">Aucun événement à venir. Créez le prochain !</p>'}
  </div></section>
  ${passees.length ? `<section class="bloc bloc--serre sans-haut" aria-labelledby="t-passees"><div class="wrap colonne">
    <h2 class="titre-bloc espace-bas-s" id="t-passees">Passés</h2><ul class="boite liste-evenements">${passees.map(ligne).join('')}</ul></div></section>` : ''}`;
}

/* ---------- Événements privés : visibles de l'équipe, jamais du public ---------- */
const lignePrive = e => `<li class="agenda-ligne">
    ${tuile(e.date)}
    <div class="agenda-ligne__texte">
      <h3 class="agenda-ligne__titre"><a href="#/benevoles/evenement/${e.id}">${e.titre}<span class="sr-only">, ${dateLongue(e.date)}</span></a></h3>
      <p class="meta">${e.lieu} / ${e.heure}${e.categorie && e.categorie !== 'Événement' ? ` / ${e.categorie}` : ''}</p>
    </div>
    <div class="agenda-ligne__action">${badgeVisibilite(e).trim() || ''}</div>
  </li>`;

function sectionPrives() {
  const l = PRIVES.filter(e => !evtTermine(e)).sort(parDateEvt);
  if (!l.length) return '';
  return `<section class="bloc bloc--serre sans-haut" aria-labelledby="t-prives"><div class="wrap">
    <h2 class="titre-bloc espace-bas-s" id="t-prives">Réunions et événements privés</h2>
    <p class="meta">Visibles seulement dans l’espace bénévoles, sauf ceux de l’association, affichés sur la page « Le comité ».</p>
    <ul class="agenda-liste carte-blanche espace-haut-s">${l.map(lignePrive).join('')}</ul>
  </div></section>`;
}

function pageEvenementPrive(id) {
  if (!API_ACTIVE) return null;
  const moi = moiConnecte();
  if (!moi) return pageCode();
  const e = PRIVES.find(x => x.id === id);
  if (!e) return null;
  const fh = h => h === '23:59' ? 'minuit' : h.replace(':00', ' h').replace(':', ' h ');
  const quand = e.dateFin && e.dateFin > e.date
    ? `Du ${dateLongue(e.date)}, ${e.heure}<br>au ${dateLongue(e.dateFin)}, ${fh(e.fin)}`
    : `${cap(dateLongue(e.date))}<br>${e.heure} à ${fh(e.fin)}`;
  const lien = e.lien ? `<div>${ICO.externe}<dt>Lien</dt><dd><a class="lien-ico" href="${echapper(e.lien)}" target="_blank" rel="noopener">${echapper(e.lien.replace(/^https:\/\//, '').slice(0, 60))}<span class="sr-only"> (nouvel onglet)</span></a></dd></div>` : '';
  return `${bandeCoulisses('agenda')}
  ${entete({ titre: e.titre, chapo: `${e.categorie && e.categorie !== 'Événement' ? `${e.categorie} · ` : ''}${e.visibilite === 'bureau' ? 'Visible du bureau seulement' : e.visibilite === 'association' ? 'Affiché sur le site, rubrique « L’association »' : 'Visible du bureau et des bénévoles'}`, retour: [estBureau(moi) ? '#/benevoles/evenements' : '#/benevoles/agenda', estBureau(moi) ? 'Événements' : 'Agenda'], actions: estBureau(moi) ? `<a class="btn btn--contour btn--petit" href="#/benevoles/evenements/${e.id}">${ICO.crayon} Modifier</a>` : '' })}
  <section class="bloc bloc--serre"><div class="wrap fiche">
    <div>
      <div class="affiche__resume riche">${resumeHtml(e.resume)}</div>
      <dl class="infos espace-haut">
        <div>${ICO.date}<dt>Quand</dt><dd>${quand}</dd></div>
        <div>${ICO.lieu}<dt>Où</dt><dd>${e.lieu}<br><a class="lien-ico" href="${urlItineraire(e.lieu)}" target="_blank" rel="noopener">Itinéraire<span class="sr-only"> (nouvel onglet)</span></a></dd></div>
        ${e.benevoles ? `<div>${ICO.public}<dt>Personnes attendues</dt><dd>${e.benevoles}</dd></div>` : ''}
        ${lien}
      </dl>
      ${e.deroule.length ? `<h2 class="titre-bloc espace-haut-l">Programme</h2><ol class="deroule espace-haut">${e.deroule.map(([h, t]) => `<li><b>${h}</b><span>${t}</span></li>`).join('')}</ol>` : ''}
      ${blocDocuments(e)}
    </div>
  </div></section>`;
}

// Illustration : une zone où l'on dépose une image, avec l'aperçu de son rendu sur la fiche de la fête (voir assistant.js)
const champImage = (image = '') => `<div class="champ champ--image" data-public>
  <span class="etiquette" id="ev-image-titre">Illustration <span class="facultatif">(facultatif)</span></span>
  <div class="depot" id="ev-depot" role="group" aria-labelledby="ev-image-titre" aria-describedby="ev-image-aide ev-image-err">
    <div class="depot__apercu" id="ev-apercu">${image ? imagePerso(image) : illu('village', 'illu--vivant')}</div>
    <div class="depot__texte">
      <p class="depot__titre">Glissez une image ici</p>
      <p class="meta">ou</p>
      <label class="btn btn--contour btn--petit depot__choix"><input type="file" id="ev-image-fichier" accept="image/*" class="sr-only"> ${ICO.photo} Choisir une image</label>
      <button class="lien-ico" type="button" id="ev-image-retirer" data-action="image-retirer"${image ? '' : ' hidden'}>${ICO.corbeille} Retirer l’image</button>
    </div>
  </div>
  <input type="hidden" id="ev-image" value="${val(image)}">
  <p class="aide" id="ev-image-aide">Aperçu de l’illustration sur la fiche de l’événement. Sans image, le dessin du village est utilisé ; une image est recadrée en carré.</p>
  <p class="erreur" id="ev-image-err" hidden>Cette image n’a pas pu être lue ou envoyée : essayez-en une autre.</p></div>`;

const aLignes = l => (l || []).join('\n');
/* Référencement d'une fête du village : adresse de sa page, titre et description pour les moteurs de recherche.
   Laissés vides, le titre et la description sont calculés depuis la fiche (exemple affiché dans le champ). */
const SEO_MAX = { seoTitre: 70, seoDescription: 160 };
const compteSeo = (cle, valeur) => `${String(valeur || '').length} / ${SEO_MAX[cle]} caractères`;
function champsReferencement(e) {
  const auto = metaAutoEvenement(e);
  const base = `${SITE_URL || (typeof location === 'undefined' ? '' : location.origin)}/evenement/`;
  return `<fieldset class="groupe" data-public${estPrive(e) ? ' hidden' : ''}><legend class="legende h-moyen">4. Référencement <span class="facultatif">(facultatif)</span></legend>
        <p class="aide">Ce que montrent Google et les aperçus de partage. Laissés vides, le titre et la description sont écrits à partir du nom, de la date, de la catégorie et de la description de l’événement (en gris dans les champs).</p>
        <div class="champ"><label for="ev-adresse">Adresse de la page</label>
          <div class="champ-prefixe"><span aria-hidden="true">${val(base)}</span><input id="ev-adresse" type="text" value="${val(e.id)}" maxlength="60" autocomplete="off" spellcheck="false" aria-describedby="ev-adresse-aide ev-adresse-err"></div>
          <p class="aide" id="ev-adresse-aide">Lettres sans accent, chiffres et tirets. Si vous la changez, l’ancienne adresse mène toujours à la page (liens déjà partagés, Google).</p>
          <p class="erreur" id="ev-adresse-err" hidden>Adresse invalide ou déjà prise : 3 à 60 caractères, lettres, chiffres et tirets.</p></div>
        <div class="champ"><label for="ev-seoTitre">Titre de la page</label>
          <input id="ev-seoTitre" type="text" value="${val(e.seoTitre || '')}" maxlength="${SEO_MAX.seoTitre}" autocomplete="off" placeholder="${val(auto.titreComplet)}" aria-describedby="ev-seoTitre-aide ev-seoTitre-err">
          <p class="aide" id="ev-seoTitre-aide"><span data-compte="seoTitre">${compteSeo('seoTitre', e.seoTitre)}</span> · les mots-clés d’abord ; gardé tel quel, sans le nom du comité ajouté.</p>
          <p class="erreur" id="ev-seoTitre-err" hidden>${SEO_MAX.seoTitre} caractères au plus.</p></div>
        <div class="champ"><label for="ev-seoDescription">Description de la page</label>
          <textarea id="ev-seoDescription" rows="3" maxlength="${SEO_MAX.seoDescription}" placeholder="${val(auto.description)}" aria-describedby="ev-seoDescription-aide ev-seoDescription-err">${val(e.seoDescription || '')}</textarea>
          <p class="aide" id="ev-seoDescription-aide"><span data-compte="seoDescription">${compteSeo('seoDescription', e.seoDescription)}</span> · idéalement 150 à 160.</p>
          <p class="erreur" id="ev-seoDescription-err" hidden>${SEO_MAX.seoDescription} caractères au plus.</p></div>
      </fieldset>`;
}

function pageEvenementForm(id) {
  if (!API_ACTIVE) return null;
  const moi = moiConnecte();
  if (!moi) return pageCode();
  if (!estBureau(moi)) return pageReserveBureau();
  if (id === 'nouveau') return pageAssistantFete();
  const trouve = evtTous(id);
  if (!trouve) return null;
  // Un événement privé n'a ni tarif, ni accès, ni « pour qui » : on propose des valeurs si on le rend public
  const e = { gratuit: true, pourQui: 'Tout public', acces: 'Plain-pied', statut: 'ouvert', illu: 'village', ...trouve };
  const visibilite = e.visibilite || 'public';
  const prive = visibilite !== 'public';
  const bientot = e.statut === 'bientot';
  const pub = prive ? ' hidden' : '';
  const pri = prive ? '' : ' hidden';
  const champ = (cle, libelle, opts = {}) => champTexte(`ev-${cle}`, libelle, e[cle], { erreur: opts.erreur || 'À remplir.', ...opts });
  const choixVisibilite = VISIBILITES_EVT.map(([k, titre, texte]) => `<label><input type="radio" name="ev-visibilite" value="${k}"${visibilite === k ? ' checked' : ''}> <span><b>${titre}</b><br><span class="meta">${texte}</span></span></label>`).join('');
  return `${bandeCoulisses('evenements')}
  ${entete({ titre: 'Modifier l’événement', chapo: e.titre, retour: ['#/benevoles/evenements', 'Événements'] })}
  <section class="bloc bloc--serre"><div class="wrap">
    <form class="formulaire" data-form="evenement" data-id="${e.id}" data-visibilite="${visibilite}" novalidate>
      <fieldset class="groupe"><legend class="legende h-moyen">Qui voit cet événement ?</legend>
        <div class="choix">${choixVisibilite}</div>
        <p class="aide as-alerte" id="ev-publier-alerte" hidden>Attention : il sera publié sur le site dès l’enregistrement, avec son tarif et sa réservation.</p>
      </fieldset>
      <fieldset class="groupe"><legend class="legende h-moyen">1. L’événement</legend>
        <div class="grille-champs">
          ${champ('titre', 'Nom', { max: 80 })}
          ${champ('categorie', 'Catégorie', { max: 40, liste: 'ev-categories', facultatif: true })}
          <datalist id="ev-categories">${[...new Set([...EVENEMENTS, ...PRIVES].map(x => x.categorie).filter(Boolean))].map(c => `<option value="${val(c)}">`).join('')}</datalist>
          <div data-public${pub}>${champ('type', 'En une ligne', { max: 100, facultatif: true })}</div>
          ${champLieu('ev-lieu', e.lieu)}
          ${champ('date', 'Jour de début', { type: 'date', erreur: 'Choisissez la date.' })}
          ${champ('debut', 'Heure de début', { type: 'time', erreur: 'Indiquez l’heure de début.' })}
          ${champTexte('ev-dateFin', 'Jour de fin', e.dateFin || e.date, { type: 'date', erreur: 'La fin ne peut pas précéder le début.' })}
          ${champ('fin', 'Heure de fin', { type: 'time', erreur: 'Indiquez l’heure de fin, après le début.' })}
        </div>
        ${champDescription(e.resume, prive ? 'Pourquoi on se réunit, de quoi on parle : mettez en forme comme vous voulez.' : 'Affichée sur l’affiche, sur le site. Pas de limite de longueur.')}
        <div data-public${pub}>${champImage(e.image)}</div>
      </fieldset>
      <fieldset class="groupe" data-public${pub}><legend class="legende h-moyen">2. Tarif et réservation</legend>
        <label class="case"><input type="checkbox" id="ev-gratuit"${e.gratuit ? ' checked' : ''}> <span>Gratuit</span></label>
        <div class="grille-champs">
          ${champPrix(e.gratuit ? '' : e.prix, e.gratuit)}
        </div>
        <div class="champ"><label for="ev-tarifs">Détail des tarifs <span class="facultatif">(une ligne par tarif)</span></label><textarea id="ev-tarifs" rows="3" aria-describedby="ev-tarifs-err">${val(aLignes(e.tarifs))}</textarea><p class="erreur" id="ev-tarifs-err" hidden>Un tarif est trop long ou invalide.</p></div>
        <div class="champ"><label for="ev-helloasso">Lien de la billetterie HelloAsso <span class="facultatif">(facultatif)</span></label>
          <input id="ev-helloasso" type="url" value="${val(e.helloasso || '')}" maxlength="300" placeholder="https://www.helloasso.com/associations/…" aria-describedby="ev-helloasso-err">
          <p class="aide">Copiez l’adresse de la page publique de la campagne HelloAsso. Le formulaire s’affiche alors dans la fiche de l’événement.</p>
          <p class="erreur" id="ev-helloasso-err" hidden>Ce lien doit commencer par https://www.helloasso.com/</p></div>
        <fieldset class="groupe"><legend class="legende">Réservations</legend>
          <div class="choix choix--2"><label><input type="radio" name="ev-statut" value="ouvert"${bientot ? '' : ' checked'}> Ouvertes</label><label><input type="radio" name="ev-statut" value="bientot"${bientot ? ' checked' : ''}> Bientôt (s’ouvrent à une date)</label></div></fieldset>
        <div id="ev-ouverture-champ"${bientot ? '' : ' hidden'}><fieldset class="groupe groupe--quand"><legend class="legende">Ouverture des réservations</legend>
          <div class="grille-champs">
            ${champTexte('ev-ouverture', 'Jour', e.ouverture || '', { type: 'date', erreur: 'Choisissez un jour d’ouverture, avant l’événement.', facultatif: true })}
            ${champTexte('ev-ouvertureHeure', 'Heure', e.ouvertureHeure || '', { type: 'time', erreur: 'Le jour de l’événement, l’heure doit précéder le début.', facultatif: true })}
          </div></fieldset></div>
      </fieldset>
      <fieldset class="groupe"><legend class="legende h-moyen">3. Programme et précisions</legend>
        ${champDeroule(lignesDeroule(e), 'Programme ou ordre du jour')}
        ${champTexte('ev-benevoles', `<span id="ev-benevoles-lbl">${prive ? 'Personnes attendues' : 'Appel aux bénévoles'}</span>`, e.benevoles === 'Un coup de main est le bienvenu.' ? '' : e.benevoles, { max: 160, facultatif: true })}
        <div data-prive data-sans-asso${visibilite === 'association' ? ' hidden' : pri}>${champTexte('ev-lien', 'Lien : visioconférence, document, compte rendu', e.lien || '', { type: 'url', max: 300, facultatif: true, erreur: 'Ce lien doit commencer par https://' })}</div>
        <div data-sans-asso${visibilite === 'association' ? ' hidden' : ''}>${champDocuments(e.documents || [])}</div>
        <div class="grille-champs" data-public${pub}>
          ${champ('pourQui', 'Pour qui', { max: 100 })}
          ${champ('acces', 'Accès', { max: 120 })}
        </div>
      </fieldset>
      ${champsReferencement(e)}
      <p class="erreur erreur-envoi" id="ev-err" role="alert" hidden></p>
      <div class="boutons">
        <button class="btn" type="submit">${ICO.ok} Enregistrer</button>
        <a class="btn btn--contour" href="#/benevoles/evenements">Annuler</a>
        <button class="btn btn--contour btn--danger" type="button" data-action="evenement-supprimer" data-id="${e.id}">${ICO.corbeille} Supprimer l’événement</button>
      </div>
    </form>
  </div></section>`;
}

/* ---------- Page introuvable, chargement ---------- */
function pageIntrouvable() {
  const prochains = ESPACE ? [] : prochainsEvenements().slice(0, 5);
  const plan = [...NAV.map(([, h, l]) => [h, l]), ['#/partager-mes-photos', 'Partagez vos photos'], ['#/mentions-legales', 'Mentions légales'], ['#/accessibilite', 'Accessibilité']];
  return `<section class="bloc"><div class="wrap--etroit"><div class="vide carte-blanche">
    <span class="icone-tuile icone-tuile--grande" aria-hidden="true">${illu('village')}</span>
    <h1 class="titre-page" id="titre-page" tabindex="-1">Page introuvable</h1>
    <p>Cette page n’existe pas ou n’existe plus : l’adresse a peut-être changé, ou l’événement a été retiré.</p>
    <div class="boutons"><a class="btn" href="#/">Retour à l’accueil</a><a class="btn btn--contour" href="${versReservations()[0]}">${versReservations()[1]}</a></div>
  </div>
  ${ESPACE ? '' : `<div class="plan-site">
    <h2 class="titre-bloc">Plan du site</h2>
    <ul class="plan-site__liste">${plan.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join('')}</ul>
    ${prochains.length ? `<h3 class="plan-site__titre">Prochains événements</h3>
    <ul class="plan-site__liste">${prochains.map(e => `<li><a href="#/evenement/${e.id}">${e.titre}</a> <span class="meta">${cap(dateCourte(e.date))}</span></li>`).join('')}</ul>` : ''}
  </div>`}
  </div></section>`;
}

function pageChargement() {
  return `<section class="bloc"><div class="wrap--etroit"><p class="chargement" role="status"><span class="chargement__rond" aria-hidden="true"></span>Chargement…</p></div></section>`;
}

/* ---------- Pages légales ---------- */
function pageMentions() {
  return `
  ${entete({ titre: 'Mentions légales', fil: filDe('mentions-legales'), chapo: 'Qui édite ce site, qui l’héberge, et ce que devient ce que vous nous envoyez.' })}
  <section class="bloc bloc--serre"><div class="wrap--etroit texte-long">
    <h2>Éditeur du site</h2>
    <p>${NOM_SITE}, association de bénévoles <mark class="a-completer">régie par la loi du 1er juillet 1901 (à confirmer)</mark>.<br>${CONTACT.adresse}, ${CONTACT.ville}<br>E-mail : <a href="mailto:${CONTACT.email}">${CONTACT.email}</a><br><mark class="a-completer">Numéro RNA : W… · Numéro SIREN/SIRET : … (à renseigner)</mark><br><mark class="a-completer">Téléphone : … (à renseigner)</mark></p>
    <p>Directeur ou directrice de la publication : <mark class="a-completer">nom et qualité (présidente ou président) à renseigner</mark>.</p>
    <h2>Hébergement</h2>
    <p>Site et application : Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis (vercel.com). <mark class="a-completer">Région d’exécution des fonctions : … (à renseigner).</mark></p>
    <p>Données et photos (stockage Vercel Blob) : <mark class="a-completer">hébergeur, adresse et région du stockage (ex. Francfort, Allemagne, ou États-Unis) à renseigner</mark>. <mark class="a-completer">Mention du transfert de données hors Union européenne et de ses garanties (clauses contractuelles types) si le stockage est aux États-Unis.</mark></p>
    <h2>Billetterie en ligne</h2>
    <p>Les paiements (billets, adhésions, dons) passent par HelloAsso, la plateforme de paiement des associations. Le comité ne voit ni ne garde vos coordonnées bancaires. <mark class="a-completer">Ajuster « billets, adhésions, dons » après le retrait de l’adhésion.</mark></p>
    <h2>Ce que le site garde</h2>
    <p>Le site ne garde que ce que vous envoyez vous-même, et ne s’en sert que pour l’usage décrit ici.</p>
    <ul>
      <li><b>Formulaire de contact</b> : votre nom, votre e-mail ou téléphone et votre message, pour vous répondre. Le bureau les supprime une fois la réponse donnée. <mark class="a-completer">Promesse à revoir : l’outil ne permet pas de supprimer les messages (voir D2). Indiquer la durée de conservation réelle.</mark></li>
      <li><b>La lettre du comité</b> : votre adresse e-mail, pour vous envoyer les nouvelles des événements. Gardée jusqu’à votre demande de retrait.</li>
      <li><b>Vos photos</b> : vos photos, votre nom et votre e-mail, pour que le bureau les regarde et les publie. Les photos refusées sont supprimées par le bureau ; les autres restent jusqu’à votre demande de retrait.</li>
    </ul>
    <p>Ces informations ne sont ni vendues ni transmises. Seul le bureau y a accès. Pour les consulter, les corriger ou les faire effacer, écrivez à <a href="mailto:${CONTACT.email}">${CONTACT.email}</a>.</p>
    <h2>Cookies et mesure d’audience</h2>
    <p>Le site n’utilise ni cookie publicitaire ni outil de mesure d’audience. Un seul cookie technique, nécessaire au fonctionnement, est déposé quand un bénévole entre dans son espace.</p>
    <h2>Photos et illustrations</h2>
    <p>Les illustrations du site sont celles du comité. Les photos publiées appartiennent à leurs auteurs, qui ont accepté leur publication. Pour en demander le retrait, écrivez-nous.</p>
  </div></section>`;
}

function pageAccessibilite() {
  return `
  ${entete({ titre: 'Accessibilité', fil: filDe('accessibilite'), chapo: 'Ce site doit pouvoir être lu et utilisé par tous.' })}
  <section class="bloc bloc--serre"><div class="wrap--etroit texte-long">
    <h2>Ce que nous avons prévu</h2>
    <ul>
      <li>Des textes que l’on peut agrandir avec les réglages du navigateur, et des couleurs bien contrastées.</li>
      <li>Une navigation complète au clavier, avec un repère visible sur l’élément choisi.</li>
      <li>Des zones à toucher larges, pensées pour le téléphone.</li>
      <li>Des animations réduites ou supprimées quand l’appareil le demande.</li>
      <li>Une structure claire (titres, listes, libellés) pour les lecteurs d’écran.</li>
    </ul>
    <h2>Une difficulté ?</h2>
    <p>Si vous n’arrivez pas à lire une page ou à utiliser une fonction, dites-le-nous à <a href="mailto:${CONTACT.email}">${CONTACT.email}</a> : nous cherchons une solution et nous corrigeons le site.</p>
    <p>Si notre réponse ne vous convient pas, vous pouvez écrire au Défenseur des droits (defenseurdesdroits.fr).</p>
  </div></section>`;
}
