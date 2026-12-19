/* =====================================================================
   Application : navigation, affichage des pages, menu, messages,
   agenda (.ics), partage, visionneuse, formulaires et interactions.
   ===================================================================== */

/* ---------- Mouvement ---------- */
// Les animations suivent le réglage « réduire les animations » de l'appareil
function animationsPermises() {
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* ---------- Effets en relief (src/effets/) ----------
   Trois pages seulement, et jamais si l'on a demandé moins d'animations ou sans WebGL : la page reste alors
   exactement la même, sans effet. Le script de l'effet n'est chargé qu'à la première page qui en a besoin.
   - accueil : la photo prend la lumière de l'heure (ciel.js, WebGL seul, léger) ;
   - page introuvable : le lampion qui s'éteint ; remerciement : les confettis (fete.js, avec three.js). */
let WEBGL = null;
function webglPossible() {
  if (WEBGL === null) {
    try { const c = document.createElement('canvas'); WEBGL = !!(window.WebGLRenderingContext && c.getContext('webgl')); } catch (e) { WEBGL = false; }
  }
  return WEBGL;
}
const EFFETS_CHARGES = {};
function chargerEffets(nom) {
  if (!EFFETS_CHARGES[nom]) {
    EFFETS_CHARGES[nom] = new Promise((ok, ko) => {
      const pret = () => window.EffetsSoulaines && window.EffetsSoulaines[nom];
      if (pret()) { ok(pret()); return; }   // maquettes : déjà dans la page
      if (!EFFETS[nom]) { ko(); return; }
      const s = document.createElement('script');
      s.src = EFFETS[nom]; s.async = true;
      s.onload = () => (pret() ? ok(pret()) : ko());
      s.onerror = () => { delete EFFETS_CHARGES[nom]; ko(); };
      document.head.appendChild(s);
    });
  }
  return EFFETS_CHARGES[nom];
}
// Diagnostic, seulement avec ?effets=diag dans l'adresse : un encadré dit pourquoi un effet ne s'affiche pas
// (animations réduites, WebGL absent, script bloqué, erreur…), pour le vérifier sur un vrai téléphone
const DIAG_EFFETS = /[?&]effets=diag\b/.test(location.search);
function diag(ligne) {
  if (!DIAG_EFFETS) return;
  let b = document.getElementById('diag-effets');
  if (!b) {
    b = document.createElement('pre');
    b.id = 'diag-effets';
    b.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99;max-height:45vh;overflow:auto;margin:0;padding:10px;border-radius:10px;background:rgba(0,0,0,.85);color:#bfe;font:12px/1.4 ui-monospace,monospace;white-space:pre-wrap';
    document.body.appendChild(b);
  }
  b.textContent += ligne + '\n';
}
if (DIAG_EFFETS) {
  window.addEventListener('error', ev => diag(`erreur : ${ev.message} (${String(ev.filename || '').split('/').pop()}:${ev.lineno})`));
  const erreurConsole = console.error.bind(console);   // three.js signale ainsi un shader refusé par le téléphone
  console.error = (...x) => { diag('console : ' + x.map(String).join(' ').slice(0, 400)); erreurConsole(...x); };
  window.addEventListener('unhandledrejection', ev => diag(`erreur : ${ev.reason && ev.reason.message || ev.reason}`));
}
const essayer = (nom, f) => chargerEffets(nom)
  .then(e => { diag(`${nom} : chargé`); f(e); diag(`${nom} : démarré`); })
  .catch(err => diag(`${nom} : échec ${err ? (err.message || err) : '(script non chargé)'}`));
function effetsDePage(main, { arrivee }) {
  if (DIAG_EFFETS) {
    let gl2 = false;
    try { gl2 = !!document.createElement('canvas').getContext('webgl2'); } catch (e) { /* rien */ }
    diag(`${navigator.userAgent}\nanimations permises : ${animationsPermises()} · webgl : ${webglPossible()} · webgl2 : ${gl2}`);
  }
  if (!animationsPermises() || !webglPossible()) return;
  const photo = $('.accueil-hero .bandeau__photo', main);
  if (photo) essayer('ciel', e => e.demarrer(photo));
  const lampion = $('.lampion-404', main);
  if (lampion) essayer('fete', e => e.lampion(lampion));
  // Les confettis, une fois à l'arrivée sur la page (pas quand elle se met à jour)
  const fete = $('[data-confettis]', main);
  if (fete && arrivee) essayer('fete', e => e.confettis());
}

/* ---------- En-tête, menu et pied de page ----------
   Pages reçues du serveur : l'en-tête et le pied y sont déjà. Le menu des téléphones est toujours écrit ici :
   la navigation n'apparaît qu'une fois dans le code de la page reçue. */
function coquille() {
  if (!$('#entete').childElementCount) $('#entete').innerHTML = finaliser(enteteHtml());
  if (!$('#menu').childElementCount) $('#menu').innerHTML = finaliser(menuHtml());
  if (!$('#pied').childElementCount) $('#pied').innerHTML = finaliser(piedHtml());
}

/* Page écrite par le serveur : les données qui ont servi à l'écrire sont dans la page (fêtes, albums, photos…).
   Le premier affichage les reprend, il est donc identique à la page reçue ; elles sont ensuite relues
   auprès du back-end en arrière-plan, comme sur toute page, et la page se met à jour si elles ont changé. */
function hydrater() {
  const el = document.getElementById('donnees-page');
  if (!el || !API_ACTIVE) return;
  try { appliquerDonnees(JSON.parse(el.textContent)); } catch (e) { /* données illisibles : le script les redemande au back-end */ }
}

/* ---------- Navigation ----------
   La page affichée est gardée en mémoire : l'adresse la reflète, mais l'affichage n'en dépend pas,
   car certains aperçus intégrés refusent de modifier l'adresse de la page.
   Site : adresses propres (/agenda). Maquettes : #/agenda. */
const routeDeLAdresse = () => (URLS_CHEMIN ? `#${location.pathname}${location.search}` : location.hash);
let ROUTE = routeDeLAdresse();
let SECTION = 'accueil';
let COMPTEUR_RENDU = 0;

function lireRoute() {
  const h = ROUTE.replace(/^#\/?/, '');
  const [chemin, q] = h.split('?');
  return { chemin: (chemin || '').replace(/\/$/, ''), params: new URLSearchParams(q || '') };
}

function inscrireAdresse(h, remplacer) {
  try {
    if (URLS_CHEMIN) history[remplacer ? 'replaceState' : 'pushState']({ y: 0 }, '', h.slice(1) || '/');
    else if (remplacer) history.replaceState(null, '', `${location.href.split('#')[0]}${h}`);
    else location.hash = h;
  } catch (e) { /* aperçu intégré : l'adresse reste telle quelle */ }
}
const remplacerAdresse = h => inscrireAdresse(h, true);

function aller(h, forcer = false) {
  if (h === ROUTE && !forcer) return;
  if (URLS_CHEMIN) { try { history.replaceState({ y: window.scrollY }, '', location.href); } catch (e) { /* aperçu intégré */ } }
  ROUTE = h;
  inscrireAdresse(h, false);
  rendre();
}

/* ---------- Apparition en douceur au défilement ---------- */
const APPARITIONS = '.vedette, .une, .evts > li, .coupdemain, .albums > li, .lettre, .saison, .ticket-cont, .affiche, .infos > div, .deroule, .cote, .valeur, .portrait, .deux-col > *, .joindre > li, .voie, .partenaire, .prochaine, .cartes-tdb > section, .manifs--grille > li, .missions, .faites, .orga__panneau, .entree, .noms > li, .modeles, .editeur';
const PRERENDU = document.documentElement.dataset.pre === '1';
let obsApparitions = null;
function animerApparitions(racine) {
  if (obsApparitions) { obsApparitions.disconnect(); obsApparitions = null; }
  if (!animationsPermises() || !('IntersectionObserver' in window)) return;
  obsApparitions = new IntersectionObserver(entrees => entrees.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('vu'); obsApparitions.unobserve(e.target); }
  }), { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
  $$(APPARITIONS, racine).forEach(el => {
    el.style.setProperty('--rang', String(Math.min(Array.prototype.indexOf.call(el.parentElement.children, el), 6)));
    el.classList.add('apparition');
    obsApparitions.observe(el);
  });
}

// Sur téléphone, la barre d'onglets est fixée en bas : la page garde une marge de sa hauteur réelle
const obsOnglets = 'ResizeObserver' in window
  ? new ResizeObserver(([e]) => document.body.style.setProperty('--onglets-h', `${Math.ceil(e.target.getBoundingClientRect().height)}px`))
  : null;

/* ---------- Titre, description et indexation (site) ----------
   Comme la page écrite par le serveur (serveur/site.js) : lien canonique seulement sur une page indexable,
   jamais d'indexation sur une page privée ou introuvable, ni sur un aperçu (publication hors production). */
const APERCU = document.documentElement.dataset.apercu === '1';
function majMeta(chemin, m) {
  if (!URLS_CHEMIN) return;
  const balise = (selecteur, creer) => {
    let e = document.head.querySelector(selecteur);
    if (!e) { e = creer(); document.head.appendChild(e); }
    return e;
  };
  balise('meta[name="description"]', () => Object.assign(document.createElement('meta'), { name: 'description' })).content = m.description;
  const indexable = !m.privee && !APERCU;
  const canonique = document.head.querySelector('link[rel="canonical"]');
  if (indexable && SITE_URL) balise('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' })).href = `${SITE_URL}${chemin ? `/${chemin}` : '/'}`;
  else if (canonique) canonique.remove();
  const robots = document.head.querySelector('meta[name="robots"]');
  if (!indexable) balise('meta[name="robots"]', () => Object.assign(document.createElement('meta'), { name: 'robots' })).content = 'noindex';
  else if (robots) robots.remove();
}

