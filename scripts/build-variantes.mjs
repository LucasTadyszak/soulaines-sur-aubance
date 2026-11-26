/* Variantes de design (desktop) : 3 pistes visuelles pour l'accueil et le haut de la page « Le comité ».
   Usage : node scripts/build-variantes.mjs   ->  maquettes/variantes/*.html
   Les captures se font ensuite avec maquettes/variantes/captures.cjs */
import fs from 'node:fs';
import { chemin } from './lib.mjs';

const src = fs.readFileSync(chemin('src/illus.js'), 'utf8');
const { illu, ICO } = new Function(`${src}; return { illu, ICO };`)();
const OUT = chemin('maquettes/variantes');

const EVTS = [
  { id: 'belote', titre: 'Concours de belote', sous: 'Tournoi en équipes', j: '23', m: 'janv.', lieu: 'Salle des fêtes', h: '14 h', prix: '10 €', illu: 'cartes', cta: 'Je réserve ma place' },
  { id: 'rando', titre: 'La Petite Vadrouille', sous: 'Randonnée – 5 km ou 12 km', j: '10', m: 'avril', lieu: 'Salle des fêtes', h: '9 h', prix: 'Gratuit', illu: 'rando', cta: 'Je m’inscris' },
  { id: 'petanque', titre: 'Pointer, tirer et partager !', sous: 'Concours de pétanque', j: '1er', m: 'mai', lieu: 'Terrain du bourg', h: '14 h', prix: 'Gratuit', illu: 'boules', cta: 'Je m’inscris' },
  { id: 'vagabond', titre: 'Vagabond’arts', sous: 'Concerts et animations', j: '27', m: 'juin', lieu: 'Rues du bourg', h: '15 h', prix: '8 €', illu: 'guitare', cta: 'Je réserve ma place' },
  { id: 'guinguette', titre: 'Guinguette de la Pièce de Colombe', sous: 'Dîner et bal en plein air', j: '14', m: 'juillet', lieu: 'Pièce de Colombe', h: '19 h', prix: '15 €', illu: 'lampions', cta: 'Je réserve ma place' },
];
const ALBUMS = [
  ['Soulaines Ran’conte', 'Octobre 2026', 'livre'], ['Guinguette de la Pièce de Colombe', 'Juillet 2026', 'lampions'],
  ['Vagabond’arts', 'Juin 2026', 'guitare'], ['Pointer, tirer et partager !', 'Mai 2026', 'boules'],
];
const COMITE_TITRE = 'Une association engagée pour son village';
const COMITE_TEXTE = 'Porté par l’énergie de bénévoles passionnés, le Comité des fêtes de Soulaines-sur-Aubance a pour vocation première de resserrer les liens entre toutes les générations. À travers l’organisation d’événements culturels, sportifs et festifs, nous mettons à l’honneur notre patrimoine historique et nos magnifiques espaces naturels. Chaque rencontre est une invitation au partage, au rire et à la convivialité.';

/* ---------- Gabarits communs ---------- */
const NAV = ['Accueil', 'Réservations', 'Retour en images', 'Le comité', 'Nous contacter'];
const entete = (actif) => `<header class="entete"><div class="wrap entete__in">
  <a class="marque" href="#"><img src="logo.webp" alt=""><span><b>Comité des Fêtes</b><small>Soulaines-sur-Aubance</small></span></a>
  <nav class="nav">${NAV.map(n => `<a${n === actif ? ' class="actif"' : ''} href="#">${n}</a>`).join('')}
  <a class="nav__espace" href="#">${ICO.cadenas || ''} Espace collaboratif</a></nav>
</div></header>`;

const bandeau = (titre, sous) => `<section class="bandeau"><img src="village.jpg" alt="Soulaines-sur-Aubance, son église et ses vignes">
  <div class="bandeau__voile"></div>
  <div class="wrap bandeau__txt"><h1>${titre}</h1>${sous ? `<p>${sous}</p>` : ''}</div></section>`;

const vedette = (e) => `<article class="vedette">
  <div class="tuile"><small>${e.m}</small><b>${e.j}</b></div>
  <div class="vedette__txt"><p class="vedette__sur">Prochaine fête <span class="statut">J-58</span></p>
    <h2>${e.titre}</h2><p class="meta">${e.lieu} / ${e.h}</p></div>
  <div class="vedette__act"><p class="prix"><b>${e.prix}</b><small>par équipe</small></p><a class="btn" href="#">${e.cta}</a>
    <a class="lien" href="#">${ICO.agenda} Ajouter à mon agenda</a></div>
  <div class="vedette__illu cw">${illu(e.illu)}</div>
</article>`;

