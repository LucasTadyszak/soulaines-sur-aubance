/* =====================================================================
   Saisies sur mesure (espace bénévoles) : calendrier, repères « J-64 »,
   tri des étapes, adresse du lieu avec suggestions.
   ===================================================================== */

/* ---------- Calendrier ---------- */
const isoDe = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const debutMois = x => new Date(x.getFullYear(), x.getMonth(), 1);
const texteDate = iso => {
  if (!iso) return 'Choisir une date';
  const x = d(iso);
  return `${JOURS[x.getDay()].slice(0, 3)}. ${jourTxt(x)} ${MOIS[x.getMonth()]} ${x.getFullYear()}`;
};
const CHEVRON = sens => `<svg class="ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${sens < 0 ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'}"/></svg>`;

// Une date à choisir : le champ caché garde la date (AAAA-MM-JJ), le bouton l'affiche et ouvre le calendrier
function champDate(id, valeur = '', { decrit = '' } = {}) {
  return `<input type="hidden" id="${id}" value="${valeur}"><button class="datepick${valeur ? '' : ' datepick--vide'}" type="button" id="${id}-btn" data-action="cal-ouvrir" data-cible="${id}" aria-haspopup="dialog" aria-expanded="false"${decrit ? ` aria-describedby="${decrit}"` : ''}><span class="datepick__txt">${texteDate(valeur)}</span>${ICO.date}</button>`;
}

let CAL = null;   // { champ, bouton, mois, cible } tant que le calendrier est ouvert

function dessinerCalendrier() {
  const { champ, mois } = CAL;
  const choisi = champ.value;
  const auj = isoDe(jourZero());
  const jourJ = champ.id === 'nm-date' || !$('#nm-date') ? '' : $('#nm-date').value;
  const an = mois.getFullYear();
  const m = mois.getMonth();
  const decal = (new Date(an, m, 1).getDay() + 6) % 7;                       // la semaine commence le lundi
  const nb = Math.ceil((decal + new Date(an, m + 1, 0).getDate()) / 7) * 7;
  const dansMois = iso => iso.slice(0, 7) === isoDe(mois).slice(0, 7);
  const pivot = [CAL.cible, choisi, auj].find(x => x && dansMois(x)) || isoDe(mois);
  const jours = Array.from({ length: nb }, (_, k) => {
    const iso = isoDe(new Date(an, m, 1 - decal + k));
    const x = d(iso);
    const cl = ['cal__jour', x.getMonth() !== m && 'cal__jour--hors', iso === auj && 'cal__jour--auj', iso === choisi && 'cal__jour--choisi', iso === jourJ && 'cal__jour--jourj'].filter(Boolean).join(' ');
    return `<button class="${cl}" type="button" data-action="cal-jour" data-iso="${iso}" tabindex="${iso === pivot ? 0 : -1}" aria-label="${dateLongue(iso)}${iso === jourJ ? ' (jour de la fête)' : ''}"${iso === choisi ? ' aria-pressed="true"' : ''}>${x.getDate()}</button>`;
  }).join('');
  $('#calendrier').innerHTML = `
    <div class="cal__tete">
      <p class="cal__mois" aria-live="polite">${MOIS[m]} ${an}</p>
      <button class="cal__nav" type="button" data-action="cal-mois" data-sens="-1" aria-label="Mois précédent">${CHEVRON(-1)}</button>
      <button class="cal__nav" type="button" data-action="cal-mois" data-sens="1" aria-label="Mois suivant">${CHEVRON(1)}</button>
    </div>
    <div class="cal__semaine" aria-hidden="true">${['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map(j => `<span>${j}</span>`).join('')}</div>
    <div class="cal__jours">${jours}</div>
    <div class="cal__pied">
      ${champ.id === 'nm-date' ? '<span></span>' : '<button class="cal__lien cal__lien--gris" type="button" data-action="cal-effacer">Effacer</button>'}
      <button class="cal__lien" type="button" data-action="cal-aujourdhui">Aujourd’hui</button>
    </div>
    ${jourJ ? '<p class="cal__legende"><span class="cal__point" aria-hidden="true"></span>Jour de la fête</p>' : ''}`;
}