/* ---------- Affichage d'une page ---------- */
function besoinPreparation(chemin) {
  if (!API_ACTIVE) return false;
  if (!SESSION_LUE || !EVENEMENTS_LUS) return true;
  if (SESSION && SESSION.membre && !ETAT_LE) return true;
  return chemin === 'benevoles/gestion' && !!SESSION && SESSION.role === 'bureau' && !BOITE;
}
// Pages publiques : une fête créée depuis la dernière publication n'existe pas encore dans le script ; on la cherche avant de dire « introuvable »
function besoinEvenements(chemin) {
  if (!API_ACTIVE || EVENEMENTS_LUS) return false;
  const m = chemin.match(/^(?:evenement|reserver|merci)\/([\w-]+)$/);
  return !!m && !evt(m[1]) && !SOUTIENS[m[1]];
}

function rendre({ premier = false, garderScroll = false, y: yCible = null } = {}) {
  const { params } = lireRoute();
  let { chemin } = lireRoute();
  if (chemin === 'reinitialiser' && !API_ACTIVE) { reinitialiser(); return; }
  // Site en ligne : l'ancienne adresse de l'agenda mène à l'agenda de l'espace réservé
  if (AGENDA_RESERVE && chemin === 'agenda') {
    chemin = 'benevoles/agenda';
    ROUTE = '#/benevoles/agenda';
    remplacerAdresse(ROUTE);
  }
  let r = trouverRoute(chemin);
  // Maquette de l'espace bénévoles : seules ses pages existent
  if (ESPACE && (!r || r[1] !== 'benevoles')) {
    chemin = 'benevoles';
    ROUTE = '#/benevoles';
    remplacerAdresse('#/benevoles');
    r = trouverRoute(chemin);
  }
  if (API_ACTIVE && chemin !== 'benevoles/gestion') BOITE = null;   // l'alerte de plafond (ALERTES_BOITE) se garde pour le tableau de bord
  const mien = ++COMPTEUR_RENDU;
  if (besoinEvenements(chemin)) {
    $('#contenu').innerHTML = finaliser(pageChargement());
    return chargerEvenements().then(() => { if (mien === COMPTEUR_RENDU) rendre({ premier, garderScroll, y: yCible }); });
  }
  // Pages publiques : les fêtes en vigueur sont relues en arrière-plan, et la page se met à jour si elles ont changé
  if (API_ACTIVE && !EVENEMENTS_LUS && !(r && r[1] === 'benevoles')) chargerEvenements().then(change => { if (change && mien === COMPTEUR_RENDU) rendre({ garderScroll: true }); });
  // Retour en images (et l'accueil, pour les couvertures) : les photos publiées par le bureau
  if (API_ACTIVE && !PHOTOS_LUES && /^(|retour-en-images|album\/[\w-]+)$/.test(chemin)) chargerPhotos().then(change => { if (change && mien === COMPTEUR_RENDU) rendre({ garderScroll: true }); });
  // Site : une page de l'espace demandée sans être connecté — on y revient après la connexion
  if (API_ACTIVE && r && r[1] === 'benevoles' && SESSION_LUE && !(SESSION && SESSION.membre) && chemin !== 'benevoles/qui' && !chemin.startsWith('benevoles/bureau')) RETOUR_CONNEXION = chemin === 'benevoles' ? null : chemin;
  // Site : la session et les données de l'espace bénévoles sont lues avant d'afficher la page
  if (r && r[1] === 'benevoles' && besoinPreparation(chemin)) {
    $('#contenu').innerHTML = finaliser(pageChargement());
    document.body.classList.remove('avec-barre', 'avec-onglets');
    return preparerEspace(chemin).catch(() => {}).then(() => { if (mien === COMPTEUR_RENDU) rendre({ premier, garderScroll, y: yCible }); });
  }
  const y = window.scrollY;
  const page = pageDe(chemin, params);
  SECTION = page.section;
  const main = $('#contenu');
  main.innerHTML = finaliser(page.html);
  document.body.classList.toggle('avec-barre', !!$('.barre-resa', main));
  document.body.classList.toggle('avec-onglets', !!$('.onglets-espace', main));
  document.body.classList.toggle('dans-espace', SECTION === 'benevoles');   // l'espace bénévoles garde ses titres d'application
  if (!premier && !garderScroll && animationsPermises()) {
    // La bande de l'espace bénévoles (et ses onglets) reste immobile d'une page à l'autre
    Array.from(main.children).filter(x => !x.classList.contains('coulisses-bande') && x.animate).forEach(x => {
      x.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    });
  }
  if (obsOnglets) { obsOnglets.disconnect(); const og = $('.onglets-espace', main); if (og) obsOnglets.observe(og); }
  if (!garderScroll && !(premier && PRERENDU)) animerApparitions(main);
  // Planning : les cases d'avancement se remplissent à l'arrivée sur la page (pas à chaque mise à jour)
  if (!garderScroll && animationsPermises()) { const av = $('.avance', main); if (av) av.classList.add('avance--intro'); }
  const active = $('.orga__liste [aria-current="page"]');
  if (active) { const l = active.closest('ul'); l.scrollLeft = active.parentElement.offsetLeft - l.offsetLeft - 4; }

  const m = metaDe(chemin);
  let t = m.titre;
  if (chemin.startsWith('benevoles') && page.titre) t = page.titre;
  document.title = ESPACE ? (t === 'Espace bénévoles' ? `Espace bénévoles – ${NOM_SITE}` : `${t} – Espace bénévoles`) : titreComplet(t, t === m.titre && m.titreExact);
  majMeta(chemin, m);

  $$('[data-nav]').forEach(a => {
    if (a.dataset.nav === page.section) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  fermerMenu(false);
  goutteNav();
  surveillerBarre();

  const ancre = params.get('ancre');
  if (yCible !== null) {
    window.scrollTo(0, yCible);
  } else if (garderScroll) {
    window.scrollTo(0, y);
  } else if (ancre && document.getElementById(ancre)) {
    const cible = document.getElementById(ancre);
    cible.scrollIntoView();
    if (!premier) cible.focus({ preventScroll: true });
  } else if (!premier) {
    window.scrollTo(0, 0);
    const h1 = $('h1', main);
    if (h1) h1.focus({ preventScroll: true });
  }
  if (r && r[1] === 'benevoles') { rafraichirEspace(); if (chemin === 'benevoles') verifierBoite(); }
  effetsDePage(main, { arrivee: !garderScroll });
}

/* ---------- Barre « Je réserve » : visible quand le bouton de l'affiche sort de l'écran ---------- */
let observateur = null;
function surveillerBarre() {
  if (observateur) { observateur.disconnect(); observateur = null; }
  const barre = $('.barre-resa');
  const ligne = $('.affiche .resa-ligne');
  if (!barre || !ligne || !('IntersectionObserver' in window)) return;
  observateur = new IntersectionObserver(([e]) => {
    barre.classList.toggle('visible', !e.isIntersecting && e.boundingClientRect.top < 0);
  });
  observateur.observe(ligne);
}

/* ---------- Goutte de la navigation (ordinateur) ----------
   Trois formes vertes (tête, queue, pont) se fondent grâce au filtre « goo » : au changement de page la tête
   file avec un rebond, la queue la suit plus lentement et le pont les relie, d'où l'effet de goutte qui s'étire
   puis se détache. Au survol, la goutte se penche vers l'onglet visé. Styles : « la goutte » dans styles.css. */
let GOUTTE = null;
function goutteNav() {
  const nav = $('.nav-site');
  if (!nav || !window.matchMedia('(min-width: 1024px)').matches) return;
  if (!GOUTTE || !nav.contains(GOUTTE.couche)) {
    if (!document.getElementById('goutte-filtre')) {
      document.body.insertAdjacentHTML('beforeend', '<svg class="goutte-filtre" aria-hidden="true" focusable="false"><filter id="goutte-filtre" x="-20%" y="-80%" width="140%" height="260%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="7"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -11"/></filter></svg>');
    }
    const couche = document.createElement('div');
    couche.className = 'goutte goutte--cachee goutte--sans-glisse';
    couche.setAttribute('aria-hidden', 'true');
    couche.innerHTML = '<span class="goutte__queue"></span><span class="goutte__pont"></span><span class="goutte__tete"></span>';
    nav.prepend(couche);
    nav.classList.add('nav-site--goutte');
    GOUTTE = { couche, tete: couche.children[2], queue: couche.children[0], pont: couche.children[1], x: null, l: 0 };
    nav.addEventListener('mouseover', e => {
      const a = e.target.closest('a'); const act = $('a[aria-current="page"]', nav);
      if (!a || !act || !GOUTTE.couche.isConnected) return;
      if (a === act) { GOUTTE.tete.style.translate = ''; GOUTTE.queue.style.translate = ''; return; }
      const d = (a.offsetLeft + a.offsetWidth / 2) - (act.offsetLeft + act.offsetWidth / 2);
      const t = Math.max(-18, Math.min(18, d * .16)) + 'px 0';
      GOUTTE.tete.style.translate = t; GOUTTE.queue.style.translate = t;
    });
    nav.addEventListener('mouseleave', () => { GOUTTE.tete.style.translate = ''; GOUTTE.queue.style.translate = ''; });
    window.addEventListener('resize', () => goutteNav());
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (GOUTTE) GOUTTE.x = null; goutteNav(); });
  }
  const g = GOUTTE, actif = $('a[aria-current="page"]', nav);
  if (!actif) { g.couche.classList.add('goutte--cachee'); g.x = null; return; }
  const x = actif.offsetLeft, l = actif.offsetWidth, h = actif.offsetHeight, y = actif.offsetTop;
  const pose = (el, gauche, large) => { el.style.left = gauche + 'px'; el.style.width = large + 'px'; el.style.top = y + 'px'; el.style.height = h + 'px'; };
  const instantane = g.x === null || !animationsPermises();
  if (instantane) {
    g.couche.classList.add('goutte--sans-glisse');
    pose(g.tete, x, l); pose(g.queue, x, l); pose(g.pont, x, l);
    g.couche.classList.remove('goutte--cachee');
    void g.couche.offsetWidth;
    requestAnimationFrame(() => g.couche.classList.remove('goutte--sans-glisse'));
  } else if (x !== g.x || l !== g.l) {
    g.tete.style.translate = ''; g.queue.style.translate = '';
    const debut = Math.min(g.x, x), fin = Math.max(g.x + g.l, x + l);
    // le pont relie l'ancien et le nouvel onglet, aminci : c'est lui qui étire la goutte avant qu'elle se détache
    g.pont.style.transition = 'none'; pose(g.pont, debut, fin - debut);
    g.pont.style.top = (y + h * .16) + 'px'; g.pont.style.height = (h * .68) + 'px'; g.pont.style.opacity = 1;
    void g.pont.offsetWidth;
    g.pont.style.transition = ''; g.pont.style.opacity = 0;
    pose(g.tete, x, l); pose(g.queue, x, l);
    if (g.tete.animate) g.tete.animate(
      [{ transform: 'scale(1, 1)' }, { transform: 'scale(1.06, .84)', offset: .45 }, { transform: 'scale(.98, 1.07)', offset: .75 }, { transform: 'scale(1, 1)' }],
      { duration: 520, easing: 'ease-out' });
  }
  g.x = x; g.l = l;
}

