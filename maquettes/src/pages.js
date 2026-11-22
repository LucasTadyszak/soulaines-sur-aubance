/* =====================================================================
   Pages (rendu HTML). Chaque fonction renvoie le contenu de <main>.
   ===================================================================== */

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

const d = iso => { const [y, m, j] = iso.split('-').map(Number); return new Date(y, m - 1, j); };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const jourTxt = x => (x.getDate() === 1 ? '1er' : String(x.getDate()));
const jourHtml = x => (x.getDate() === 1 ? '1<sup>er</sup>' : String(x.getDate()));
const dateLongue = iso => { const x = d(iso); return `${JOURS[x.getDay()]} ${jourTxt(x)} ${MOIS[x.getMonth()]} ${x.getFullYear()}`; };
const dateCourte = iso => { const x = d(iso); return `${jourTxt(x)} ${MOIS[x.getMonth()]}`; };
const dateMois = iso => { const x = d(iso); return `${cap(MOIS[x.getMonth()])} ${x.getFullYear()}`; };
const jourZero = () => new Date(AUJOURDHUI.getFullYear(), AUJOURDHUI.getMonth(), AUJOURDHUI.getDate());
const joursAvant = iso => Math.round((d(iso) - jourZero()) / 86400000);
const evt = id => EVENEMENTS.find(e => e.id === id);
const membre = id => MEMBRES.find(m => m.id === id);
const pluriel = (n, s, p) => `${n} ${n > 1 ? (p || s + 's') : s}`;

const SAISONS = [
  { nom: 'Hiver', mois: [0, 1, 2], plage: 'de janvier à mars' },
  { nom: 'Printemps', mois: [3, 4, 5], plage: 'd’avril à juin' },
  { nom: 'Été', mois: [6, 7, 8], plage: 'de juillet à septembre' },
  { nom: 'Automne', mois: [9, 10, 11], plage: 'd’octobre à décembre' },
];

const SOUTIENS = {
  adhesion: { id: 'adhesion', titre: 'Carte d’adhérent 2027', texte: 'Pour un foyer, valable toute l’année. Elle finance le matériel et donne une voix à l’assemblée générale.', prix: '10 €', prixDetail: 'par foyer', cta: 'J’adhère', couleur: 'terre', illu: 'village', gratuit: false },
  don: { id: 'don', titre: 'Faire un don', texte: 'Le montant que vous voulez, en une fois. Les dons font vivre les fêtes gratuites.', prix: 'Libre', prixDetail: 'montant au choix', cta: 'Je fais un don', couleur: 'creme', illu: 'coeur', gratuit: false },
};

/* ---------- Composants ---------- */

function boutonResa(e, mode = '') {
  if (e.statut === 'bientot') {
    return `<p class="attente">${ICO.heure}<span>Réservations ouvertes le ${dateCourte(e.ouverture)}</span></p>
      <a class="lien-ico" href="#lettre">${ICO.lettre} Être prévenu par e-mail</a>`;
  }
  const talon = e.gratuit
    ? '<span class="billet__talon billet__talon--mot">Gratuit</span>'
    : `<span class="billet__talon">${e.prix}<small>${e.prixDetail}</small></span>`;
  const cls = mode === 'large' ? ' billet--large' : mode === 'compact' ? ' billet--compact' : '';
  return `<a class="billet${cls}" href="#/reserver/${e.id}"><span class="billet__corps">${e.cta}</span>${talon}</a>`;
}

function affiche(e, { surtitre, accueil = false }) {
  const x = d(e.date);
  const j = joursAvant(e.date);
  const H = accueil ? 'h2' : 'h1';
  const id = accueil ? 'affiche-titre' : 'titre-page';
  return `
  <section class="affiche cw-${e.couleur} encre impression" aria-labelledby="${id}">
    <div class="trame" aria-hidden="true"></div>
    <div class="wrap affiche__grille">
      <p class="affiche__sur">${surtitre}</p>
      ${j >= 0 ? `<p class="tampon" role="img" aria-label="Dans ${j} jours">J-${j}</p>` : ''}
      <div class="affiche__date" aria-hidden="true">
        <span class="affiche__semaine">${JOURS[x.getDay()]}</span>
        <span class="affiche__jour">${jourHtml(x)}</span>
        <span class="affiche__mois">${MOIS[x.getMonth()]}</span>
      </div>
      <div class="affiche__illu">${illu(e.illu, 'illu--vivant')}</div>
      <${H} class="affiche__titre" id="${id}" data-fit tabindex="-1">${e.affiche.map(l => `<span class="fit-ligne"><span>${l}</span></span>`).join(' ')}</${H}>
      <ul class="affiche__infos">
        <li>${ICO.date}<span><time datetime="${e.date}T${e.debut}">${cap(dateLongue(e.date))}, ${e.heure}</time></span></li>
        <li>${ICO.lieu}<span>${e.lieu}</span></li>
        ${accueil ? '' : `<li>${ICO.euro}<span>${e.tarifs[0]}</span></li>`}
      </ul>
      <div class="affiche__actions">
        ${boutonResa(e, 'large')}
        <button class="lien-ico" type="button" data-action="agenda" data-id="${e.id}">${ICO.agenda} Ajouter à mon agenda</button>
        ${accueil
          ? `<a class="lien-ico" href="#/evenement/${e.id}">${ICO.info} Tous les détails</a>`
          : `<button class="lien-ico" type="button" data-action="partager" data-id="${e.id}">${ICO.partage} Partager</button>`}
      </div>
    </div>
  </section>`;
}

function ligneProgramme(e) {
  const x = d(e.date);
  return `<li><a class="programme__ligne" href="#/evenement/${e.id}">
    <span class="programme__date" aria-hidden="true"><b>${jourHtml(x)}</b><span>${MOIS[x.getMonth()]}</span></span>
    <span>
      <span class="programme__titre">${e.titre}<span class="sr-only">, ${dateLongue(e.date)}</span></span>
      <span class="programme__type">${e.type}</span>
      <span class="programme__prix">${e.gratuit ? '<span class="pastille">Gratuit</span>' : `<span class="pastille pastille--contour">${e.prix} ${e.prixDetail}</span>`}</span>
    </span>
    <span class="programme__illu cw-papier">${illu(e.illu)}</span>
  </a></li>`;
}

function carteAlbum(a) {
  return `<li><a class="album" href="#/album/${a.id}">
    <span class="album__couv">${photo(a.illu, a.couleur, 0, false)}</span>
    <span class="album__titre">${a.titre}</span>
    <span class="album__meta">${dateMois(a.date)}<br>${pluriel(a.photos, 'photo')}${a.videos ? ` et ${pluriel(a.videos, 'vidéo')}` : ''}</span>
  </a></li>`;
}

function plan() {
  return `<svg class="carte-plan" viewBox="0 0 400 240" role="img" aria-label="Plan d’accès : la salle des fêtes est dans le bourg, entre l’église et la mairie.">
    <rect width="400" height="240" fill="var(--creme)"/>
    <g fill="none" stroke="var(--vert)" stroke-width="3">
      <path d="M-10 190C60 166 120 222 200 196S330 146 410 164"/><path d="M-10 204C60 180 120 236 200 210S330 160 410 178"/>
    </g>
    <text x="292" y="196" fill="var(--vert)" font-family="var(--texte)" font-size="14" font-style="italic">L’Aubance</text>
    <g fill="none" stroke-linecap="round">
      <path d="M-10 96H410M184 -10V170M184 96L330 18" stroke="var(--vert)" stroke-width="20"/>
      <path d="M-10 96H410M184 -10V170M184 96L330 18" stroke="var(--papier)" stroke-width="13"/>
    </g>
    <rect x="206" y="110" width="66" height="40" fill="var(--terre)" stroke="var(--vert)" stroke-width="3"/>
    <rect x="112" y="112" width="48" height="32" fill="var(--papier)" stroke="var(--vert)" stroke-width="3"/>
    <path d="M140 40h14v-12h6v12h14v6h-14v24h-6v-24h-14z" fill="var(--vert)"/>
    <g transform="translate(239 104)"><path d="M0 0C-12-16-18-24-18-33a18 18 0 0 1 36 0C18-24 12-16 0 0z" fill="var(--vert)"/><circle cy="-33" r="7" fill="var(--papier)"/></g>
    <g fill="var(--vert)" font-family="var(--texte)" font-weight="700" font-size="15">
      <text x="280" y="135">Salle des fêtes</text><text x="112" y="164">Mairie</text><text x="88" y="56">Église</text>
      <text x="318" y="86" font-weight="400" font-size="13">Vers Angers</text>
    </g>
  </svg>`;
}

