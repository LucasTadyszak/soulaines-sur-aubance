/* =====================================================================
   Coquille du site : navigation, routes, en-tête, menu, pied de page,
   titres et descriptions des pages. Ce code ne touche pas à la page :
   il sert aussi, à la construction du site, à produire le HTML de chaque page.
   ===================================================================== */

const NOM_SITE = 'Comité des Fêtes de Soulaines-sur-Aubance';

const NAV = [
  ['accueil', '#/', 'Accueil'],
  ['agenda', '#/agenda', 'Agenda'],
  ['reservations', '#/reservations', 'Réservations'],
  ['souvenirs', '#/retour-en-images', 'Retour en images'],
  ['comite', '#/le-comite', 'Le comité'],
  ['contact', '#/contact', 'Nous contacter'],
].filter(([k]) => !(AGENDA_RESERVE && k === 'agenda'));   // en ligne, l'agenda se trouve dans l'espace réservé

/* [expression, section du menu, titre (null : tiré de la page), page] */
const ROUTES = [
  [/^$/, 'accueil', 'Accueil', pageAccueil],
  [/^agenda$/, 'agenda', 'Agenda', pageAgenda],
  [/^evenement\/([\w-]+)$/, AGENDA_RESERVE ? 'reservations' : 'agenda', null, pageEvenement],
  [/^reservations$/, 'reservations', 'Réservations', pageReservations],
  [/^reserver\/([\w-]+)$/, 'reservations', 'Réserver', pageReserver],
  [/^merci\/([\w-]+)$/, 'reservations', 'Merci', pageMerci],
  [/^retour-en-images$/, 'souvenirs', 'Retour en images', pageSouvenirs],
  [/^album\/([\w-]+)$/, 'souvenirs', null, pageAlbum],
  [/^partager-mes-photos$/, 'souvenirs', 'Partagez vos photos', pagePartager],
  [/^le-comite$/, 'comite', 'Le comité', pageComite],
  [/^contact$/, 'contact', 'Nous contacter', pageContact],
  [/^benevoles$/, 'benevoles', 'Espace bénévoles', () => (SESSION && SESSION.membre ? pageTableau() : SESSION && SESSION.role ? pageQui() : pageCode())],
  [/^benevoles\/qui$/, 'benevoles', 'Espace bénévoles', pageQui],
  [/^benevoles\/planning$/, 'benevoles', 'Planning', () => pageManif(null)],
  [/^benevoles\/manifestation\/([\w-]+)$/, 'benevoles', 'Planning', pageManif],
  [/^benevoles\/missions$/, 'benevoles', 'Mes missions', pageMissions],
  [/^benevoles\/nouvelle$/, 'benevoles', 'Nouveau planning', pageNouvelle],
  [/^benevoles\/bureau$/, 'benevoles', 'Accès du bureau', pageBureau],
  [/^benevoles\/bureau\/inscription$/, 'benevoles', 'Rejoindre le bureau', pageInscriptionBureau],
  [/^benevoles\/bureau\/secours$/, 'benevoles', 'Accès perdu', pageSecours],
  [/^benevoles\/equipe$/, 'benevoles', 'Équipe', pageEquipe],
  [/^benevoles\/partenaires$/, 'benevoles', 'Partenaires', pagePartenaires],
  [/^benevoles\/profil$/, 'benevoles', 'Mon profil', pageProfil],
  [/^benevoles\/evenements$/, 'benevoles', 'Événements', pageEvenements],
  [/^benevoles\/evenements\/([\w-]+)$/, 'benevoles', 'Événement', pageEvenementForm],
  [/^benevoles\/evenement\/([\w-]+)$/, 'benevoles', 'Événement', pageEvenementPrive],
  [/^benevoles\/agenda$/, 'benevoles', 'Agenda', pageAgendaEspace],
  [/^benevoles\/gestion$/, 'benevoles', 'Gestion', pageGestion],
  [/^mentions-legales$/, 'legal', 'Mentions légales', pageMentions],
  [/^accessibilite$/, 'legal', 'Accessibilité', pageAccessibilite],
];

/* ---------- Typographie française ---------- */
function typo(html) {
  return html
    .replace(/([^\s>]) ([!?;:»])(?=[\s<]|$)/g, '$1\u202f$2')
    .replace(/« /g, '«\u202f')
    .replace(/(\d) (h|€|km|Ko|ans|min)(?=[\s<.,)]|$)/g, '$1\u00a0$2');
}