/* ---------- Menu ---------- */
let dernierFocus = null;
function ouvrirMenu() {
  dernierFocus = document.activeElement;
  $('#menu').hidden = false;
  document.body.style.overflow = 'hidden';
  $$('[data-action="menu"]').forEach(b => b.setAttribute('aria-expanded', 'true'));
  $('.btn-fermer', $('#menu')).focus();
}
function fermerMenu(rendreFocus = true) {
  const menu = $('#menu');
  if (!menu || menu.hidden) return;
  menu.hidden = true;
  document.body.style.overflow = '';
  $$('[data-action="menu"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  if (rendreFocus && dernierFocus) dernierFocus.focus();
}

/* ---------- Message bref ---------- */
let minuteur = 0;
let ANNULER = null;
function cacherToast() {
  const t = $('#toast');
  t.classList.remove('visible');
  ANNULER = null;
  clearTimeout(minuteur);
  // le bouton « Annuler » ne doit pas rester atteignable une fois le message parti
  setTimeout(() => { if (!t.classList.contains('visible')) t.innerHTML = ''; }, 300);
}
function armerToast() { clearTimeout(minuteur); minuteur = setTimeout(cacherToast, ANNULER ? 8000 : 4500); }
function toast(msg, annuler = null) {
  const t = $('#toast');
  ANNULER = annuler;
  t.innerHTML = `${ICO.ok}<span></span>${annuler ? '<button class="toast__annuler" type="button" data-action="annuler">Annuler</button>' : ''}`;
  $('span', t).textContent = typo(msg);   // le message est du texte : jamais interprété comme du HTML
  t.classList.add('visible');
  armerToast();
}
// Le message reste affiché tant qu'on le survole ou que son bouton a le focus
['mouseenter', 'focusin'].forEach(n => $('#toast').addEventListener(n, () => clearTimeout(minuteur)));
['mouseleave', 'focusout'].forEach(n => $('#toast').addEventListener(n, () => { if ($('#toast').classList.contains('visible')) armerToast(); }));

/* ---------- Feuille (petite boîte de choix ou de saisie) ---------- */
function feuille(titre, corps, { valider = '', formulaire = '', groupee = false, danger = false } = {}) {
  const f = $('#feuille');
  f.classList.toggle('feuille--groupee', groupee);
  f.classList.toggle('feuille--danger', danger);
  // Saisie : « Annuler » à gauche, « Enregistrer » à droite ; sinon un simple « Fermer »
  const gauche = valider ? '<button class="feuille__bouton feuille__bouton--gauche" type="button" data-action="fermer-feuille">Annuler</button>' : '';
  const droite = valider
    ? `<button class="feuille__bouton feuille__bouton--droite" type="submit" form="${formulaire}">${valider}</button>`
    : '<button class="feuille__bouton feuille__bouton--droite" type="button" data-action="fermer-feuille">Fermer</button>';
  f.innerHTML = finaliser(`<span class="feuille__poignee" aria-hidden="true"></span>
    <div class="feuille__haut">${gauche}<h2 id="feuille-titre">${titre}</h2>${droite}</div>
    <div class="feuille__corps">${corps}</div>`);
  if (typeof f.showModal === 'function') f.showModal(); else f.setAttribute('open', '');
}
function fermerFeuille() { const f = $('#feuille'); if (f.open) f.close(); }

/* ---------- Agenda : .ics et Google Agenda ---------- */
const compact = (iso, hm) => `${iso.replace(/-/g, '')}T${hm.replace(':', '')}00`;
const echap = s => s.replace(/\\/g, '\\\\').replace(/[,;]/g, m => `\\${m}`).replace(/\n/g, '\\n');
function fichierIcs(evts, nom) {
  const maintenant = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const domaine = location.hostname || 'comite-soulaines.exemple';
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Comite des Fetes de Soulaines-sur-Aubance//Agenda//FR', 'CALSCALE:GREGORIAN'];
  evts.forEach(e => {
    l.push('BEGIN:VEVENT', `UID:${e.id}-${e.date}@${domaine}`, `DTSTAMP:${maintenant}`,
      `DTSTART:${compact(e.date, e.debut)}`, `DTEND:${compact(e.dateFin || e.date, e.fin)}`,
      `SUMMARY:${echap(e.titre)}`, `LOCATION:${echap(`${e.lieu}, Soulaines-sur-Aubance`)}`,
      `DESCRIPTION:${echap(resumeTexte(e.resume, true))}`, 'END:VEVENT');
  });
  l.push('END:VCALENDAR');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([l.join('\r\n')], { type: 'text/calendar' }));
  a.download = nom;
  document.body.appendChild(a); a.click(); a.remove();
}
function lienGoogle(e) {
  const p = new URLSearchParams({ action: 'TEMPLATE', text: e.titre, dates: `${compact(e.date, e.debut)}/${compact(e.dateFin || e.date, e.fin)}`, details: resumeTexte(e.resume, true), location: `${e.lieu}, Soulaines-sur-Aubance`, ctz: 'Europe/Paris' });
  return `https://calendar.google.com/calendar/render?${p}`;
}
function etapeEnEvt(s) {
  const [deb, fin] = (s.heure || '9 h – 12 h').split('–').map(t => t.trim().replace(/ h ?/, ':').replace(/:$/, ':00').replace(/^(\d):/, '0$1:'));
  return { id: s.id, titre: `${s.titre} (${s.evt.titre})`, date: s.date, debut: deb.padEnd(5, '0'), fin: fin.padEnd(5, '0'), lieu: s.evt.lieu, resume: 'Mission bénévole du Comité des Fêtes' };
}
function proposerAgenda(e) {
  feuille('Ajouter à mon agenda', `
    <p>${e.titre}, ${dateLongue(e.date)} à ${e.heure || ''}.</p>
    <div class="feuille__choix">
      <a class="btn btn--large" href="${lienGoogle(e)}" target="_blank" rel="noopener">${ICO.agenda} Google Agenda<span class="sr-only"> (nouvel onglet)</span></a>
      <button class="btn btn--contour btn--large" type="button" data-action="ics" data-id="${e.id}">${ICO.telecharger} iPhone, Outlook, autre agenda</button>
    </div>`);
}