function bandeLettre() {
  return `<section class="bloc bloc--terre encre ne-pas-imprimer" id="lettre" aria-labelledby="t-lettre">
    <div class="wrap lettre">
      <div class="flux">
        <h2 class="titre-bloc" id="t-lettre">La lettre du comité</h2>
        <p class="chapo">Le programme et l’ouverture des réservations, avant tout le monde. Une lettre par mois, au maximum.</p>
      </div>
      <form class="formulaire" data-form="lettre" novalidate>
        <div class="champ">
          <label for="lettre-email">Votre adresse e-mail</label>
          <div class="champ-ligne">
            <input id="lettre-email" name="email" type="email" autocomplete="email" required placeholder="prenom.nom@exemple.fr" aria-describedby="lettre-aide lettre-err">
            <button class="btn btn--surimp" type="submit">Je m’abonne</button>
          </div>
          <p class="aide" id="lettre-aide">Désinscription en un clic, à tout moment.</p>
          <p class="erreur" id="lettre-err" hidden>Vérifiez l’adresse : il manque peut-être le @ ou le point.</p>
        </div>
        <p class="message-ok" role="status" hidden>${ICO.ok}<span>C’est noté ! La prochaine lettre arrivera à <b data-email></b>.</span></p>
      </form>
    </div>
  </section>`;
}

function entetePage({ titre, chapo, illuNom, retour, extra = '' }) {
  return `
  ${retour ? `<div class="wrap"><a class="lien-retour" href="${retour[0]}">${ICO.retour} ${retour[1]}</a></div>` : ''}
  <header class="entete-page">
    <div class="wrap entete-page__grille${illuNom ? ' entete-page__grille--illu' : ''}">
      <div>
        <h1 class="titre-page" id="titre-page" tabindex="-1">${titre}</h1>
        ${chapo ? `<p class="chapo">${chapo}</p>` : ''}
        ${extra}
      </div>
      ${illuNom ? `<div class="entete-page__illu">${illu(illuNom, 'illu--vivant')}</div>` : ''}
    </div>
  </header>`;
}

/* ---------- Accueil ---------- */
function pageAccueil() {
  const prochains = EVENEMENTS.filter(e => joursAvant(e.date) >= 0);
  const p = prochains[0];
  const albums = ALBUMS.filter(a => a.annee === 2026).slice(0, 4);
  return `
  <h1 class="sr-only" id="titre-page" tabindex="-1">Comité des Fêtes de Soulaines-sur-Aubance</h1>
  ${affiche(p, { surtitre: 'Prochaine fête', accueil: true })}

  <section class="bloc" aria-labelledby="t-programme">
    <div class="wrap">
      <div class="entete-bloc"><h2 class="titre-bloc" id="t-programme">Ensuite, en 2027</h2></div>
      <ol class="programme">${prochains.slice(1).map(ligneProgramme).join('')}</ol>
      <div class="boutons espace-haut">
        <a class="btn" href="#/agenda">${ICO.date} Voir tout l’agenda</a>
        <button class="btn btn--contour" type="button" data-action="imprimer-agenda">${ICO.imprimer} Imprimer l’agenda</button>
      </div>
    </div>
  </section>

  <section class="bloc bloc--creme" aria-labelledby="t-bienvenue">
    <div class="wrap presentation">
      <div class="flux">
        <h2 class="titre-bloc" id="t-bienvenue">Bienvenue au Comité des Fêtes</h2>
        <p class="chapo">Nous sommes des habitants de Soulaines, tous bénévoles. Toute l’année, nous organisons des rendez-vous ouverts à tous : concours, randonnée, concerts, guinguette, balade contée.</p>
        <p class="mesure">Notre idée est simple : que le village reste un endroit où l’on se croise, où l’on se parle et où l’on fait la fête ensemble.</p>
        <p><a class="btn btn--contour" href="#/le-comite">Découvrir le comité</a></p>
      </div>
      <div class="presentation__illu">${illu('village', 'illu--vivant')}</div>
    </div>
  </section>

  <section class="bloc bloc--vert encre" aria-labelledby="t-aide">
    <div class="wrap coupdemain">
      <div class="flux">
        <h2 class="titre-bloc" id="t-aide">Envie de donner un coup de main ?</h2>
        <p class="chapo">Installer la salle, tenir la buvette, baliser un chemin… Chaque fête tient grâce à une trentaine de bénévoles. Même deux heures, ça compte.</p>
        <div class="boutons">
          <a class="btn btn--papier" href="#/contact?sujet=benevole&ancre=t-form">${ICO.benevole} Je deviens bénévole</a>
          <a class="btn btn--contour-papier" href="#/reservations?ancre=soutenir">J’adhère au comité</a>
        </div>
      </div>
      <div class="coupdemain__illu">${illu('foule', 'illu--vivant')}</div>
    </div>
  </section>

  <section class="bloc" aria-labelledby="t-souvenirs">
    <div class="wrap">
      <div class="entete-bloc">
        <div class="flux"><h2 class="titre-bloc" id="t-souvenirs">Retour en images</h2><p>Les photos de la saison 2026, fête par fête.</p></div>
      </div>
      <ul class="albums">${albums.map(carteAlbum).join('')}</ul>
      <div class="boutons espace-haut">
        <a class="btn" href="#/retour-en-images">Voir tous les albums</a>
        <a class="btn btn--contour" href="#/partager-mes-photos">${ICO.photo} Envoyer mes photos</a>
      </div>
    </div>
  </section>`;
}

/* ---------- Agenda ---------- */
function rdv(e) {
  const x = d(e.date);
  return `<li class="rdv">
    <div class="rdv__date cw-${e.couleur}" aria-hidden="true"><b>${jourHtml(x)}</b><span>${MOIS[x.getMonth()]}</span>${illu(e.illu)}</div>
    <div class="rdv__corps">
      <h3 class="rdv__titre"><a href="#/evenement/${e.id}">${e.titre}</a></h3>
      <p>${e.type}</p>
      <ul class="rdv__infos">
        <li>${ICO.date}<span>${cap(dateLongue(e.date))}, ${e.heure}</span></li>
        <li>${ICO.lieu}<span>${e.lieu}</span></li>
        <li>${ICO.euro}<span>${e.tarifs.join('. ')}</span></li>
      </ul>
      <div class="rdv__actions">${boutonResa(e, 'compact')}<a class="lien-ico" href="#/evenement/${e.id}">Voir le détail<span class="sr-only"> : ${e.titre}</span></a></div>
    </div>
  </li>`;
}

function pageAgenda() {
  const saisons = SAISONS.map(s => ({ ...s, liste: EVENEMENTS.filter(e => s.mois.includes(d(e.date).getMonth())) })).filter(s => s.liste.length);
  return `
  ${entetePage({
    titre: 'Agenda 2027',
    chapo: 'Toutes les fêtes de l’année, saison par saison. Choisissez une date pour voir le détail et réserver votre place.',
    illuNom: 'lampions',
    extra: `<div class="boutons ne-pas-imprimer">
        <button class="btn btn--contour" type="button" data-action="imprimer-agenda">${ICO.imprimer} Imprimer l’agenda</button>
        <button class="btn btn--contour" type="button" data-action="agenda-tout">${ICO.agenda} Tout ajouter à mon agenda</button>
      </div>
      <p class="impression-seule">Comité des Fêtes de Soulaines-sur-Aubance. Renseignements et réservations : ${CONTACT.tel}</p>`,
  })}
  <section class="bloc"><div class="wrap">
    ${saisons.map((s, k) => `<section class="mois" aria-labelledby="saison-${k}">
      <h2 class="mois__titre" id="saison-${k}">${s.nom}<span class="sr-only">, ${s.plage}</span></h2>
      <ul class="mois__liste">${s.liste.map(rdv).join('')}</ul>
    </section>`).join('')}
    <div class="deux-col espace-haut-l ne-pas-imprimer">
      <div class="boite boite--creme"><h2 class="h-moyen">Et la saison 2026 ?</h2><p>Les photos des fêtes passées sont dans <a href="#/retour-en-images">Retour en images</a>.</p></div>
      <div class="boite boite--creme"><h2 class="h-moyen">Une idée d’animation ?</h2><p>Le comité est preneur : <a href="#/contact?sujet=idee&ancre=t-form">proposez-la</a>, on en parle à la prochaine réunion.</p></div>
    </div>
  </div></section>`;
}

