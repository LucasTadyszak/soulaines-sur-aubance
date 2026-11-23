/* =====================================================================
   Illustrations « deux encres ». Rôles :
   i1 = encre principale (surimprimée, légèrement décalée : .enc1)
   i2 = encre secondaire · ik = réserve (couleur du fond) · ip = papier
   Chaque palette d'affiche (.cw-terre, .cw-vert…) réattribue les rôles.
   ===================================================================== */

const COEUR = 'M0-7C-5-17-21-15-20-2C-19 8 0 19 0 19S19 8 20-2C21-15 5-17 0-7Z';

function lampion(x, y, grand, k = 0) {
  const rx = grand ? 14 : 11, ry = grand ? 17 : 13;
  const cy = y + 12 + ry;
  return `<g class="a-lampion" style="transform-origin:${x}px ${y}px;--d:${(-k * 0.9).toFixed(1)}s"><path class="t1" d="M${x} ${y}V${y + 9}" stroke-width="2.5"/>
    <rect class="i1" x="${x - 6}" y="${y + 7}" width="12" height="5" rx="1.5"/>
    <ellipse class="i2" cx="${x}" cy="${cy}" rx="${rx}" ry="${ry}"/>
    <ellipse class="t1" cx="${x}" cy="${cy}" rx="${rx * .38}" ry="${ry}" stroke-width="2.4"/>
    <rect class="i1" x="${x - 5}" y="${cy + ry - 2}" width="10" height="5" rx="1.5"/></g>`;
}

function personne(x, H, k = 0, sol = 172, bras = 'haut') {
  const r = H * 0.105, cy = sol - H + r, w = H * 0.27;
  const ep = sol - H + 2.3 * r;           // épaules
  const ha = sol - H * 0.42;              // hanches
  const sw = H * 0.085;
  const b = bras === 'haut'
    ? `M${x - w / 2 + 2} ${ep + 4}L${x - w / 2 - H * .2} ${ep - H * .22}M${x + w / 2 - 2} ${ep + 4}L${x + w / 2 + H * .2} ${ep - H * .22}`
    : `M${x - w / 2 + 2} ${ep + 4}L${x - w / 2 - H * .12} ${ha}M${x + w / 2 - 2} ${ep + 4}L${x + w / 2 + H * .12} ${ha}`;
  return `<g class="a-pers" style="--d:${(-k * 0.55).toFixed(2)}s"><circle class="i1" cx="${x}" cy="${cy}" r="${r}"/>
    <rect class="i1" x="${x - w / 2}" y="${ep}" width="${w}" height="${ha - ep + 2}" rx="${w * .3}"/>
    <path class="t1" stroke-width="${sw}" stroke-linecap="round" d="${b}M${x - w * .22} ${ha}L${x - w * .3} ${sol}M${x + w * .22} ${ha}L${x + w * .3} ${sol}"/></g>`;
}

