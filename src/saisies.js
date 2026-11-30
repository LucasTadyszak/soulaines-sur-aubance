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

/* =====================================================================
   Description d'un événement : éditeur de texte mis en forme, sans limite de longueur.
   La zone modifiable produit un peu de HTML, recopié (nettoyé) dans un champ caché
   #ev-resume, que le reste du formulaire lit comme n'importe quel autre champ.
   ===================================================================== */
const OUTILS_EDITEUR = [
  ['gras', 'Gras', '<b>G</b>', 'Ctrl+B'], ['italique', 'Italique', '<i>I</i>', 'Ctrl+I'], ['souligne', 'Souligné', '<u>S</u>', 'Ctrl+U'], ['barre', 'Barré', '<s>B</s>'],
  null,
  ['titre', 'Titre', 'Titre'], ['sous-titre', 'Sous-titre', 'Sous-titre'], ['paragraphe', 'Texte normal', 'Texte'],
  null,
  ['puces', 'Liste à puces', '• Liste'], ['numeros', 'Liste numérotée', '1. Liste'], ['citation', 'Citation', '“ ”'],
  null,
  ['lien', 'Ajouter un lien', 'Lien', 'Ctrl+K'], ['delien', 'Retirer le lien', 'Sans lien'], ['ligne', 'Séparateur', '―'],
  null,
  ['annuler', 'Annuler', '↶'], ['refaire', 'Rétablir', '↷'], ['effacer', 'Effacer la mise en forme', 'Effacer'],
];

function champDescription(valeur, aide = '') {
  const html = resumeHtml(valeur);
  const barre = OUTILS_EDITEUR.map(o => o
    ? `<button type="button" class="editeur__outil" data-outil="${o[0]}" title="${o[1]}${o[3] ? ` (${o[3]})` : ''}" aria-label="${o[1]}"${['gras', 'italique', 'souligne', 'barre', 'puces', 'numeros', 'titre', 'sous-titre', 'citation'].includes(o[0]) ? ' aria-pressed="false"' : ''}>${o[2]}</button>`
    : '<span class="editeur__sep" aria-hidden="true"></span>').join('');
  return `<div class="champ champ--riche"><label id="ev-resume-lbl" for="ev-resume-editeur">Description</label>
    <div class="editeur" data-editeur>
      <div class="editeur__barre" role="toolbar" aria-label="Mise en forme de la description" aria-controls="ev-resume-editeur">${barre}</div>
      <form class="editeur__lien" data-lien-form hidden onsubmit="return false"><label for="ev-resume-lien">Adresse du lien</label><input id="ev-resume-lien" type="url" inputmode="url" placeholder="https://…" autocomplete="off"><button type="button" class="btn btn--petit" data-lien-ok>Ajouter</button><button type="button" class="btn btn--contour btn--petit" data-lien-annuler>Annuler</button></form>
      <div class="editeur__zone riche" id="ev-resume-editeur" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="ev-resume-lbl" aria-describedby="ev-resume-aide ev-resume-err" data-vide="Écrivez ici, sans limite de longueur : titres, listes, liens…" spellcheck="true" lang="fr">${html}</div>
      <textarea id="ev-resume" class="editeur__source" tabindex="-1" aria-hidden="true">${val(html)}</textarea>
    </div>
    <p class="aide" id="ev-resume-aide">${aide}</p><p class="erreur" id="ev-resume-err" hidden>Écrivez une description.</p></div>`;
}