/* ---------- Fiche événement ---------- */
function pageEvenement(id) {
  const e = evt(id) || EVENEMENTS[0];
  const fin = e.fin === '23:59' ? 'minuit' : e.fin.replace(':00', ' h').replace(':', ' h ');
  return `
  ${affiche(e, { surtitre: e.categorie })}
  <section class="bloc"><div class="wrap fiche">
    <div>
      <h2 class="titre-bloc">En bref</h2>
      <dl class="en-bref espace-haut-s">
        <div>${ICO.date}<dt>Quand</dt><dd>${cap(dateLongue(e.date))}, de ${e.heure} à ${fin}</dd></div>
        <div>${ICO.lieu}<dt>Où</dt><dd>${e.lieu}, Soulaines-sur-Aubance</dd></div>
        <div>${ICO.euro}<dt>Tarif</dt><dd>${e.tarifs.join('<br>')}</dd></div>
        <div>${ICO.public}<dt>Pour qui</dt><dd>${e.pourQui}</dd></div>
        <div>${ICO.acces}<dt>Accessibilité</dt><dd>${e.acces}</dd></div>
      </dl>
      <h2 class="titre-bloc espace-haut-l">Le déroulé</h2>
      <ol class="deroule espace-haut-s">${e.deroule.map(([h, t]) => `<li><b>${h}</b>${t}</li>`).join('')}</ol>
      <h2 class="titre-bloc espace-haut-l">Le mot du comité</h2>
      <p class="chapo espace-haut-s">${e.resume}</p>
    </div>
    <aside class="panneau" aria-label="Réserver et venir">
      <div class="boite">
        <h2 class="h-moyen">Votre place</h2>
        ${boutonResa(e, 'large')}
        <p class="aide">Pas d’internet ? Réservez par téléphone au <a href="${CONTACT.telHref}">${CONTACT.tel}</a>.</p>
      </div>
      <div class="panneau__carte">${plan()}</div>
      <div class="boutons">
        <a class="btn btn--contour btn--petit" href="https://www.openstreetmap.org/search?query=Soulaines-sur-Aubance" target="_blank" rel="noopener">${ICO.lieu} Itinéraire<span class="sr-only"> (nouvel onglet)</span></a>
        <button class="btn btn--contour btn--petit" type="button" data-action="agenda" data-id="${e.id}">${ICO.agenda} Ajouter à mon agenda</button>
        <button class="btn btn--contour btn--petit" type="button" data-action="partager" data-id="${e.id}">${ICO.partage} Partager</button>
      </div>
      <div class="boite boite--creme">
        <h2 class="h-moyen">Un coup de main ?</h2>
        <p>${e.benevoles}</p>
        <a class="lien-ico" href="#/contact?sujet=benevole&ancre=t-form">${ICO.benevole} Je propose mon aide</a>
      </div>
    </aside>
  </div></section>
  ${e.statut === 'ouvert' ? `<div class="barre-resa">${boutonResa(e, 'large')}</div>` : ''}`;
}

/* ---------- Réservations ---------- */
function ticket(e) {
  const x = d(e.date);
  const details = e.tarifs.slice(1);
  const talon = e.statut === 'bientot'
    ? `<p class="attente">${ICO.heure}<span>Ouverture le ${dateCourte(e.ouverture)}</span></p><a class="lien-ico" href="#lettre">${ICO.lettre} Être prévenu</a>`
    : `<p class="prix-gros">${e.gratuit ? 'Gratuit' : e.prix}${e.gratuit ? '' : `<span class="sr-only"> ${e.prixDetail}</span>`}</p>
       <a class="btn" href="#/reserver/${e.id}">${e.cta}<span class="sr-only"> : ${e.titre}</span></a>`;
  return `<li class="ticket-cont"><article class="ticket">
    <div class="ticket__date cw-${e.couleur}" aria-hidden="true"><b>${jourHtml(x)}</b><span>${MOIS_COURT[x.getMonth()]}</span></div>
    <div class="ticket__corps">
      <h3 class="ticket__titre">${e.titre}</h3>
      <p>${cap(dateLongue(e.date))}, ${e.heure}<br>${e.lieu}</p>
      ${details.length || !e.gratuit ? `<p class="ticket__prix">${e.gratuit ? '' : `${e.tarifs[0]}<br>`}${details.join('<br>')}</p>` : ''}
    </div>
    <div class="ticket__talon">${talon}</div>
  </article></li>`;
}

function ticketSoutien(s) {
  return `<li class="ticket-cont"><article class="ticket">
    <div class="ticket__date cw-${s.couleur}" aria-hidden="true">${illu(s.illu, 'illu--vivant')}</div>
    <div class="ticket__corps">
      <h3 class="ticket__titre">${s.titre}</h3>
      <p>${s.texte}</p>
    </div>
    <div class="ticket__talon">
      <p class="prix-gros">${s.prix}<span class="sr-only"> ${s.prixDetail}</span></p>
      <a class="btn" href="#/reserver/${s.id}">${s.cta}</a>
    </div>
  </article></li>`;
}

function pageReservations() {
  return `
  ${entetePage({ titre: 'Réservations', chapo: 'Réservez votre place en quelques minutes, depuis chez vous. Gratuit ou payant, tout passe par le même formulaire sécurisé.', illuNom: 'cartes' })}
  <section class="bloc bloc--serre" aria-labelledby="t-comment"><div class="wrap">
    <h2 class="sr-only" id="t-comment">Comment réserver</h2>
    <ol class="etapes-resa">
      <li><b>Je choisis la fête</b><span>Dans la liste ci-dessous.</span></li>
      <li><b>Je remplis le formulaire</b><span>Noms, nombre de places, puis paiement sécurisé par HelloAsso (ou simple validation si c’est gratuit).</span></li>
      <li><b>Je reçois ma confirmation</b><span>Par e-mail, à montrer sur place, sur papier ou sur le téléphone.</span></li>
    </ol>
  </div></section>
  <section class="bloc bloc--creme bloc--serre"><div class="wrap tel-bloc">
    <div class="flux"><h2 class="h-moyen">Pas d’ordinateur ? Pas de souci.</h2><p>Réservez par téléphone auprès de ${CONTACT.telNom}, ou à la mairie aux heures d’ouverture.</p></div>
    <a class="btn" href="${CONTACT.telHref}">${ICO.tel} Appeler le ${CONTACT.tel}</a>
  </div></section>
  <section class="bloc" aria-labelledby="t-billets"><div class="wrap">
    <h2 class="titre-bloc espace-bas" id="t-billets">Les fêtes à réserver</h2>
    <ul class="tickets">${EVENEMENTS.map(ticket).join('')}</ul>
  </div></section>
  <section class="bloc bloc--vert encre" id="soutenir" aria-labelledby="t-soutenir"><div class="wrap">
    <div class="flux espace-bas"><h2 class="titre-bloc" id="t-soutenir">Adhérer et soutenir le comité</h2>
    <p class="chapo">L’adhésion finance le matériel et donne une voix à l’assemblée générale. Les dons, même petits, font vivre les fêtes gratuites.</p></div>
    <ul class="tickets">${ticketSoutien(SOUTIENS.adhesion)}${ticketSoutien(SOUTIENS.don)}</ul>
  </div></section>`;
}

function recapBillet(e) {
  if (SOUTIENS[e.id]) {
    return `<div class="ticket-cont"><div class="ticket ticket--recap"><div class="ticket__date cw-${e.couleur}" aria-hidden="true">${illu(e.illu)}</div>
      <div class="ticket__corps"><p class="ticket__titre">${e.titre}</p><p>${e.texte}</p></div>
      <div class="ticket__talon"><p class="prix-gros">${e.prix}</p><p>${e.prixDetail}</p></div></div></div>`;
  }
  const x = d(e.date);
  return `<div class="ticket-cont"><div class="ticket ticket--recap"><div class="ticket__date cw-${e.couleur}" aria-hidden="true"><b>${jourHtml(x)}</b><span>${MOIS_COURT[x.getMonth()]}</span></div>
    <div class="ticket__corps"><p class="ticket__titre">${e.titre}</p><p>${cap(dateLongue(e.date))}, ${e.heure}<br>${e.lieu}</p></div>
    <div class="ticket__talon"><p class="prix-gros">${e.gratuit ? 'Gratuit' : e.prix}</p><p>${e.prixDetail}</p></div></div></div>`;
}