function placerCalendrier() {
  const el = $('#calendrier');
  if (!el || !CAL) return;
  const r = CAL.bouton.getBoundingClientRect();
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const gauche = Math.max(12, Math.min(r.left, window.innerWidth - w - 12));
  let haut = r.bottom + 8;
  if (haut + h > window.innerHeight - 12 && r.top - h - 8 > 12) haut = r.top - h - 8;
  el.style.left = `${gauche + window.scrollX}px`;
  el.style.top = `${haut + window.scrollY}px`;
}

function ouvrirCalendrier(bouton) {
  fermerCalendrier();
  const champ = document.getElementById(bouton.dataset.cible);
  const jourJ = champ.id !== 'nm-date' && $('#nm-date') ? $('#nm-date').value : '';
  const depart = champ.value || jourJ || isoDe(jourZero());
  CAL = { champ, bouton, mois: debutMois(d(depart)), cible: champ.value || '' };
  const el = document.createElement('div');
  el.id = 'calendrier';
  el.className = 'calendrier';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Choisir une date');
  document.body.appendChild(el);
  bouton.setAttribute('aria-expanded', 'true');
  dessinerCalendrier();
  placerCalendrier();
  ($('.cal__jour[tabindex="0"]', el) || $('.cal__jour', el)).focus();
}

function fermerCalendrier(rendreFocus = false) {
  const el = $('#calendrier');
  if (el) el.remove();
  if (!CAL) return;
  CAL.bouton.setAttribute('aria-expanded', 'false');
  if (rendreFocus) CAL.bouton.focus();
  CAL = null;
}

function choisirDate(iso) {
  const { champ, bouton } = CAL;
  champ.value = iso;
  $('.datepick__txt', bouton).textContent = texteDate(iso);
  bouton.classList.toggle('datepick--vide', !iso);
  if (iso && champ.getAttribute('aria-invalid') === 'true') {
    champ.setAttribute('aria-invalid', 'false');
    const err = document.getElementById(`${champ.id}-err`);
    if (err) err.hidden = true;
  }
  champ.dispatchEvent(new Event('change', { bubbles: true }));   // le reste de la page suit (repères, tri, étapes du modèle)
  fermerCalendrier(true);
}

document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-action^="cal-"]');
  if (!b) { if (CAL && !ev.target.closest('#calendrier')) fermerCalendrier(); return; }
  switch (b.dataset.action) {
    case 'cal-ouvrir': if (CAL && CAL.bouton === b) fermerCalendrier(true); else ouvrirCalendrier(b); break;
    case 'cal-mois': {
      const sens = Number(b.dataset.sens);
      CAL.mois = new Date(CAL.mois.getFullYear(), CAL.mois.getMonth() + sens, 1);
      CAL.cible = '';
      dessinerCalendrier();
      $(`.cal__nav[data-sens="${sens}"]`).focus();
      break;
    }
    case 'cal-jour': choisirDate(b.dataset.iso); break;
    case 'cal-effacer': choisirDate(''); break;
    case 'cal-aujourdhui': choisirDate(isoDe(jourZero())); break;
    default: break;
  }
});

document.addEventListener('keydown', ev => {
  if (!CAL) return;
  if (ev.key === 'Escape') { ev.preventDefault(); fermerCalendrier(true); return; }
  const j = ev.target.closest && ev.target.closest('.cal__jour');
  if (!j) return;
  const pas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[ev.key];
  let cible;
  if (pas) cible = isoPlus(j.dataset.iso, pas);
  else if (ev.key === 'PageDown' || ev.key === 'PageUp') {
    const x = d(j.dataset.iso);
    x.setMonth(x.getMonth() + (ev.key === 'PageDown' ? 1 : -1));
    cible = isoDe(x);
  } else return;
  ev.preventDefault();
  CAL.cible = cible;
  CAL.mois = debutMois(d(cible));
  dessinerCalendrier();
  $(`.cal__jour[data-iso="${cible}"]`).focus();
});

window.addEventListener('resize', placerCalendrier);
window.addEventListener('hashchange', () => fermerCalendrier());

