/* Maquette : étapes terminées repliées + barre d'avancement, en 4 variantes animées.
   Le balisage des étapes reprend celui de src/pages.js (etape(), pageManif()) : mêmes classes, même CSS.
   ICO (icônes) et ETAPES (concours de belote) sont injectés par scripts/build-variantes-planning.mjs. */
'use strict';

const MOI = 'lucas';
const FETE = { date: '2027-01-23' };
const AVANCEMENTS = [['a-faire', 'À faire'], ['en-cours', 'En cours'], ['termine', 'Terminé']];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const COURBE = 'cubic-bezier(.28, .11, .32, 1)';

const VARIANTES = {
  tiroir: { nom: 'Tiroir', desc: 'La plus sobre. Une barre verte qui se remplit (avec un reflet), un tiroir qui s’ouvre en douceur. Quand on termine une étape : la coche se trace, le titre se barre, la ligne se replie et le compteur du tiroir rebondit.' },
  cases: { nom: 'Cases', desc: 'Une case par étape : elles se remplissent en cascade, la prochaine pulse et son nom est rappelé sous la barre. Quand on termine une étape, sa pastille s’envole jusqu’au tiroir pendant que la case se remplit.' },
  fil: { nom: 'Fil', desc: 'Un fil relie les étapes : le tiroir devient un nœud sur le fil, l’étape à faire pulse. Une barre d’avancement collante apparaît dès qu’on fait défiler la liste, pour ne jamais perdre le fil.' },
  guirlande: { nom: 'Guirlande', desc: 'La plus festive, aux couleurs de la guinguette : une ampoule par étape, qui s’allume (avec quelques étincelles) quand l’étape est terminée. À 100 %, toute la guirlande scintille.' },
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduit = () => document.documentElement.hasAttribute('data-reduit') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = ms => new Promise(r => setTimeout(r, reduit() ? 0 : ms));
const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const dateAbregee = iso => { const [a, m, j] = iso.split('-').map(Number); return `${j === 1 ? '1er' : j} ${MOIS[m - 1]} ${a}`; };
const dateCourte = iso => { const [, m, j] = iso.split('-').map(Number); return `${j === 1 ? '1er' : j} ${MOIS[m - 1]}`; };
const jourAvant = iso => { const [a, m, j] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, j - 1)).toISOString().slice(0, 10); };

/* ---------- État ---------- */
const statuts = {};
const inscrits = {};
let variante = ({ tiroir: 1, cases: 1, fil: 1, guirlande: 1 })[location.hash.slice(1)] ? location.hash.slice(1) : 'tiroir';
let ouvert = false;        // tiroir des étapes terminées
let filtre = 'tout';
let occupe = false;

function reinitialiser() {
  ETAPES.forEach((s, k) => { statuts[s.id] = k < 3 ? 'termine' : 'a-faire'; inscrits[s.id] = []; });
  ouvert = false; filtre = 'tout';
}
const TOTAL = ETAPES.length;
const fini = s => statuts[s.id] === 'termine';
const nbFinies = () => ETAPES.filter(fini).length;
const nbCours = () => ETAPES.filter(s => statuts[s.id] === 'en-cours').length;
const suivante = () => ETAPES.find(s => !fini(s));
const num = s => String(ETAPES.indexOf(s) + 1).padStart(2, '0');
const parId = id => ETAPES.find(s => s.id === id);
function postes() {
  const l = ETAPES.filter(s => s.acces !== 'info');
  return { total: l.reduce((t, s) => t + s.places, 0), pris: l.reduce((t, s) => t + Math.min(inscrits[s.id].length, s.places), 0) };
}