// HTML quelconque (collage, saisie) → seulement les balises prévues ; le serveur refait le même tri
function nettoyerRicheClient(html) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const CORRESP = { B: 'strong', STRONG: 'strong', I: 'em', EM: 'em', U: 'u', S: 's', STRIKE: 's', DEL: 's', P: 'p', DIV: 'p', H1: 'h2', H2: 'h2', H3: 'h3', H4: 'h3', H5: 'h3', H6: 'h3', UL: 'ul', OL: 'ol', LI: 'li', BLOCKQUOTE: 'blockquote' };
  const IGNORER = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'TEMPLATE', 'NOSCRIPT']);
  const rec = n => {
    if (n.nodeType === 3) return echapper(n.nodeValue.replace(/ /g, ' '));
    if (n.nodeType !== 1 || IGNORER.has(n.tagName)) return '';
    const dedans = () => [...n.childNodes].map(rec).join('');
    if (n.tagName === 'BR') return '<br>';
    if (n.tagName === 'HR') return '<hr>';
    if (n.tagName === 'A') {
      const href = n.getAttribute('href') || '';
      return /^(https?:\/\/|mailto:|tel:)/i.test(href.trim()) ? `<a href="${echapper(href.trim())}" target="_blank" rel="noopener noreferrer">${dedans()}</a>` : dedans();
    }
    const nom = CORRESP[n.tagName];
    // Gras/italique posés par style (collage depuis un traitement de texte)
    let h = nom ? `<${nom}>${dedans()}</${nom}>` : dedans();
    if (!nom && n.tagName === 'SPAN') {
      const st = n.style || {};
      if (/^(bold|[6-9]00)$/.test(st.fontWeight || '')) h = `<strong>${h}</strong>`;
      if (st.fontStyle === 'italic') h = `<em>${h}</em>`;
      if (/underline/.test(st.textDecorationLine || st.textDecoration || '')) h = `<u>${h}</u>`;
    }
    return h;
  };
  return [...doc.body.childNodes].map(rec).join('');
}

function editeurDe(el) { return el && el.closest ? el.closest('[data-editeur]') : null; }
function synchroniserEditeur(ed) {
  const zone = $('.editeur__zone', ed);
  const propre = nettoyerRicheClient(zone.innerHTML).replace(/<(p|h2|h3|li|blockquote|strong|em|u|s)>(?:<br>)*<\/\1>/g, '');
  const source = $('.editeur__source', ed);
  source.value = resumeTexte(propre) ? propre : '';
  zone.classList.toggle('est-vide', !source.value);
  if (source.value) { const f = ed.closest('form'); const err = $('#ev-resume-err', f || document); if (err && !err.hidden) marquer(source, err, false); }
}
function majOutilsEditeur(ed) {
  const bloc = String(document.queryCommandValue('formatBlock') || '').toLowerCase().replace(/[<>]/g, '');
  const etat = { gras: 'bold', italique: 'italic', souligne: 'underline', barre: 'strikeThrough', puces: 'insertUnorderedList', numeros: 'insertOrderedList' };
  $$('[data-outil]', ed).forEach(b => {
    if (!b.hasAttribute('aria-pressed')) return;
    const o = b.dataset.outil;
    let actif = false;
    try {
      if (etat[o]) actif = document.queryCommandState(etat[o]);
      else actif = (o === 'titre' && bloc === 'h2') || (o === 'sous-titre' && bloc === 'h3') || (o === 'citation' && bloc === 'blockquote');
    } catch (e) { /* commande inconnue du navigateur */ }
    b.setAttribute('aria-pressed', String(!!actif));
  });
}