/* Les liens sont écrits « #/agenda » : sur le site, l'adresse devient « /agenda » */
function finaliser(html) {
  return typo(URLS_CHEMIN ? html.replace(/href="#\//g, 'href="/') : html);
}

/* ---------- En-tête, menu et pied de page ---------- */
function enteteHtml() {
  if (ESPACE) {
    return `<div class="wrap entete-site__barre">
      <a class="marque" href="#/benevoles">
        <img src="${LOGO}" alt="" width="46" height="46">
        <span><span class="marque__nom">Espace bénévoles</span><span class="marque__lieu">Comité des Fêtes de Soulaines</span></span>
        <span class="sr-only">, accueil</span>
      </a>
    </div>`;
  }
  /* Sur ordinateur : le logo, le nom et le slogan, puis la ligne du menu (seule à rester en haut au défilement) */
  return `<div class="wrap entete-site__barre">
        <a class="marque marque--fete" href="#/">
          <img src="${LOGO}" alt="" width="84" height="84">
          <span><span class="marque__nom">Comité des Fêtes</span><span class="marque__lieu">de Soulaines-sur-Aubance</span></span>
          <span class="sr-only">, accueil</span>
        </a>
        <p class="slogan" aria-hidden="true">Ensemble, faisons vivre notre village !</p>
        <button class="btn-menu" type="button" data-action="menu" aria-expanded="false" aria-controls="menu">${ICO.menu} Menu</button>
      </div>
      <div class="entete-site__nav"><div class="wrap">
        <nav class="nav-site" aria-label="Principale"><ul>${NAV.map(([k, h, l]) => `<li><a href="${h}" data-nav="${k}">${l}</a></li>`).join('')}</ul></nav>
        <a class="lien-coulisses" href="#/benevoles" data-nav="benevoles">${ICO.cadenas}<span>Espace bénévoles</span></a>
      </div></div>`;
}

function menuHtml() {
  if (ESPACE) return '';
  return `<div class="wrap menu__haut"><p>Menu</p><button class="btn-fermer" type="button" data-action="fermer-menu">${ICO.fermer} Fermer</button></div>
      <nav class="wrap" aria-label="Rubriques"><ul class="menu__liste">${NAV.map(([k, h, l], i) => `<li style="--i:${i}"><a href="${h}" data-nav="${k}">${l}</a></li>`).join('')}</ul></nav>
      <div class="wrap menu__bas">
        <a class="btn btn--contour" href="#/benevoles">${ICO.cadenas} Espace bénévoles</a>
        <div class="menu__contact">
          <a class="lien-ico" href="mailto:${CONTACT.email}">${ICO.email} E-mail</a>
          <a class="lien-ico" href="${CONTACT.facebook}" target="_blank" rel="noopener">${ICO.facebook} Facebook</a>
          <a class="lien-ico" href="${CONTACT.instagram}" target="_blank" rel="noopener">${ICO.instagram} Instagram</a>
        </div>
      </div>`;
}

function piedHtml() {
  const annee = AUJOURDHUI.getFullYear();
  if (ESPACE) {
    return `<div class="wrap pied__espace">
      <div class="pied__marque">
        <img src="${LOGO}" alt="Logo du Comité des Fêtes de Soulaines-sur-Aubance" width="84" height="84">
        <p><strong>Comité des Fêtes</strong>Soulaines-sur-Aubance</p>
      </div>
      <p class="pied__aide"><span>Besoin d’aide ?</span> <a class="pied__tel" href="mailto:${CONTACT.email}">${ICO.email}<span>${CONTACT.email}</span></a></p>
      <ul class="pied__liens"><li><a href="#" data-action="doc">Accessibilité</a></li><li><a href="#" data-action="doc">Mentions légales</a></li></ul>
    </div>
    <div class="wrap"><p class="pied__bas">© ${annee} ${NOM_SITE}</p></div>`;
  }
  return `<div class="wrap pied__grille">
        <div class="pied__marque">
          <img src="${LOGO}" alt="Logo du Comité des Fêtes de Soulaines-sur-Aubance" width="84" height="84">
          <p><strong>Comité des Fêtes</strong>Soulaines-sur-Aubance</p>
        </div>
        <div class="pied__col pied__col--contact"><p class="pied__titre">Nous joindre</p><ul class="pied__icones">
          <li><a href="mailto:${CONTACT.email}">${ICO.email}<span class="pied__libelle">${CONTACT.email}</span></a></li></ul></div>
        <div class="pied__col pied__col--contact"><p class="pied__titre">Nous suivre</p><ul class="pied__icones">
          <li><a href="${CONTACT.facebook}" target="_blank" rel="noopener">${ICO.facebook}<span class="pied__libelle">Facebook</span></a></li>
          <li><a href="${CONTACT.instagram}" target="_blank" rel="noopener">${ICO.instagram}<span class="pied__libelle">Instagram</span></a></li></ul></div>
        <div class="pied__col pied__col--site"><p class="pied__titre">Le site</p><ul class="pied__liens">
          <li><a href="#/benevoles">${ICO.cadenas} Espace bénévoles</a></li>
          <li><a href="#/accessibilite">Accessibilité</a></li>
          <li><a href="#/mentions-legales">Mentions légales</a></li></ul></div>
      </div>
      <div class="wrap"><p class="pied__bas">© ${annee} ${NOM_SITE}</p></div>`;
}

/* ---------- Une page : HTML, section du menu, titre ---------- */
function trouverRoute(chemin) {
  return ROUTES.find(([re]) => re.test(chemin)) || null;
}

function pageDe(chemin, params) {
  const introuvable = () => ({ html: pageIntrouvable(), section: 'accueil', titre: 'Page introuvable', inconnue: true });
  const r = trouverRoute(chemin);
  if (!r) return introuvable();
  const [re, section, titre, fn] = r;
  const m = chemin.match(re) || [];
  const arg = m[1] !== undefined ? m[1] : params;
  let html = fn(arg, params);
  if (html === null || html === undefined) return introuvable();
  if (section === 'accueil' && !chemin) html += bandeLettre();   // la lettre du comité : seulement sur l'accueil
  return { html, section, titre, inconnue: false };
}

/* ---------- Données du site public (fêtes, albums, photos, bureau, partenaires) ----------
   Remplacées sur place pour que les pages les voient. Le serveur les écrit dans les pages qu'il construit
   (et dans la page, pour le premier affichage du script) ; le navigateur les relit auprès du back-end. */
// Tout texte saisi par quelqu'un (titres, prénoms…) est protégé à l'arrivée : les pages peuvent l'insérer telle quelle
function proteger(v) {
  if (typeof v === 'string') return echapper(v);
  if (Array.isArray(v)) return v.map(proteger);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, proteger(x)]));
  return v;
}
// Les fêtes, l'association, les albums et les partenaires arrivent déjà nettoyés par le serveur ; renvoie true si quelque chose a changé
function appliquerEvenements(liste, bureau, prives, albums, association, partenaires) {
  let change = false;
  if (Array.isArray(partenaires) && JSON.stringify(partenaires) !== JSON.stringify(PARTENAIRES)) { PARTENAIRES.splice(0, PARTENAIRES.length, ...partenaires); change = true; }
  if (Array.isArray(association) && JSON.stringify(association) !== JSON.stringify(ASSOCIATION)) { ASSOCIATION.splice(0, ASSOCIATION.length, ...association); change = true; }
  if (Array.isArray(albums) && JSON.stringify(albums) !== JSON.stringify(ALBUMS)) { ALBUMS.splice(0, ALBUMS.length, ...albums); change = true; }
  if (Array.isArray(prives) && JSON.stringify(prives) !== JSON.stringify(PRIVES)) { PRIVES.splice(0, PRIVES.length, ...prives); change = true; }
  if (Array.isArray(liste) && JSON.stringify(liste) !== JSON.stringify(EVENEMENTS)) { EVENEMENTS.splice(0, EVENEMENTS.length, ...liste); change = true; }
  // Le bureau affiché sur le site : les comptes validés (prénom + fonction). Sans compte validé, on garde la liste de content/site.json.
  if (Array.isArray(bureau) && bureau.length) {
    const comptes = bureau.filter(m => m && m.prenom).map(m => ({ nom: proteger(String(m.prenom)), fonction: proteger(String(m.fonction || 'Membre du bureau')), photo: /^av-[\w-]+$/.test(m.avatar || '') ? `/api/bureau-photo/${m.avatar}` : null }));
    if (comptes.length && JSON.stringify(comptes) !== JSON.stringify(BUREAU)) { BUREAU.splice(0, BUREAU.length, ...comptes); change = true; }
  }
  return change;
}
// Photos publiées (deux approbations du bureau), rangées par album : { album: [{ id, auteur }] } ; renvoie true si elles ont changé
function appliquerPhotos(albums) {
  if (!albums || typeof albums !== 'object') return false;
  const propre = {};
  Object.entries(albums).forEach(([a, l]) => { if (Array.isArray(l)) propre[a] = l.filter(p => p && /^[\w-]{1,80}$/.test(p.id)).map(p => ({ id: p.id, auteur: proteger(String(p.auteur || '')) })); });
  if (JSON.stringify(propre) === JSON.stringify(PHOTOS_PUBLIEES)) return false;
  Object.keys(PHOTOS_PUBLIEES).forEach(k => delete PHOTOS_PUBLIEES[k]);
  Object.assign(PHOTOS_PUBLIEES, propre);
  return true;
}
// Tout d'un coup, sous la forme que le serveur écrit dans les pages (voir serveur/app.js : donneesPubliques)
function appliquerDonnees(d) {
  if (!d || typeof d !== 'object') return false;
  const a = appliquerEvenements(d.evenements, d.bureau, undefined, d.albums, d.association, d.partenaires);
  const b = appliquerPhotos(d.photos);
  return a || b;
}

