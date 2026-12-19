/* Outils communs aux constructions (site de production et maquettes).
   Ce qui sert aussi au serveur (sources, réglages, noms des fichiers, pages) est dans serveur/site.js ;
   ici, ce qui demande esbuild (minification), réservé aux constructions. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

export { contenu, prelude, SOURCES, lireSource, assembler, POLICES, gabarit, remplir } from '../serveur/site.js';

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const chemin = (...p) => path.join(RACINE, ...p);

/* JS : sans les commentaires (maquettes) ou minifié (site) */
export function js(code, { minifier }) {
  const o = minifier
    ? { minify: true, format: 'iife', target: 'es2020', legalComments: 'none' }
    : { minify: false, target: 'esnext', legalComments: 'none' };
  return esbuild.transformSync(code, o).code;
}

/* Effet en relief (src/effets/) : regroupé avec ce qu'il importe (three.js) et minifié, ou seulement sans commentaires (maquettes) */
export function paquet(fichier, { minifier }) {
  return esbuild.buildSync({
    entryPoints: [chemin('src', 'effets', fichier)], bundle: true, write: false, format: 'iife', target: 'es2020',
    minify: !!minifier, legalComments: 'none',
  }).outputFiles[0].text;
}

/* CSS : polices en données (maquettes) ou en fichiers (site). polices : { nom du fichier sans extension: adresse } */
export function css(polices, { minifier }) {
  let src = fs.readFileSync(chemin('src', 'styles.css'), 'utf8');
  for (const [nom, url] of Object.entries(polices)) src = src.replaceAll(`url("fonts/${nom}.woff2")`, `url("${url}")`);
  return esbuild.transformSync(src, { loader: 'css', minify: !!minifier, legalComments: 'none' }).code;
}

export const dataUri = (fichier, mime) => `data:${mime};base64,${fs.readFileSync(fichier).toString('base64')}`;