let SELECTION_EDITEUR = null;   // sélection gardée pendant la saisie de l'adresse d'un lien
function commandeEditeur(ed, outil) {
  const zone = $('.editeur__zone', ed);
  zone.focus();
  const cmd = (c, v) => document.execCommand(c, false, v);
  const bloc = balise => cmd('formatBlock', document.queryCommandValue('formatBlock').toLowerCase() === balise ? 'p' : balise);
  document.execCommand('defaultParagraphSeparator', false, 'p');
  switch (outil) {
    case 'gras': cmd('bold'); break;
    case 'italique': cmd('italic'); break;
    case 'souligne': cmd('underline'); break;
    case 'barre': cmd('strikeThrough'); break;
    case 'titre': bloc('h2'); break;
    case 'sous-titre': bloc('h3'); break;
    case 'paragraphe': cmd('formatBlock', 'p'); break;
    case 'citation': bloc('blockquote'); break;
    case 'puces': cmd('insertUnorderedList'); break;
    case 'numeros': cmd('insertOrderedList'); break;
    case 'ligne': cmd('insertHorizontalRule'); break;
    case 'delien': cmd('unlink'); break;
    case 'annuler': cmd('undo'); break;
    case 'refaire': cmd('redo'); break;
    case 'effacer': cmd('removeFormat'); cmd('unlink'); cmd('formatBlock', 'p'); break;
    case 'lien': ouvrirLienEditeur(ed); return;
  }
  synchroniserEditeur(ed);
  majOutilsEditeur(ed);
}
function ouvrirLienEditeur(ed) {
  const s = getSelection();
  SELECTION_EDITEUR = s.rangeCount ? s.getRangeAt(0).cloneRange() : null;
  const form = $('[data-lien-form]', ed);
  form.hidden = false;
  const champ = $('input', form);
  const ancre = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
  const a = ancre && ancre.closest ? ancre.closest('a') : null;
  champ.value = a ? a.getAttribute('href') : '';
  champ.focus();
}
function fermerLienEditeur(ed, appliquer) {
  const form = $('[data-lien-form]', ed);
  const champ = $('input', form);
  const zone = $('.editeur__zone', ed);
  zone.focus();
  const s = getSelection();
  if (SELECTION_EDITEUR) { s.removeAllRanges(); s.addRange(SELECTION_EDITEUR); }
  let adresse = champ.value.trim();
  if (appliquer && adresse) {
    if (!/^(https?:\/\/|mailto:|tel:)/i.test(adresse)) adresse = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adresse) ? `mailto:${adresse}` : `https://${adresse}`;
    if (s.isCollapsed) document.execCommand('insertHTML', false, `<a href="${echapper(adresse)}">${echapper(adresse.replace(/^(https?:\/\/|mailto:|tel:)/i, ''))}</a>`);
    else document.execCommand('createLink', false, adresse);
  }
  form.hidden = true;
  SELECTION_EDITEUR = null;
  synchroniserEditeur(ed);
}

document.addEventListener('mousedown', ev => { if (ev.target.closest && ev.target.closest('.editeur__outil')) ev.preventDefault(); });   // la sélection reste dans le texte
document.addEventListener('click', ev => {
  const ed = editeurDe(ev.target);
  if (!ed) return;
  const b = ev.target.closest('[data-outil]');
  if (b) { commandeEditeur(ed, b.dataset.outil); return; }
  if (ev.target.closest('[data-lien-ok]')) fermerLienEditeur(ed, true);
  else if (ev.target.closest('[data-lien-annuler]')) fermerLienEditeur(ed, false);
});
document.addEventListener('input', ev => {
  const ed = editeurDe(ev.target);
  if (ed && ev.target.classList.contains('editeur__zone')) synchroniserEditeur(ed);
});
document.addEventListener('keydown', ev => {
  const ed = editeurDe(ev.target);
  if (!ed) return;
  if (ev.target.type === 'url') {
    if (ev.key === 'Enter') { ev.preventDefault(); fermerLienEditeur(ed, true); }
    else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fermerLienEditeur(ed, false); }
    return;
  }
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k' && ev.target.classList.contains('editeur__zone')) { ev.preventDefault(); ouvrirLienEditeur(ed); }
});
document.addEventListener('selectionchange', () => {
  const a = document.activeElement;
  const ed = editeurDe(a);
  if (ed && a.classList.contains('editeur__zone')) majOutilsEditeur(ed);
});
// Collage : on garde la mise en forme utile, jamais les styles ni les scripts d'ailleurs
document.addEventListener('paste', ev => {
  const zone = ev.target.closest && ev.target.closest('.editeur__zone');
  if (!zone || !ev.clipboardData) return;
  ev.preventDefault();
  const html = ev.clipboardData.getData('text/html');
  const brut = ev.clipboardData.getData('text/plain');
  if (html) document.execCommand('insertHTML', false, nettoyerRicheClient(html));
  else document.execCommand('insertText', false, brut);
  synchroniserEditeur(editeurDe(zone));
});
// Un champ caché reçoit le focus (erreur de validation) : on le donne à la zone de texte
document.addEventListener('focusin', ev => {
  if (ev.target.classList && ev.target.classList.contains('editeur__source')) { const z = $('.editeur__zone', editeurDe(ev.target)); if (z) z.focus(); }
});