function pageReserver(id) {
  const s = SOUTIENS[id];
  const e = s || evt(id) || EVENEMENTS[0];
  const chapo = s ? s.texte : `${e.titre}, ${dateLongue(e.date)} à ${e.heure}.`;
  return `
  ${entetePage({ titre: s ? e.titre : 'Réserver', chapo, retour: ['#/reservations', 'Toutes les réservations'] })}
  <section class="bloc"><div class="wrap resa">
    <div class="resa__recap">${recapBillet(e)}</div>
    <div class="cadre-helloasso" role="region" aria-labelledby="t-ha">
      <span class="etiquette-maquette">Maquette : emplacement du formulaire HelloAsso</span>
      <h2 id="t-ha">Le formulaire sécurisé s’affiche ici</h2>
      <p>Il est intégré dans la page : on reste sur le site du comité du début à la fin.</p>
      <ul>
        <li>${ICO.public}<span>Nom et prénom ${s ? 'de l’adhérent' : 'des participants'}</span></li>
        ${s ? '' : `<li>${ICO.groupe}<span>Nombre de places${e.gratuit ? '' : ' (adulte, enfant…)'}</span></li>`}
        <li>${ICO.email}<span>Adresse e-mail pour la confirmation</span></li>
        <li>${e.gratuit ? ICO.ok : ICO.carte}<span>${e.gratuit ? 'Validation de l’inscription gratuite' : 'Paiement par carte bancaire'}</span></li>
      </ul>
      <button class="btn" type="button" data-action="simuler-resa" data-id="${e.id}">Simuler la réservation</button>
      <a class="lien-ico" href="#" data-action="ouvrir-helloasso">${ICO.externe} Le formulaire ne s’affiche pas ? L’ouvrir dans un nouvel onglet</a>
    </div>
    <div class="resa__aide">
      <ul class="garanties">
        <li>${ICO.cadenas}<span><b>Paiement sécurisé</b> par HelloAsso, la plateforme de paiement des associations.</span></li>
        <li>${ICO.info}<span><b>Bon à savoir :</b> HelloAsso propose une contribution facultative à son fonctionnement. Vous pouvez la mettre à 0 €.</span></li>
        <li>${ICO.email}<span><b>Confirmation immédiate</b> par e-mail.</span></li>
        <li>${ICO.heure}<span><b>Un empêchement ?</b> Prévenez-nous, on trouve une solution.</span></li>
      </ul>
      <div class="boite boite--creme">
        <h2 class="h-moyen">Besoin d’aide pour réserver ?</h2>
        <p>Appelez ${CONTACT.telNom} : elle réserve pour vous.</p>
        <a class="btn btn--contour" href="${CONTACT.telHref}">${ICO.tel} ${CONTACT.tel}</a>
      </div>
    </div>
  </div></section>`;
}

function pageMerci(id) {
  const s = SOUTIENS[id];
  const e = s || evt(id) || EVENEMENTS[0];
  return `
  <section class="bloc"><div class="wrap--etroit merci">
    <p class="tampon tampon-inscrit" aria-hidden="true">Merci</p>
    <h1 class="titre-page" id="titre-page" tabindex="-1">${s ? (id === 'don' ? 'Merci pour votre don !' : 'Bienvenue parmi les adhérents !') : 'C’est réservé !'}</h1>
    <p class="chapo">Votre confirmation arrive par e-mail. Si vous ne la voyez pas, regardez dans les courriers indésirables.</p>
    ${recapBillet(e)}
    ${s ? '' : `<div class="boutons">
      <button class="btn" type="button" data-action="agenda" data-id="${e.id}">${ICO.agenda} Ajouter à mon agenda</button>
      <button class="btn btn--contour" type="button" data-action="partager" data-id="${e.id}">${ICO.partage} Prévenir mes amis</button>
    </div>`}
    <a class="lien-ico" href="#/">${ICO.retour} Retour à l’accueil</a>
  </div></section>`;
}

/* ---------- Retour en images ---------- */
let ANNEE_SOUVENIRS = 2026;
function grilleAlbums(annee) {
  return `<ul class="albums">${ALBUMS.filter(a => a.annee === annee).map(carteAlbum).join('')}</ul>`;
}
function pageSouvenirs() {
  const annees = [2026, 2025, 2024];
  return `
  ${entetePage({ titre: 'Retour en images', chapo: 'Les photos et vidéos de nos fêtes, année par année. Touchez un album pour l’ouvrir.', illuNom: 'foule' })}
  <section class="bloc"><div class="wrap">
    <div class="onglets" role="tablist" aria-label="Choisir l’année">
      ${annees.map(a => `<button class="onglet" type="button" role="tab" id="onglet-${a}" aria-selected="${a === ANNEE_SOUVENIRS}" aria-controls="panneau-albums" tabindex="${a === ANNEE_SOUVENIRS ? 0 : -1}" data-action="annee" data-annee="${a}">${a}</button>`).join('')}
    </div>
    <div id="panneau-albums" role="tabpanel" aria-labelledby="onglet-${ANNEE_SOUVENIRS}">${grilleAlbums(ANNEE_SOUVENIRS)}</div>
  </div></section>
  <section class="bloc bloc--creme bloc--serre"><div class="wrap bandeau-photos">
    <div class="flux"><h2 class="titre-bloc">Vous y étiez ?</h2><p class="chapo">Envoyez-nous vos photos d’une fête : le bureau les regarde avant de les publier ici.</p></div>
    <a class="btn" href="#/partager-mes-photos">${ICO.photo} Envoyer mes photos</a>
  </div></section>`;
}

const RATIOS = ['4 / 5', '4 / 3', '1 / 1', '3 / 4', '16 / 11', '4 / 5', '1 / 1', '4 / 3'];
const ALTERNANCE = { vert: ['vert', 'creme', 'terre'], terre: ['terre', 'creme', 'vert'], creme: ['creme', 'terre', 'vert'] };
function pageAlbum(id) {
  const a = ALBUMS.find(x => x.id === id) || ALBUMS[1];
  const n = 14;
  const items = Array.from({ length: n }, (_, k) => ({ k, ratio: RATIOS[k % RATIOS.length], video: a.videos > 0 && (k === 2 || (a.videos > 1 && k === 9)) }));
  return `
  ${entetePage({
    titre: a.titre,
    chapo: `${cap(dateLongue(a.date))}. ${pluriel(a.photos, 'photo')}${a.videos ? ` et ${pluriel(a.videos, 'vidéo')}` : ''}.`,
    retour: ['#/retour-en-images', 'Retour en images'],
    extra: a.recit ? `<p class="recit espace-haut-s">${a.recit}</p>` : '',
  })}
  <section class="bloc"><div class="wrap">
    <ul class="photos">${items.map(it => `<li>
      <button class="vignette" type="button" data-action="voir" data-album="${a.id}" data-index="${it.k}">
        <span class="sr-only">${it.video ? 'Lire la vidéo' : 'Agrandir la photo'} ${it.k + 1} sur ${a.photos}</span>
        <span class="photo-cadre" style="aspect-ratio:${it.ratio}">${photo(a.illu, ALTERNANCE[a.couleur][it.k % 3], it.k, false)}</span>
        ${it.video ? `<span class="vignette__lecture" aria-hidden="true"><span>${ICO.lecture}</span></span><span class="vignette__duree" aria-hidden="true">1:24</span>` : ''}
      </button></li>`).join('')}</ul>
    <p class="note-droit-image espace-haut">Photos prises par les bénévoles et les habitants. Vous apparaissez sur une photo et souhaitez qu’elle soit retirée ? <a href="#/contact?sujet=photo&ancre=t-form">Écrivez-nous</a> : nous la retirons rapidement.</p>
    <div class="boutons espace-haut"><a class="btn" href="#/partager-mes-photos?fete=${a.id}">${ICO.photo} Ajouter mes photos de cette fête</a></div>
  </div></section>`;
}