/* ---------- Balisage d'une étape (comme src/pages.js, etape()) ---------- */
const BADGES = { bureau: '<span class="badge">Bureau</span>', info: '', tous: '' };
const pastilles = s => `<span class="places" aria-hidden="true">${Array.from({ length: s.places }, (_, k) => `<span class="place${k < inscrits[s.id].length ? ' place--prise' : ''}"></span>`).join('')}</span>`;
function actionHtml(s) {
  const ins = inscrits[s.id].includes(MOI), libres = s.places - inscrits[s.id].length;
  let a;
  if (s.acces === 'info') a = '<span class="verrou">Sans inscription</span>';
  else if (fini(s)) a = `<span class="verrou">${ICO.ok} Terminé</span>`;
  else if (ins) a = `<button class="btn btn--contour btn--petit" type="button" data-action="desinscrire" data-id="${s.id}">Me désinscrire<span class="sr-only"> : ${s.titre}</span></button>`;
  else if (libres <= 0) a = `<span class="verrou">${ICO.ok} Complet</span>`;
  else a = `<button class="btn btn--petit" type="button" data-action="inscrire" data-id="${s.id}">Je m’inscris<span class="sr-only"> : ${s.titre}</span></button>`;
  return a;
}
const crayon = s => `<button class="btn-icone" type="button" data-action="modifier" data-id="${s.id}">${ICO.crayon}<span class="sr-only">Modifier : ${s.titre}</span></button>`;
const avancementHtml = s => `<label class="avancement avancement--${statuts[s.id]}"><span class="sr-only">Avancement de « ${s.titre} »</span><select data-action="avancement" data-id="${s.id}">${AVANCEMENTS.map(([v, l]) => `<option value="${v}"${v === statuts[s.id] ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;

function ligne(s, k = 0) {
  const st = statuts[s.id], ins = inscrits[s.id];
  const suiv = suivante(), estSuiv = !!suiv && suiv.id === s.id;
  const libres = s.places - ins.length;
  const manque = s.acces !== 'info' && libres > 0;
  const contenuNum = variante === 'fil' && st === 'termine' ? ICO.ok : num(s);
  return `<li class="etape${st === 'termine' ? ' etape--passee etape--terminee' : ''}${estSuiv ? ' etape--prochaine' : ''}" style="--k:${k}" data-etape="${s.id}" data-manque="${manque}" data-moi="${ins.includes(MOI)}">
    <span class="etape__num" aria-hidden="true">${contenuNum}</span>
    <div class="etape__corps">
      <h3 class="etape__titre"><span class="etape__intitule">${s.titre}</span> ${BADGES[s.acces]} ${avancementHtml(s)}${estSuiv ? '<span class="pastille-suite">Prochaine étape</span>' : ''}</h3>
      ${s.note ? `<p class="etape__consignes">${s.note}</p>` : ''}
      <p class="etape__infos">
        <span>${ICO.date} ${dateAbregee(s.date)}</span>
        ${s.heure ? `<span>${ICO.heure} ${s.heure}</span>` : ''}
        ${s.acces !== 'info' ? `<span>${pastilles(s)} ${ins.length} sur ${s.places} participant${s.places > 1 ? 's' : ''}</span>` : ''}
      </p>
      ${s.acces !== 'info' && ins.length ? `<p class="etape__inscrits">${ins.map(() => '<span class="nom-puce nom-puce--moi">Vous</span>').join('')}</p>` : ''}
      <details class="suivi"><summary>${ICO.lettre} Suivi<span class="sr-only"> : ${s.titre}</span></summary><p class="meta">Aucun message pour l’instant.</p></details>
    </div>
    <div class="etape__action">${actionHtml(s)}${crayon(s)}</div>
  </li>`;
}

/* ---------- Tiroir des étapes terminées ---------- */
const mini = n => Array.from({ length: Math.min(n, 5) }, (_, k) => `<i class="mini-amp" style="--k:${k}"></i>`).join('');
function tiroirHtml(finies) {
  const n = finies.length;
  const puces = finies.slice(0, 4).map((s, k) => `<span class="puce" data-s="${s.id}" style="--k:${k}">${num(s)}</span>`).join('') + (n > 4 ? `<span class="puce puce--plus">+${n - 4}</span>` : '');
  return `<section class="termines" data-ouvert="${ouvert}" aria-labelledby="titre-termines">
    <h2 class="termines__titre" id="titre-termines"><button type="button" class="termines__bascule" data-action="tiroir" aria-expanded="${ouvert}" aria-controls="zone-termines">
      <span class="termines__rond" aria-hidden="true">${ICO.ok}</span>
      <span class="termines__puces" aria-hidden="true">${puces}</span>
      <span class="termines__mini" aria-hidden="true">${mini(n)}</span>
      <span class="termines__texte"><b><span class="js-n-termines">${n}</span> ${n > 1 ? 'étapes terminées' : 'étape terminée'}</b><small>${finies.map(s => s.titre).join(', ')}</small></span>
      <span class="termines__chevron" aria-hidden="true">${ICO.suivant}</span>
    </button></h2>
    <div class="termines__zone" id="zone-termines"><div class="termines__interieur"><ol class="etapes etapes--finies">${finies.map((s, k) => ligne(s, k)).join('')}</ol></div></div>
  </section>`;
}

function listeHtml() {
  const finies = ETAPES.filter(fini), restantes = ETAPES.filter(s => !fini(s));
  const veille = jourAvant(FETE.date);
  const phases = [
    { titre: 'Avant l’événement', l: restantes.filter(s => !s.date || s.date < veille) },
    { titre: 'La veille', l: restantes.filter(s => s.date === veille) },
    { titre: 'Le jour J', l: restantes.filter(s => s.date === FETE.date) },
    { titre: 'Le lendemain', l: restantes.filter(s => s.date && s.date > FETE.date) },
  ].filter(p => p.l.length);
  return (finies.length ? tiroirHtml(finies) : '')
    + (phases.length ? phases.map(p => `<section class="phase"><h2 class="phase__titre">${p.titre}</h2><ol class="etapes">${p.l.map(s => ligne(s)).join('')}</ol></section>`).join('')
      : '<p class="orga__vide orga__vide--bravo">Toutes les étapes sont terminées : bravo à l’équipe !</p>');
}

/* ---------- Bloc d'avancement (une présentation par variante) ---------- */
const LAMPES_Y = i => { const t = i / (TOTAL - 1), u = (t * 2) % 1 || (t === 1 ? 1 : 0); return 6 + 80 * u * (1 - u); };
function visuelHtml() {
  const etiquette = 'aria-labelledby="av-titre" aria-valuemin="0" aria-valuemax="' + TOTAL + '" aria-valuenow="0"';
  if (variante === 'tiroir') return `<div class="barre" role="progressbar" ${etiquette}><span class="barre__cours"></span><span class="barre__fait"></span></div>`;
  if (variante === 'cases') return `<div class="segs" role="progressbar" ${etiquette}>${ETAPES.map((s, k) => `<span class="seg" style="--i:${k}" data-id="${s.id}" data-nom="${num(s)} · ${s.titre}"><i></i></span>`).join('')}</div>
    <p class="avance__suite" data-suite></p>`;
  if (variante === 'fil') return `<div class="pilule" role="progressbar" ${etiquette}><span class="pilule__fait"><output class="pilule__bulle" aria-hidden="true"><span class="js-pct">0</span> %</output></span></div>`;
  const x = i => (100 * i / (TOTAL - 1)).toFixed(3);
  return `<div class="guirlande" role="progressbar" ${etiquette}>
    <svg class="guirlande__cable" viewBox="0 0 100 74" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 6Q25 46 50 6Q75 46 100 6" vector-effect="non-scaling-stroke"/></svg>
    ${ETAPES.map((s, i) => `<span class="ampoule" style="--i:${i};--x:${x(i)}%;--y:${LAMPES_Y(i).toFixed(1)}px" data-nom="${num(s)} · ${s.titre}"><span class="ampoule__verre"></span></span>`).join('')}
  </div>`;
}
function avanceHtml() {
  const p = postes();
  return `<section class="avance" aria-labelledby="av-titre">
    <div class="avance__tete">
      <h2 class="avance__titre" id="av-titre">Avancement</h2>
      <p class="avance__chiffres"><b><span class="js-n">0</span> sur ${TOTAL}</b> étapes terminées${variante === 'fil' ? '' : '<span class="avance__pct" aria-hidden="true"> · <span class="js-pct">0</span> %</span>'}</p>
    </div>
    ${visuelHtml()}
    <p class="avance__postes"><span class="mini-jauge" aria-hidden="true"><span style="width:${p.total ? Math.round(100 * p.pris / p.total) : 0}%"></span></span><span>Postes pourvus : <b>${p.pris} sur ${p.total}</b></span></p>
  </section>`;
}
const collantHtml = () => `<div class="collant" aria-hidden="true"><div class="collant__in">
  <b class="collant__n"><span class="js-n">0</span>/${TOTAL}</b>
  <span class="collant__barre"><i></i></span>
  <span class="collant__suite" data-suite></span>
</div></div>`;

function panneauHtml() {
  return `<header class="orga__entete">
    <div class="orga__haut">
      <span class="tuile tuile--grande" aria-hidden="true"><span class="tuile__mois">JANV.</span><span class="tuile__jour">23</span></span>
      <div>
        <h1 class="orga__titre" id="titre-page">Concours de belote</h1>
        <p class="meta">Salle des fêtes / ${TOTAL} étapes<span class="sr-only">, samedi 23 janvier 2027</span></p>
      </div>
      <span class="statut orga__statut statut--brouillon">Brouillon</span>
    </div>
    <div class="orga__brouillon"><p>${ICO.cadenas} Seul le bureau voit ce planning.</p><button class="btn btn--petit" type="button" data-action="publier">${ICO.ok} Ouvrir les inscriptions</button></div>
    ${avanceHtml()}
    <div class="filtres" role="group" aria-label="Afficher les étapes">
      ${[['tout', 'Toutes'], ['manque', 'À pourvoir'], ['moi', 'Mes inscriptions']].map(([v, l]) => `<button class="filtre" type="button" aria-pressed="${filtre === v}" data-action="filtre" data-filtre="${v}">${l}</button>`).join('')}
    </div>
  </header>
  ${variante === 'fil' ? collantHtml() : ''}
  <div class="liste-etapes" data-filtre="${filtre}">${listeHtml()}</div>`;
}

/* ---------- Animations utilitaires ---------- */
function compter(el, de, vers, ms = 800) {
  if (de === vers || reduit()) { el.textContent = vers; return; }
  const t0 = performance.now();
  const pas = t => { const k = Math.min(1, (t - t0) / ms); el.textContent = Math.round(de + (vers - de) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(pas); };
  requestAnimationFrame(pas);
}
function replier(el) {
  if (reduit()) return Promise.resolve();
  const cs = getComputedStyle(el), h = el.getBoundingClientRect().height;
  el.style.overflow = 'hidden';
  return el.animate([
    { height: `${h}px`, opacity: 1, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, borderTopWidth: cs.borderTopWidth },
    { height: '0px', opacity: 0, paddingTop: '0px', paddingBottom: '0px', borderTopWidth: '0px' },
  ], { duration: 460, easing: COURBE, fill: 'forwards' }).finished.catch(() => {});
}
function deplier(el) {
  if (reduit() || !el) return;
  const cs = getComputedStyle(el), h = el.getBoundingClientRect().height;
  el.style.overflow = 'hidden';
  el.animate([
    { height: '0px', opacity: 0, paddingTop: '0px', paddingBottom: '0px' },
    { height: `${h}px`, opacity: 1, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom },
  ], { duration: 460, easing: COURBE }).finished.then(() => { el.style.overflow = ''; }).catch(() => {});
}
function annoncer(txt) { const a = $('#annonce'); a.textContent = ''; setTimeout(() => { a.textContent = txt; }, 60); }
function toast(txt) {
  const t = $('#toast'); t.textContent = txt; t.classList.add('maq__toast--on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('maq__toast--on'), 2400);
}
const horsEcran = el => { const r = el.getBoundingClientRect(); return r.top < 70 || r.bottom > innerHeight - 20; };
function flash(el) { el.classList.remove('etape--flash'); void el.offsetWidth; el.classList.add('etape--flash'); setTimeout(() => el.classList.remove('etape--flash'), 1400); }

/* Cases : la pastille de l'étape terminée vole jusqu'au tiroir */
// Où atterrit la pastille : à la place de la prochaine pastille du tiroir (ou en haut de la liste s'il n'existe pas encore)
function cibleVol() {
  const pu = $('.termines__puces');
  if (!pu) { const z = $('.liste-etapes').getBoundingClientRect(); return { left: z.left + 44, top: z.top + 8, width: 30, height: 30 }; }
  const r = pu.getBoundingClientRect(), complet = $$('.puce', pu).length >= 4;
  return { left: complet ? r.right - 30 : r.right - 4, top: r.top + (r.height - 30) / 2, width: 30, height: 30 };
}
function voler(depuis, b) {
  if (reduit() || !depuis) return;
  const a = depuis.getBoundingClientRect();
  const rond = document.createElement('span');
  rond.className = 'vol'; rond.setAttribute('aria-hidden', 'true'); rond.innerHTML = ICO.ok;
  Object.assign(rond.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  document.body.append(rond);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = Math.min(Math.max(b.top + b.height / 2, 24), innerHeight - 40) - (a.top + a.height / 2);
  rond.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.3}px, ${dy * 0.3 - 60}px) scale(1.3)`, opacity: 1, offset: 0.35 },
    { transform: `translate(${dx}px, ${dy}px) scale(.55)`, opacity: 0.95 },
  ], { duration: 900, easing: 'cubic-bezier(.45, .05, .3, 1)' }).finished.then(() => rond.remove(), () => rond.remove());
}

/* Guirlande : étincelles autour de l'ampoule qui s'allume */
function etincelles(ampoule) {
  if (reduit()) return;
  const zone = ampoule.closest('.guirlande'); if (!zone) return;
  const z = zone.getBoundingClientRect(), a = ampoule.querySelector('.ampoule__verre').getBoundingClientRect();
  const cx = a.left - z.left + a.width / 2, cy = a.top - z.top + a.height / 2;
  const couleurs = ['#F2A93B', '#E9965A', '#FFF0CF', '#1E6B4A', '#F2A93B'];
  for (let k = 0; k < 14; k++) {
    const e = document.createElement('i'); e.className = 'etincelle';
    e.style.cssText = `left:${cx}px;top:${cy}px;background:${couleurs[k % couleurs.length]}`;
    zone.append(e);
    const ang = (Math.PI * 2 * k) / 14 + Math.random() * 0.4, d = 26 + Math.random() * 30;
    e.animate([
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(ang) * d}px), calc(-50% + ${Math.sin(ang) * d + 10}px)) scale(0)`, opacity: 0 },
    ], { duration: 650 + Math.random() * 300, easing: 'cubic-bezier(.2, .7, .3, 1)' }).finished.then(() => e.remove(), () => e.remove());
  }
}