/* ---------- Étapes d'une nouvelle manifestation : repères « J-64 » et ordre ---------- */
function majRepereJours() {
  const fete = $('#nm-date') ? $('#nm-date').value : '';
  $$('.ligne-etape').forEach(l => {
    const r = repereJour($('.le-date input', l).value, fete);
    $('.ligne-etape__rel', l).textContent = r ? `(${r})` : '';
  });
}

// Les étapes restent dans l'ordre du calendrier ; celles qui n'ont pas de date restent à la fin, dans l'ordre où elles ont été ajoutées
function trierEtapes() {
  const ed = $('#editeur');
  if (!ed) return;
  const lignes = $$('.ligne-etape', ed);
  const cle = l => $('.le-date input', l).value || '9999-12-31';
  const tri = lignes.map((l, i) => [l, i]).sort((a, b) => cle(a[0]).localeCompare(cle(b[0])) || a[1] - b[1]);
  tri.forEach(([l], i) => {
    if (l === lignes[i]) return;
    ed.appendChild(l);
  });
  tri.forEach(([l], i) => {
    if (l === lignes[i]) return;
    l.classList.add('ligne-etape--deplacee');
    l.addEventListener('animationend', () => l.classList.remove('ligne-etape--deplacee'), { once: true });
  });
}

/* ---------- Lieu : suggestions de lieux et d'adresses (Géoplateforme de l'IGN, France) ---------- */
// Champs concernés : « nm-lieu » (nouvelle manifestation) et « ev-lieu » (fête du site). Chacun a sa liste « <id>-liste ».
const CHAMPS_LIEU = ['nm-lieu', 'ev-lieu'];
const LIEU = { minuteur: null, ctrl: null, items: [], actif: -1, prefixe: '', champ: null };
const estLieu = el => !!el && CHAMPS_LIEU.includes(el.id);
const listeLieu = () => LIEU.champ && document.getElementById(`${LIEU.champ.id}-liste`);

// « Salle des fêtes, rue du Stade » : ce qui précède la dernière virgule est un nom qu'on garde
function separerLieu(v) {
  const k = v.lastIndexOf(',');
  return k < 0 ? ['', v.trim()] : [v.slice(0, k).trim(), v.slice(k + 1).trim()];
}

function fermerLieu() {
  const ul = listeLieu();
  if (!ul) return;
  ul.hidden = true;
  ul.innerHTML = '';
  LIEU.items = [];
  LIEU.actif = -1;
  LIEU.champ.setAttribute('aria-expanded', 'false');
  LIEU.champ.removeAttribute('aria-activedescendant');
}

function actifLieu(k) {
  LIEU.actif = k;
  $$('[role="option"]', listeLieu()).forEach((li, i) => li.setAttribute('aria-selected', String(i === k)));
  if (k >= 0) LIEU.champ.setAttribute('aria-activedescendant', `${LIEU.champ.id}-o-${k}`); else LIEU.champ.removeAttribute('aria-activedescendant');
}

function choisirLieu(k) {
  const a = LIEU.items[k];
  if (!a) return;
  const c = LIEU.champ;
  const v = LIEU.prefixe ? `${LIEU.prefixe}, ${a.adresse}` : a.adresse;
  c.value = c.maxLength > 0 ? v.slice(0, c.maxLength) : v;
  c.dataset.perso = '1';
  fermerLieu();
  c.focus();
}

// Une requête à la Géoplateforme : « poi » = lieux (salles, églises, commerces…), « address » = adresses postales
async function interroger(index, requete, limite, signal) {
  // lat/lon : les résultats proches de Soulaines-sur-Aubance passent en premier
  const r = await fetch(`https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(requete)}&index=${index}&limit=${limite}&autocomplete=1&lat=47.29&lon=-0.43`, { signal });
  if (!r.ok) throw new Error('indisponible');
  const j = await r.json();
  return (j.features || []).map(f => f.properties).filter(p => p && (p.label || premier(p.name)));
}