/* ---------- Titre, description et indexation d'une page ----------
   Titre : les mots-clés de la page d'abord, puis le nom du site, 80 caractères au plus.
   Description : 150 à 160 caractères, l'essentiel de la page. */
const PAGES_PRIVEES = /^(benevoles|reserver|merci)(\/|$)/;
const VILLE = 'Soulaines-sur-Aubance';

// Coupe un texte sans couper de mot, avec « … » s'il dépasse
function couper(texte, max) {
  const t = String(texte).replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const debut = t.slice(0, max - 1);
  const espace = debut.lastIndexOf(' ');
  return `${(espace > max / 2 ? debut.slice(0, espace) : debut).replace(/[\s,;:.–-]+$/, '')}…`;
}

/* Titre et description calculés pour la fiche d'une fête : son nom et sa date, puis la catégorie, l'heure, le lieu
   et le début de la description. Servent quand le bureau n'en a pas écrit (et d'exemple dans le formulaire). */
function metaAutoEvenement(e) {
  // « Concours de cartes le samedi 23 janvier 2027 à 14 h, Salle des fêtes, Soulaines-sur-Aubance. » puis le résumé
  const quoi = e.categorie && e.categorie !== 'Événement' ? `${cap(e.categorie)} le ${dateLongue(e.date)}` : cap(dateLongue(e.date));
  // « Dans les rues du bourg » se lit au milieu de la phrase : « … à 15 h, dans les rues du bourg, Soulaines-sur-Aubance. »
  // La salle sans sa rue (« Salle Henri Cortequisse ») : la place gagnée revient à la présentation de la fête
  const lieu = lieuStructure(e.lieu).name.replace(/^(Dans|Sur|Sous|Au|Aux|En|Devant|Derrière|Autour|Près|Chez|Entre|Départ|Rendez-vous)\b/, x => x.toLowerCase());
  const ou = /soulaines/i.test(lieu) ? lieu : `${lieu}, ${VILLE}`;
  const titre = `${e.titre}${/[!?…]$/.test(e.titre) ? ' –' : ','} ${dateCourte(e.date)} ${d(e.date).getFullYear()}`;
  return { titre, titreComplet: titreComplet(titre), description: couper(`${quoi}${e.heure ? ` à ${e.heure}` : ''}, ${ou}. ${resumeTexte(e.resume)}`, 160) };
}