const lienSuite = `<p class="lien-suite"><a class="lien" href="#">Tous nos évènements à venir ${ICO.suivant}</a></p>`;

const coupDeMain = `<section class="bloc"><div class="wrap"><div class="coupdemain">
  <div><h2>Envie de donner<br>un coup de main ?</h2><p class="chapo">Même deux heures, ça compte.</p>
  <div class="boutons"><a class="btn" href="#">${ICO.benevole} Je deviens bénévole</a><a class="btn btn--2" href="#">J’adhère au comité</a></div></div>
  <div class="coupdemain__illu cw">${illu('foule')}</div></div></div></section>`;

const albums = `<section class="bloc"><div class="wrap"><div class="entete-bloc"><h2>Retour en images</h2><a class="lien" href="#">Tous les albums</a></div>
  <ul class="albums">${ALBUMS.map(([t, d, i], k) => `<li><div class="album__img cw cw-${k}">${illu(i)}</div><b>${t}</b><small>${d}</small></li>`).join('')}</ul></div></section>`;

const lettre = `<section class="bloc"><div class="wrap"><div class="lettre"><h2>La lettre du comité</h2>
  <form><label>Votre e-mail<span><input placeholder="prenom.nom@exemple.fr"><button class="btn" type="button">Je m’abonne</button></span></label></form></div></div></section>`;

const pied = `<footer class="pied"><div class="wrap pied__in">
  <div class="marque"><img src="logo.webp" alt=""><span><b>Comité des Fêtes</b><small>Soulaines-sur-Aubance</small></span></div>
  <div><h3>Nous joindre</h3><p>${ICO.tel || ''} 02 41 00 00 00</p><p>${ICO.lettre} contact@exemple.fr</p></div>
  <div><h3>Nous suivre</h3><p>Facebook</p><p>Instagram</p></div>
  <div><h3>Le site</h3><p>Espace bénévoles</p><p>Accessibilité</p><p>Mentions légales</p></div>
</div><p class="wrap pied__bas">© 2026 Comité des Fêtes de Soulaines-sur-Aubance</p></footer>`;

const valeurs = `<ul class="valeurs">
  <li><span class="cw">${illu('foule')}</span><h3>Se retrouver</h3><p>Entre voisins, anciens et nouveaux.</p></li>
  <li><span class="cw">${illu('boules')}</span><h3>Pour tous les âges</h3><p>Des tarifs doux, beaucoup de gratuit.</p></li>
  <li><span class="cw">${illu('rando')}</span><h3>Avec les gens d’ici</h3><p>Producteurs et artistes du coin.</p></li>
  <li><span class="cw">${illu('lampions')}</span><h3>Donner un coup de main</h3><p>Deux heures comptent déjà.</p></li></ul>`;

const bureau = `<section class="bloc"><div class="wrap"><h2 class="titre-bloc">Le bureau</h2><ul class="bureau">${
  [['Martine', 'Présidente'], ['Karim', 'Vice-président'], ['Bernard', 'Trésorier'], ['Sophie', 'Secrétaire'], ['Hélène', 'Secrétaire adjointe'], ['Jean-Paul', 'Membre du bureau']]
    .map(([p, f], k) => `<li><span class="visage v${k}">${p[0]}</span><b>${p}</b><small>${f}</small></li>`).join('')}</ul></div></section>`;

const carteEvt = (e, k) => `<li class="carte-evt"><div class="carte-evt__img cw cw-${k}">${illu(e.illu)}<span class="drapeau"><b>${e.j}</b>${e.m}</span></div>
  <h3>${e.titre}</h3><p>${e.sous}</p><a class="btn btn--petit" href="#">${e.cta}</a></li>`;

