/* =====================================================================
   Création d'un événement, pas à pas (bureau).
   Un seul parcours, sans modèle par genre de fête : les mêmes questions pour une fête du village
   (visible sur le site, avec tarif et réservation) et pour un événement privé (réunion du bureau,
   des bénévoles… visible seulement dans l'espace bénévoles).
   Le tronc commun : nom, catégorie libre, dates, lieu, description, programme (ou ordre du jour),
   bénévoles (ou personnes attendues). Seul le public a un tarif, une réservation et une illustration.
   Les champs gardent les identifiants du formulaire de modification (ev-titre, ev-date…),
   si bien que l'enregistrement est le même.
   ===================================================================== */

// Les étapes : numéro (celui de la section de la page), nom, vrai si seulement pour le village
const ETAPES_EVT = [
  { n: 1, nom: 'Pour qui ?' },
  { n: 2, nom: 'L’essentiel' },
  { n: 3, nom: 'Description et programme' },
  { n: 4, nom: 'Tarif et réservation', public: true },
  { n: 5, nom: 'Dernier coup d’œil' },
];

// Qui voit l'événement : [valeur, titre, explication]
const VISIBILITES_EVT = [
  ['public', 'Pour le village', 'Visible sur le site, avec tarif et réservation.'],
  ['association', 'Association', 'Affiché sur le site, dans la rubrique « L’association » de la page Le comité (assemblée générale…).'],
  ['benevoles', 'Privé : bureau et bénévoles', 'Visible dans l’espace bénévoles, jamais sur le site.'],
  ['bureau', 'Privé : bureau seulement', 'Visible des membres du bureau, de personne d’autre.'],
];
const libelleVisibilite = v => (VISIBILITES_EVT.find(x => x[0] === v) || VISIBILITES_EVT[0])[1];

/* ---------- Petits outils d'heures ---------- */
const minutesDe = h => { const [a, b] = String(h || '0:0').split(':').map(Number); return (a || 0) * 60 + (b || 0); };
const heureTexte = m => { const x = Math.max(0, Math.min(1439, Math.round(m))); return `${Math.floor(x / 60)} h${x % 60 ? ` ${String(x % 60).padStart(2, '0')}` : ''}`; };
const enListe = (l, mot = 'et') => l.length < 2 ? (l[0] || '') : `${l.slice(0, -1).join(', ')} ${mot} ${l[l.length - 1]}`;

/* ---------- Public ou privé : ce qui change dans le formulaire (création et modification) ---------- */
const visibiliteDe = f => { const r = $('input[name=ev-visibilite]:checked', f); return r ? r.value : (f.dataset.visibilite || ''); };

// Montre ou cache ce qui ne concerne que le village (data-public) ou que le privé (data-prive)
function appliquerVisibilite(f) {
  const v = visibiliteDe(f);
  const prive = v === 'benevoles' || v === 'bureau' || v === 'association';
  $$('[data-public]', f).forEach(x => { x.hidden = prive; });
  $$('[data-prive]', f).forEach(x => { x.hidden = !prive; });
  // Le lien (visio, compte rendu) n'a pas sa place sur une page publique
  if (v === 'association') $$('[data-sans-asso]', f).forEach(x => { x.hidden = true; });
  const l = $('#ev-benevoles-lbl', f);
  if (l) l.textContent = prive ? 'Personnes attendues' : 'Appel aux bénévoles';
  const b = $('#ev-benevoles', f);
  if (b) b.placeholder = prive ? 'Les membres du bureau, les responsables de stand…' : 'Il manque des bras à la buvette.';
  // Modification : un événement privé qu'on rend public sera publié sur le site
  const al = $('#ev-publier-alerte', f);
  if (al) al.hidden = !(f.dataset.visibilite && f.dataset.visibilite !== 'public' && v === 'public');
  const c = $('#ev-resume-aide', f);
  if (c) c.textContent = prive ? 'Pourquoi on se réunit, en deux phrases.' : 'Affichée sur l’affiche, sur le site.';
}

