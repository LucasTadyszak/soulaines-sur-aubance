/* =====================================================================
   Texte mis en forme (description d'un événement) : l'éditeur du bureau produit
   un peu de HTML ; ici on ne garde que les balises prévues, jamais de script,
   de style ni d'attribut libre. Un texte ancien, sans balise, reste valable.
   Aucune limite de longueur « éditoriale » : seule une borne technique
   (MAX_RICHE) protège le stockage.
   ===================================================================== */
export const MAX_RICHE = 200000;

const AUTORISEES = new Set(['p', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'strong', 'em', 'u', 's', 'a', 'br', 'hr']);
const ALIAS = { b: 'strong', i: 'em', strike: 's', del: 's', div: 'p', h1: 'h2', h4: 'h3', h5: 'h3', h6: 'h3' };
const VIDES = new Set(['br', 'hr']);
const ENTITES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': '’', '&apos;': '’', '&nbsp;': ' ' };

const echapper = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const decoder = t => t.replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, m => ENTITES[m]);
const nettoyerTexte = t => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');

function lienSur(attributs) {
  const m = /href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attributs || '');
  if (!m) return null;
  const brut = decoder((m[1] ?? m[2] ?? m[3] ?? '').trim());
  if (/^(mailto:[^\s<>"]{3,200}|tel:[+\d\s().-]{3,30})$/i.test(brut)) return brut;
  try {
    const u = new URL(brut);
    if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.username || u.password) return null;
    return u.href.length <= 600 ? u.href : null;
  } catch (e) { return null; }
}

// Un texte sans balise (anciennes descriptions, collage brut) : paragraphes aux lignes vides, retours à la ligne ailleurs
function depuisTexteBrut(t) {
  return t.replace(/\r\n?/g, '\n').split(/\n{2,}/).map(p => p.trim()).filter(Boolean)
    .map(p => `<p>${echapper(p).replace(/\n/g, '<br>')}</p>`).join('');
}

export function nettoyerRiche(v) {
  if (typeof v !== 'string') return '';
  let s = nettoyerTexte(v.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|iframe|object|template)\b[\s\S]*?<\/\1\s*>/gi, ''));
  const BALISE = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^<>]*)>/g;
  if (!BALISE.test(s)) return depuisTexteBrut(decoder(s));
  BALISE.lastIndex = 0;
  let sortie = '';
  const pile = [];
  let k = 0;
  const texte = t => { if (t) sortie += echapper(decoder(t)); };
  for (let m; (m = BALISE.exec(s));) {
    texte(s.slice(k, m.index));
    k = BALISE.lastIndex;
    const nom = ALIAS[m[2].toLowerCase()] || m[2].toLowerCase();
    if (!AUTORISEES.has(nom)) continue;
    if (m[1]) {
      const i = pile.lastIndexOf(nom);
      if (i < 0) continue;
      while (pile.length > i) sortie += `</${pile.pop()}>`;
    } else if (VIDES.has(nom)) {
      sortie += `<${nom}>`;
    } else if (nom === 'a') {
      const href = lienSur(m[3]);
      if (!href) continue;
      pile.push('a');
      sortie += `<a href="${href.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}" target="_blank" rel="noopener noreferrer">`;
    } else {
      pile.push(nom);
      sortie += `<${nom}>`;
    }
  }
  texte(s.slice(k));
  while (pile.length) sortie += `</${pile.pop()}>`;
  // Paragraphes et éléments vides en trop
  return sortie.replace(/<(p|h2|h3|li|blockquote|strong|em|u|s)>(?:\s|<br>)*<\/\1>/g, '').replace(/<(ul|ol)>\s*<\/\1>/g, '').trim();
}

// Le texte qu'on lirait : sert à savoir si la description est vide
export function texteDe(html) {
  return decoder(String(html || '').replace(/<(br|\/p|\/li|\/h2|\/h3|\/blockquote|hr)\b[^>]*>/gi, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
}

// Description prête à ranger : null si elle est vide ou dépasse la borne technique
export function descriptionRiche(v) {
  const h = nettoyerRiche(v);
  if (!texteDe(h) || h.length > MAX_RICHE) return null;
  return h;
}