/* ---------- Styles communs (structure) ---------- */
const BASE = `
*{box-sizing:border-box}html,body{margin:0}body{font-family:var(--texte);color:var(--encre);background:var(--fond);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}ul{list-style:none;margin:0;padding:0}h1,h2,h3,p{margin:0}
.wrap{max-width:1160px;margin:0 auto;padding:0 40px}
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;vertical-align:-3px}
.illu{width:100%;height:100%;display:block;overflow:visible}
.illu .i1{fill:var(--i1)}.illu .i2{fill:var(--i2)}.illu .ik{fill:var(--ik)}.illu .ip{fill:var(--ip)}
.illu .t1{fill:none;stroke:var(--i1)}.illu .t2{fill:none;stroke:var(--i2)}.illu .tk{fill:none;stroke:var(--ik)}
.illu text{font-family:var(--texte);font-weight:800}
.cw{--i1:var(--vert);--i2:var(--accent);--ik:var(--carte);--ip:var(--carte)}
/* en-tête : logo agrandi (32 px -> 64 px) */
.entete{position:relative;z-index:5;background:var(--entete-fond);backdrop-filter:blur(12px);border-bottom:1px solid var(--entete-trait)}
.entete__in{display:flex;align-items:center;justify-content:space-between;height:96px}
.marque{display:flex;align-items:center;gap:14px}.marque img{width:68px;height:68px;border-radius:50%;box-shadow:0 2px 10px rgba(0,0,0,.12);background:#fff}
.marque b{display:block;font-size:19px;letter-spacing:-.01em;color:var(--titre)}.marque small{font-size:13.5px;color:var(--doux-txt)}
.nav{display:flex;align-items:center;gap:28px;font-size:15px;font-weight:500;color:var(--nav)}
.nav a.actif{color:var(--titre);font-weight:700;box-shadow:inset 0 -3px 0 var(--accent);padding:6px 0}
.nav__espace{display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:999px;background:var(--btn2-fond);color:var(--btn2-txt)!important;font-weight:700}
/* bandeau photo */
.bandeau{position:relative;height:460px;overflow:hidden}
.bandeau img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 45%}
.bandeau__voile{position:absolute;inset:0;background:var(--voile)}
.bandeau__txt{position:relative;height:100%;display:flex;flex-direction:column;justify-content:flex-end;padding-bottom:64px}
.bandeau h1{font-family:var(--titres);font-size:76px;line-height:.98;letter-spacing:-.03em;color:#fff;max-width:720px;text-shadow:0 2px 24px rgba(0,0,0,.25)}
.bandeau p{color:#fff;font-size:20px;margin-top:14px;opacity:.95}
.btn{display:inline-flex;align-items:center;gap:8px;padding:13px 22px;border-radius:999px;background:var(--btn-fond);color:var(--btn-txt);font-weight:700;font-size:15px;border:0;white-space:nowrap;box-shadow:var(--btn-ombre)}
.btn--2{background:var(--btn2-fond);color:var(--btn2-txt);box-shadow:none}.btn--petit{padding:9px 16px;font-size:14px}
.lien{display:inline-flex;align-items:center;gap:6px;color:var(--lien);font-weight:700;font-size:15px}
.bloc{padding:44px 0}
h2{font-family:var(--titres);color:var(--titre);letter-spacing:-.02em}
.carte{background:var(--carte);border-radius:var(--r);box-shadow:var(--ombre)}
.vedette{display:grid;grid-template-columns:auto 1.1fr 1fr 190px;gap:28px;align-items:center;padding:40px;background:var(--carte);border-radius:var(--r);box-shadow:var(--ombre);border:var(--carte-trait)}
.tuile{width:66px;text-align:center;border-radius:14px;background:var(--tuile-fond);padding:8px 0;align-self:start;color:var(--tuile-txt)}
.tuile small{display:block;text-transform:uppercase;font-size:11.5px;font-weight:800;color:var(--tuile-mois);letter-spacing:.04em}.tuile b{font-size:32px;font-weight:600;line-height:1.1}
.vedette__sur{color:var(--rouge);font-weight:700;font-size:15px}.statut{background:var(--rouge-fond);padding:2px 9px;border-radius:999px;margin-left:6px;font-size:13px}
.vedette h2{font-size:40px;line-height:1.05;margin:6px 0 10px}.meta{color:var(--doux-txt);font-size:15px}
.vedette__act{display:grid;grid-template-columns:auto auto;gap:14px 16px;align-items:center;justify-content:start}
.prix b{display:block;font-size:22px}.prix small{color:var(--doux-txt);font-size:12.5px}.vedette__act .lien{grid-column:1/-1}
.vedette__illu{height:150px}
.lien-suite{text-align:center;margin-top:22px}
.coupdemain{display:grid;grid-template-columns:1fr 260px;align-items:center;gap:40px;padding:44px;border-radius:var(--r);background:var(--panneau);box-shadow:var(--ombre)}
.coupdemain h2{font-size:38px;line-height:1.08}.chapo{font-size:19px;color:var(--doux-txt);margin:10px 0 22px}.boutons{display:flex;gap:12px}
.coupdemain__illu{height:200px}
.entete-bloc{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:22px}.entete-bloc h2{font-size:38px}
.albums{display:grid;grid-template-columns:repeat(4,1fr);gap:20px}
.album__img{aspect-ratio:4/5;border-radius:var(--r);overflow:hidden;margin-bottom:12px;padding:18px;box-shadow:var(--ombre)}
.albums b{display:block;font-size:16px;color:var(--titre)}.albums small{color:var(--doux-txt);font-size:14px}
.lettre{display:grid;grid-template-columns:1fr 1.1fr;align-items:center;gap:30px;padding:36px 44px;border-radius:var(--r);background:var(--carte);box-shadow:var(--ombre)}
.lettre h2{font-size:34px}.lettre label{font-weight:700;font-size:15px}.lettre label span{display:flex;gap:10px;margin-top:8px}
.lettre input{flex:1;font:inherit;font-weight:400;padding:13px 16px;border-radius:12px;border:1.5px solid var(--entete-trait);background:#fff}
.pied{margin-top:30px;padding:50px 0 26px;background:var(--pied-fond);color:var(--pied-txt)}
.pied__in{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:30px}.pied h3{font-size:13px;margin-bottom:12px}.pied p{font-size:14.5px;margin-bottom:10px}
.pied .marque b{color:inherit}.pied .marque small{color:inherit;opacity:.75}
.pied__bas{font-size:13px;opacity:.7;margin-top:30px;padding-top:20px;border-top:1px solid rgba(127,127,127,.25)}
/* comité */
.intro{padding:56px 0 30px}.intro__grille{display:grid;grid-template-columns:1.25fr .9fr;gap:56px;align-items:center}
.surtitre{font-weight:800;text-transform:uppercase;letter-spacing:.1em;font-size:13px;color:var(--accent-fonce)}
.intro h1{font-family:var(--titres);font-size:64px;letter-spacing:-.03em;color:var(--titre);margin:8px 0 18px;line-height:1}
.intro h2{font-size:34px;line-height:1.1;color:var(--vert-titre);margin-bottom:16px}
.intro p.texte{font-size:18px;line-height:1.65;color:var(--texte-c)}
.intro__photo{border-radius:var(--r);overflow:hidden;box-shadow:var(--ombre);aspect-ratio:4/3.4}.intro__photo img{width:100%;height:100%;object-fit:cover}
.valeurs{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
.valeurs li{background:var(--carte);border-radius:var(--r);padding:22px;box-shadow:var(--ombre)}
.valeurs .cw{display:block;width:56px;height:56px;border-radius:14px;background:var(--tuile-fond);padding:6px;margin-bottom:14px}
.valeurs h3{font-size:17px;color:var(--titre);margin-bottom:4px}.valeurs p{font-size:14.5px;color:var(--doux-txt);line-height:1.45}
.titre-bloc{font-size:36px;margin-bottom:24px}
.bureau{display:grid;grid-template-columns:repeat(6,1fr);gap:16px;text-align:center}
.visage{display:grid;place-items:center;width:96px;height:96px;margin:0 auto 10px;border-radius:50%;font-size:38px;font-weight:700;color:#fff}
.bureau b{display:block;color:var(--titre)}.bureau small{color:var(--doux-txt);font-size:14px}
.carte-evt{background:var(--carte);border-radius:var(--r);box-shadow:var(--ombre);padding:10px 10px 18px;text-align:center}
.carte-evt__img{position:relative;height:170px;border-radius:calc(var(--r) - 6px);padding:14px 30px;margin-bottom:14px}
.drapeau{position:absolute;left:-6px;top:-6px;display:flex;flex-direction:column;align-items:center;justify-content:center;width:68px;height:66px;border-radius:12px 12px 12px 4px;background:var(--drapeau);color:#fff;font-weight:700;font-size:15px;line-height:1;box-shadow:0 4px 10px rgba(0,0,0,.18)}
.drapeau b{font-size:26px}
.carte-evt h3{font-size:16.5px;color:var(--titre);min-height:42px;display:flex;align-items:center;justify-content:center;padding:0 6px}.carte-evt p{font-size:14px;color:var(--doux-txt);margin:4px 0 14px}
`;