/* ---------- Étapes ---------- */
const etapesActives = f => ETAPES_EVT.filter(e => !e.public || visibiliteDe(f) === 'public');
const assistantDerniere = f => Number(f.dataset.etape) === ETAPES_EVT[ETAPES_EVT.length - 1].n;

function pageAssistantFete() {
  const cartes = VISIBILITES_EVT.map(([k, titre, texte]) => `<label class="as-genre"><input type="radio" name="ev-visibilite" value="${k}"><span class="icone-tuile as-genre__illu" aria-hidden="true">${illu(k === 'public' ? 'village' : k === 'association' ? 'lampions' : k === 'bureau' ? 'cartes' : 'livre')}</span><span class="as-genre__txt"><b>${titre}</b><span>${texte}</span></span></label>`).join('');
  const champ = (cle, libelle, valeur, opts = {}) => champTexte(`ev-${cle}`, libelle, valeur, { erreur: 'À remplir.', ...opts });
  const categories = [...new Set([...EVENEMENTS, ...PRIVES].map(x => x.categorie).filter(Boolean))];
  return `${bandeCoulisses('evenements')}
  ${entete({ titre: 'Nouvel événement', chapo: 'En quelques étapes, pour le village, pour l’association ou en privé : les questions sont les mêmes.', retour: ['#/benevoles/evenements', 'Événements'] })}
  <section class="bloc bloc--serre"><div class="wrap--etroit">
    <form class="formulaire assistant" data-form="evenement" data-id="" data-etape="1" novalidate>
      <div class="assistant__tete">
        <p class="assistant__compteur" id="as-compteur" aria-live="polite">Étape 1 sur ${ETAPES_EVT.length} · ${ETAPES_EVT[0].nom}</p>
        <div class="assistant__barre" aria-hidden="true"><span id="as-barre" style="width:${100 / ETAPES_EVT.length}%"></span></div>
      </div>

      <section class="assistant__etape" data-etape="1" aria-labelledby="as-t1">
        <h2 class="h-moyen" id="as-t1" tabindex="-1">${ETAPES_EVT[0].nom}</h2>
        <p class="aide">Qui peut voir cet événement ? Vous pourrez le changer plus tard.</p>
        <fieldset class="groupe"><legend class="sr-only">Qui voit l’événement</legend><div class="as-genres">${cartes}</div></fieldset>
        <p class="erreur" id="as-genre-err" hidden>Choisissez qui voit l’événement pour continuer.</p>
      </section>

      <section class="assistant__etape" data-etape="2" aria-labelledby="as-t2" hidden>
        <h2 class="h-moyen" id="as-t2" tabindex="-1">${ETAPES_EVT[1].nom}</h2>
        <input type="hidden" id="ev-illu" value="village">
        <div class="grille-champs">
          ${champ('titre', 'Nom', '', { max: 80, erreur: 'Donnez un nom à l’événement.' })}
          ${champ('categorie', 'Catégorie', '', { max: 40, liste: 'ev-categories', facultatif: true })}
          <datalist id="ev-categories">${categories.map(c => `<option value="${val(c)}">`).join('')}</datalist>
        </div>
        <fieldset class="groupe groupe--quand"><legend class="legende">Début</legend>
          <div class="grille-champs">
            <div class="champ"><label for="ev-date">Jour</label><input id="ev-date" type="date" value="${dateParDefaut()}" min="${isoJour(jourZero())}" required aria-describedby="as-date-alerte ev-date-err"><p class="erreur" id="ev-date-err" hidden>Choisissez une date à venir.</p></div>
            ${champ('debut', 'Heure', '14:00', { type: 'time', erreur: 'Indiquez l’heure de début.' })}
          </div>
          <p class="aide as-alerte" id="as-date-alerte" hidden></p>
        </fieldset>
        <fieldset class="groupe groupe--quand"><legend class="legende">Fin</legend>
          <div class="grille-champs">
            <div class="champ"><label for="ev-dateFin">Jour</label><input id="ev-dateFin" type="date" value="${dateParDefaut()}" min="${dateParDefaut()}" required aria-describedby="ev-dateFin-err"><p class="erreur" id="ev-dateFin-err" hidden>La fin ne peut pas précéder le début.</p></div>
            ${champ('fin', 'Heure', '18:00', { type: 'time', erreur: 'Indiquez l’heure de fin, après le début.' })}
          </div>
          <p class="aide" id="as-duree" aria-live="polite"></p>
        </fieldset>
        ${champLieu('ev-lieu', 'Salle des fêtes')}
      </section>

      <section class="assistant__etape" data-etape="3" aria-labelledby="as-t3" hidden>
        <h2 class="h-moyen" id="as-t3" tabindex="-1">${ETAPES_EVT[2].nom}</h2>
        <div class="champ"><label for="ev-resume">Description</label><textarea id="ev-resume" rows="3" maxlength="300" required aria-describedby="ev-resume-aide ev-resume-err"></textarea><p class="aide" id="ev-resume-aide"></p><p class="erreur" id="ev-resume-err" hidden>Écrivez une courte description.</p></div>
        ${champDeroule([], 'Programme ou ordre du jour')}
        ${champTexte('ev-benevoles', '<span id="ev-benevoles-lbl">Appel aux bénévoles</span>', '', { max: 160, facultatif: true })}
        <div data-prive data-sans-asso hidden>${champTexte('ev-lien', 'Lien : visioconférence, document, compte rendu', '', { type: 'url', max: 300, facultatif: true, erreur: 'Ce lien doit commencer par https://' })}</div>
        <div class="grille-champs" data-public>
          ${champ('pourQui', 'Pour qui', 'Tout public', { max: 100 })}
          ${champ('acces', 'Accès', 'Plain-pied, parking à proximité', { max: 120 })}
        </div>
      </section>

      <section class="assistant__etape" data-etape="4" aria-labelledby="as-t4" hidden>
        <h2 class="h-moyen" id="as-t4" tabindex="-1">${ETAPES_EVT[3].nom}</h2>
        <label class="case"><input type="checkbox" id="ev-gratuit" checked> <span>Gratuit</span></label>
        <div class="grille-champs">
          ${champPrix('', true)}
        </div>
        <div class="champ"><label for="ev-tarifs">Détail des tarifs <span class="facultatif">(une ligne par tarif, facultatif)</span></label><textarea id="ev-tarifs" rows="3" aria-describedby="ev-tarifs-err"></textarea><p class="erreur" id="ev-tarifs-err" hidden>Huit tarifs au plus, de 120 caractères chacun.</p></div>
        <div class="champ"><label for="ev-helloasso">Lien de la billetterie HelloAsso <span class="facultatif">(facultatif)</span></label>
          <input id="ev-helloasso" type="url" value="" maxlength="300" placeholder="https://www.helloasso.com/associations/…" aria-describedby="ev-helloasso-aide ev-helloasso-err">
          <p class="aide" id="ev-helloasso-aide">Copiez l’adresse de la page publique de la campagne HelloAsso. Sans lien, l’événement affiche « Réservations bientôt ouvertes » et les visiteurs peuvent demander à être prévenus.</p>
          <p class="erreur" id="ev-helloasso-err" hidden>Ce lien doit commencer par https://www.helloasso.com/</p></div>
        <fieldset class="groupe"><legend class="legende">Réservations</legend>
          <div class="choix choix--2"><label><input type="radio" name="ev-statut" value="ouvert" checked> Ouvertes dès maintenant</label><label><input type="radio" name="ev-statut" value="bientot"> Bientôt (s’ouvrent à une date)</label></div></fieldset>
        <div id="ev-ouverture-champ" hidden><fieldset class="groupe groupe--quand"><legend class="legende">Ouverture des réservations</legend>
          <div class="grille-champs">
            ${champTexte('ev-ouverture', 'Jour', '', { type: 'date', erreur: 'Choisissez un jour d’ouverture, avant l’événement.', facultatif: true })}
            ${champTexte('ev-ouvertureHeure', 'Heure', '09:00', { type: 'time', erreur: 'Le jour de l’événement, l’heure doit précéder le début.', facultatif: true })}
          </div></fieldset></div>
      </section>

      <section class="assistant__etape" data-etape="5" aria-labelledby="as-t5" hidden>
        <h2 class="h-moyen" id="as-t5" tabindex="-1">${ETAPES_EVT[4].nom}</h2>
        <dl class="as-recap" id="as-recap"></dl>
        ${champImage()}
      </section>

      <p class="erreur erreur-envoi" id="ev-err" role="alert" hidden></p>
      <div class="boutons assistant__nav">
        <button class="btn" type="submit" id="as-suite">Continuer</button>
        <a class="btn btn--contour" id="as-annuler" href="#/benevoles/evenements">Annuler</a>
        <button class="btn btn--contour" type="button" id="as-retour" data-action="as-retour" hidden>${ICO.retour} Retour</button>
      </div>
    </form>
  </div></section>`;
}

