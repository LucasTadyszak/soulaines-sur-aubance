// États prêts à photographier pour les planches. Injecté par captures.js uniquement.
window.__demo = {
  connecter(id) { const m = membre(id); SESSION = { role: m.role, membre: id }; ecrire('cdf-session', SESSION); rendre({ premier: true }); },
  code(role) { SESSION = { role }; rendre({ premier: true }); },
  deconnecter() { SESSION = null; ecrire('cdf-session', null); rendre({ premier: true }); },
  menu() { ouvrirMenu(); },
  confort() { basculerConfort(true); },
  prefs(p) { PREFS = Object.assign(PREFS, p); appliquerPrefs(); },
};