function metaDe(chemin) {
  const annee = (prochainsEvenements()[0] ? d(prochainsEvenements()[0].date) : AUJOURDHUI).getFullYear();
  const privee = PAGES_PRIVEES.test(chemin);
  let m;
  if ((m = chemin.match(/^evenement\/([\w-]+)$/))) {
    const e = evt(m[1]);
    if (e) {
      const auto = metaAutoEvenement(e);
      // Titre et description écrits à la main par le bureau (rubrique « Référencement » de la fiche) : ils l'emportent
      return {
        titre: e.seoTitre || auto.titre, titreExact: !!e.seoTitre, description: e.seoDescription || auto.description,
        image: e.image ? `/api/evenement-image/${e.image}` : null, imageAlt: e.titre, privee,
      };
    }
  }
  if ((m = chemin.match(/^album\/([\w-]+)$/))) {
    const a = ALBUMS.find(x => x.id === m[1]);
    if (a) {
      const photos = photosAlbum(a.id);
      return {
        titre: `${a.titre} en photos, ${dateMois(a.date).toLowerCase()}`,
        description: couper(`${photos.length ? pluriel(photos.length, 'photo') : 'Les photos'} de « ${a.titre} », le ${dateLongue(a.date)} à ${VILLE}. ${a.recit ? resumeTexte(a.recit) : 'Revivez la fête en images, et partagez les vôtres.'}`, 160),
        image: photos.length ? `/api/photo/${photos[0].id}` : null, imageAlt: `${a.titre}, ${dateMois(a.date).toLowerCase()}`,
        // Site : un album sans photo publiée n'a rien à montrer, il n'est pas indexé
        privee: privee || (MODE === 'production' && !photos.length),
      };
    }
  }
  if ((m = chemin.match(/^reserver\/([\w-]+)$/))) {
    const e = evt(m[1]) || SOUTIENS[m[1]];
    if (e) return { titre: `Réserver : ${e.titre}`, description: `Réservation en ligne : ${e.titre}.`, privee: true };
  }
  const fixes = {
    '': { titre: `${NOM_SITE} : agenda des fêtes ${annee}`, description: 'Concours de belote, randonnée, pétanque, guinguette, balade contée : le Comité des Fêtes de Soulaines-sur-Aubance anime le village. Dates, réservations, photos.' },
    agenda: { titre: `Agenda ${annee}`, description: 'Tous les événements de l’année à Soulaines-sur-Aubance avec le Comité des Fêtes : dates, horaires, lieux, tarifs et réservations, mois par mois.' },
    reservations: { titre: 'Réservations et billetterie', description: 'Réservez vos places pour les événements du Comité des Fêtes de Soulaines-sur-Aubance, ou soutenez-le par un don : paiement en ligne sécurisé avec HelloAsso.' },
    'retour-en-images': { titre: 'Photos des fêtes du village', description: 'Les photos des fêtes de Soulaines-sur-Aubance, année après année : concours, randonnées, guinguettes et balades contées. Vous y étiez ? Partagez les vôtres.' },
    'partager-mes-photos': { titre: 'Partagez vos photos des fêtes', description: 'Vous étiez à une fête du Comité des Fêtes de Soulaines-sur-Aubance ? Envoyez vos photos en quelques clics : le bureau les regarde avant de les publier.' },
    'le-comite': { titre: 'Le Comité des Fêtes, ses bénévoles', description: 'Le Comité des Fêtes de Soulaines-sur-Aubance, une association de bénévoles qui fait vivre le village et réunit les générations : son bureau, ses bénévoles.' },
    contact: { titre: 'Contacter le Comité des Fêtes', description: 'Écrivez au Comité des Fêtes de Soulaines-sur-Aubance : une question, une idée d’événement, devenir bénévole ou partenaire. Par e-mail, courrier ou formulaire.' },
    'mentions-legales': { titre: 'Mentions légales', description: 'Mentions légales du site du Comité des Fêtes de Soulaines-sur-Aubance : éditeur, hébergeur, billetterie en ligne et protection de vos données personnelles.' },
    accessibilite: { titre: 'Accessibilité du site', description: 'Accessibilité du site du Comité des Fêtes de Soulaines-sur-Aubance : ce qui est prévu pour que chacun puisse l’utiliser, et comment nous signaler un souci.' },
    benevoles: { titre: 'Espace bénévoles', description: 'Espace réservé aux bénévoles du Comité des Fêtes : missions et planning des fêtes.' },
  };
  const f = fixes[chemin] || (chemin.startsWith('benevoles') ? fixes.benevoles : null);
  if (f) return { ...f, privee };
  return { titre: 'Page introuvable', description: 'Cette page n’existe pas ou n’existe plus.', privee: true };
}