const premier = v => (Array.isArray(v) ? v[0] : v) || '';
function proposition(p, lieu) {
  const ville = [premier(p.postcode), premier(p.city)].filter(Boolean).join(' ');
  const nom = premier(p.name);
  if (lieu) {
    const rue = premier(p.toponym) || premier(p.street);
    const ligne = nom || p.label;
    const detail = [rue && rue !== ligne ? rue : '', ville].filter(Boolean).join(', ');
    return { ligne, ville: detail, adresse: [ligne, detail].filter(Boolean).join(', ') };
  }
  const ligne = p.type === 'municipality' || !nom ? ville || p.label : nom;
  const detail = ligne === ville || !ville ? '' : ville;
  return { ligne, ville: detail, adresse: detail ? `${ligne}, ${detail}` : ligne };
}

async function chercherAdresses(champ, prefixe, requete) {
  if (LIEU.ctrl) LIEU.ctrl.abort();
  LIEU.ctrl = new AbortController();
  const { signal } = LIEU.ctrl;
  try {
    // Lieux et adresses en parallèle : si l'un des deux échoue, on garde l'autre
    const garde = e => { if (e.name === 'AbortError') throw e; return []; };
    const [lieux, adresses] = await Promise.all([
      interroger('poi', requete, 4, signal).catch(garde),
      interroger('address', requete, 5, signal).catch(garde),
    ]);
    if (document.activeElement !== champ) return;
    LIEU.champ = champ;
    LIEU.prefixe = prefixe;
    const vus = new Set();
    LIEU.items = [...lieux.map(p => proposition(p, true)), ...adresses.map(p => proposition(p, false))]
      .filter(a => { const c = a.adresse.toLowerCase(); if (vus.has(c)) return false; vus.add(c); return true; })
      .slice(0, 8);
    const ul = listeLieu();
    if (!ul) return;
    if (!LIEU.items.length) { fermerLieu(); return; }
    ul.innerHTML = LIEU.items.map((a, k) => `<li role="option" id="${champ.id}-o-${k}" data-k="${k}" aria-selected="false"><span class="combo__ico" aria-hidden="true">${ICO.lieu}</span><span class="combo__txt"><b>${echapper(a.ligne)}</b>${a.ville ? `<span>${echapper(a.ville)}</span>` : ''}</span></li>`).join('');
    ul.hidden = false;
    LIEU.actif = -1;
    champ.setAttribute('aria-expanded', 'true');
  } catch (e) {
    if (e.name !== 'AbortError') fermerLieu();   // pas de connexion : on peut toujours écrire le lieu à la main
  }
}

document.addEventListener('input', ev => {
  if (!estLieu(ev.target)) return;
  clearTimeout(LIEU.minuteur);
  LIEU.champ = ev.target;
  const [prefixe, requete] = separerLieu(ev.target.value);
  if (requete.length < 3) { if (LIEU.ctrl) LIEU.ctrl.abort(); fermerLieu(); return; }
  LIEU.minuteur = setTimeout(() => chercherAdresses(ev.target, prefixe, requete), 250);
});

// Enregistré avant celui de app.js : Entrée choisit la suggestion au lieu d'envoyer le formulaire
document.addEventListener('keydown', ev => {
  if (!estLieu(ev.target) || ev.target !== LIEU.champ || !LIEU.items.length) return;
  const n = LIEU.items.length;
  if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
    ev.preventDefault();
    actifLieu(ev.key === 'ArrowDown' ? (LIEU.actif + 1) % n : (LIEU.actif - 1 + n) % n);
  } else if (ev.key === 'Enter' && LIEU.actif >= 0) {
    ev.preventDefault();
    choisirLieu(LIEU.actif);
  } else if (ev.key === 'Escape') {
    fermerLieu();
  }
});

document.addEventListener('mousedown', ev => { if (ev.target.closest && ev.target.closest('.combo__liste')) ev.preventDefault(); });   // le champ garde le focus
document.addEventListener('click', ev => {
  const li = ev.target.closest && ev.target.closest('.combo__liste [role="option"]');
  if (li) choisirLieu(Number(li.dataset.k));
});
document.addEventListener('focusout', ev => { if (estLieu(ev.target)) setTimeout(fermerLieu, 150); });