/* ---------- Les trois pistes ---------- */
const VARIANTES = [
  {
    id: 'a', nom: 'Soleil de fête',
    fonts: 'family=Inter:wght@400;500;600;700;800',
    css: `:root{--texte:Inter,system-ui,sans-serif;--titres:Inter,system-ui,sans-serif;--r:24px;
      --vert:#167A4B;--vert-titre:#167A4B;--accent:#F4A62A;--accent-fonce:#D9480F;--encre:#1F2A24;--titre:#14231B;--doux-txt:#5B6660;--texte-c:#3B4740;
      --fond:#FFF8EC;--carte:#FFFFFF;--carte-trait:0;--ombre:0 10px 30px rgba(166,96,20,.10),0 1px 3px rgba(0,0,0,.05);
      --entete-fond:rgba(255,251,242,.92);--entete-trait:#F3DFC0;--nav:#3E4A43;--lien:#167A4B;
      --btn-fond:#167A4B;--btn-txt:#fff;--btn-ombre:0 6px 16px rgba(22,122,75,.28);--btn2-fond:#FFE7B8;--btn2-txt:#7A4A00;
      --tuile-fond:#FFF1D6;--tuile-txt:#14231B;--tuile-mois:#D9480F;--rouge:#D9480F;--rouge-fond:#FFE3D3;
      --panneau:linear-gradient(120deg,#FFE9C7 0%,#FFD9C9 55%,#FFC9D6 100%);--pied-fond:#167A4B;--pied-txt:#EAF7EF;
      --voile:linear-gradient(180deg,rgba(0,0,0,0) 35%,rgba(20,35,27,.55) 100%),linear-gradient(90deg,rgba(244,166,42,.28),rgba(0,0,0,0) 60%);--drapeau:#167A4B}
      body{background:
        radial-gradient(600px 400px at 6% 32%,rgba(255,196,77,.35),transparent 70%),
        radial-gradient(700px 500px at 96% 52%,rgba(255,138,128,.25),transparent 70%),
        radial-gradient(700px 500px at 10% 82%,rgba(102,204,153,.25),transparent 70%),
        radial-gradient(600px 400px at 90% 96%,rgba(255,196,77,.30),transparent 70%),#FFF8EC}
      .bandeau h1 span{color:#FFD166}
      .cw-0{background:#FFE7B8}.cw-1{background:#D7F0E1}.cw-2{background:#FFD9CF}.cw-3{background:#DDE9FF}
      .cw-0,.cw-1,.cw-2,.cw-3{--ik:transparent;--ip:transparent}
      .v0{background:#167A4B}.v1{background:#F4A62A}.v2{background:#E8604C}.v3{background:#3A86C8}.v4{background:#8E5CC2}.v5{background:#2BA59A}
      .vedette{border-top:6px solid #F4A62A}`,
    titre: 'Faisons vivre <span>notre village.</span>',
  },
  {
    id: 'b', nom: 'Vignes et tuffeau',
    fonts: 'family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700;800',
    css: `:root{--texte:Inter,system-ui,sans-serif;--titres:Fraunces,Georgia,serif;--r:20px;
      --vert:#3F7D2C;--vert-titre:#3F7D2C;--accent:#E9B949;--accent-fonce:#5A7C2E;--encre:#26302A;--titre:#25333F;--doux-txt:#5F6B70;--texte-c:#3E4A50;
      --fond:#F5F1E6;--carte:#FFFDF7;--carte-trait:1px solid #EAE2CC;--ombre:0 12px 32px rgba(60,80,50,.10),0 1px 2px rgba(0,0,0,.04);
      --entete-fond:rgba(255,253,247,.94);--entete-trait:#E6DEC6;--nav:#44525C;--lien:#3F7D2C;
      --btn-fond:#3F7D2C;--btn-txt:#fff;--btn-ombre:0 6px 16px rgba(63,125,44,.25);--btn2-fond:#E3EEF7;--btn2-txt:#2E5A7E;
      --tuile-fond:#EAF2DD;--tuile-txt:#25333F;--tuile-mois:#3F7D2C;--rouge:#B5532A;--rouge-fond:#F6E2D4;
      --panneau:linear-gradient(120deg,#E7F1FA 0%,#EEF5E1 100%);--pied-fond:#2F3E4A;--pied-txt:#E8EEF2;
      --voile:linear-gradient(180deg,rgba(47,62,74,0) 40%,rgba(30,45,30,.55) 100%);--drapeau:#3F7D2C}
      body{background:linear-gradient(180deg,#DCEEFB 0px,#EEF4F2 700px,#F3F2E4 1400px,#EAF3DA 100%)}
      .bandeau{height:500px;margin:24px auto 0;max-width:1240px;border-radius:28px}
      .bandeau h1{font-weight:700;letter-spacing:-.01em}
      .cw-0{background:#E3EEF7}.cw-1{background:#EAF2DD}.cw-2{background:#F6EBD0}.cw-3{background:#E9E5F2}
      .cw-0,.cw-1,.cw-2,.cw-3{--ik:transparent;--ip:transparent}
      .v0{background:#3F7D2C}.v1{background:#5C7FA3}.v2{background:#C08A2D}.v3{background:#6E9A3E}.v4{background:#8B6F55}.v5{background:#4A6C80}
      .vedette h2,.coupdemain h2,.entete-bloc h2,.lettre h2{font-weight:700;letter-spacing:-.01em}
      .feuille{position:absolute;pointer-events:none}`,
    titre: 'Faisons vivre notre village',
    sous: 'Fêtes, balades et rencontres, entre vignes et coteaux de l’Aubance.',
  },
  {
    id: 'c', nom: 'Guinguette chatoyante',
    fonts: 'family=Caveat+Brush&family=Kalam:wght@400;700&family=Inter:wght@400;500;600;700;800',
    css: `:root{--texte:Inter,system-ui,sans-serif;--titres:'Caveat Brush',cursive;--r:22px;
      --vert:#1E6B4A;--vert-titre:#1E6B4A;--accent:#F2A93B;--accent-fonce:#1E6B4A;--encre:#1F2D27;--titre:#123C36;--doux-txt:#55635D;--texte-c:#33413B;
      --fond:#F4FAF3;--carte:#FFFFFF;--carte-trait:0;--ombre:0 10px 28px rgba(30,107,74,.12),0 1px 2px rgba(0,0,0,.05);
      --entete-fond:rgba(255,255,255,.95);--entete-trait:#DDEEDF;--nav:#2E3F38;--lien:#1E6B4A;
      --btn-fond:#1E6B4A;--btn-txt:#fff;--btn-ombre:0 6px 16px rgba(30,107,74,.3);--btn2-fond:#FFF0CF;--btn2-txt:#8A5300;
      --tuile-fond:#EAF5E4;--tuile-txt:#123C36;--tuile-mois:#C7461F;--rouge:#C7461F;--rouge-fond:#FFE5D6;
      --panneau:linear-gradient(110deg,#FFF6DD 0%,#FDE7F1 50%,#E3F4EE 100%);--pied-fond:#123C36;--pied-txt:#E3F4EE;
      --voile:linear-gradient(90deg,rgba(0,0,0,0) 45%,rgba(0,0,0,.05) 100%);--drapeau:#6E9B2F}
      body{background:
        radial-gradient(circle at 12% 18%,rgba(242,169,59,.18) 0 120px,transparent 260px),
        radial-gradient(circle at 92% 40%,rgba(230,82,140,.12) 0 140px,transparent 300px),
        radial-gradient(circle at 6% 70%,rgba(64,170,190,.14) 0 120px,transparent 280px),
        linear-gradient(180deg,#FFFFFF 0,#F4FAF3 600px,#EEF7EE 100%)}
      h2{font-weight:400;letter-spacing:0}
      .entete__in{height:110px}.marque img{width:84px;height:84px}
      .marque b{font-family:'Caveat Brush',cursive;font-size:34px;font-weight:400;color:#123C36;line-height:1}
      .marque small{font-family:'Caveat Brush',cursive;font-size:22px;color:#6E9B2F}
      .slogan{font-family:'Caveat Brush',cursive;font-size:30px;color:#123C36;position:relative}
      .slogan:after{content:'';position:absolute;left:0;right:0;bottom:-6px;height:6px;border-radius:6px;background:linear-gradient(90deg,#F2A93B,#F6C453)}
      .nav-ligne{background:#fff;border-bottom:1px solid #DDEEDF}
      .nav-ligne .nav{justify-content:center;height:58px;gap:36px}
      .nav-ligne .nav a.actif{background:#1E6B4A;color:#fff;box-shadow:none;padding:10px 20px;border-radius:12px}
      .bandeau{height:420px}
      .bandeau__txt{justify-content:center;align-items:flex-end;padding:0 40px}
      .bulle{background:rgba(255,255,255,.82);backdrop-filter:blur(6px);border-radius:22px;padding:26px 36px;text-align:center;box-shadow:0 12px 30px rgba(0,0,0,.15)}
      .bulle h1{font-family:'Caveat Brush',cursive;font-weight:400;font-size:58px;color:#123C36;text-shadow:none;letter-spacing:0;line-height:1.05}
      .bulle i{display:block;height:6px;width:70%;margin:10px auto 0;border-radius:6px;background:linear-gradient(90deg,#F2A93B,#F6C453)}
      .sep{display:flex;align-items:center;gap:22px;margin:0 0 26px}.sep:before,.sep:after{content:'';flex:1;height:2px;background:#BFDCC5}
      .sep h2{font-size:52px;color:#123C36}.sep .eclat{color:#F2A93B;font-size:28px}
      .evts{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
      .cw-0{background:linear-gradient(160deg,#D8F0D0,#A9D99B)}.cw-1{background:linear-gradient(160deg,#FFF0C9,#F5D37F)}
      .cw-2{background:linear-gradient(160deg,#FFD2E6,#C8A2FF 60%,#8FD3FF)}.cw-3{background:linear-gradient(160deg,#28385C,#5A3C7A)}
      .cw-4{background:linear-gradient(160deg,#CFEBD7,#7FC29A)}
      .cw-0,.cw-1,.cw-2,.cw-4{--ik:transparent;--ip:transparent}
      .cw-3{--i1:#FFD166;--i2:#FF8FB1;--ik:transparent;--ip:transparent}
      .tuiles{display:grid;grid-template-columns:repeat(5,1fr);gap:18px;padding:30px;border-radius:28px;background:#E6F4E2}
      .tuiles li{background:#FFFDF6;border-radius:22px;padding:22px 16px;text-align:center;box-shadow:0 4px 14px rgba(30,107,74,.08)}
      .tuiles .ico{width:34px;height:34px;color:#1E6B4A;stroke-width:1.6}.tuiles .coeur .ico{color:#E0475E}
      .tuiles b{display:block;font-family:Kalam,cursive;font-size:21px;color:#123C36;margin:8px 0 4px}
      .tuiles p{font-family:Kalam,cursive;font-size:16px;color:#3E4F48;line-height:1.25}
      .tuiles p:after{content:'';display:block;width:60%;height:4px;border-radius:4px;margin:10px auto 0;background:#F2A93B}
      .vedette{border:2px solid #CFE6D3}
      .vedette h2{font-family:Inter;font-weight:800;font-size:34px;letter-spacing:-.02em}
      .coupdemain h2{font-size:48px;line-height:1}
      .entete-bloc h2,.lettre h2{font-size:46px}
      .intro h1{font-family:'Caveat Brush',cursive;font-weight:400;font-size:80px;letter-spacing:0}
      .titre-bloc{font-size:48px}
      .v0{background:#1E6B4A}.v1{background:#F2A93B}.v2{background:#E6528C}.v3{background:#40AABE}.v4{background:#6E9B2F}.v5{background:#8E5CC2}`,
    titre: 'Ensemble, animons notre commune !',
  },
];