function pagePartager(params) {
  const choix = params.get('fete') || 'guinguette-2026';
  return `
  ${entetePage({ titre: 'Partagez vos photos', chapo: 'Vous avez pris de belles photos pendant une fête ? Envoyez-les : le bureau les regarde avant de les publier dans Retour en images.', illuNom: 'foule', retour: ['#/retour-en-images', 'Retour en images'] })}
  <section class="bloc"><div class="wrap--etroit">
    <form class="formulaire" data-form="photos" novalidate>
      <div class="champ">
        <label for="ph-nom">Votre prénom et votre nom</label>
        <input id="ph-nom" name="nom" type="text" autocomplete="name" required aria-describedby="ph-nom-err">
        <p class="erreur" id="ph-nom-err" hidden>Indiquez votre nom : il apparaîtra sous vos photos.</p>
      </div>
      <div class="champ">
        <label for="ph-email">Votre adresse e-mail</label>
        <p class="aide" id="ph-email-aide">Pour vous prévenir quand vos photos sont en ligne.</p>
        <input id="ph-email" name="email" type="email" autocomplete="email" required aria-describedby="ph-email-aide ph-email-err">
        <p class="erreur" id="ph-email-err" hidden>Vérifiez l’adresse : il manque peut-être le @ ou le point.</p>
      </div>
      <div class="champ">
        <label for="ph-fete">La fête</label>
        <select id="ph-fete" name="fete">${ALBUMS.filter(a => a.annee === 2026).map(a => `<option value="${a.id}"${a.id === choix ? ' selected' : ''}>${a.titre}, ${dateCourte(a.date)} 2026</option>`).join('')}</select>
      </div>
      <div class="champ">
        <span class="legende" id="ph-fichiers-l">Vos photos et vidéos</span>
        <label class="depot">${ICO.photo}<strong>Choisir des photos</strong><span>Depuis votre téléphone ou votre ordinateur. Jusqu’à 20 fichiers.</span>
          <input type="file" name="fichiers" accept="image/*,video/*" multiple aria-labelledby="ph-fichiers-l" aria-describedby="ph-fichiers-err"></label>
        <ul class="fichiers" aria-live="polite"></ul>
        <p class="erreur" id="ph-fichiers-err" hidden>Ajoutez au moins une photo.</p>
      </div>
      <div class="champ">
        <label for="ph-mot">Un petit mot <span class="facultatif">(facultatif)</span></label>
        <textarea id="ph-mot" name="mot"></textarea>
      </div>
      <fieldset class="groupe">
        <legend class="legende">Autorisations</legend>
        <label class="case"><input type="checkbox" name="auteur" required> <span>J’ai pris ces photos moi-même et j’autorise le comité à les publier sur son site et ses réseaux.</span></label>
        <label class="case"><input type="checkbox" name="accord" required> <span>Les personnes reconnaissables sur mes photos sont d’accord pour être publiées.</span></label>
        <p class="erreur" id="ph-cases-err" hidden>Cochez les deux cases pour pouvoir envoyer vos photos.</p>
      </fieldset>
      <button class="btn" type="submit">${ICO.photo} Envoyer mes photos</button>
      <p class="message-ok" role="status" hidden>${ICO.ok}<span>Merci ! Vos photos sont bien arrivées. Le bureau les publiera après les avoir regardées, et vous recevrez un e-mail.</span></p>
    </form>
  </div></section>`;
}

/* ---------- Le comité ---------- */
function pageComite() {
  const bureau = MEMBRES.filter(m => m.role === 'bureau');
  const tons = ['terre', 'vert', 'creme'];
  return `
  ${entetePage({ titre: 'Le Comité des Fêtes', chapo: 'Une association d’habitants bénévoles qui organise, toute l’année, des fêtes ouvertes à tous. Avec une idée fixe : que Soulaines reste un village où l’on se connaît.', illuNom: 'village' })}
  <section class="bloc" aria-labelledby="t-valeurs"><div class="wrap">
    <h2 class="titre-bloc espace-bas" id="t-valeurs">Ce qui nous tient à cœur</h2>
    <ul class="valeurs">
      <li class="valeur"><span class="illu-mini">${illu('foule')}</span><h3>Se retrouver entre voisins</h3><p>Nos fêtes sont faites pour se croiser, se parler, et faire connaissance avec ceux qui viennent d’arriver.</p></li>
      <li class="valeur"><span class="illu-mini">${illu('boules')}</span><h3>Ouvert à tous les âges</h3><p>Des tarifs doux, beaucoup de rendez-vous gratuits, et toujours de quoi faire pour les enfants comme pour les aînés.</p></li>
      <li class="valeur"><span class="illu-mini">${illu('rando')}</span><h3>Faire avec les gens d’ici</h3><p>Nous achetons chez les producteurs et les commerçants du coin, et nous invitons les artistes de la région.</p></li>
      <li class="valeur"><span class="illu-mini">${illu('lampions')}</span><h3>Le plaisir de donner un coup de main</h3><p>Chacun aide comme il peut : deux heures à la buvette comptent autant qu’une année au bureau.</p></li>
    </ul>
  </div></section>
  <section class="bloc bloc--creme" aria-labelledby="t-bureau"><div class="wrap">
    <div class="flux espace-bas"><h2 class="titre-bloc" id="t-bureau">Le bureau</h2><p class="chapo">Élu chaque année par les adhérents, en assemblée générale.</p></div>
    <ul class="bureau">${bureau.map((m, k) => `<li class="portrait">
      <span class="portrait__visage cw-${tons[k % 3]}" aria-hidden="true"><b>${m.prenom[0]}</b></span>
      <span class="portrait__nom">${m.prenom}</span><span class="portrait__role">${m.fonction}</span></li>`).join('')}</ul>
    <p class="aide espace-haut">Avec leur accord, les initiales seront remplacées par une photo de chaque membre.</p>
  </div></section>
  <section class="bloc" aria-labelledby="t-benevoles"><div class="wrap deux-col">
    <div class="flux">
      <h2 class="titre-bloc" id="t-benevoles">Les bénévoles</h2>
      <p class="chapo">Une trentaine de bénévoles, de 16 à 82 ans, viennent prêter main-forte le jour des fêtes.</p>
      <p>Installer, servir, baliser, accueillir, ranger : il y a une place pour chacun, même pour deux heures.</p>
      <p><a class="btn" href="#/contact?sujet=benevole&ancre=t-form">${ICO.benevole} Je deviens bénévole</a></p>
    </div>
    <div class="groupe-photo">${photo('foule', 'terre', 0)}</div>
  </div></section>
  <section class="bloc bloc--creme" aria-labelledby="t-asso"><div class="wrap deux-col">
    <div class="flux">
      <h2 class="titre-bloc" id="t-asso">L’association</h2>
      <p>Le Comité des Fêtes de Soulaines-sur-Aubance est une association loi 1901. Ses comptes sont présentés chaque année en assemblée générale, ouverte à tous les adhérents.</p>
      <div class="boite"><p><b>Prochaine assemblée générale</b></p><p>Vendredi 5 février 2027 à 20 h 30, salle des fêtes. Tout le monde est bienvenu, adhérent ou non.</p></div>
    </div>
    <div class="flux">
      <h3 class="h-moyen">Documents à télécharger</h3>
      <ul class="documents">
        <li><a href="#" data-action="doc">${ICO.telecharger}<span>Statuts de l’association<small>PDF, 180 Ko</small></span></a></li>
        <li><a href="#" data-action="doc">${ICO.telecharger}<span>Compte rendu de l’assemblée générale 2026<small>PDF, 320 Ko</small></span></a></li>
        <li><a href="#" data-action="doc">${ICO.telecharger}<span>Bilan financier 2026<small>PDF, 140 Ko</small></span></a></li>
      </ul>
    </div>
  </div></section>`;
}