const ILLUS = {
  cartes: () => `
    <g transform="rotate(-13 84 112)">
      <rect class="i2" x="40" y="46" width="88" height="124" rx="10"/>
      <path class="ik" transform="translate(84 106) scale(1.3)" d="${COEUR}"/>
      <path class="ik" transform="translate(56 66) scale(.45)" d="${COEUR}"/>
    </g>
    <g class="enc1"><g class="a-bascule"><g transform="rotate(11 122 108)">
      <rect class="t1" x="80" y="44" width="86" height="122" rx="10" stroke-width="6"/>
      <g class="i1" transform="translate(123 100)">
        <circle cx="0" cy="-16" r="13"/><circle cx="-15" cy="5" r="13"/><circle cx="15" cy="5" r="13"/>
        <path d="M-4 2h8l7 28h-22z"/>
      </g>
      <g class="i1" transform="translate(150 146) scale(.38)">
        <circle cx="0" cy="-16" r="13"/><circle cx="-15" cy="5" r="13"/><circle cx="15" cy="5" r="13"/><path d="M-4 2h8l7 28h-22z"/>
      </g>
    </g></g></g>`,

  rando: () => `
    <circle class="i2 a-soleil" cx="150" cy="52" r="28"/>
    <path class="i2" d="M0 142C34 118 70 116 104 134C134 150 166 130 200 122V200H0Z"/>
    <path class="tk a-marche" d="M40 200C52 182 108 182 112 166C116 152 138 146 162 140" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 12"/>
    <g class="enc1">
      <rect class="i1" x="62" y="56" width="9" height="112" rx="2"/>
      <path class="i1" d="M71 62H130L143 75L130 88H71Z"/>
      <path class="i1" d="M62 94H22L9 107L22 120H62Z"/>
      <rect class="i1" x="48" y="164" width="37" height="7" rx="2"/>
    </g>
    <text class="ik" x="80" y="81" font-size="17">12 km</text>
    <text class="ik" x="24" y="113" font-size="17">5 km</text>`,

  boules: () => `
    <rect class="i2" x="0" y="160" width="200" height="8" rx="4"/>
    <circle class="i2" cx="114" cy="151" r="8"/>
    <path class="t2 a-marche" d="M58 70C84 34 118 30 132 40" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 12"/>
    <g class="enc1">
      <circle class="i1" cx="62" cy="132" r="28"/>
      <circle class="i1" cx="156" cy="140" r="20"/>
    </g>
    <g class="tk" stroke-width="3.5" stroke-linecap="round">
      <path d="M38 120C52 130 72 130 86 120"/><path d="M40 144C54 134 72 134 84 144"/>
      <path d="M140 132C150 138 162 138 172 132"/>
    </g>
    <g class="a-rebond">
      <g class="enc1"><circle class="i1" cx="156" cy="50" r="20"/></g>
      <path class="tk" stroke-width="3.5" stroke-linecap="round" d="M140 42C150 48 162 48 172 42"/>
    </g>`,

  guitare: () => `
    <g class="a-balance"><g transform="rotate(28 100 110)">
      <g class="i2"><circle cx="100" cy="142" r="38"/><circle cx="100" cy="98" r="28"/><rect x="78" y="100" width="44" height="40"/></g>
      <circle class="ik" cx="100" cy="116" r="11"/>
      <g class="enc1">
        <rect class="i1" x="94" y="16" width="12" height="86" rx="2"/>
        <rect class="i1" x="88" y="2" width="24" height="24" rx="4"/>
        <rect class="i1" x="83" y="148" width="34" height="8" rx="2"/>
        <path class="t1" stroke-width="1.6" d="M97 24V150M100 24V150M103 24V150"/>
      </g>
    </g></g>
    <g class="enc1 i1">
      <g class="a-note"><ellipse cx="36" cy="72" rx="10" ry="7.5" transform="rotate(-20 36 72)"/><rect x="43" y="32" width="4.5" height="40"/>
      <path d="M47.5 32c10 3 15 10 13 20c-3-7-7-10-13-11z"/></g>
      <g class="a-note" style="--d:-1.9s"><ellipse cx="166" cy="176" rx="8" ry="6" transform="rotate(-20 166 176)"/><rect x="171.5" y="146" width="4" height="30"/></g>
    </g>`,

  lampions: () => `
    <path class="t1" d="M-4 36Q100 104 204 36" stroke-width="3.5"/>
    ${lampion(28, 54, false, 0)}${lampion(68, 67, true, 1)}${lampion(108, 70, false, 2)}${lampion(148, 63, true, 3)}${lampion(184, 48, false, 4)}
    <g transform="rotate(-14 80 150)"><path class="i2" d="M65 132h30c-1 10-6 16-15 16s-14-6-15-16z"/></g>
    <g transform="rotate(14 120 150)"><path class="i2" d="M105 132h30c-1 10-6 16-15 16s-14-6-15-16z"/></g>
    <g class="enc1 t1" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
      <g transform="rotate(-14 80 150)"><path d="M64 118h32c0 18-6 30-16 30s-16-12-16-30z"/><path d="M80 148v22M68 172h24"/></g>
      <g transform="rotate(14 120 150)"><path d="M104 118h32c0 18-6 30-16 30s-16-12-16-30z"/><path d="M120 148v22M108 172h24"/></g>
    </g>
    <g class="t2 a-scintille" stroke-width="4" stroke-linecap="round"><path d="M100 110v-12M88 113l-7-9M112 113l7-9"/></g>`,

  livre: () => `
    <g class="a-lune"><circle class="i2" cx="146" cy="50" r="26"/><circle class="ik" cx="158" cy="42" r="23"/></g>
    <g class="i2">
      <path class="a-etoile" d="M58 26l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><path class="a-etoile" style="--d:-1.1s" d="M96 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path class="a-etoile" style="--d:-2.2s" d="M34 64l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>
    </g>
    <path class="ip" d="M100 108C82 96 50 94 26 100V172C50 166 82 168 100 180C118 168 150 166 174 172V100C150 94 118 96 100 108Z"/>
    <g class="enc1">
      <path class="t1" stroke-width="5" stroke-linejoin="round" d="M100 108C82 96 50 94 26 100V172C50 166 82 168 100 180C118 168 150 166 174 172V100C150 94 118 96 100 108Z"/>
      <path class="t1" stroke-width="5" d="M100 108V180"/>
      <g class="t1" stroke-width="3.5" stroke-linecap="round">
        <path d="M40 118C56 114 72 115 88 120"/><path d="M40 132C56 128 72 129 88 134"/><path d="M40 146C56 142 72 143 88 148"/>
        <path d="M112 120C128 115 144 114 160 118"/><path d="M112 134C128 129 144 128 160 132"/><path d="M112 148C128 143 144 142 150 143"/>
      </g>
    </g>`,

  village: () => `
    <circle class="i2 a-soleil" cx="130" cy="80" r="46"/>
    <path class="t1" d="M0 26Q60 66 122 38" stroke-width="2.5"/>
    <g class="i2">${[[14, 36], [36, 45], [58, 49], [80, 48], [102, 44]].map(([x, y], k) => `<circle class="a-ampoule" style="--d:${-k * 0.6}s" cx="${x}" cy="${y}" r="5"/>`).join('')}</g>
    <g class="i2"><path d="M6 172V134L28 116L50 134V172Z"/><path d="M176 172V142L194 126L212 142V172Z"/></g>
    <g class="ik"><rect x="20" y="142" width="16" height="14"/><rect x="186" y="150" width="12" height="12"/></g>
    <g class="enc1">
      <rect class="i1" x="94" y="64" width="26" height="108"/>
      <path class="i1" d="M94 64L107 34L120 64Z"/>
      <path class="i1" d="M105.5 14h3v22h-3zM100 20h14v3h-14z"/>
      <path class="i1" d="M120 114L146 94L172 114V172H120Z"/>
      <rect class="i1" x="66" y="128" width="6" height="44"/><circle class="i1" cx="69" cy="116" r="20"/>
      <rect class="i1" x="0" y="172" width="200" height="6"/>
    </g>
    <g class="ik">
      <path d="M103 86a4 4 0 0 1 8 0v14h-8z"/><path d="M101 172v-16a6 6 0 0 1 12 0v16z"/>
      <path d="M133 128a3.5 3.5 0 0 1 7 0v16h-7z"/><path d="M152 128a3.5 3.5 0 0 1 7 0v16h-7z"/>
    </g>`,

  foule: () => `
    <circle class="i2" cx="104" cy="92" r="58"/>
    <path class="t1" d="M-4 20Q100 70 204 20" stroke-width="2.5"/>
    <g class="i2">${[[22, 31], [52, 40], [82, 44], [118, 44], [148, 40], [178, 31]].map(([x, y], k) => `<circle class="a-ampoule" style="--d:${-k * 0.5}s" cx="${x}" cy="${y}" r="5"/>`).join('')}</g>
    <g class="enc1">
      ${personne(30, 92, 0)}${personne(70, 112, 2)}${personne(104, 64, 4)}${personne(134, 100, 1)}${personne(172, 82, 3)}
      <rect class="i1" x="0" y="172" width="200" height="6"/>
    </g>`,

  coeur: () => `<g class="a-battement">
    <path class="i2" transform="translate(92 104) scale(3.4)" d="${COEUR}"/>
    <g class="enc1"><path class="t1" stroke-width="2" transform="translate(110 96) scale(3.4)" d="${COEUR}"/></g></g>`,

  cadenas: () => `
    <rect class="i2" x="46" y="90" width="108" height="86" rx="10"/>
    <g class="enc1"><path class="t1" stroke-width="14" stroke-linecap="round" d="M70 92V66a30 30 0 0 1 60 0v26"/></g>
    <circle class="ik" cx="100" cy="126" r="11"/><rect class="ik" x="95" y="130" width="10" height="24" rx="3"/>`,
};