/* ---------- Espacements serrés, calqués sur le visuel de référence ----------
   contenu presque pleine largeur, bandeau bas, 14-20 px entre les blocs et les cartes */
const SERRE = `
.wrap{max-width:1400px;padding:0 20px}
.entete__in{height:84px}.marque img{width:64px;height:64px}
.bandeau{height:300px}.bandeau__txt{padding-bottom:34px}.bandeau h1{font-size:58px}.bandeau p{font-size:18px;margin-top:8px}
.bloc{padding:10px 0}.bandeau+.bloc{padding-top:22px}
.vedette{padding:22px 28px;gap:24px;grid-template-columns:auto 1.2fr 1fr 150px}.vedette h2{font-size:34px;margin:4px 0 6px}.vedette__illu{height:110px}
.lien-suite{margin-top:10px}
.coupdemain{padding:24px 36px;gap:28px;grid-template-columns:1fr 200px}.coupdemain h2{font-size:32px}.chapo{margin:6px 0 14px;font-size:17px}.coupdemain__illu{height:150px}
.entete-bloc{margin-bottom:12px}.entete-bloc h2{font-size:32px}
.albums{gap:16px}.album__img{aspect-ratio:16/10;margin-bottom:8px;padding:12px}
.lettre{padding:20px 32px}.lettre h2{font-size:30px}
.pied{margin-top:16px;padding:28px 0 16px}.pied__bas{margin-top:16px;padding-top:12px}
.intro{padding:26px 0 12px}.intro__grille{gap:36px;grid-template-columns:1.3fr 1fr}.intro h1{font-size:52px;margin:0 0 10px}.intro h2{font-size:30px;margin-bottom:10px}
.intro p.texte{font-size:17px;line-height:1.6}.intro__photo{aspect-ratio:16/10}
.valeurs{gap:16px}.valeurs li{padding:18px}.titre-bloc{font-size:32px;margin-bottom:14px}
.bureau .visage{width:84px;height:84px;font-size:32px}
/* A */ .var-a .bandeau{height:320px}.var-a .bandeau__txt{padding-bottom:78px}.var-a .bandeau+.bloc{margin-top:-46px;position:relative;z-index:2;padding-top:0}
/* B */ .var-b .bandeau{height:320px;margin:14px auto 0;max-width:1360px;border-radius:22px}
/* C */ .var-c .entete__in{height:100px}.var-c .marque img{width:84px;height:84px}
.var-c .nav-ligne .nav{height:52px}.var-c .bandeau{height:300px}.var-c .bandeau__txt{padding:0 20px}
.var-c .bulle{padding:18px 30px}.var-c .bulle h1{font-size:48px}
.var-c .sep{margin:0 0 12px}.var-c .sep h2{font-size:46px}.var-c .evts{gap:16px}.var-c .carte-evt__img{height:160px}
.var-c .tuiles{gap:16px;padding:16px;border-radius:24px}.var-c .tuiles li{padding:16px 12px}
.var-c .coupdemain h2{font-size:42px}.var-c .entete-bloc h2,.var-c .lettre h2{font-size:40px}
.var-c .intro h1{font-size:68px}.var-c .titre-bloc{font-size:42px}
`;