/* ---------- Navigation ---------- */
function assistantAller(f, n, { focus = true } = {}) {
  const actives = etapesActives(f);
  const rang = Math.max(0, actives.findIndex(e => e.n === n));
  f.dataset.etape = n;
  $$('.assistant__etape', f).forEach(s => { s.hidden = Number(s.dataset.etape) !== n; });
  $('#as-compteur', f).textContent = `Étape ${rang + 1} sur ${actives.length} · ${actives[rang].nom}`;
  $('#as-barre', f).style.width = `${((rang + 1) / actives.length) * 100}%`;
  $('#as-retour', f).hidden = rang === 0;
  $('#as-annuler', f).hidden = rang !== 0;
  $('#as-suite', f).innerHTML = assistantDerniere(f) ? `${ICO.ok} Créer l’événement` : 'Continuer';
  if (n === 2) assistantAlerteDate(f);
  if (n === 3) majJoursDeroule(f);
  if (assistantDerniere(f)) assistantRecap(f);
  if (focus) { f.scrollIntoView({ block: 'start' }); $(`#as-t${n}`, f).focus({ preventScroll: true }); }
}

function assistantRecap(f) {
  const v = id => $(`#ev-${id}`, f).value.trim();
  const public_ = visibiliteDe(f) === 'public';
  const gratuit = $('#ev-gratuit', f).checked;
  const bientot = $('input[name=ev-statut]:checked', f).value === 'bientot';
  const programme = lireDeroule(f).length;
  const lignes = [
    ['Visible par', libelleVisibilite(visibiliteDe(f)).replace('Pour le village', 'Tout le monde, sur le site').replace(/^Association$/, 'Tout le monde, rubrique « L’association » du site')],
    ['Nom', v('titre')],
    v('categorie') ? ['Catégorie', v('categorie')] : null,
    ['Quand', v('dateFin') > v('date')
      ? `Du ${dateLongue(v('date'))} à ${heureTexte(minutesDe(v('debut')))} au ${dateLongue(v('dateFin'))} à ${heureTexte(minutesDe(v('fin')))}`
      : `${dateLongue(v('date'))}, de ${heureTexte(minutesDe(v('debut')))} à ${heureTexte(minutesDe(v('fin')))}`],
    ['Où', v('lieu')],
    public_ ? ['Illustration', v('image') ? 'Votre image' : 'Le dessin du village'] : null,
    public_ ? ['Tarif', gratuit ? 'Gratuit' : prixEuros(v('prix'))] : null,
    public_ ? ['Réservation', `${v('helloasso') ? 'En ligne (HelloAsso)' : 'Bientôt ouvertes (lien à ajouter)'}${bientot ? `, ouverte le ${dateLongue(v('ouverture'))}${v('ouvertureHeure') ? ` à ${heureTexte(minutesDe(v('ouvertureHeure')))}` : ''}` : ''}`] : null,
    ['Programme', programme ? `${programme} moment${programme > 1 ? 's' : ''}` : 'Pas de programme'],
  ].filter(Boolean);
  $('#as-recap', f).innerHTML = lignes.map(([k, t]) => `<div><dt>${k}</dt><dd>${echapper(t)}</dd></div>`).join('');
}