/* ---------- Partage ---------- */
const urlPublique = h => (URLS_CHEMIN ? `${SITE_URL || location.origin}${h.slice(1)}` : `${location.href.split('#')[0]}${h}`);
function proposerPartage(e) {
  const url = urlPublique(`#/evenement/${e.id}`);
  const texte = `${e.titre}, ${dateLongue(e.date)} à Soulaines-sur-Aubance`;
  feuille('Partager cet événement', `
    <div class="feuille__choix">
      ${navigator.share ? `<button class="btn btn--large" type="button" data-action="partage-natif" data-id="${e.id}">${ICO.partage} Avec une application</button>` : ''}
      <a class="btn btn--contour btn--large" href="https://wa.me/?text=${encodeURIComponent(`${texte} ${url}`)}" target="_blank" rel="noopener">${ICO.whatsapp} WhatsApp</a>
      <a class="btn btn--contour btn--large" href="sms:?&body=${encodeURIComponent(`${texte} ${url}`)}">${ICO.sms} SMS</a>
      <a class="btn btn--contour btn--large" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener">${ICO.facebook} Facebook</a>
      <button class="btn btn--contour btn--large" type="button" data-action="copier" data-url="${url}">${ICO.lien} Copier le lien</button>
    </div>`);
}

/* ---------- Visionneuse ---------- */
let VUE = { album: null, index: 0 };
function afficherVue() {
  const a = ALBUMS.find(x => x.id === VUE.album);
  const v = $('#visionneuse');
  const vraies = photosAlbum(a.id);
  if (vraies.length) {
    const p = vraies[VUE.index];
    v.innerHTML = typo(`<div class="visionneuse__cadre">
    <div class="visionneuse__haut"><p><b>${a.titre}</b>, photo ${VUE.index + 1} sur ${vraies.length}${p.auteur ? `<br><span class="visionneuse__auteur">Photo : ${p.auteur}</span>` : ''}</p>
      <button class="btn-fermer" type="button" data-action="vis-fermer">${ICO.fermer} Fermer</button></div>
    <div class="visionneuse__image visionneuse__image--vraie"><img src="/api/photo/${p.id}" alt="${a.titre}, photo ${VUE.index + 1}${p.auteur ? ` de ${p.auteur}` : ''}"></div>
    <div class="visionneuse__bas">
      <button class="btn btn--contour" type="button" data-action="vis-prec">${ICO.retour} Précédente</button>
      <button class="btn btn--contour" type="button" data-action="vis-suiv">Suivante ${ICO.suivant}</button>
    </div></div>`);
    return;
  }
  const video = a.videos > 0 && (VUE.index === 2 || (a.videos > 1 && VUE.index === 9));
  v.innerHTML = typo(`<div class="visionneuse__cadre">
    <div class="visionneuse__haut"><p><b>${a.titre}</b>, ${video ? 'vidéo' : 'photo'} ${VUE.index + 1} sur ${a.photos}</p>
      <button class="btn-fermer" type="button" data-action="vis-fermer">${ICO.fermer} Fermer</button></div>
    <div class="visionneuse__image">${photo(a.illu, 'doux', VUE.index, false)}</div>
    <div class="visionneuse__bas">
      <button class="btn btn--contour" type="button" data-action="vis-prec">${ICO.retour} Précédente</button>
      <button class="btn btn--contour" type="button" data-action="vis-suiv">Suivante ${ICO.suivant}</button>
    </div></div>`);
}
function ouvrirVue(album, index) {
  VUE = { album, index };
  afficherVue();
  const v = $('#visionneuse');
  if (typeof v.showModal === 'function') v.showModal(); else v.setAttribute('open', '');
}

/* ---------- Formulaires ---------- */
const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
// E-mail ou téléphone (9 à 15 chiffres, « + » et séparateurs admis)
const joindreOk = v => {
  const t = v.trim();
  if (emailOk(t)) return true;
  const n = t.replace(/\D/g, '').length;
  return /^\+?[\d\s.()-]+$/.test(t) && n >= 9 && n <= 15;
};
function marquer(champ, erreur, ko) {
  if (champ) champ.setAttribute('aria-invalid', ko ? 'true' : 'false');
  if (erreur) erreur.hidden = !ko;
  return ko;
}