/* ---------- Contact ---------- */
const SUJETS = [['info', 'Un renseignement'], ['benevole', 'Devenir bénévole'], ['partenaire', 'Devenir partenaire'], ['idee', 'Proposer une idée de fête'], ['photo', 'Une photo à retirer'], ['autre', 'Autre chose']];
function pageContact(params) {
  const sujet = params.get('sujet') || 'info';
  return `
  ${entetePage({ titre: 'Nous contacter', chapo: 'Une question, une idée de fête, l’envie d’aider ? Écrivez-nous ou appelez-nous : un membre du bureau vous répond.', illuNom: 'lampions' })}
  <section class="bloc bloc--serre" aria-labelledby="t-joindre"><div class="wrap">
    <h2 class="sr-only" id="t-joindre">Nous joindre directement</h2>
    <ul class="joindre">
      <li><a href="${CONTACT.telHref}">${ICO.tel}<b>${CONTACT.tel}</b><span>${CONTACT.telNom}, en soirée de préférence</span></a></li>
      <li><a href="mailto:${CONTACT.email}">${ICO.email}<b>Écrire un e-mail</b><span>${CONTACT.email}</span></a></li>
      <li><div>${ICO.courrier}<b>Par courrier</b><span>Comité des Fêtes, ${CONTACT.adresse}, ${CONTACT.ville}</span></div></li>
      <li><a href="${CONTACT.facebook}" target="_blank" rel="noopener">${ICO.facebook}<b>Facebook</b><span>Les nouvelles du comité, au jour le jour</span></a></li>
    </ul>
  </div></section>
  <section class="bloc bloc--creme" aria-labelledby="t-form"><div class="wrap--etroit">
    <h2 class="titre-bloc espace-bas" id="t-form" tabindex="-1">Nous écrire</h2>
    <form class="formulaire" data-form="contact" novalidate>
      <div class="champ">
        <label for="ct-nom">Votre prénom et votre nom</label>
        <input id="ct-nom" name="nom" type="text" autocomplete="name" required aria-describedby="ct-nom-err">
        <p class="erreur" id="ct-nom-err" hidden>Indiquez votre nom pour que l’on sache qui vous répondre.</p>
      </div>
      <div class="champ">
        <label for="ct-joindre">Votre e-mail ou votre téléphone</label>
        <input id="ct-joindre" name="joindre" type="text" autocomplete="email" required aria-describedby="ct-joindre-err">
        <p class="erreur" id="ct-joindre-err" hidden>Laissez un e-mail ou un numéro de téléphone pour que l’on puisse vous répondre.</p>
      </div>
      <fieldset class="groupe">
        <legend class="legende">Vous nous écrivez pour…</legend>
        <div class="choix choix--2">${SUJETS.map(([v, l]) => `<label><input type="radio" name="sujet" value="${v}"${v === sujet ? ' checked' : ''}> ${l}</label>`).join('')}</div>
      </fieldset>
      <div class="champ">
        <label for="ct-message">Votre message</label>
        <textarea id="ct-message" name="message" required aria-describedby="ct-message-err"></textarea>
        <p class="erreur" id="ct-message-err" hidden>Écrivez quelques mots avant d’envoyer.</p>
      </div>
      <label class="case"><input type="checkbox" name="rgpd" required aria-describedby="ct-rgpd-err"> <span>J’accepte que le comité garde ces informations le temps de me répondre.</span></label>
      <p class="erreur" id="ct-rgpd-err" hidden>Cochez la case pour que nous puissions vous répondre.</p>
      <button class="btn" type="submit">${ICO.email} Envoyer le message</button>
      <p class="message-ok" role="status" hidden>${ICO.ok}<span>Message envoyé. Un membre du bureau vous répond dans les prochains jours.</span></p>
    </form>
  </div></section>
  <section class="bloc bloc--vert encre" id="benevole" aria-labelledby="t-benevole"><div class="wrap">
    <div class="flux espace-bas"><h2 class="titre-bloc" id="t-benevole">Devenir bénévole</h2><p class="chapo">Deux façons d’aider le comité, selon votre temps et vos envies.</p></div>
    <div class="deux-voies">
      <div class="voie"><h3>Participer</h3><p>Donner un coup de main le jour d’une fête : installation, buvette, ravitaillement, accueil, rangement. Même deux heures, ça compte.</p>
        <p><a class="btn btn--papier" href="#/contact?sujet=benevole&ancre=t-form">${ICO.benevole} Je propose mon aide</a></p></div>
      <div class="voie"><h3>Soutenir</h3><p>Adhérer, faire un don, prêter du matériel (barnum, remorque, tables) ou parler de nos fêtes autour de vous.</p>
        <div class="boutons"><a class="btn btn--papier" href="#/reserver/adhesion">J’adhère</a><a class="btn btn--contour-papier" href="#/reserver/don">${ICO.coeur} Je fais un don</a></div></div>
    </div>
  </div></section>
  <section class="bloc" aria-labelledby="t-partenaires"><div class="wrap">
    <div class="flux espace-bas"><h2 class="titre-bloc" id="t-partenaires">Nos partenaires</h2><p class="chapo">Merci aux commerces, producteurs et institutions qui soutiennent nos fêtes.</p></div>
    <ul class="partenaires">${PARTENAIRES.map(p => `<li class="partenaire">${p}</li>`).join('')}</ul>
    <p class="espace-haut"><a class="lien-ico" href="#/contact?sujet=partenaire&ancre=t-form">Devenir partenaire du comité</a></p>
  </div></section>
  <section class="bloc bloc--creme" aria-labelledby="t-suivre"><div class="wrap suivre">
    <div class="qr" role="img" aria-label="QR code vers le comité (lien à définir)">${QR_SVG}</div>
    <div class="flux">
      <h2 class="titre-bloc" id="t-suivre">Suivez-nous</h2>
      <p class="chapo">Scannez ce code avec l’appareil photo de votre téléphone pour retrouver le comité, ou touchez un bouton.</p>
      <div class="reseaux">
        <a class="btn" href="${CONTACT.facebook}" target="_blank" rel="noopener">${ICO.facebook} Facebook</a>
        <a class="btn" href="${CONTACT.instagram}" target="_blank" rel="noopener">${ICO.instagram} Instagram</a>
      </div>
    </div>
  </div></section>`;
}

/* ---------- Espace bénévoles ---------- */
function bandeCoulisses() {
  const m = SESSION && SESSION.membre && membre(SESSION.membre);
  return `<div class="coulisses-bande"><div class="wrap">
    <p>${ICO.cadenas} Espace bénévoles</p>
    ${m ? `<p>${m.prenom}, ${m.role === 'bureau' ? m.fonction.toLowerCase() : 'bénévole'} <button class="lien-ico" type="button" data-action="deconnexion">Ce n’est pas moi</button></p>` : ''}
  </div></div>`;
}

function pageCode() {
  return `${bandeCoulisses()}
  <section class="bloc"><div class="wrap entree">
    <div class="cw-papier" style="width:110px">${illu('cadenas')}</div>
    <h1 class="titre-page" id="titre-page" tabindex="-1">Espace bénévoles</h1>
    <p class="chapo">L’organisation des fêtes, réservée au bureau et aux bénévoles du comité. Entrez le code que le bureau vous a donné.</p>
    <form class="formulaire" data-form="code" novalidate>
      <div class="champ code-champ">
        <label for="code">Code d’accès</label>
        <input id="code" name="code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" required aria-describedby="code-err">
        <p class="erreur" id="code-err" hidden>Ce code ne fonctionne pas. Vérifiez-le, ou demandez-le à ${CONTACT.telNom}, au ${CONTACT.tel}.</p>
      </div>
      <button class="btn btn--large" type="submit">Entrer</button>
    </form>
    <p>Code oublié ? Appelez ${CONTACT.telNom}, au <a href="${CONTACT.telHref}">${CONTACT.tel}</a>.</p>
    <p class="indice"><b>Pour tester la maquette :</b> FETE27 (bénévoles) ou BUREAU27 (bureau).</p>
  </div></section>`;
}

function pageQui() {
  if (!SESSION || !SESSION.role) return pageCode();
  const liste = MEMBRES.filter(m => m.role === SESSION.role);
  return `${bandeCoulisses()}
  <section class="bloc"><div class="wrap">
    <h1 class="titre-page" id="titre-page" tabindex="-1">Qui êtes-vous ?</h1>
    <p class="chapo espace-haut-s">Touchez votre prénom. Ce téléphone s’en souviendra la prochaine fois.</p>
    <ul class="noms espace-haut">${liste.map(m => `<li><button class="nom-btn" type="button" data-action="choisir" data-id="${m.id}"><span class="initiale" aria-hidden="true">${m.prenom[0]}</span>${m.prenom}</button></li>`).join('')}</ul>
    <label class="case espace-haut"><input type="checkbox" id="souvenir" checked> <span>Se souvenir de moi sur cet appareil</span></label>
    <p class="espace-haut-s">Votre prénom n’apparaît pas ? <a href="#/contact?sujet=benevole&ancre=t-form">Signalez-le au bureau</a>.</p>
  </div></section>`;
}