/* ---------- Mise à jour de l'avancement, sur place (sans reconstruire l'en-tête) ---------- */
function brille(el) { el.classList.remove('brille'); void el.offsetWidth; el.classList.add('brille'); }

function majSuite() {
  const suiv = suivante(), cle = suiv ? suiv.id : 'fin';
  const html = suiv
    ? `<span class="suite__lib">${variante === 'fil' ? 'Prochaine' : 'Prochaine étape'}</span><button class="suite__btn" type="button" data-action="aller" data-id="${suiv.id}">${num(suiv)} · ${suiv.titre}</button><span class="suite__date">${dateCourte(suiv.date)}</span>`
    : '<span class="suite__lib">Toutes les étapes sont terminées</span>';
  $$('[data-suite]').forEach(el => {
    if (el.dataset.cle === cle) return;
    const premier = !el.dataset.cle;
    el.dataset.cle = cle;
    if (premier || reduit()) { el.innerHTML = html; return; }
    el.classList.add('suite--sort');
    setTimeout(() => { el.innerHTML = html; el.classList.remove('suite--sort'); el.classList.add('suite--entre'); setTimeout(() => el.classList.remove('suite--entre'), 450); }, 200);
  });
}

function majProgression({ intro = false } = {}) {
  const r = $('.avance'); if (!r) return;
  const f = nbFinies(), c = nbCours(), p = Math.round(100 * f / TOTAL);
  const sv = $('[role="progressbar"]', r);
  sv.setAttribute('aria-valuenow', f);
  sv.setAttribute('aria-valuetext', `${f} étape${f > 1 ? 's' : ''} sur ${TOTAL} terminée${f > 1 ? 's' : ''}${c ? `, ${c} en cours` : ''}`);
  r.style.setProperty('--pas', intro && !reduit() ? '55ms' : '0ms');
  $$('.js-n').forEach(el => compter(el, Number(el.textContent) || 0, f));
  $$('.js-pct').forEach(el => compter(el, Number(el.textContent) || 0, p));
  r.style.setProperty('--w', `${p}%`);
  r.style.setProperty('--wc', `${Math.round(100 * (f + c) / TOTAL)}%`);
  const col = $('.collant'); if (col) col.style.setProperty('--w', `${p}%`);

  if (variante === 'tiroir' && !intro) brille(sv);
  if (variante === 'tiroir' && intro) setTimeout(() => brille(sv), 900);
  if (variante === 'cases') {
    const suiv = suivante();
    $$('.seg', sv).forEach((el, k) => {
      const st = statuts[ETAPES[k].id];
      el.classList.toggle('seg--fait', st === 'termine');
      el.classList.toggle('seg--cours', st === 'en-cours');
      el.classList.toggle('seg--suite', !!suiv && suiv.id === ETAPES[k].id);
    });
  }
  if (variante === 'guirlande') {
    const suiv = suivante();
    $$('.ampoule', sv).forEach((el, k) => {
      const st = statuts[ETAPES[k].id], avait = el.classList.contains('ampoule--fait');
      el.classList.toggle('ampoule--fait', st === 'termine');
      el.classList.toggle('ampoule--cours', st === 'en-cours');
      el.classList.toggle('ampoule--suite', !!suiv && suiv.id === ETAPES[k].id);
      if (!intro && st === 'termine' && !avait) {
        el.classList.add('ampoule--eclair'); setTimeout(() => el.classList.remove('ampoule--eclair'), 1000);
        etincelles(el);
      }
    });
    if (f === TOTAL) { sv.classList.add('guirlande--fete'); setTimeout(() => sv.classList.remove('guirlande--fete'), 3200); }
  }
  majSuite();
  if (intro) setTimeout(() => r.style.setProperty('--pas', '0ms'), 2200);
}
function majPostes() {
  const p = postes(), r = $('.avance__postes'); if (!r) return;
  $('.mini-jauge span', r).style.width = `${p.total ? Math.round(100 * p.pris / p.total) : 0}%`;
  $('b', r).textContent = `${p.pris} sur ${p.total}`;
}

