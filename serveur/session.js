/* =====================================================================
   Sessions de l'espace bénévoles : un cookie signé (HMAC), sans base de données.
   Contenu : le rôle (bénévole ou bureau), le prénom choisi, la date d'expiration
   et une empreinte du code d'accès — si le code change, les anciennes sessions
   de ce rôle cessent de fonctionner.
   ===================================================================== */
import crypto from 'node:crypto';

export const NOM_COOKIE = 'cdf_session';
const hmac = (secret, texte) => crypto.createHmac('sha256', secret).update(texte).digest();

export function signer(donnees, secret) {
  const charge = Buffer.from(JSON.stringify(donnees)).toString('base64url');
  return `${charge}.${hmac(secret, charge).toString('base64url')}`;
}

export function verifier(jeton, secret, maintenant = Date.now()) {
  if (!jeton || typeof jeton !== 'string' || !secret) return null;
  const [charge, signature, ...reste] = jeton.split('.');
  if (!charge || !signature || reste.length) return null;
  const attendue = hmac(secret, charge);
  const recue = Buffer.from(signature, 'base64url');
  if (recue.length !== attendue.length || !crypto.timingSafeEqual(recue, attendue)) return null;
  let d;
  try { d = JSON.parse(Buffer.from(charge, 'base64url').toString('utf8')); } catch (e) { return null; }
  if (!d || typeof d.e !== 'number' || d.e < maintenant) return null;
  return d;
}

// Empreinte du code d'accès d'un rôle (jamais le code lui-même)
export const empreinteCode = (secret, role, code) => hmac(secret, `code|${role}|${code}`).toString('hex').slice(0, 16);

// Comparaison sans fuite de temps, insensible à la casse, aux espaces et aux tirets
export const normaliserCode = c => String(c || '').toUpperCase().replace(/[\s-]+/g, '');
export function codesEgaux(saisi, attendu) {
  const a = hmac('comparaison', normaliserCode(saisi));
  const b = hmac('comparaison', normaliserCode(attendu));
  return !!normaliserCode(attendu) && crypto.timingSafeEqual(a, b);
}

export function lireCookie(request, nom) {
  const brut = request.headers.get('cookie') || '';
  for (const part of brut.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === nom) return part.slice(i + 1).trim();
  }
  return null;
}

export function ecrireCookie(valeur, { maxAge, secure = true } = {}) {
  return `${NOM_COOKIE}=${valeur}; Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}${maxAge !== undefined ? `; Max-Age=${maxAge}` : ''}`;
}
export const effacerCookie = secure => ecrireCookie('', { maxAge: 0, secure });