// Site : envoie le formulaire au back-end ; en cas d'échec, le dit clairement et laisse réessayer
async function envoyer(f, url, corps) {
  const bouton = $('button[type=submit]', f);
  let msg = $('.erreur-envoi', f);
  if (msg) msg.hidden = true;
  if (bouton) { bouton.disabled = true; bouton.setAttribute('aria-busy', 'true'); }
  const r = await appelApi('POST', url, corps);
  if (bouton) { bouton.disabled = false; bouton.removeAttribute('aria-busy'); }
  if (r.ok) return true;
  if (!msg) {
    msg = document.createElement('p');
    msg.className = 'erreur erreur-envoi';
    msg.setAttribute('role', 'alert');
    (bouton || f).insertAdjacentElement('beforebegin', msg);
  }
  msg.textContent = messageEnvoi(r);
  msg.hidden = false;
  return false;
}
// Ce qu'on dit à la personne quand un envoi n'a pas abouti
function messageEnvoi(r) {
  if (r.statut === 0) return 'Pas de connexion : vérifiez votre réseau et réessayez.';
  if (r.erreur === 'configuration') return `Ce formulaire n’est pas encore ouvert. Écrivez à ${CONTACT.email}.`;
  if (r.statut === 429) return 'Trop d’envois d’un coup : patientez quelques minutes, puis réessayez.';
  if (r.erreur === 'plein') return `Le site ne peut plus recevoir de nouveaux envois pour le moment. Écrivez-nous à ${CONTACT.email}.`;
  return `L’envoi n’a pas abouti. Réessayez dans un instant ou écrivez à ${CONTACT.email}.`;
}
const piege = f => ($('input[name=site]', f) || { value: '' }).value;

async function soumettre(f) {
  const type = f.dataset.form;
  if (type === 'lettre') {
    const i = $('input[type=email]', f);
    if (marquer(i, $('#lettre-err'), !emailOk(i.value))) { i.focus(); return; }
    if (API_ACTIVE && !(await envoyer(f, '/api/lettre', { email: i.value.trim(), site: piege(f) }))) return;
    $('[data-email]', f).textContent = i.value.trim();
    $('.message-ok', f).hidden = false;
    $('.champ', f).hidden = true;
    return;
  }
  if (type === 'contact') {
    const kos = [
      marquer($('#ct-nom'), $('#ct-nom-err'), !$('#ct-nom').value.trim()),
      marquer($('#ct-joindre'), $('#ct-joindre-err'), !joindreOk($('#ct-joindre').value)),
      marquer($('#ct-message'), $('#ct-message-err'), !$('#ct-message').value.trim()),
      marquer($('input[name=rgpd]', f), $('#ct-rgpd-err'), !$('input[name=rgpd]', f).checked),
    ];
    const premier = kos.indexOf(true);
    if (premier >= 0) { $$('[aria-invalid="true"]', f)[0].focus(); return; }
    if (API_ACTIVE) {
      const corps = { nom: $('#ct-nom').value.trim(), joindre: $('#ct-joindre').value.trim(), sujet: $('input[name=sujet]:checked', f).value, message: $('#ct-message').value.trim(), site: piege(f) };
      if (!(await envoyer(f, '/api/contact', corps))) return;
    }
    $('.message-ok', f).hidden = false;
    $$('.champ, fieldset, .case, button[type=submit], .erreur-envoi', f).forEach(x => { x.hidden = true; });
    return;
  }
  if (type === 'photos') {
    const fichiers = $('input[type=file]', f);
    const cases = $$('input[type=checkbox]', f);
    const errFichiers = $('#ph-fichiers-err');
    const trop = API_ACTIVE && fichiers.files.length > MAX_PHOTOS;
    errFichiers.textContent = trop
      ? `Vous avez choisi ${fichiers.files.length} photos : le maximum est de ${MAX_PHOTOS}. Retirez-en ${fichiers.files.length - MAX_PHOTOS} pour continuer.`
      : 'Ajoutez au moins une photo.';
    const kos = [
      marquer($('#ph-nom'), $('#ph-nom-err'), !$('#ph-nom').value.trim()),
      marquer($('#ph-email'), $('#ph-email-err'), !emailOk($('#ph-email').value)),
      marquer(fichiers, errFichiers, !fichiers.files.length || trop),
      marquer(null, $('#ph-cases-err'), !cases.every(c => c.checked)),
    ];
    if (kos.includes(true)) { const k = $$('[aria-invalid="true"]', f)[0] || cases[0]; k.focus(); return; }
    if (API_ACTIVE && !(await envoyerPhotos(f, Array.from(fichiers.files)))) return;
    $('.message-ok', f).hidden = false;
    $$('.champ, fieldset, button[type=submit], .erreur-envoi, .progression', f).forEach(x => { x.hidden = true; });
    return;
  }
  if (type === 'code') { connecter(f); return; }
  if (type === 'bureau-connexion') { connecterBureau(f); return; }
  if (type === 'bureau-inscription') { inscrireBureauForm(f); return; }
  if (type === 'bureau-secours') { secoursForm(f); return; }
  if (type === 'mdp') { changerMdpForm(f); return; }
  if (type === 'profil') { enregistrerProfil(f); return; }
  if (type === 'passation') { passerPresidence(f); return; }
  if (type === 'code-acces') { enregistrerCode(f); return; }
  if (type === 'fonction') { enregistrerFonction(f); return; }
  if (type === 'mdp-membre') { enregistrerMdpMembre(f); return; }
  if (type === 'retrait') { enregistrerRetrait(f); return; }
  if (type === 'evenement') { enregistrerEvenement(f); return; }
  if (type === 'evenement-sup') { supprimerEvenement(f); return; }
  if (type === 'message-sup') { supprimerMessage(f); return; }
  if (type === 'album') { enregistrerAlbum(f); return; }
  if (type === 'album-retrait') { retirerAlbum(f); return; }
  if (type === 'partenaire') { enregistrerPartenaire(f); return; }
  if (type === 'partenaire-sup') { supprimerPartenaire(f); return; }
  if (type === 'nouvelle') creerManifestation(f, false);
  if (type === 'suivi') envoyerSuivi(f);
  if (type === 'etape') enregistrerEtape(f);
  if (type === 'benevole') ajouterBenevole(f);
}

// Envoi de photos en cours : tant qu'il n'est pas allé au bout, un nouvel essai avec les mêmes fichiers
// reprend le même lot et ne renvoie que les photos manquantes (sinon le bureau verrait des doublons).
let ENVOI_PHOTOS = null;   // { signature, lot, faites: Set<numéro> }

const signatureFichiers = fichiers => fichiers.map(x => `${x.name}|${x.size}|${x.lastModified}`).join('\n');
const nouveauLot = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^\w-]/g, '');

// Photos : une requête par photo, réduite sur l'appareil, rattachées au même envoi
const MAX_PHOTOS = 12;
async function envoyerPhotos(f, fichiers) {
  const bouton = $('button[type=submit]', f);
  let etat = $('.progression', f);
  if (!etat) {
    etat = document.createElement('p');
    etat.className = 'aide progression';
    etat.setAttribute('role', 'status');
    bouton.insertAdjacentElement('beforebegin', etat);
  }
  etat.hidden = false;

  const envoyees = fichiers;   // le plafond de MAX_PHOTOS est vérifié avant l'envoi
  const signature = signatureFichiers(envoyees);
  if (!ENVOI_PHOTOS || ENVOI_PHOTOS.signature !== signature) ENVOI_PHOTOS = { signature, lot: nouveauLot(), faites: new Set() };
  const { lot, faites } = ENVOI_PHOTOS;

  bouton.disabled = true;
  bouton.setAttribute('aria-busy', 'true');
  let ok = true;
  for (let n = 0; n < envoyees.length; n++) {
    if (faites.has(n + 1)) continue;   // déjà reçue lors d'un essai précédent
    etat.textContent = `Envoi de la photo ${n + 1} sur ${envoyees.length}…`;
    let image;
    try { image = await reduirePhoto(envoyees[n]); } catch (e) { ok = false; etat.textContent = `« ${envoyees[n].name} » n’est pas une photo que nous pouvons lire.`; break; }
    const fd = new FormData();
    fd.append('lot', lot);
    fd.append('n', String(n + 1));
    fd.append('sur', String(envoyees.length));
    fd.append('nom', $('#ph-nom').value.trim());
    fd.append('email', $('#ph-email').value.trim());
    fd.append('fete', $('#ph-fete').value);
    fd.append('site', piege(f));
    fd.append('fichier', image, `photo-${n + 1}.jpg`);
    const r = await appelApi('POST', '/api/photos', fd);
    if (!r.ok) { ok = false; etat.textContent = messageEnvoi(r); break; }
    faites.add(n + 1);
  }
  bouton.disabled = false;
  bouton.removeAttribute('aria-busy');
  if (ok) ENVOI_PHOTOS = null;
  return ok;
}