/* ---------- Rendu ---------- */
let obs;
function observerCollant() {
  if (obs) obs.disconnect();
  const cible = $('.avance'), col = $('.collant');
  if (!cible || !col) return;
  obs = new IntersectionObserver(([e]) => col.classList.toggle('collant--visible', !e.isIntersecting && e.boundingClientRect.bottom < 0));
  obs.observe(cible);
}
function rendre() {
  const p = $('#panneau');
  p.dataset.v = variante;
  p.innerHTML = panneauHtml();
  observerCollant();
  frame().then(() => majProgression({ intro: true }));
  $$('#variantes .filtre').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === variante));
  $('#desc').textContent = VARIANTES[variante].desc;
  majBoutons();
}
function majBoutons() { $('#b-suivante').disabled = !suivante(); }

function rendreListe(opts = {}) {
  const zone = $('.liste-etapes'); if (!zone) return;
  const avait = !!$('.termines');
  zone.dataset.filtre = filtre;
  zone.innerHTML = listeHtml();
  majBoutons();
  const t = $('.termines');
  if (opts.nouveau && t) {
    t.classList.add(avait ? 'termines--maj' : 'termines--arrive');
    const c = $('.js-n-termines', t); c.classList.add('rebond');
    const puce = $(`.puce[data-s="${opts.nouveau}"]`, t) || $('.puce--plus', t);
    if (puce) puce.classList.add('puce--nouvelle');
    if (ouvert) { const li = $(`.termines .etape[data-etape="${opts.nouveau}"]`); if (li) { deplier(li); flash(li); } }
  }
  if (opts.retour) {
    const li = $(`.etape[data-etape="${opts.retour}"]`);
    if (li) { deplier(li); flash(li); if (horsEcran(li)) li.scrollIntoView({ block: 'center', behavior: reduit() ? 'auto' : 'smooth' }); $('select', li)?.focus({ preventScroll: true }); }
  }
}

