/* =====================================================================
   Outils : sélecteurs, stockage local, appels au back-end.
   ===================================================================== */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const attendre = ms => new Promise(r => setTimeout(r, ms));

/* ---------- Stockage local (maquettes : session et données de démonstration) ---------- */
function lire(cle) { try { return JSON.parse(localStorage.getItem(cle)); } catch (e) { return null; } }
function ecrire(cle, v) { try { if (v === null) localStorage.removeItem(cle); else localStorage.setItem(cle, JSON.stringify(v)); } catch (e) { /* navigation privée */ } }

/* ---------- Appels au back-end (site) ----------
   Retourne toujours { ok, statut, donnees, erreur } : statut 0 = pas de connexion. */
async function appelApi(methode, url, corps) {
  const options = { method: methode, headers: {}, credentials: 'same-origin' };
  if (corps instanceof FormData) options.body = corps;
  else if (corps !== undefined) { options.headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(corps); }
  let r;
  try { r = await fetch(url, options); } catch (e) { return { ok: false, statut: 0, donnees: null, erreur: 'reseau' }; }
  let donnees = null;
  try { donnees = await r.json(); } catch (e) { /* réponse sans corps */ }
  return { ok: r.ok, statut: r.status, donnees, erreur: r.ok ? null : (donnees && donnees.erreur) || 'erreur' };
}

/* ---------- Photos : réduites sur l'appareil avant l'envoi (téléphones : 5 à 10 Mo par photo) ---------- */
async function reduirePhoto(fichier, cote = 1800, qualite = 0.82, carre = false, fond = '') {
  let image;
  if (window.createImageBitmap) {
    try { image = await createImageBitmap(fichier, { imageOrientation: 'from-image' }); } catch (e) { image = null; }
  }
  if (!image) {
    image = await new Promise((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ko(new Error('format'));
      i.src = URL.createObjectURL(fichier);
    });
  }
  const l = image.width || image.naturalWidth;
  const h = image.height || image.naturalHeight;
  const toile = document.createElement('canvas');
  if (carre) {
    // Recadrage au centre, en carré (illustration d'une fête)
    const c = Math.min(l, h);
    toile.width = toile.height = Math.round(Math.min(cote, c));
    toile.getContext('2d').drawImage(image, (l - c) / 2, (h - c) / 2, c, c, 0, 0, toile.width, toile.height);
  } else {
    const e = Math.min(1, cote / Math.max(l, h));
    toile.width = Math.round(l * e);
    toile.height = Math.round(h * e);
    const ctx = toile.getContext('2d');
    if (fond) { ctx.fillStyle = fond; ctx.fillRect(0, 0, toile.width, toile.height); }
    ctx.drawImage(image, 0, 0, toile.width, toile.height);
  }
  if (image.close) image.close();
  return new Promise((ok, ko) => toile.toBlob(b => (b ? ok(b) : ko(new Error('format'))), 'image/jpeg', qualite));
}