/* ---------- Interactions ---------- */
const lienInterne = a => {
  const h = a.getAttribute('href') || '';
  if (h.startsWith('#/')) return h;
  if (URLS_CHEMIN && h.startsWith('/') && !h.startsWith('//') && !a.target && !a.hasAttribute('download')
    && !/^\/(api|assets|fonts)\//.test(h) && !/\.[a-z0-9]{2,5}($|\?)/i.test(h)) return `#${h}`;
  return null;
};

document.addEventListener('click', ev => {
  // Referme la feuille « Plus » de la barre d'onglets au clic ailleurs
  const feuille = document.querySelector('.onglets-espace[data-ouvert="1"]');
  if (feuille && !ev.target.closest('.onglets-espace')) {
    feuille.dataset.ouvert = '0';
    const b = feuille.querySelector('[data-action="plus-onglets"]');
    if (b) b.setAttribute('aria-expanded', 'false');
  }
  const el = ev.target.closest('[data-action]');
  if (!el) {
    const a = ev.target.closest('a[href]');
    if (!a) return;
    const interne = lienInterne(a);
    if (interne) {
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey || ev.button) return;
      ev.preventDefault();
      aller(interne);
      return;
    }
    const h = a.getAttribute('href');
    if (!h.startsWith('#')) return;
    ev.preventDefault();
    if (h === '#') return;
    const cible = document.getElementById(h.slice(1));
    if (cible) {
      cible.scrollIntoView({ behavior: 'smooth' });
      if (cible.hasAttribute('tabindex')) cible.focus({ preventScroll: true });
      const i = $('input', cible);
      if (i) setTimeout(() => i.focus({ preventScroll: true }), 400);
    }
    return;
  }
  const act = el.dataset.action;
  const id = el.dataset.id;
  switch (act) {
    case 'menu': ouvrirMenu(); break;
    case 'fermer-menu': fermerMenu(); break;
    case 'agenda': proposerAgenda(evt(id)); break;
    case 'ics': fichierIcs([evt(id)], `comite-des-fetes-${id}.ics`); fermerFeuille(); toast('Le fichier agenda est téléchargé : ouvrez-le pour ajouter la date.'); break;
    case 'agenda-tout': { const l = prochainsEvenements(); fichierIcs(l, `agenda-comite-des-fetes-${(l[0] ? d(l[0].date) : AUJOURDHUI).getFullYear()}.ics`); toast('Toutes les dates à venir sont dans le fichier téléchargé.'); break; }
    case 'agenda-etape': { const { s, e } = trouverEtape(id); fichierIcs([etapeEnEvt({ ...s, evt: e })], `mission-${id}.ics`); toast('Mission ajoutée : ouvrez le fichier téléchargé.'); break; }
    case 'partager': proposerPartage(evt(id)); break;
    case 'partage-natif': { const e = evt(id); navigator.share({ title: e.titre, url: urlPublique(`#/evenement/${e.id}`) }).catch(() => {}); break; }
    case 'copier': ev.preventDefault(); (navigator.clipboard ? navigator.clipboard.writeText(el.dataset.url) : Promise.reject()).then(() => toast('Lien copié : collez-le dans un message.'), () => toast('Copie impossible sur cet appareil.')); fermerFeuille(); break;
    case 'fermer-feuille': fermerFeuille(); break;
    case 'imprimer-agenda':
      { const cible = AGENDA_RESERVE ? 'benevoles/agenda' : 'agenda'; if (lireRoute().chemin !== cible) { aller(`#/${cible}`); setTimeout(() => window.print(), 350); } else window.print(); }
      break;
    case 'imprimer': window.print(); break;
    case 'valider-resa': aller(`#/merci/${id}`); break;
    case 'ouvrir-helloasso': ev.preventDefault(); toast('Billetterie en ligne bientôt disponible.'); break;
    case 'doc': ev.preventDefault(); toast('Document bientôt disponible.'); break;
    case 'annee': {
      ANNEE_SOUVENIRS = Number(el.dataset.annee);
      $$('.onglet').forEach(o => { const sel = o === el; o.setAttribute('aria-selected', String(sel)); o.tabIndex = sel ? 0 : -1; });
      const p = $('#panneau-albums');
      p.setAttribute('aria-labelledby', el.id);
      p.innerHTML = finaliser(grilleAlbums(ANNEE_SOUVENIRS));
      break;
    }
    case 'voir': ouvrirVue(el.dataset.album, Number(el.dataset.index)); break;
    case 'vis-prec': { const n = photosAlbum(VUE.album).length || 14; VUE.index = (VUE.index + n - 1) % n; afficherVue(); break; }
    case 'vis-suiv': { const n = photosAlbum(VUE.album).length || 14; VUE.index = (VUE.index + 1) % n; afficherVue(); break; }
    case 'vis-fermer': $('#visionneuse').close(); break;
    case 'choisir': choisirMembre(id); break;
    case 'deconnexion': deconnecter(); break;
    case 'code-voir': {
      const cible = document.getElementById(`cd-${el.dataset.type}-actuel`);
      const code = CODES && CODES[el.dataset.type];
      if (!cible || !code) break;
      const masque = cible.dataset.masque === '1';
      cible.textContent = masque ? code.code : '••••••••';
      cible.dataset.masque = masque ? '' : '1';
      el.textContent = masque ? 'Masquer' : 'Afficher';
      el.setAttribute('aria-pressed', String(masque));
      break;
    }
    case 'plus-onglets': {
      const nav = el.closest('.onglets-espace');
      const ouvert = nav.dataset.ouvert !== '1';
      nav.dataset.ouvert = ouvert ? '1' : '0';
      el.setAttribute('aria-expanded', String(ouvert));
      break;
    }
    case 'inscrire': inscrire(id, true); break;
    case 'desinscrire': inscrire(id, false); break;
    case 'tiroir': basculerTiroir(el, id); break;
    case 'aller-etape': allerEtape(id); break;
    case 'filtre': {
      FILTRE_ORGA = el.dataset.filtre;
      $$('.filtre').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      $('.liste-etapes').dataset.filtre = FILTRE_ORGA;
      break;
    }
    case 'ajouter-ligne': {
      const ed = $('#editeur');
      ed.insertAdjacentHTML('beforeend', typo(ligneEtape(ed.children.length + 100, '', '', 'tous', 2, $('#nm-date').value)));
      $('input', ed.lastElementChild).focus();
      break;
    }
    case 'suppr-ligne': {
      const ligne = el.closest('.ligne-etape');
      const nom = $('input', ligne).value || 'sans nom';
      ligne.remove();
      toast(`Étape « ${nom} » supprimée.`);
      break;
    }
    case 'ajouter-etape': ouvrirEtape(id, null); break;
    case 'modifier-etape': ouvrirEtape(trouverEtape(id).eid, id); break;
    case 'suppr-etape': supprimerEtape(); break;
    case 'fe-retirer': {
      const k = EDITION.inscrits.indexOf(id);
      EDITION.inscrits.splice(k, 1);
      majInscrits();
      const puces = $$('.puce-retirer');
      (puces[Math.min(k, puces.length - 1)] || $('#fe-ajout') || $('#fe-places')).focus();
      break;
    }
    case 'fe-inscrire': {
      const sel = $('#fe-ajout');
      if (!sel.value) { sel.focus(); break; }
      EDITION.inscrits.push(sel.value);
      majInscrits();
      ($('#fe-ajout') || $$('.puce-retirer').pop()).focus();
      break;
    }
    case 'publier': publierManifestation(id); break;
    case 'brouillon': creerManifestation(el.closest('form'), true); break;
    case 'annuler': { const f = ANNULER; cacherToast(); if (f) f(); break; }
    case 'agenda-missions': {
      const moi = moiConnecte();
      const l = toutesEtapes(moi).filter(s => s.date && !passee(s) && s.inscrits && s.inscrits.includes(moi.id));
      fichierIcs(l.map(etapeEnEvt), 'mes-missions-comite-des-fetes.ics');
      toast(`${pluriel(l.length, 'mission')} dans le fichier téléchargé : ouvrez-le pour les ajouter à votre agenda.`);
      break;
    }
    case 'retirer-benevole': retirerBenevole(id); break;
    case 'compte-accepter': accepterCompte(id); break;
    case 'compte-refuser': refuserCompte(id); break;
    case 'compte-fonction': ouvrirFonction(id, el.dataset.fonction); break;
    case 'fonction-edit': case 'fonction-edit-ok': case 'fonction-edit-annuler': case 'fonction-suppr': case 'fonction-suppr-ok': case 'fonction-suppr-annuler': case 'fonction-ajouter-ok': actionFonction(act, el.dataset.nom); break;
    case 'compte-mdp': ouvrirMdpMembre(id); break;
    case 'profil-photo-retirer': retirerPhotoProfil(); break;
    case 'compte-retirer': ouvrirRetrait(id); break;
    case 'deroule-ajouter': ajouterLigneDeroule(el.closest('form')); break;
    case 'deroule-retirer': retirerLigneDeroule(el); break;
    case 'doc-ajouter': ajouterDocument(el.closest('form')); break;
    case 'doc-retirer': retirerDocument(el); break;
    case 'image-retirer': retirerImage(el.closest('form')); break;
    case 'as-retour': assistantPrecedent(el.closest('form')); break;
    case 'album-creer': ouvrirAlbum(); break;
    case 'album-retirer': confirmerRetraitAlbum(id); break;
    case 'partenaire-ajouter': ouvrirPartenaire(null); break;
    case 'partenaire-modifier': ouvrirPartenaire(id); break;
    case 'partenaire-supprimer': confirmerSuppressionPartenaire(id); break;
    case 'partenaire-logo-chercher': chercherLogoSite(el.closest('form'), true); break;
    case 'partenaire-logo-retirer': retirerLogo(el.closest('form')); break;
    case 'evenement-supprimer': confirmerSuppressionEvenement(id); break;
    case 'message-supprimer': confirmerSuppressionMessage(id); break;
    case 'traiter': traiterBoite(el.dataset.type, id, el.dataset.traite === 'oui'); break;
    case 'suivi-supprimer': supprimerSuivi(el.dataset.etape, id); break;
    case 'photo-decision': deciderPhotos(el.dataset.lot, el.dataset.photos.split(','), el.dataset.decision); break;
    case 'copier-adresses': (navigator.clipboard ? navigator.clipboard.writeText(el.dataset.adresses) : Promise.reject()).then(() => toast('Adresses copiées : collez-les dans votre messagerie.'), () => toast('Copie impossible sur cet appareil.')); break;
    default: break;
  }
});

