/* Point d'entrée de l'API sur Vercel : tout ce qui commence par /api/ arrive ici (voir vercel.json). */
import { creerApp } from '../serveur/app.js';
import { stockageDeEnv } from '../serveur/stockage.js';

let gerer = null;

export default {
  async fetch(request) {
    if (!gerer) {
      try {
        gerer = creerApp({ stockage: stockageDeEnv(process.env), env: process.env });
      } catch (e) {
        return new Response(JSON.stringify({ erreur: 'configuration' }), { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
      }
    }
    return gerer(request);
  },
};