function toutesEtapes() {
  return Object.entries(ORGA).flatMap(([eid, liste]) => liste.map(s => ({ ...s, evt: evt(eid), ref: s })));
}
const passee = s => s.date && joursAvant(s.date) < 0;
const peutSinscrire = (s, m) => s.acces === 'tous' || (s.acces === 'bureau' && m.role === 'bureau');
const parDate = (a, b) => (a.date || '9999').localeCompare(b.date || '9999');

function pastillesPlaces(s) {
  return `<span class="places" aria-hidden="true">${Array.from({ length: s.places }, (_, k) => `<span class="place${k < s.inscrits.length ? ' place--prise' : ''}"></span>`).join('')}</span>`;
}

function mission(s, moi, mienne) {
  const x = s.date ? d(s.date) : null;
  const libres = s.places - s.inscrits.length;
  return `<li class="mission${mienne ? ' mission--moi' : ''}">
    <p class="mission__date" aria-hidden="true">${x ? `<b>${jourHtml(x)}</b><span>${MOIS_COURT[x.getMonth()]}</span>` : '<span>à fixer</span>'}</p>
    <p class="mission__titre">${s.titre}</p>
    <p class="mission__meta">${s.evt.titre}${s.date ? `, ${dateLongue(s.date)}` : ''}${s.heure ? `, ${s.heure}` : ''}</p>
    <div class="mission__actions">
      ${mienne
        ? `<button class="lien-ico" type="button" data-action="agenda-etape" data-id="${s.id}">${ICO.agenda} Ajouter à mon agenda</button>
           <button class="lien-ico" type="button" data-action="desinscrire" data-id="${s.id}">Me désinscrire<span class="sr-only"> : ${s.titre}</span></button>`
        : `${pastillesPlaces(s)}<span>${pluriel(libres, 'place libre', 'places libres')}</span>
           <button class="btn btn--petit" type="button" data-action="inscrire" data-id="${s.id}">Je m’inscris<span class="sr-only"> : ${s.titre}, ${s.evt.titre}</span></button>`}
    </div>
  </li>`;
}

function compte(eid) {
  const l = (ORGA[eid] || []).filter(s => s.acces !== 'info');
  const total = l.reduce((t, s) => t + s.places, 0);
  const pris = l.reduce((t, s) => t + Math.min(s.inscrits.length, s.places), 0);
  return { total, pris, pct: total ? Math.round(100 * pris / total) : 0 };
}

function pageTableau() {
  if (!SESSION || !SESSION.membre) return pageCode();
  const moi = membre(SESSION.membre);
  const bureau = moi.role === 'bureau';
  const toutes = toutesEtapes();
  const miennes = toutes.filter(s => s.inscrits && s.inscrits.includes(moi.id) && !passee(s)).sort(parDate);
  const manque = toutes.filter(s => s.acces !== 'info' && peutSinscrire(s, moi) && !s.inscrits.includes(moi.id) && s.inscrits.length < s.places && !passee(s)).sort(parDate).slice(0, 4);
  return `${bandeCoulisses()}
  <section class="bloc bloc--serre"><div class="wrap">
    <div class="salut"><h1 class="titre-page" id="titre-page" tabindex="-1">Bonjour ${moi.prenom}</h1><span class="pastille${bureau ? '' : ' pastille--terre'}">${bureau ? moi.fonction : 'Bénévole'}</span></div>
    <p class="chapo espace-haut-s">Merci de faire vivre les fêtes ! Voici vos missions, et les postes où il manque encore du monde.</p>
  </div></section>
  <section class="bloc bloc--serre sans-haut"><div class="wrap cartes-tdb">
    <section aria-labelledby="t-missions">
      <h2 class="titre-bloc espace-bas-s" id="t-missions">Vos missions</h2>
      ${miennes.length ? `<ul class="missions">${miennes.map(s => mission(s, moi, true)).join('')}</ul>` : '<p class="boite">Aucune mission pour l’instant. Regardez juste à côté où il manque du monde.</p>'}
      <p class="espace-haut-s"><button class="lien-ico" type="button" data-action="imprimer">${ICO.imprimer} Imprimer mon planning</button></p>
    </section>
    <section aria-labelledby="t-manque">
      <h2 class="titre-bloc espace-bas-s" id="t-manque">Il manque du monde</h2>
      ${manque.length ? `<ul class="missions">${manque.map(s => mission(s, moi, false)).join('')}</ul>` : '<p class="boite">Tous les postes sont pourvus. Bravo !</p>'}
    </section>
  </div></section>
  <section class="bloc bloc--creme" aria-labelledby="t-manifs"><div class="wrap">
    <div class="entete-bloc"><h2 class="titre-bloc" id="t-manifs">Les manifestations</h2>
      ${bureau ? `<a class="btn" href="#/benevoles/nouvelle">${ICO.plus} Nouvelle manifestation</a>` : ''}</div>
    <ul class="manifs">${EVENEMENTS.map(e => {
      if (!ORGA[e.id]) {
        return `<li class="manif-ligne manif-ligne--vide"><span class="manif-ligne__haut"><span class="manif-ligne__titre">${e.titre}</span><span>${cap(dateLongue(e.date))}</span></span><span>Le planning n’est pas encore préparé.</span></li>`;
      }
      const c = compte(e.id);
      return `<li><a class="manif-ligne" href="#/benevoles/manifestation/${e.id}">
        <span class="manif-ligne__haut"><span class="manif-ligne__titre">${e.titre}</span><span>${cap(dateLongue(e.date))}</span></span>
        <span class="jauge" aria-hidden="true"><span style="width:${c.pct}%"></span></span>
        <span>${c.pris} postes pourvus sur ${c.total}</span>
      </a></li>`;
    }).join('')}</ul>
  </div></section>`;
}

const ACCES = {
  info: () => `<span class="pastille pastille--contour">${ICO.reunion} Réunion</span>`,
  bureau: () => `<span class="pastille pastille--contour">${ICO.cadenas} Bureau</span>`,
  tous: () => `<span class="pastille pastille--contour">${ICO.groupe} Bureau et bénévoles</span>`,
};

let FILTRE_ORGA = 'tout';
function etape(s, moi) {
  const x = s.date ? d(s.date) : null;
  const finie = passee(s);
  const libres = (s.places || 0) - (s.inscrits || []).length;
  const inscrit = (s.inscrits || []).includes(moi.id);
  let action;
  if (s.acces === 'info') action = '';
  else if (finie) action = `<span class="verrou">${ICO.ok} Terminé</span>`;
  else if (!peutSinscrire(s, moi)) action = `<span class="verrou">${ICO.cadenas} Réservé au bureau</span>`;
  else if (inscrit) action = `<button class="btn btn--contour" type="button" data-action="desinscrire" data-id="${s.id}">Me désinscrire<span class="sr-only"> : ${s.titre}</span></button>`;
  else if (libres <= 0) action = `<span class="verrou">${ICO.ok} Complet</span>`;
  else action = `<button class="btn" type="button" data-action="inscrire" data-id="${s.id}">Je m’inscris<span class="sr-only"> : ${s.titre}</span></button>`;
  const manque = s.acces !== 'info' && !finie && libres > 0;
  return `<li class="etape${finie ? ' etape--passee' : ''}${s.acces === 'info' ? ' etape--info' : ''}" data-manque="${manque}" data-moi="${inscrit}">
    <p class="etape__date">${x ? `<b aria-hidden="true">${jourHtml(x)}</b><span aria-hidden="true">${MOIS_COURT[x.getMonth()]}</span><span class="sr-only">${dateLongue(s.date)}</span>` : '<i>Date à fixer</i>'}</p>
    <h3 class="etape__titre">${s.titre}</h3>
    <p class="etape__meta">${ACCES[s.acces]()}${s.heure ? `<span>${s.heure}</span>` : ''}${s.note ? `<span>${s.note}</span>` : ''}</p>
    ${s.acces !== 'info' ? `<div class="etape__meta">${pastillesPlaces(s)}<span>${s.inscrits.length} sur ${s.places}</span>
      <span class="etape__inscrits">${s.inscrits.map(id => `<span class="nom-puce${id === moi.id ? ' nom-puce--moi' : ''}" data-nom="${id}">${id === moi.id ? 'Vous' : membre(id).prenom}</span>`).join('')}</span></div>` : ''}
    <div class="etape__action">${action}</div>
  </li>`;
}