/* Les formulaires sont traités par le script : le bouton ou la touche Entrée appelle soumettre(),
   sans passer par l'envoi du navigateur. Celui-ci est bloqué dans un aperçu intégré qui n'autorise
   pas les formulaires (réglage « allow-forms »), et rien ne se passerait. */
document.addEventListener('click', ev => {
  const b = ev.target.closest('button[type="submit"]');
  const f = b && b.form;
  if (!f || !f.dataset.form) return;
  ev.preventDefault();
  soumettre(f);
});
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Enter' || ev.isComposing || ev.defaultPrevented) return;
  const t = ev.target;
  if (t.dataset && t.dataset.entree) { ev.preventDefault(); $(t.dataset.entree).click(); return; }   // Entrée dans un champ d'une ligne : valide cette ligne
  if (!t.matches || !t.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="button"]):not([type="submit"])')) return;
  const f = t.form;
  if (!f || !f.dataset.form) return;
  ev.preventDefault();
  soumettre(f);
});
// Fil de suivi d'une tâche : on se souvient de ceux qui sont dépliés (le planning se redessine souvent)
document.addEventListener('toggle', ev => {
  const d = ev.target;
  if (!d.matches || !d.matches('details.suivi')) return;
  if (d.open) SUIVI_OUVERT.add(d.dataset.suivi); else SUIVI_OUVERT.delete(d.dataset.suivi);
}, true);

document.addEventListener('submit', ev => {
  const f = ev.target.closest('form[data-form]');
  if (!f) return;
  ev.preventDefault();
  soumettre(f);
});

document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'profil-fichier') { const fichier = t.files[0]; t.value = ''; deposerPhotoProfil(fichier); return; }
  if (t.type === 'file' && t.id !== 'ev-image-fichier' && t.name !== 'piece') {
    const ul = t.closest('.champ').querySelector('.fichiers');
    ul.innerHTML = Array.from(t.files).map(f => `<li>${ICO.photo.replace('class="ico"', 'class="ico" style="width:18px;height:18px;display:inline-block;vertical-align:-3px"')} ${f.name.replace(/[<>&"]/g, '')}</li>`).join('');
    if (t.name === 'fichiers' && API_ACTIVE && t.files.length > MAX_PHOTOS) {
      ul.insertAdjacentHTML('afterbegin', `<li role="alert"><strong>Maximum ${MAX_PHOTOS} photos : vous en avez choisi ${t.files.length}. Choisissez-en ${MAX_PHOTOS} au plus.</strong></li>`);
    }
  }
  if (t.name === 'modele' || t.id === 'nm-date') {
    const modele = $('input[name=modele]:checked').value;
    const date = $('#nm-date').value;
    $('#editeur').innerHTML = typo(lignesEtapes(modele, date));
    if (t.name === 'modele' && $('#nm-nom')) $('#nm-nom').value = MODELES[modele].nom === 'Partir de zéro' ? '' : MODELES[modele].nom;
  } else if (t.closest && t.closest('.le-date')) {
    // Une étape change de date : son repère « J-64 » suit, et les étapes se remettent dans l'ordre
    majRepereJours();
    trierEtapes();
  }
  if (t.name === 'fe-acces' && EDITION) { EDITION.acces = t.value; $('.fe-inscription').hidden = t.value === 'info'; majInscrits(); }
  if (t.id === 'ev-gratuit') { $('#ev-prix-champ').hidden = t.checked; }
  if (t.name === 'ev-statut') { $('#ev-ouverture-champ').hidden = t.value !== 'bientot'; }
  if (t.name === 'ev-visibilite' && t.closest('form') && !t.closest('form.assistant')) appliquerVisibilite(t.closest('form'));
  if (t.name === 'ps-apres') { $('#ps-fonction-champ').hidden = t.value !== 'bureau'; }
  if (t.dataset && t.dataset.action === 'photos-album') rangerPhotos(t.dataset.lot, t.value);
  if (t.dataset && t.dataset.action === 'avancement') changerAvancement(t.dataset.id, t.value);
  if (t.name === 'piece' && t.closest('.suivi__form')) {
    const p = t.closest('.suivi__form').querySelector('.suivi__fichier-choisi');
    p.hidden = !t.files[0];
    p.textContent = t.files[0] ? `Pièce jointe : ${t.files[0].name}` : '';
  }
});

// Nombre de places : mis à jour pendant la saisie (pas à la sortie du champ, qui déplacerait les boutons sous le pointeur)
document.addEventListener('input', ev => {
  const t = ev.target;
  // Référencement d'une fête : nombre de caractères du titre et de la description
  if (t.id === 'ev-seoTitre' || t.id === 'ev-seoDescription') { const c = $(`[data-compte="${t.id.slice(3)}"]`); if (c) c.textContent = compteSeo(t.id.slice(3), t.value); }
  // Adresse : écrite comme une adresse au fil de la frappe (« La Petite » → « la-petite »)
  if (t.id === 'ev-adresse') { const p = t.selectionStart; const x = t.value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-'); if (x !== t.value) { t.value = x; t.setSelectionRange(p, p); } }
  if (t.id === 'fe-places' && EDITION) { EDITION.places = Math.max(1, Math.min(30, Number(t.value) || 1)); majInscrits(); }
});

document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') {
    if (!$('#menu').hidden) fermerMenu();
  }
  const onglet = ev.target.closest && ev.target.closest('.onglet');
  if (onglet && (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft')) {
    const l = $$('.onglet');
    const k = (l.indexOf(onglet) + (ev.key === 'ArrowRight' ? 1 : l.length - 1)) % l.length;
    l[k].focus(); l[k].click();
  }
  if (!$('#menu').hidden && ev.key === 'Tab') {
    const f = $$('a, button', $('#menu'));
    if (ev.shiftKey && document.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); }
    else if (!ev.shiftKey && document.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
  }
});