// Le nom du site après le titre de la page s'il tient dans les 65 caractères que Google affiche à peu près ;
// sinon, au moins le nom du village (Google montre de toute façon le nom du site au-dessus du résultat),
// jusqu'à 70 caractères comme un titre écrit à la main. Un titre écrit par le bureau (exact) est gardé tel quel.
const TITRE_MAX = 65;
function titreComplet(titre, exact = false) {
  if (exact || titre.includes(NOM_SITE)) return titre;
  if (titre.length + NOM_SITE.length + 3 <= TITRE_MAX) return `${titre} – ${NOM_SITE}`;
  if (!titre.includes(VILLE) && titre.length + VILLE.length + 3 <= 70) return `${titre} – ${VILLE}`;
  return titre;
}

/* ---------- Fil d'Ariane des pages publiques ----------
   [[adresse, nom], …] : du nom du site (vers l'accueil) à la page en cours, écrite sans lien (adresse null) */
function filDe(chemin) {
  const site = ['#/', 'Comité des Fêtes'];
  const souvenirs = ['#/retour-en-images', 'Retour en images'];
  let m;
  if ((m = chemin.match(/^evenement\/([\w-]+)$/))) {
    const e = evt(m[1]);
    return e ? [site, AGENDA_RESERVE ? ['#/reservations', 'Réservations'] : ['#/agenda', 'Agenda'], [null, e.titre]] : null;
  }
  if ((m = chemin.match(/^album\/([\w-]+)$/))) {
    const a = ALBUMS.find(x => x.id === m[1]);
    return a ? [site, souvenirs, [null, a.titre]] : null;
  }
  if (chemin === 'partager-mes-photos') return [site, souvenirs, [null, 'Partagez vos photos']];
  const noms = { agenda: 'Agenda', reservations: 'Réservations', 'retour-en-images': 'Retour en images', 'le-comite': 'Le comité', contact: 'Nous contacter', 'mentions-legales': 'Mentions légales', accessibilite: 'Accessibilité' };
  return noms[chemin] ? [site, [null, noms[chemin]]] : null;
}