// Contrôle les champs d'une étape ; renvoie vrai si tout est bon
function assistantVerifier(f, n) {
  if (n === 1) { const ko = !visibiliteDe(f); $('#as-genre-err', f).hidden = !ko; return !ko; }
  const ids = { 2: ['titre', 'date', 'debut', 'dateFin', 'fin', 'lieu'], 3: ['resume', 'deroule', 'pourQui', 'acces', 'lien'], 4: ['prix', 'tarifs', 'helloasso', 'ouverture', 'ouvertureHeure'] }[n];
  const kos = ids ? verifierEvenement(f, lireFormEvenement(f), ids) : [];
  if (kos.length) { const k = $(`#ev-${kos[0]}`, f); if (k) k.focus(); }
  return !kos.length;
}

// Un champ en défaut dans une étape cachée : on y revient
function assistantMontrer(f, champ) {
  const etape = champ && champ.closest('.assistant__etape');
  if (etape && etape.hidden) assistantAller(f, Number(etape.dataset.etape), { focus: false });
}

function assistantSuivant(f) {
  const n = Number(f.dataset.etape);
  if (!assistantVerifier(f, n)) return;
  const actives = etapesActives(f);
  const k = actives.findIndex(e => e.n === n);
  if (k >= 0 && k < actives.length - 1) assistantAller(f, actives[k + 1].n);
}

