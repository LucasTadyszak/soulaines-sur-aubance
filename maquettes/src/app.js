/* =====================================================================
   Application : routeur, en-tête, menu, confort de lecture, formulaires,
   agenda (.ics), partage, visionneuse, espace bénévoles.
   ===================================================================== */

const NAV = [
  ['accueil', '#/', 'Accueil'],
  ['agenda', '#/agenda', 'Agenda'],
  ['reservations', '#/reservations', 'Réservations'],
  ['souvenirs', '#/retour-en-images', 'Retour en images'],
  ['comite', '#/le-comite', 'Le comité'],
  ['contact', '#/contact', 'Nous contacter'],
];

const ROUTES = [
  [/^$/, 'accueil', 'Accueil', pageAccueil],
  [/^agenda$/, 'agenda', 'Agenda', pageAgenda],
  [/^evenement\/([\w-]+)$/, 'agenda', null, pageEvenement],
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
  [/^benevoles\/manifestation\/([\w-]+)$/, 'benevoles', 'Organisation', pageManif],
  [/^benevoles\/nouvelle$/, 'benevoles', 'Nouvelle manifestation', pageNouvelle],
];

/* ---------- Stockage local (préférences, session de démonstration) ---------- */
function lire(cle) { try { return JSON.parse(localStorage.getItem(cle)); } catch (e) { return null; } }
function ecrire(cle, v) { try { if (v === null) localStorage.removeItem(cle); else localStorage.setItem(cle, JSON.stringify(v)); } catch (e) { /* navigation privée */ } }

let SESSION = lire('cdf-session');
(function restaurerInscriptions() {
  const sauve = lire('cdf-orga');
  if (!sauve) return;
  Object.values(ORGA).forEach(l => l.forEach(s => { if (sauve[s.id]) s.inscrits = sauve[s.id]; }));
})();
function sauverInscriptions() {
  const o = {};
  Object.values(ORGA).forEach(l => l.forEach(s => { if (s.inscrits) o[s.id] = s.inscrits; }));
  ecrire('cdf-orga', o);
}

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

/* ---------- Typographie française ---------- */
function typo(html) {
  return html
    .replace(/([^\s>]) ([!?;:»])(?=[\s<]|$)/g, '$1 $2')
    .replace(/« /g, '« ')
    .replace(/(\d) (h|€|km|Ko|ans|min)(?=[\s<.,)]|$)/g, '$1 $2');
}