/* ---------- Données structurées (moteurs de recherche, schema.org) ---------- */
// Décalage horaire de Paris à une date et une heure données : +02:00 de fin mars à fin octobre, +01:00 sinon
function decalageParis(date, heure = '12:00') {
  const [a, mo, j] = date.split('-').map(Number);
  const [h, mi] = heure.split(':').map(Number);
  const dernierDimanche = mois => 31 - new Date(Date.UTC(a, mois, 31)).getUTCDay();   // mars et octobre ont 31 jours
  const t = Date.UTC(a, mo - 1, j, h, mi) - 3600000;
  return t >= Date.UTC(a, 2, dernierDimanche(2), 1) && t < Date.UTC(a, 9, dernierDimanche(9), 1) ? '+02:00' : '+01:00';
}
const dateHeure = (date, heure) => (heure ? `${date}T${heure}:00${decalageParis(date, heure)}` : date);

/* Le lieu d'une fête pour les moteurs : « Salle Henri Cortequisse située au 4, rue de l’Aubance »
   donne la salle d'un côté et la rue de l'autre ; sans numéro et rue reconnus, le lieu reste entier */
const VOIE = /\b\d+\s*(?:bis|ter)?\s*,?\s*(?:rue|route|place|chemin|allée|avenue|impasse|boulevard|square|quai|cours)\s.*$/i;
function lieuStructure(lieu = '') {
  const texte = String(lieu).trim();
  const voie = texte.match(VOIE);
  const nom = voie ? texte.slice(0, voie.index).replace(/[\s,–-]*(?:\s*situé(?:e|s|es)?)?(?:\s+(?:au|aux|à la|à l’|à l'|à|en))?[\s,–-]*$/i, '').trim() : '';
  return {
    '@type': 'Place', name: nom || texte,
    address: { '@type': 'PostalAddress', ...(voie ? { streetAddress: voie[0].trim() } : {}), addressLocality: VILLE, postalCode: '49610', addressCountry: 'FR' },
  };
}

function donneesStructurees(chemin) {
  const base = SITE_URL;
  if (!base) return null;   // sans adresse publique, pas d'adresses complètes à donner
  const url = c => `${base}${c ? `/${c}` : '/'}`;
  const noeuds = [];
  const organisation = { '@id': `${base}/#organisation` };
  // Qui publie le site : sur l'accueil et sur les pages qui présentent l'association (« Le comité », « Nous contacter »)
  if (['', 'le-comite', 'contact'].includes(chemin)) {
    noeuds.push({
      '@type': 'Organization', ...organisation, name: NOM_SITE, url: url(''), logo: `${base}${LOGO}`,
      description: `Association de bénévoles qui organise les fêtes et les animations de ${VILLE} et crée du lien entre les générations.`,
      email: CONTACT.email,
      address: { '@type': 'PostalAddress', streetAddress: CONTACT.adresse, postalCode: CONTACT.ville.slice(0, 5), addressLocality: CONTACT.ville.slice(6), addressCountry: 'FR' },
      areaServed: { '@type': 'City', name: VILLE },
      contactPoint: { '@type': 'ContactPoint', contactType: 'renseignements', email: CONTACT.email, url: url('contact'), availableLanguage: 'fr' },
      sameAs: [CONTACT.facebook, CONTACT.instagram].filter(Boolean),
    });
  }
  if (chemin === '') noeuds.push({ '@type': 'WebSite', '@id': `${base}/#site`, name: NOM_SITE, alternateName: ['CDF Soulaines-sur-Aubance', 'Comité des Fêtes Soulaines'], url: url(''), inLanguage: 'fr-FR', publisher: organisation });
  const typePage = { 'le-comite': 'AboutPage', contact: 'ContactPage' }[chemin];
  if (typePage) noeuds.push({ '@type': typePage, url: url(chemin), name: metaDe(chemin).titre, inLanguage: 'fr-FR', about: organisation });
  let m;
  if ((m = chemin.match(/^evenement\/([\w-]+)$/))) {
    const e = evt(m[1]);
    if (!e) return null;
    const prix = e.gratuit ? '0' : ((e.prix || '').match(/\d+(?:[.,]\d+)?/) || ['0'])[0].replace(',', '.');
    const statut = statutDe(e);
    noeuds.push({
      '@type': 'Event', name: e.titre, description: resumeTexte(e.resume, true), url: url(chemin),
      startDate: dateHeure(e.date, e.debut), endDate: dateHeure(e.dateFin || e.date, e.fin),
      eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: lieuStructure(e.lieu),
      organizer: { '@type': 'Organization', ...organisation, name: NOM_SITE, url: url('') },
      performer: { '@type': 'Organization', ...organisation, name: NOM_SITE },   // recommandé par Google ; fête portée par les bénévoles de l'association
      image: [e.image ? `${base}/api/evenement-image/${e.image}` : `${base}/og.png`],
      offers: {
        '@type': 'Offer', price: prix, priceCurrency: 'EUR', url: url(chemin),
        availability: statut === 'ouvert' ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder',
        ...(statut === 'bientot' && e.ouverture ? { validFrom: dateHeure(e.ouverture, e.ouvertureHeure || '00:00') } : {}),
      },
    });
  }
  // Fil d'Ariane : le même que sur la page ; la page en cours n'a pas d'adresse (c'est celle de la page)
  const fil = filDe(chemin);
  if (fil) {
    noeuds.push({
      '@type': 'BreadcrumbList',
      itemListElement: fil.map(([h, nom], i) => ({ '@type': 'ListItem', position: i + 1, name: i === 0 ? NOM_SITE : nom, ...(h ? { item: url(h.replace(/^#\/?/, '')) } : {}) })),
    });
  }
  return noeuds.length ? noeuds : null;
}

/* ---------- Plan du site : les pages publiques à faire connaître aux moteurs de recherche ---------- */
function pagesPubliques() {
  const fixes = ['', 'reservations', 'retour-en-images', 'partager-mes-photos', 'le-comite', 'contact', 'mentions-legales', 'accessibilite'];
  return [
    ...fixes.map(chemin => ({ chemin })),
    ...EVENEMENTS.filter(e => !estPrive(e)).map(e => ({ chemin: `evenement/${e.id}`, maj: e.maj || null })),
    ...albumsPublics().map(a => ({ chemin: `album/${a.id}` })),
  ].filter(p => trouverRoute(p.chemin) && !metaDe(p.chemin).privee);
}