function assistantPrecedent(f) {
  const actives = etapesActives(f);
  const k = actives.findIndex(e => e.n === Number(f.dataset.etape));
  if (k > 0) assistantAller(f, actives[k - 1].n);
}

/* ---------- Réactions de la page ---------- */
const dansAssistant = ev => ev.target.closest && ev.target.closest('form.assistant');
document.addEventListener('change', ev => {
  const f = dansAssistant(ev);
  if (!f) return;
  const t = ev.target;
  if (t.name === 'ev-visibilite') { $('#as-genre-err', f).hidden = true; appliquerVisibilite(f); return; }
  if (t.id === 'ev-date') { assistantAlerteDate(f); assistantSuivreFin(f); }
  if (t.id === 'ev-dateFin') t.dataset.perso = '1';
  if (t.id === 'ev-date' || t.id === 'ev-dateFin' || t.id === 'ev-debut' || t.id === 'ev-fin') assistantCoherence(f, t.id);
  if (t.id === 'ev-date' || t.id === 'ev-dateFin') majJoursDeroule(f);
  assistantDuree(f);
});
document.addEventListener('input', ev => {
  const f = dansAssistant(ev);
  if (f) assistantDuree(f);
});

const isoJour = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Rien avant aujourd'hui ; la fin n'est jamais avant le début (jour, puis heure si c'est le même jour)
function assistantCoherence(f, source) {
  const date = $('#ev-date', f), dateFin = $('#ev-dateFin', f);
  const debut = $('#ev-debut', f), fin = $('#ev-fin', f);
  const aujourdhui = isoJour(jourZero());
  if (date.value && date.value < aujourdhui) date.value = aujourdhui;
  dateFin.min = date.value || aujourdhui;
  if (date.value && dateFin.value < date.value) dateFin.value = date.value;
  if (date.value && dateFin.value === date.value && debut.value && fin.value && fin.value <= debut.value) {
    if (source === 'ev-fin') return; // l'utilisateur corrigera ; la validation signalera l'erreur
    const [h, m] = debut.value.split(':').map(Number);
    const total = h * 60 + m + 60;
    if (total >= 24 * 60) {
      const d = new Date(`${date.value}T00:00`);
      d.setDate(d.getDate() + 1);
      dateFin.value = isoJour(d);
      fin.value = `${String(Math.floor((total - 1440) / 60)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    } else {
      fin.value = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
  }
  assistantDuree(f);
}

// La date de fin suit la date de début tant qu'on n'y a pas touché (ou si elle passerait avant)
function assistantSuivreFin(f) {
  const fin = $('#ev-dateFin', f);
  const date = $('#ev-date', f).value;
  if (date && (fin.dataset.perso !== '1' || fin.value < date)) fin.value = date;
}

// Dit en clair la durée, pour repérer une erreur de jour
function assistantDuree(f) {
  const el = $('#as-duree', f);
  const date = $('#ev-date', f).value, dateFin = $('#ev-dateFin', f).value;
  const deb = $('#ev-debut', f).value, fin = $('#ev-fin', f).value;
  if (!date || !dateFin || !deb || !fin) { el.textContent = ''; return; }
  const jours = Math.round((new Date(dateFin) - new Date(date)) / 864e5);
  el.textContent = jours > 0 ? `L’événement dure ${jours + 1} jours : il se termine ${jours === 1 ? 'le lendemain' : `${jours} jours plus tard`}.` : '';
}

// Prévient si un autre événement a lieu le même jour (publics et privés : le bureau voit tout)
function assistantAlerteDate(f) {
  const date = $('#ev-date', f).value;
  const memes = date ? [...EVENEMENTS, ...PRIVES].filter(e => e.date === date) : [];
  const el = $('#as-date-alerte', f);
  el.hidden = !memes.length;
  el.textContent = memes.length ? `Attention : ${enListe(memes.map(e => `« ${e.titre} »`))} ${memes.length > 1 ? 'ont' : 'a'} déjà lieu ce jour-là.` : '';
}

/* ---------- Illustration : dépôt d'une image, aperçu, envoi (création et modification) ---------- */
const formImage = el => el.closest && el.closest('form[data-form="evenement"]');

// L'aperçu suit l'image enregistrée dans le champ caché (ou le dessin du village)
function apercuImage(f, locale) {
  const id = $('#ev-image', f).value;
  $('#ev-apercu', f).innerHTML = locale ? `<img class="illu-perso" src="${locale}" alt="">` : id ? imagePerso(id) : illu('village', 'illu--vivant');
  $('#ev-image-retirer', f).hidden = !id;
}

// Aperçu en données (la politique de sécurité du site n'autorise pas les adresses « blob: »)
const blobEnDonnees = blob => new Promise((ok, ko) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = ko; l.readAsDataURL(blob); });

async function deposerImage(f, fichier) {
  const depot = $('#ev-depot', f);
  const echec = () => { marquer(null, $('#ev-image-err', f), true); apercuImage(f); };
  marquer(null, $('#ev-image-err', f), false);
  if (!fichier || !/^image\//.test(fichier.type)) { echec(); return; }
  depot.setAttribute('aria-busy', 'true');
  try {
    const blob = await reduirePhoto(fichier, 800, 0.85, true);
    const apercu = await blobEnDonnees(blob);
    apercuImage(f, apercu);   // l'aperçu s'affiche tout de suite, avant l'envoi
    const fd = new FormData();
    fd.append('fichier', blob, 'illustration.jpg');
    const r = await appelApi('POST', '/api/espace/evenement-image', fd);
    if (r.statut === 401) { sessionExpiree(); return; }
    if (!r.ok) { echec(); return; }
    $('#ev-image', f).value = r.donnees.image;
    apercuImage(f, apercu);
    if (assistantDerniere(f)) assistantRecap(f);
  } catch (e) { echec(); } finally { depot.removeAttribute('aria-busy'); }
}

function retirerImage(f) {
  $('#ev-image', f).value = '';
  marquer(null, $('#ev-image-err', f), false);
  apercuImage(f);
  if (f.classList.contains('assistant') && assistantDerniere(f)) assistantRecap(f);
}

document.addEventListener('change', ev => {
  if (ev.target.id !== 'ev-image-fichier') return;
  const f = formImage(ev.target);
  if (f) deposerImage(f, ev.target.files[0]).then(() => { ev.target.value = ''; });
});
['dragenter', 'dragover'].forEach(nom => document.addEventListener(nom, ev => {
  const d = ev.target.closest && ev.target.closest('#ev-depot');
  if (!d) return;
  ev.preventDefault();
  d.classList.add('depot--survol');
}));
document.addEventListener('dragleave', ev => {
  const d = ev.target.closest && ev.target.closest('#ev-depot');
  if (d && !d.contains(ev.relatedTarget)) d.classList.remove('depot--survol');
});
document.addEventListener('drop', ev => {
  const d = ev.target.closest && ev.target.closest('#ev-depot');
  if (!d) return;
  ev.preventDefault();
  d.classList.remove('depot--survol');
  const f = formImage(d);
  if (f && ev.dataTransfer.files[0]) deposerImage(f, ev.dataTransfer.files[0]);
});