function page(v, corps, titre) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=1440">
<title>${titre} – variante ${v.id.toUpperCase()} ${v.nom}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${v.fonts}&display=swap">
<style>${BASE}${v.css}${SERRE}</style></head><body class="var-${v.id}">${corps}</body></html>`;
}

function accueil(v) {
  if (v.id === 'c') {
    return `<header class="entete"><div class="wrap entete__in">
      <a class="marque" href="#"><img src="logo.webp" alt=""><span><b>Comité des Fêtes</b><small>de Soulaines-sur-Aubance</small></span></a>
      <p class="slogan">Faisons vivre notre village !</p></div></header>
    <div class="nav-ligne"><nav class="nav wrap">${NAV.map(n => `<a${n === 'Accueil' ? ' class="actif"' : ''} href="#">${n}</a>`).join('')}<a class="nav__espace" href="#">Espace collaboratif</a></nav></div>
    <section class="bandeau"><img src="village.jpg" alt="Soulaines-sur-Aubance, son église et ses vignes"><div class="bandeau__voile"></div>
      <div class="wrap bandeau__txt"><div class="bulle"><h1>Ensemble,<br>animons notre commune !</h1><i></i></div></div></section>
    <section class="bloc"><div class="wrap">${vedette(EVTS[0])}</div></section>
    <section class="bloc"><div class="wrap">
      <div class="sep"><span class="eclat">✦</span><h2>Prochains évènements</h2><span class="eclat">✦</span></div>
      <ul class="evts">${EVTS.slice(1).map(carteEvt).join('')}</ul>${lienSuite}</div></section>
    <section class="bloc"><div class="wrap"><ul class="tuiles">
      <li>${ICO.agenda}<b>Toute l’année</b><p>un programme festif et convivial !</p></li>
      <li>${ICO.photo}<b>Retour en images</b><p>Revivez nos plus beaux moments</p></li>
      <li class="coeur">${ICO.coeur}<b>Rejoignez-nous !</b><p>Devenez bénévole ou adhérent</p></li>
      <li>${ICO.lieu}<b>Infos pratiques</b><p>Accès, contact, partenaires…</p></li>
      <li>${ICO.lettre}<b>Newsletter</b><p>Restez informés en vous inscrivant !</p></li></ul></div></section>
    ${coupDeMain}${albums}${lettre}${pied}`;
  }
  return `${entete('Accueil')}${bandeau(v.titre, v.sous)}
    <section class="bloc"><div class="wrap">${vedette(EVTS[0])}${lienSuite}</div></section>
    ${coupDeMain}${albums}${lettre}${pied}`;
}

function comite(v) {
  const head = v.id === 'c'
    ? `<header class="entete"><div class="wrap entete__in"><a class="marque" href="#"><img src="logo.webp" alt=""><span><b>Comité des Fêtes</b><small>de Soulaines-sur-Aubance</small></span></a><p class="slogan">Faisons vivre notre village !</p></div></header>
       <div class="nav-ligne"><nav class="nav wrap">${NAV.map(n => `<a${n === 'Le comité' ? ' class="actif"' : ''} href="#">${n}</a>`).join('')}<a class="nav__espace" href="#">Espace collaboratif</a></nav></div>`
    : entete('Le comité');
  return `${head}
  <section class="intro"><div class="wrap intro__grille">
    <div><h1>Le comité</h1>
      <h2>${COMITE_TITRE}</h2><p class="texte">${COMITE_TEXTE}</p></div>
    <div class="intro__photo"><img src="village.jpg" alt=""></div></div></section>
  <section class="bloc"><div class="wrap">${valeurs}</div></section>${bureau}${pied}`;
}

for (const v of VARIANTES) {
  fs.writeFileSync(`${OUT}/accueil-${v.id}.html`, page(v, accueil(v), 'Accueil'));
  fs.writeFileSync(`${OUT}/comite-${v.id}.html`, page(v, comite(v), 'Le comité'));
}
console.log('maquettes/variantes : ' + VARIANTES.map(v => `${v.id.toUpperCase()} ${v.nom}`).join(', '));