function illu(nom, cls = '') {
  const f = ILLUS[nom];
  return `<svg class="illu ${cls}" viewBox="0 0 200 200" aria-hidden="true" focusable="false">${f ? f() : ''}</svg>`;
}

/* Substitut de photo : recadrages variés d'une illustration, en bichromie tramée */
const CADRAGES = ['0 0 200 200', '10 40 130 130', '70 20 130 150', '0 70 160 120', '40 0 140 140', '20 30 170 150'];
function photo(nom, couleur, variante = 0, mention = true) {
  const vb = CADRAGES[variante % CADRAGES.length];
  const f = ILLUS[nom];
  return `<div class="photo cw-${couleur}">
    <svg class="illu" viewBox="${vb}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${f ? f() : ''}</svg>
    ${mention ? `<span class="photo__mention">${ICO.photo} photo à venir</span>` : ''}
  </div>`;
}

/* ---------- Icônes (trait 2,2 px, couleur du texte) ---------- */
const i = (d, plein) => `<svg class="ico${plein ? ' ico--plein' : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
const ICO = {
  agenda: i('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M12 13v5M9.5 15.5h5"/>'),
  date: i('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  lieu: i('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  euro: i('<path d="M17.5 6.5A7 7 0 1 0 17.5 17.5"/><path d="M4 10.5h9M4 13.5h9"/>'),
  heure: i('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  public: i('<circle cx="9" cy="8" r="3"/><path d="M3.5 19c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 13.7c2.8-.4 5 1.6 5 4.8"/>'),
  acces: i('<circle cx="12" cy="4.5" r="1.8"/><path d="M12 7.5v6h5l2 5"/><path d="M8.6 10.3a6 6 0 1 0 7.5 7.6"/>'),
  partage: i('<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4M8.2 13.2l7.6 4"/>'),
  imprimer: i('<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="1.5"/><path d="M7 14h10v6.5H7z"/>'),
  tel: i('<path d="M5 3.5h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.6 6.6l1.4-2.3 4.5 1.8V19a1.5 1.5 0 0 1-1.6 1.5C10.5 20 4 13.5 3.5 5.1A1.5 1.5 0 0 1 5 3.5z"/>'),
  email: i('<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 6.5L12 13l8.5-6.5"/>'),
  courrier: i('<path d="M4 20V10l8-6 8 6v10z"/><path d="M9.5 20v-5.5h5V20"/>'),
  cadenas: i('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2.5"/>'),
  accueil: i('<path d="M4 20V10l8-6 8 6v10z"/><path d="M9.5 20v-5.5h5V20"/>'),
  missions: i('<rect x="5" y="4.5" width="14" height="16" rx="2"/><path d="M9 4.5V3h6v1.5"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>'),
  menu: i('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  fermer: i('<path d="M6 6l12 12M18 6L6 18"/>'),
  retour: i('<path d="M14.5 5.5L8 12l6.5 6.5"/>'),
  suivant: i('<path d="M9.5 5.5L16 12l-6.5 6.5"/>'),
  externe: i('<path d="M14 4.5h5.5V10"/><path d="M19.5 4.5L11 13"/><path d="M17 14v5.5H4.5V7H10"/>'),
  photo: i('<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>'),
  lecture: i('<path d="M8 5.5v13l11-6.5z"/>', true),
  ok: i('<path d="M4.5 12.5l5 5 10-11"/>'),
  plus: i('<path d="M12 5v14M5 12h14"/>'),
  corbeille: i('<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>'),
  telecharger: i('<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19.5h14"/>'),
  coeur: i('<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>'),
  carte: i('<rect x="3" y="5.5" width="18" height="13" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16c.6-1.6 1.7-2.4 3-2.4s2.4.8 3 2.4M14 10h4M14 13.5h4"/>'),
  benevole: i('<path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V11M10 10V5a1.5 1.5 0 0 1 3 0v5M13 10V6a1.5 1.5 0 0 1 3 0v6"/><path d="M16 12v-1.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.6A6.5 6.5 0 0 1 5.6 17L3.8 13.8a1.5 1.5 0 0 1 2.6-1.5L7 13.3"/>'),
  reunion: i('<circle cx="12" cy="12" r="3.5"/>'),
  groupe: i('<circle cx="8" cy="8.5" r="2.6"/><circle cx="16" cy="8.5" r="2.6"/><path d="M3 19c0-3 2.2-5 5-5s5 2 5 5M11 19c0-3 2.2-5 5-5s5 2 5 5"/>'),
  crayon: i('<path d="M15.5 4.5l4 4L9 19H5v-4z"/><path d="M13.5 6.5l4 4"/>'),
  facebook: i('<path d="M14 21v-7.5h2.6l.4-3H14V8.6c0-.9.3-1.6 1.6-1.6H17V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.7 1.4-3.7 3.9v2.4H8.5v3H11V21z"/>', true),
  instagram: i('<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/>'),
  whatsapp: i('<path d="M4 20l1.3-4.2A8.2 8.2 0 1 1 8.4 19z"/><path d="M9 8.5c0 3.4 3 6.5 6.5 6.5l1.2-1.6-2.2-1.1-.9.9a4.6 4.6 0 0 1-2.3-2.3l.9-.9-1.1-2.2z"/>'),
  sms: i('<path d="M4 5.5h16v11H9l-5 4z"/><path d="M8 10.5h8M8 13.5h5"/>'),
  lien: i('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  lettre: i('<path d="M4 8.5L12 4l8 4.5V19H4z"/><path d="M4.5 9L12 14l7.5-5"/>'),
  info: i('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.4"/>'),
  aa: i('<path d="M3 18l4.5-12L12 18M4.6 14h5.8"/><path d="M14 18l3-8 3 8M15 15.5h4"/>'),
  reglages: i('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
};