function pageManif(id) {
  if (!SESSION || !SESSION.membre) return pageCode();
  const moi = membre(SESSION.membre);
  const e = evt(id) || EVENEMENTS[0];
  const liste = (ORGA[e.id] || []).slice().sort(parDate);
  const veille = new Date(d(e.date).getTime() - 86400000);
  const isoVeille = `${veille.getFullYear()}-${String(veille.getMonth() + 1).padStart(2, '0')}-${String(veille.getDate()).padStart(2, '0')}`;
  const phases = [
    { titre: 'Avant la fête', l: liste.filter(s => !s.date || s.date < isoVeille) },
    { titre: 'La veille', l: liste.filter(s => s.date === isoVeille) },
    { titre: 'Le jour J', l: liste.filter(s => s.date === e.date) },
    { titre: 'Le lendemain', l: liste.filter(s => s.date && s.date > e.date) },
  ].filter(p => p.l.length);
  const c = compte(e.id);
  return `${bandeCoulisses()}
  <div class="wrap"><a class="lien-retour" href="#/benevoles">${ICO.retour} Tableau de bord</a></div>
  <header class="entete-page"><div class="wrap manif-entete">
    <h1 class="titre-page" id="titre-page" tabindex="-1">${e.titre}</h1>
    <p class="chapo">${cap(dateLongue(e.date))}, ${e.lieu.toLowerCase().startsWith('départ') ? e.lieu.charAt(0).toLowerCase() + e.lieu.slice(1) : e.lieu}.</p>
    <div class="flux"><span class="jauge" aria-hidden="true"><span style="width:${c.pct}%"></span></span><p><b>${c.pris} postes pourvus sur ${c.total}.</b> Les réunions n’ont pas besoin d’inscription.</p></div>
    <p class="legende-acces"><span>${ICO.cadenas} Réservé au bureau</span><span>${ICO.groupe} Bureau et bénévoles</span><span>${ICO.reunion} Réunion, sans inscription</span></p>
  </div></header>
  <section class="bloc bloc--serre"><div class="wrap">
    <div class="filtres" role="group" aria-label="Afficher les étapes">
      ${[['tout', 'Toutes les étapes'], ['manque', 'Il manque du monde'], ['moi', 'Mes inscriptions']].map(([v, l]) => `<button class="filtre" type="button" aria-pressed="${FILTRE_ORGA === v}" data-action="filtre" data-filtre="${v}">${l}</button>`).join('')}
    </div>
    <div class="liste-etapes" data-filtre="${FILTRE_ORGA}">
    ${phases.map(p => `<section class="phase"><h2 class="phase__titre">${p.titre}</h2><ol class="etapes">${p.l.map(s => etape(s, moi)).join('')}</ol></section>`).join('')}
    </div>
    ${moi.role === 'bureau' ? `<div class="boutons espace-haut-l"><button class="btn btn--contour" type="button" data-action="ajouter-etape">${ICO.plus} Ajouter une étape</button><button class="btn btn--contour" type="button" data-action="imprimer">${ICO.imprimer} Imprimer la feuille de route</button></div>` : `<p class="espace-haut-l"><button class="lien-ico" type="button" data-action="imprimer">${ICO.imprimer} Imprimer la feuille de route</button></p>`}
  </div></section>`;
}

function isoPlus(iso, n) {
  const x = d(iso); x.setDate(x.getDate() + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
function lignesEtapes(modele, dateIso) {
  return MODELES[modele].etapes.map(([nom, j, acces, places], k) => ligneEtape(k, nom, dateIso ? isoPlus(dateIso, j) : '', j, acces, places)).join('');
}
function ligneEtape(k, nom = '', date = '', j = null, acces = 'tous', places = 2) {
  const rel = j === null ? '' : j === 0 ? 'Jour J' : j < 0 ? `J${j}` : `J+${j}`;
  return `<div class="ligne-etape" data-j="${j === null ? '' : j}">
    <div class="champ le-nom"><label for="le-nom-${k}">Étape ${rel ? `<span class="ligne-etape__rel">(${rel})</span>` : ''}</label><input id="le-nom-${k}" type="text" value="${nom}"></div>
    <div class="champ le-date"><label for="le-date-${k}">Date</label><input id="le-date-${k}" type="date" value="${date}"></div>
    <div class="champ le-qui"><label for="le-acces-${k}">Qui peut s’inscrire</label><select id="le-acces-${k}">
      <option value="info"${acces === 'info' ? ' selected' : ''}>Personne : c’est une réunion</option>
      <option value="bureau"${acces === 'bureau' ? ' selected' : ''}>Le bureau</option>
      <option value="tous"${acces === 'tous' ? ' selected' : ''}>Le bureau et les bénévoles</option></select></div>
    <div class="champ le-places"><label for="le-places-${k}">Places</label><input id="le-places-${k}" type="number" min="0" max="30" value="${places}" inputmode="numeric"></div>
    <button class="btn-icone le-suppr" type="button" data-action="suppr-ligne">${ICO.corbeille}<span class="sr-only">Supprimer l’étape ${nom}</span></button>
  </div>`;
}

function pageNouvelle() {
  if (!SESSION || !SESSION.membre) return pageCode();
  const moi = membre(SESSION.membre);
  if (moi.role !== 'bureau') {
    return `${bandeCoulisses()}<section class="bloc"><div class="wrap--etroit flux"><h1 class="titre-page" id="titre-page" tabindex="-1">Réservé au bureau</h1><p class="chapo">Seuls les membres du bureau peuvent créer une manifestation.</p><p><a class="btn" href="#/benevoles">Retour au tableau de bord</a></p></div></section>`;
  }
  return `${bandeCoulisses()}
  <div class="wrap"><a class="lien-retour" href="#/benevoles">${ICO.retour} Tableau de bord</a></div>
  <header class="entete-page"><div class="wrap">
    <h1 class="titre-page" id="titre-page" tabindex="-1">Nouvelle manifestation</h1>
    <p class="chapo">Partez d’un modèle : toutes les étapes se placent toutes seules par rapport à la date de la fête. Vous pourrez tout modifier ensuite.</p>
  </div></header>
  <section class="bloc"><div class="wrap">
    <form class="formulaire" data-form="nouvelle" novalidate>
      <fieldset class="groupe"><legend class="legende h-moyen">1. Partir d’un modèle</legend>
        <div class="modeles">${Object.entries(MODELES).map(([k, m]) => `<label><input type="radio" name="modele" value="${k}"${k === 'belote' ? ' checked' : ''}><b>${m.nom}</b><span>${m.desc}</span></label>`).join('')}</div>
      </fieldset>
      <fieldset class="groupe"><legend class="legende h-moyen">2. La manifestation</legend>
        <div class="grille-champs">
          <div class="champ"><label for="nm-nom">Nom</label><input id="nm-nom" type="text" value="Concours de belote"></div>
          <div class="champ"><label for="nm-date">Date de la fête</label><input id="nm-date" type="date" value="2028-01-22"></div>
          <div class="champ"><label for="nm-lieu">Lieu</label><input id="nm-lieu" type="text" value="Salle des fêtes"></div>
        </div>
      </fieldset>
      <fieldset class="groupe"><legend class="legende h-moyen">3. Les étapes</legend>
        <p class="aide">Pour chaque étape : la date, qui peut s’inscrire, et combien de personnes il faut.</p>
        <div class="editeur" id="editeur">${lignesEtapes('belote', '2028-01-22')}</div>
        <p><button class="btn btn--contour" type="button" data-action="ajouter-ligne">${ICO.plus} Ajouter une étape</button></p>
      </fieldset>
      <div class="boutons">
        <button class="btn" type="submit">${ICO.ok} Enregistrer et ouvrir les inscriptions</button>
        <button class="btn btn--contour" type="button" data-action="brouillon">Enregistrer en brouillon</button>
      </div>
    </form>
  </div></section>`;
}