/* ---------- Coquille : en-tête, menu, confort, pied, dialogues ---------- */
function coquille() {
  $('#entete').innerHTML = typo(`
    <div class="wrap entete-site__barre">
      <a class="marque" href="#/">
        <img src="${LOGO}" alt="" width="50" height="50">
        <span><span class="marque__nom">Comité des Fêtes</span><span class="marque__lieu">Soulaines-sur-Aubance</span></span>
        <span class="sr-only">, accueil</span>
      </a>
      <nav class="nav-site" aria-label="Principale"><ul>${NAV.map(([k, h, l]) => `<li><a href="${h}" data-nav="${k}">${l}</a></li>`).join('')}</ul></nav>
      <a class="lien-coulisses" href="#/benevoles" data-nav="benevoles">${ICO.cadenas}<span>Espace bénévoles</span></a>
      <button class="btn-outil" type="button" data-action="confort" aria-expanded="false" aria-controls="confort"><span aria-hidden="true">Aa</span><span class="sr-only">Confort de lecture : taille du texte, contraste et animations</span></button>
      <button class="btn-menu" type="button" data-action="menu" aria-expanded="false" aria-controls="menu">${ICO.menu} Menu</button>
    </div>
    <div class="guirlande" aria-hidden="true">${Array.from({ length: 22 }, (_, k) => `<i style="--k:${k}"></i>`).join('')}</div>`);

  $('#menu').innerHTML = typo(`
    <div class="wrap menu__haut"><p>Menu</p><button class="btn-fermer" type="button" data-action="fermer-menu">${ICO.fermer} Fermer</button></div>
    <nav class="wrap" aria-label="Rubriques"><ul class="menu__liste">${NAV.map(([k, h, l], i) => `<li style="--i:${i}"><a href="${h}" data-nav="${k}">${l}</a></li>`).join('')}</ul></nav>
    <div class="wrap menu__bas">
      <a class="btn btn--papier" href="#/benevoles">${ICO.cadenas} Espace bénévoles</a>
      <div class="menu__contact">
        <a class="lien-ico" href="${CONTACT.telHref}">${ICO.tel} ${CONTACT.tel}</a>
        <a class="lien-ico" href="${CONTACT.facebook}" target="_blank" rel="noopener">${ICO.facebook} Facebook</a>
        <a class="lien-ico" href="${CONTACT.instagram}" target="_blank" rel="noopener">${ICO.instagram} Instagram</a>
      </div>
    </div>`);

  $('#confort').innerHTML = typo(`
    <h2 id="confort-titre">Confort de lecture</h2>
    <fieldset><legend>Taille du texte</legend>
      <div class="tailles">
        <label><input type="radio" name="taille" value="1" aria-label="Taille normale"><span style="font-size:1.1rem">A</span></label>
        <label><input type="radio" name="taille" value="2" aria-label="Grande taille"><span style="font-size:1.5rem">A</span></label>
        <label><input type="radio" name="taille" value="3" aria-label="Très grande taille"><span style="font-size:1.95rem">A</span></label>
      </div>
    </fieldset>
    <label class="interrupteur"><span>Contraste renforcé</span><input type="checkbox" role="switch" name="contraste"></label>
    <label class="interrupteur"><span>Animations décoratives</span><input type="checkbox" role="switch" name="animations"></label>
    <p class="aide">Ces réglages restent enregistrés sur cet appareil.</p>
    <button class="btn btn--contour btn--large confort__fermer" type="button" data-action="fermer-confort">Fermer</button>`);

  $('#pied').innerHTML = typo(`
    <div class="wrap pied__grille">
      <div class="pied__marque">
        <img src="${LOGO}" alt="Logo du Comité des Fêtes de Soulaines-sur-Aubance" width="104" height="104">
        <p><strong>Comité des Fêtes de Soulaines-sur-Aubance</strong>Association loi 1901, animée par des bénévoles.</p>
      </div>
      <div><h2 class="pied__titre">Nous joindre</h2><ul>
        <li><a href="${CONTACT.telHref}">${ICO.tel} ${CONTACT.tel}</a></li>
        <li><a href="mailto:${CONTACT.email}">${ICO.email} ${CONTACT.email}</a></li>
        <li><a href="#/contact">${ICO.courrier} Toutes les façons de nous joindre</a></li></ul></div>
      <div><h2 class="pied__titre">Nous suivre</h2><ul>
        <li><a href="${CONTACT.facebook}" target="_blank" rel="noopener">${ICO.facebook} Facebook</a></li>
        <li><a href="${CONTACT.instagram}" target="_blank" rel="noopener">${ICO.instagram} Instagram</a></li></ul>
        <div class="pied__qr"><div class="qr" role="img" aria-label="QR code vers le comité (lien à définir)">${QR_SVG}</div><span>Scannez pour retrouver le comité</span></div></div>
      <div><h2 class="pied__titre">Le site</h2><ul>
        <li><a href="#/benevoles">${ICO.cadenas} Espace bénévoles</a></li>
        <li><a href="#/contact?sujet=partenaire&ancre=t-form">Devenir partenaire</a></li>
        <li><a href="#" data-action="doc">Accessibilité</a></li>
        <li><a href="#" data-action="doc">Mentions légales</a></li></ul></div>
    </div>
    <p class="wrap pied__note">Maquette de travail, novembre 2026. Les textes, prix, noms, horaires et photos sont fictifs.</p>`);
}