// Retour arrière du navigateur, ou adresse modifiée à la main
// En-tête : transparent en haut des pages, voilé dès que le contenu défile dessous
function majDefile() { document.documentElement.classList.toggle('defile', window.scrollY > 8); }
window.addEventListener('scroll', majDefile, { passive: true });
majDefile();
/* ---------- Accueil : la photo est un calque posé sur le site, qu'on fait glisser ----------
   Le défilement de la page n'est jamais piloté par script (c'est ce qui faisait trembler l'iPhone) : la photo est fixée
   au-dessus du contenu et seule sa position bouge. Elle suit le doigt (ou la molette) avec de la résistance ; passé le seuil,
   elle part vers le haut et laisse le site, sinon elle revient en place. En haut du site, tirer vers le bas la ramène.
   Sans script, ou si l'on a demandé moins d'animations, la photo reste en haut de la page, dans le flux. */
(() => {
  const SEUIL = 70, RESISTANCE = .45, CALME = 500;
  const racine = document.documentElement;
  const hero = () => document.querySelector('.accueil-hero');
  const reduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ouvert = () => !racine.classList.contains('hero-parti');
  const actif = () => racine.classList.contains('hero-calque') && hero() && $('#menu').hidden && !document.querySelector('dialog[open]');
  let finLe = 0, cumul = 0, minuteur = null, doigt = null;

  function poser(decalage, anime) {   // decalage en px, compté depuis la position de repos (ouverte ou partie)
    const h = hero(); if (!h) return;
    h.style.transition = anime ? '' : 'none';
    h.style.transform = decalage === null ? '' : ouvert() ? `translateY(${decalage}px)` : `translateY(calc(-100% + ${decalage}px))`;
  }
  function basculer(ouvrir) {
    racine.classList.toggle('hero-parti', !ouvrir);
    poser(null, true);
    finLe = performance.now(); cumul = 0;
    const h = hero(); if (h) h.inert = !ouvrir;
  }
  function mettreEnPlace() {
    const h = hero();
    racine.classList.toggle('hero-calque', !!h && !reduit());
    if (!h || reduit()) return;
    racine.classList.toggle('hero-parti', window.scrollY > 0);
    h.inert = !ouvert(); h.style.transform = '';
  }

  // Doigt : la photo suit le glissement, freinée ; un geste vif suffit aussi.
  // Le sens du geste est décidé après quelques pixels : un glissement de côté (rangée d'événements) n'est jamais intercepté.
  // Revenir à la photo demande un geste plus long et plus freiné que la quitter, pour ne pas la rappeler par mégarde.
  const REGLES = { partir: { seuil: SEUIL, frein: RESISTANCE, vif: 28 }, revenir: { seuil: 150, frein: .3, vif: 90 } };
  window.addEventListener('touchstart', ev => {
    doigt = null;
    if (!actif() || ev.touches.length !== 1 || performance.now() - finLe < CALME) return;
    const mode = ouvert() ? 'partir' : window.scrollY <= 0 ? 'revenir' : null;
    if (mode) doigt = { x0: ev.touches[0].clientX, y0: ev.touches[0].clientY, t0: performance.now(), mode, d: 0, axe: null };
  }, { passive: true });
  window.addEventListener('touchmove', ev => {
    if (!doigt) { if (actif() && ouvert()) ev.preventDefault(); return; }
    const dx = ev.touches[0].clientX - doigt.x0;
    const dy = doigt.y0 - ev.touches[0].clientY;   // > 0 : le doigt monte
    if (!doigt.axe) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) { if (doigt.mode === 'partir') ev.preventDefault(); return; }
      doigt.axe = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    const r = REGLES[doigt.mode];
    if (doigt.mode === 'partir') {
      ev.preventDefault();
      if (doigt.axe === 'x') return;
      doigt.d = Math.max(0, dy); poser(-doigt.d * r.frein, false); return;
    }
    if (doigt.axe === 'x' || dy > 0 || window.scrollY > 0) { doigt = null; poser(null, true); return; }   // on lit le site : défilement normal
    ev.preventDefault(); doigt.d = -dy; poser(doigt.d * r.frein, false);
  }, { passive: false });
  const lacher = () => {
    if (!doigt) return;
    const r = REGLES[doigt.mode];
    const vif = doigt.d > r.vif && performance.now() - doigt.t0 < 260;
    if (doigt.d > r.seuil || vif) basculer(doigt.mode === 'revenir'); else poser(null, true);
    doigt = null;
  };
  window.addEventListener('touchend', lacher, { passive: true });
  window.addEventListener('touchcancel', lacher, { passive: true });

  // Molette et pavé tactile : même résistance, les petits mouvements s'additionnent
  window.addEventListener('wheel', ev => {
    if (!actif() || ev.ctrlKey) return;
    if (performance.now() - finLe < CALME) { if (ouvert()) ev.preventDefault(); return; }
    let d;
    if (ouvert()) { ev.preventDefault(); if (ev.deltaY <= 0) return; d = ev.deltaY; }
    else if (window.scrollY <= 0 && ev.deltaY < 0) { ev.preventDefault(); d = -ev.deltaY; }
    else return;
    cumul += d;
    if (cumul > (ouvert() ? SEUIL : SEUIL * 1.6)) { basculer(!ouvert()); return; }
    poser((ouvert() ? -1 : 1) * cumul * RESISTANCE, false);
    clearTimeout(minuteur);
    minuteur = setTimeout(() => { cumul = 0; poser(null, true); }, ouvert() ? 180 : 450);   // revenir : deux crans de molette suffisent
  }, { passive: false });

  // Clavier
  window.addEventListener('keydown', ev => {
    if (!actif() || ev.altKey || ev.ctrlKey || ev.metaKey || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(ev.target.tagName) || ev.target.isContentEditable) return;
    const bas = ev.key === 'ArrowDown' || ev.key === 'PageDown' || (ev.key === ' ' && !ev.shiftKey);
    const haut = ev.key === 'ArrowUp' || ev.key === 'PageUp' || ev.key === 'Home' || (ev.key === ' ' && ev.shiftKey);
    if (bas && ouvert()) { ev.preventDefault(); basculer(false); }
    else if (haut && !ouvert() && window.scrollY <= 0) { ev.preventDefault(); basculer(true); }
  });
  // Lien vers une partie de la page, ou passage au clavier dans le contenu : la photo s'efface
  window.addEventListener('scroll', () => { if (actif() && ouvert() && window.scrollY > 0) basculer(false); }, { passive: true });
  document.addEventListener('focusin', ev => {
    const h = hero();
    if (actif() && ouvert() && h && !h.contains(ev.target) && ev.target.closest && ev.target.closest('#contenu')) basculer(false);
  });
  // Changement de page (le site se réécrit sans recharger) : on remet la photo en place
  new MutationObserver(mettreEnPlace).observe(document.getElementById('contenu'), { childList: true });
  mettreEnPlace();
})();
window.addEventListener('hashchange', () => { if (!URLS_CHEMIN && location.hash !== ROUTE) { ROUTE = location.hash; rendre(); } });
window.addEventListener('popstate', ev => {
  if (!URLS_CHEMIN) return;
  ROUTE = routeDeLAdresse();
  rendre({ y: (ev.state && ev.state.y) || 0 });
});
// Retour sur l'onglet : les données de l'espace bénévoles sont relues si elles sont anciennes
document.addEventListener('visibilitychange', () => { if (!document.hidden) rafraichirEspace(); });

/* ---------- Démarrage ---------- */
if (URLS_CHEMIN && 'scrollRestoration' in history) history.scrollRestoration = 'manual';
coquille();
hydrater();
rendre({ premier: true });
