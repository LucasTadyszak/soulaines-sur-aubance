/* Données d'exemple des tests : le site livré est vide (content/ ne contient plus rien),
   les tests partent de ces fêtes, albums et bénévoles fictifs. */
import fs from 'node:fs';
import path from 'node:path';
import evenements from './evenements.json' with { type: 'json' };
import albums from './albums.json' with { type: 'json' };
import espace from './espace.json' with { type: 'json' };
import { FONCTIONS_DEFAUT } from '../../serveur/comptes.js';

export const ALBUMS_TEST = albums;
const copie = v => JSON.parse(JSON.stringify(v));

export function etatDepart() {
  const orga = copie(espace.orga);
  for (const l of Object.values(orga)) for (const s of l) if (s.inscrits) s.inscrits = [];
  return { v: 2, membres: copie(espace.membres).filter(m => m.role !== 'bureau'), comptes: [], fonctions: [...FONCTIONS_DEFAUT], orga, perso: [], brouillons: {}, historique: [] };
}
export const documentEvenements = () => ({ v: 1, modifie: false, liste: copie(evenements) });

// Écrit les données d'exemple dans un dossier de stockage (sans écraser ce qui existe déjà)
export function graine(dossier) {
  for (const [nom, valeur] of [['espace/etat.json', etatDepart()], ['espace/evenements.json', documentEvenements()]]) {
    const f = path.join(dossier, nom);
    if (fs.existsSync(f)) continue;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify(valeur));
  }
}