/* ---------- Actions ---------- */
async function terminer(id) {
  const s = parId(id);
  if (occupe || !s || fini(s)) return;
  occupe = true;
  const li = $(`.etape[data-etape="${id}"]`);
  if (!li) { statuts[id] = 'termine'; rendreListe(); majProgression(); occupe = false; return; }
  if (horsEcran(li)) { li.scrollIntoView({ block: 'center', behavior: reduit() ? 'auto' : 'smooth' }); await pause(450); }
  const avaitFocus = li.contains(document.activeElement);
  statuts[id] = 'termine';
  const rond = $('.etape__num', li);
  li.classList.add('etape--fait-anim');
  rond.innerHTML = ICO.ok.replace('class="ico"', 'class="ico coche"');
  const sel = $('select', li); if (sel) { sel.value = 'termine'; sel.closest('.avancement').className = 'avancement avancement--termine'; }
  $('.etape__action', li).innerHTML = actionHtml(s) + crayon(s);
  $('.pastille-suite', li)?.remove();
  annoncer(`« ${s.titre} » est terminée. ${nbFinies()} étape${nbFinies() > 1 ? 's' : ''} sur ${TOTAL} terminée${nbFinies() > 1 ? 's' : ''}.`);
  majProgression();
  if (variante === 'cases') { await pause(300); voler(rond, cibleVol()); await pause(350); }
  else await pause(700);
  const phase = li.closest('.phase');
  await replier(phase && $$('.etape', phase).length === 1 ? phase : li);
  rendreListe({ nouveau: id });
  if (avaitFocus) $('.termines__bascule')?.focus({ preventScroll: true });
  occupe = false;
}

