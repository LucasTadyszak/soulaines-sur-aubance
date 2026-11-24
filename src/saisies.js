/* =====================================================================
   Saisies sur mesure (espace bénévoles) : repères « J-64 »,
   tri des étapes, adresse du lieu avec suggestions.
   ===================================================================== */

/* ---------- Dates ---------- */
const isoDe = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;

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