/* ---------- Routeur ---------- */
function lireRoute() {
  const h = location.hash.replace(/^#\/?/, '');
  const [chemin, q] = h.split('?');
  return { chemin: (chemin || '').replace(/\/$/, ''), params: new URLSearchParams(q || '') };
}

let SECTION = 'accueil';
function rendre({ premier = false, garderScroll = false } = {}) {
  const { chemin, params } = lireRoute();
  let r = ROUTES.find(([re]) => re.test(chemin));
  if (!r) r = ROUTES[0];
  const [re, section, titre, fn] = r;
  const m = chemin.match(re) || [];
  const arg = m[1] !== undefined ? m[1] : params;
  const y = window.scrollY;
  SECTION = section;
  let html = fn(arg, params);
  if (section !== 'benevoles') html += bandeLettre();
  const main = $('#contenu');
  main.innerHTML = typo(html);
  document.body.classList.toggle('avec-barre', !!$('.barre-resa', main));
  if (!premier && !garderScroll && animationsPermises() && main.animate) {
    main.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  }

  let t = titre;
  if (!t) { const h1 = $('h1', main); t = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : 'Accueil'; }
  document.title = `${t} – Comité des Fêtes de Soulaines-sur-Aubance`;

  $$('[data-nav]').forEach(a => {
    if (a.dataset.nav === section) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  fermerMenu(false);
  ajusterTitres();
  [80, 350, 1000].forEach(t => setTimeout(ajusterTitres, t));
  surveillerBarre();

  const ancre = params.get('ancre');
  if (garderScroll) {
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
}

/* ---------- Barre « Je réserve » : visible quand le billet de l'affiche sort de l'écran ---------- */
let observateur = null;
function surveillerBarre() {
  if (observateur) { observateur.disconnect(); observateur = null; }
  const barre = $('.barre-resa');
  const billet = $('.affiche .billet');
  if (!barre || !billet || !('IntersectionObserver' in window)) return;
  observateur = new IntersectionObserver(([e]) => {
    barre.classList.toggle('visible', !e.isIntersecting && e.boundingClientRect.top < 0);
  });
  observateur.observe(billet);
}

/* ---------- Titres d'affiche ajustés à la largeur (lignes justifiées) ---------- */
const toile = document.createElement('canvas').getContext('2d');
function ajusterTitres() {
  // Mesure au canevas : indépendante de l'agrandissement automatique du texte des navigateurs mobiles
  $$('[data-fit]').forEach(h => {
    const W = h.clientWidth;
    if (!W) return;
    const cs = getComputedStyle(h);
    const brut = cs.getPropertyValue('--fit-max').trim();
    const racine = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const max = brut.endsWith('rem') ? parseFloat(brut) * racine : parseFloat(brut) || 999;
    const em = parseFloat(cs.fontSize) || 16;
    const espacement = (parseFloat(cs.letterSpacing) || 0) / em;
    toile.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
    $$('.fit-ligne', h).forEach(l => {
      const txt = cs.textTransform === 'uppercase' ? l.textContent.toLocaleUpperCase('fr-FR') : l.textContent;
      const w = toile.measureText(txt).width + espacement * 100 * Math.max(0, txt.length - 1);
      l.style.fontSize = `${Math.min((100 * W) / w, max) * 0.985}px`;
    });
  });
}
let rafTitre = 0;
window.addEventListener('resize', () => { cancelAnimationFrame(rafTitre); rafTitre = requestAnimationFrame(ajusterTitres); });
if (document.fonts) {
  document.fonts.ready.then(ajusterTitres);
  document.fonts.addEventListener('loadingdone', ajusterTitres);
  document.fonts.load('900 100px Rokkitt').then(ajusterTitres).catch(() => {});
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

/* ---------- Confort de lecture ---------- */
let PREFS = Object.assign({ taille: 1, contraste: false, animations: true }, lire('cdf-prefs') || {});
function animationsPermises() {
  return PREFS.animations !== false && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function appliquerPrefs() {
  const html = document.documentElement;
  html.classList.remove('taille-2', 'taille-3');
  if (PREFS.taille > 1) html.classList.add(`taille-${PREFS.taille}`);
  html.classList.toggle('contraste', !!PREFS.contraste);
  html.classList.toggle('calme', PREFS.animations === false);
  const c = $('#confort');
  if (c) {
    $$('input[name="taille"]', c).forEach(i => { i.checked = Number(i.value) === Number(PREFS.taille); });
    const s = $('input[name="contraste"]', c);
    if (s) s.checked = !!PREFS.contraste;
    const an = $('input[name="animations"]', c);
    if (an) an.checked = PREFS.animations !== false;
  }
  requestAnimationFrame(ajusterTitres);
}
function basculerConfort(ouvrir) {
  const c = $('#confort');
  const b = $('[data-action="confort"]');
  const o = ouvrir === undefined ? c.hidden : ouvrir;
  c.hidden = !o;
  b.setAttribute('aria-expanded', String(o));
  if (o) $('input[name="taille"]:checked', c)?.focus(); else b.focus();
}

/* ---------- Toast ---------- */
let minuteur = 0;
function toast(msg) {
  const t = $('#toast');
  t.innerHTML = typo(`${ICO.ok}<span>${msg}</span>`);
  t.classList.add('visible');
  clearTimeout(minuteur);
  minuteur = setTimeout(() => t.classList.remove('visible'), 4500);
}

/* ---------- Feuille (petite boîte de choix) ---------- */
function feuille(titre, corps) {
  const f = $('#feuille');
  f.innerHTML = typo(`<div class="feuille__haut"><h2 id="feuille-titre">${titre}</h2>
    <button class="btn-fermer btn-fermer--vert" type="button" data-action="fermer-feuille">${ICO.fermer} Fermer</button></div>
    <div class="feuille__corps">${corps}</div>`);
  if (typeof f.showModal === 'function') f.showModal(); else f.setAttribute('open', '');
}
function fermerFeuille() { const f = $('#feuille'); if (f.open) f.close(); }

/* ---------- Agenda : .ics et Google Agenda ---------- */
const compact = (iso, hm) => `${iso.replace(/-/g, '')}T${hm.replace(':', '')}00`;
const echap = s => s.replace(/\\/g, '\\\\').replace(/[,;]/g, m => `\\${m}`).replace(/\n/g, '\\n');
function fichierIcs(evts, nom) {
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Comite des Fetes de Soulaines//Maquette//FR', 'CALSCALE:GREGORIAN'];
  evts.forEach(e => {
    l.push('BEGIN:VEVENT', `UID:${e.id}-${e.date}@comite-soulaines.exemple`, 'DTSTAMP:20261122T090000Z',
      `DTSTART:${compact(e.date, e.debut)}`, `DTEND:${compact(e.date, e.fin)}`,
      `SUMMARY:${echap(e.titre)}`, `LOCATION:${echap(`${e.lieu}, Soulaines-sur-Aubance`)}`,
      `DESCRIPTION:${echap(e.resume || '')}`, 'END:VEVENT');
  });
  l.push('END:VCALENDAR');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([l.join('\r\n')], { type: 'text/calendar' }));
  a.download = nom;
  document.body.appendChild(a); a.click(); a.remove();
}
function lienGoogle(e) {
  const p = new URLSearchParams({ action: 'TEMPLATE', text: e.titre, dates: `${compact(e.date, e.debut)}/${compact(e.date, e.fin)}`, details: e.resume || '', location: `${e.lieu}, Soulaines-sur-Aubance`, ctz: 'Europe/Paris' });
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
function proposerPartage(e) {
  const url = location.href.split('#')[0] + `#/evenement/${e.id}`;
  const texte = `${e.titre}, ${dateLongue(e.date)} à Soulaines-sur-Aubance`;
  feuille('Partager cette fête', `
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
  const video = a.videos > 0 && (VUE.index === 2 || (a.videos > 1 && VUE.index === 9));
  v.innerHTML = typo(`<div class="visionneuse__cadre">
    <div class="visionneuse__haut"><p><b>${a.titre}</b>, ${video ? 'vidéo' : 'photo'} ${VUE.index + 1} sur ${a.photos}</p>
      <button class="btn-fermer" type="button" data-action="vis-fermer">${ICO.fermer} Fermer</button></div>
    <div class="visionneuse__image">${photo(a.illu, 'papier', VUE.index, false)}</div>
    <div class="visionneuse__bas">
      <button class="btn btn--contour-papier" type="button" data-action="vis-prec">${ICO.retour} Précédente</button>
      <p class="aide">En grand, la vraie photo s’affichera en couleurs naturelles.</p>
      <button class="btn btn--contour-papier" type="button" data-action="vis-suiv">Suivante ${ICO.suivant}</button>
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
function marquer(champ, erreur, ko) {
  if (champ) champ.setAttribute('aria-invalid', ko ? 'true' : 'false');
  if (erreur) erreur.hidden = !ko;
  return ko;
}
function soumettre(f) {
  const type = f.dataset.form;
  if (type === 'lettre') {
    const i = $('input[type=email]', f);
    if (marquer(i, $('#lettre-err'), !emailOk(i.value))) { i.focus(); return; }
    $('[data-email]', f).textContent = i.value.trim();
    $('.message-ok', f).hidden = false;
    $('.champ', f).hidden = true;
    return;
  }
  if (type === 'contact') {
    const kos = [
      marquer($('#ct-nom'), $('#ct-nom-err'), !$('#ct-nom').value.trim()),
      marquer($('#ct-joindre'), $('#ct-joindre-err'), $('#ct-joindre').value.trim().length < 6),
      marquer($('#ct-message'), $('#ct-message-err'), !$('#ct-message').value.trim()),
      marquer($('input[name=rgpd]', f), $('#ct-rgpd-err'), !$('input[name=rgpd]', f).checked),
    ];
    const premier = kos.indexOf(true);
    if (premier >= 0) { $$('[aria-invalid="true"]', f)[0].focus(); return; }
    $('.message-ok', f).hidden = false;
    $$('.champ, fieldset, .case, button[type=submit]', f).forEach(x => { x.hidden = true; });
    return;
  }
  if (type === 'photos') {
    const fichiers = $('input[type=file]', f);
    const cases = $$('input[type=checkbox]', f);
    const kos = [
      marquer($('#ph-nom'), $('#ph-nom-err'), !$('#ph-nom').value.trim()),
      marquer($('#ph-email'), $('#ph-email-err'), !emailOk($('#ph-email').value)),
      marquer(fichiers, $('#ph-fichiers-err'), !fichiers.files.length),
      marquer(null, $('#ph-cases-err'), !cases.every(c => c.checked)),
    ];
    if (kos.includes(true)) { const k = $$('[aria-invalid="true"]', f)[0] || cases[0]; k.focus(); return; }
    $('.message-ok', f).hidden = false;
    $$('.champ, fieldset, button[type=submit]', f).forEach(x => { x.hidden = true; });
    return;
  }
  if (type === 'code') {
    const i = $('#code');
    const role = CODES[i.value.trim().toUpperCase()];
    if (marquer(i, $('#code-err'), !role)) { i.focus(); return; }
    SESSION = { role };
    ecrire('cdf-session', SESSION);
    location.hash = '#/benevoles/qui';
    return;
  }
  if (type === 'nouvelle') {
    toast(`Manifestation enregistrée : « ${$('#nm-nom').value} ». Les inscriptions sont ouvertes.`);
  }
}

/* ---------- Espace bénévoles ---------- */
function trouverEtape(id) {
  for (const [eid, l] of Object.entries(ORGA)) { const s = l.find(x => x.id === id); if (s) return { s, e: evt(eid) }; }
  return {};
}
function inscrire(id, oui) {
  const { s, e } = trouverEtape(id);
  if (!s || !SESSION) return;
  const moi = SESSION.membre;
  if (oui && !s.inscrits.includes(moi) && s.inscrits.length < s.places) s.inscrits.push(moi);
  if (!oui) s.inscrits = s.inscrits.filter(x => x !== moi);
  sauverInscriptions();
  rendre({ garderScroll: true });
  const quand = s.date ? `, ${dateLongue(s.date)}` : '';
  toast(oui ? `C’est noté : vous êtes sur la liste « ${s.titre} »${quand}.` : `Vous n’êtes plus sur la liste « ${s.titre} ».`);
  const b = $(`[data-id="${id}"]`);
  if (b) b.focus({ preventScroll: true });
  if (oui) $$(`[data-nom="${moi}"]`).forEach(n => n.classList.add('tampon-inscrit'));
}

/* ---------- Écouteurs ---------- */
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-action]');
  if (!el) {
    const a = ev.target.closest('a[href^="#"]');
    if (a) {
      const h = a.getAttribute('href');
      if (h === '#') { ev.preventDefault(); return; }
      if (!h.startsWith('#/')) {
        ev.preventDefault();
        const cible = document.getElementById(h.slice(1));
        if (cible) { cible.scrollIntoView({ behavior: 'smooth' }); const i = $('input', cible); if (i) setTimeout(() => i.focus({ preventScroll: true }), 400); }
      }
    }
    return;
  }
  const act = el.dataset.action;
  const id = el.dataset.id;
  switch (act) {
    case 'menu': ouvrirMenu(); break;
    case 'fermer-menu': fermerMenu(); break;
    case 'confort': basculerConfort(); break;
    case 'fermer-confort': basculerConfort(false); break;
    case 'agenda': proposerAgenda(evt(id)); break;
    case 'ics': fichierIcs([evt(id)], `comite-des-fetes-${id}.ics`); fermerFeuille(); toast('Le fichier agenda est téléchargé : ouvrez-le pour ajouter la date.'); break;
    case 'agenda-tout': fichierIcs(EVENEMENTS, 'agenda-comite-des-fetes-2027.ics'); toast('Toutes les dates de 2027 sont dans le fichier téléchargé.'); break;
    case 'agenda-etape': { const { s, e } = trouverEtape(id); fichierIcs([etapeEnEvt({ ...s, evt: e })], `mission-${id}.ics`); toast('Mission ajoutée : ouvrez le fichier téléchargé.'); break; }
    case 'partager': proposerPartage(evt(id)); break;
    case 'partage-natif': { const e = evt(id); navigator.share({ title: e.titre, url: location.href }).catch(() => {}); break; }
    case 'copier': ev.preventDefault(); (navigator.clipboard ? navigator.clipboard.writeText(el.dataset.url) : Promise.reject()).then(() => toast('Lien copié : collez-le dans un message.'), () => toast('Copie impossible sur cet appareil.')); fermerFeuille(); break;
    case 'fermer-feuille': fermerFeuille(); break;
    case 'imprimer-agenda':
      if (lireRoute().chemin !== 'agenda') { location.hash = '#/agenda'; setTimeout(() => window.print(), 350); } else window.print();
      break;
    case 'imprimer': window.print(); break;
    case 'simuler-resa': location.hash = `#/merci/${id}`; break;
    case 'ouvrir-helloasso': ev.preventDefault(); toast('Sur le vrai site, la billetterie HelloAsso s’ouvrira dans un nouvel onglet.'); break;
    case 'doc': ev.preventDefault(); toast('Lien de démonstration : le document sera ajouté sur le vrai site.'); break;
    case 'annee': {
      ANNEE_SOUVENIRS = Number(el.dataset.annee);
      $$('.onglet').forEach(o => { const sel = o === el; o.setAttribute('aria-selected', String(sel)); o.tabIndex = sel ? 0 : -1; });
      const p = $('#panneau-albums');
      p.setAttribute('aria-labelledby', el.id);
      p.innerHTML = typo(grilleAlbums(ANNEE_SOUVENIRS));
      break;
    }
    case 'voir': ouvrirVue(el.dataset.album, Number(el.dataset.index)); break;
    case 'vis-prec': VUE.index = (VUE.index + 13) % 14; afficherVue(); break;
    case 'vis-suiv': VUE.index = (VUE.index + 1) % 14; afficherVue(); break;
    case 'vis-fermer': $('#visionneuse').close(); break;
    case 'choisir': {
      SESSION = { role: SESSION.role, membre: id };
      ecrire('cdf-session', $('#souvenir') && !$('#souvenir').checked ? null : SESSION);
      location.hash = '#/benevoles';
      break;
    }
    case 'deconnexion': SESSION = null; ecrire('cdf-session', null); location.hash = '#/benevoles'; rendre(); break;
    case 'inscrire': inscrire(id, true); break;
    case 'desinscrire': inscrire(id, false); break;
    case 'filtre': {
      FILTRE_ORGA = el.dataset.filtre;
      $$('.filtre').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      $('.liste-etapes').dataset.filtre = FILTRE_ORGA;
      break;
    }
    case 'ajouter-ligne': {
      const ed = $('#editeur');
      ed.insertAdjacentHTML('beforeend', typo(ligneEtape(ed.children.length + 100, '', '', null, 'tous', 2)));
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
    case 'ajouter-etape': toast('Sur le vrai site, un formulaire permettra d’ajouter une étape à ce planning.'); break;
    case 'brouillon': toast('Brouillon enregistré : il reste invisible pour les bénévoles.'); break;
    default: break;
  }
});

document.addEventListener('submit', ev => {
  const f = ev.target.closest('form[data-form]');
  if (!f) return;
  ev.preventDefault();
  soumettre(f);
});

document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.name === 'taille') { PREFS.taille = Number(t.value); ecrire('cdf-prefs', PREFS); appliquerPrefs(); }
  if (t.name === 'contraste') { PREFS.contraste = t.checked; ecrire('cdf-prefs', PREFS); appliquerPrefs(); }
  if (t.name === 'animations') { PREFS.animations = t.checked; ecrire('cdf-prefs', PREFS); appliquerPrefs(); }
  if (t.type === 'file') {
    const ul = t.closest('.champ').querySelector('.fichiers');
    ul.innerHTML = Array.from(t.files).map(f => `<li>${ICO.photo.replace('class="ico"', 'class="ico" style="width:18px;height:18px;display:inline-block;vertical-align:-3px"')} ${f.name}</li>`).join('');
  }
  if (t.name === 'modele' || t.id === 'nm-date') {
    const modele = $('input[name=modele]:checked').value;
    const date = $('#nm-date').value;
    $('#editeur').innerHTML = typo(lignesEtapes(modele, date));
    if (t.name === 'modele') $('#nm-nom').value = MODELES[modele].nom === 'Partir de zéro' ? '' : MODELES[modele].nom;
  }
});

document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') {
    if (!$('#menu').hidden) fermerMenu();
    if (!$('#confort').hidden) basculerConfort(false);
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

window.addEventListener('hashchange', () => rendre());

/* ---------- Démarrage ---------- */
coquille();
appliquerPrefs();
rendre({ premier: true });

/* Crochets de démonstration (captures d'écran de la maquette) */
window.__demo = {
  connecter(id) { const m = membre(id); SESSION = { role: m.role, membre: id }; ecrire('cdf-session', SESSION); rendre({ premier: true }); },
  code(role) { SESSION = { role }; rendre({ premier: true }); },
  deconnecter() { SESSION = null; ecrire('cdf-session', null); rendre({ premier: true }); },
  menu: ouvrirMenu,
  confort: () => basculerConfort(true),
  prefs(p) { PREFS = Object.assign(PREFS, p); appliquerPrefs(); },
  vue: ouvrirVue,
  agenda: id => proposerAgenda(evt(id)),
};