async function rouvrir(id, statut) {
  const s = parId(id);
  if (occupe || !s) return;
  occupe = true;
  const li = $(`.termines .etape[data-etape="${id}"]`);
  statuts[id] = statut;
  annoncer(`« ${s.titre} » est rouverte. ${nbFinies()} étape${nbFinies() > 1 ? 's' : ''} sur ${TOTAL} terminée${nbFinies() > 1 ? 's' : ''}.`);
  majProgression();
  const t = $('.termines');
  await replier(li && t && $$('.etape', t).length === 1 ? t : li);
  rendreListe({ retour: id });
  occupe = false;
}

function changerAvancement(id, statut) {
  const s = parId(id); if (!s || occupe) return;
  const etait = statuts[id];
  if (statut === 'termine') return terminer(id);
  if (etait === 'termine') return rouvrir(id, statut);
  statuts[id] = statut;
  const li = $(`.etape[data-etape="${id}"]`);
  if (li) $('.avancement', li).className = `avancement avancement--${statut}`;
  majProgression();
}

function aller(id) {
  const li = $(`.etape[data-etape="${id}"]`); if (!li) return;
  li.scrollIntoView({ block: 'center', behavior: reduit() ? 'auto' : 'smooth' });
  flash(li);
}

function basculerTiroir() {
  const t = $('.termines'); if (!t) return;
  ouvert = !ouvert;
  t.dataset.ouvert = ouvert;
  $('.termines__bascule', t).setAttribute('aria-expanded', ouvert);
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-action]'); if (!b || b.tagName === 'SELECT') return;
  const a = b.dataset.action, id = b.dataset.id;
  if (a === 'tiroir') basculerTiroir();
  else if (a === 'aller') aller(id);
  else if (a === 'filtre') { filtre = b.dataset.filtre; $$('.filtres [data-filtre]').forEach(x => x.setAttribute('aria-pressed', x.dataset.filtre === filtre)); $('.liste-etapes').dataset.filtre = filtre; }
  else if (a === 'inscrire' || a === 'desinscrire') {
    inscrits[id] = a === 'inscrire' ? [MOI] : [];
    rendreListe(); majPostes();
    $(`[data-action="${a === 'inscrire' ? 'desinscrire' : 'inscrire'}"][data-id="${id}"]`)?.focus({ preventScroll: true });
  }
  else if (a === 'modifier' || a === 'publier') toast('Maquette : cette action n’est pas simulée.');
  else if (a === 'terminer-suivante') { const s = suivante(); if (s) terminer(s.id); }
  else if (a === 'rejouer') { if (!occupe) rendre(); }
  else if (a === 'reinit') { if (!occupe) { reinitialiser(); rendre(); } }
  else if (a === 'tout-terminer') { if (!occupe) { ETAPES.forEach(s => { statuts[s.id] = 'termine'; }); rendre(); } }
  else if (a === 'variante') {
    if (occupe || b.dataset.v === variante) return;
    variante = b.dataset.v; rendre();
    // l'adresse n'est mise à jour que si c'est permis : dans un aperçu intégré (iframe isolée), replaceState est interdit
    try { history.replaceState(null, '', `#${variante}`); } catch { /* sans importance : la variante est déjà affichée */ }
  }
});
document.addEventListener('change', e => {
  const s = e.target.closest('select[data-action="avancement"]');
  if (s) changerAvancement(s.dataset.id, s.value);
});
$('#reduit').addEventListener('change', e => {
  document.documentElement.toggleAttribute('data-reduit', e.target.checked);
  rendre();
});

// Lien direct vers une variante : planning-avancement.html#guirlande
window.addEventListener('hashchange', () => {
  const v = location.hash.slice(1);
  if (VARIANTES[v] && v !== variante && !occupe) { variante = v; rendre(); }
});

/* ---------- Démarrage ---------- */
$('#variantes').innerHTML = Object.entries(VARIANTES).map(([v, x]) => `<button class="filtre" type="button" data-action="variante" data-v="${v}" aria-pressed="${v === variante}">${x.nom}</button>`).join('');
reinitialiser();
rendre();
