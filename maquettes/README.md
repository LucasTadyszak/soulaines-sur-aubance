# Maquettes du site (version 5, « Guinguette chatoyante »)

Variante C retenue (voir `variantes/`) : photo du village en bandeau, titres manuscrits (Caveat Brush, Kalam),
fond menthe aux taches colorées, cartes des prochains évènements avec drapeau de date, tuiles de raccourcis,
pied de page vert nuit. La base reste celle de la version 4 : cartes blanches, Inter pour le texte, le vert du
comité pour agir. L'espace bénévoles garde ses codes d'application iOS (barre d'onglets, listes groupées,
feuille de saisie avec « Annuler » et « Enregistrer »). Les planches (`planches/`, `planches.pdf`) datent de la version 4.

## Fichiers à ouvrir

- `prototype.html` : maquette cliquable et responsive (téléphone, tablette, ordinateur), dans un seul
  fichier qui s'ouvre sans connexion. Pour tester l'espace bénévoles, entrez le code `FETE27`
  (bénévoles) ou `BUREAU27` (bureau).
- `prototype-benevoles.html` : l'espace bénévoles seul, qui s'ouvre comme une petite application
  (mêmes codes). Onglets Accueil, Planning, Mes missions et, pour le bureau, Nouvelle fête :
  - les bénévoles voient leur prochaine mission, s'inscrivent ou se désinscrivent (avec « Annuler »),
    ajoutent leurs missions à leur agenda ;
  - le bureau modifie, ajoute ou supprime une étape, inscrit quelqu'un qui a appelé, prépare le
    planning d'une fête du programme ou crée une manifestation, en brouillon ou ouverte.

  Tout reste enregistré dans le navigateur. Pour repartir des données d'origine, ouvrez
  `prototype-benevoles.html#/reinitialiser`.
- `planches.pdf` : 22 planches de présentation (concept, couleurs, arborescence, chaque écran sur
  téléphone, tablette et ordinateur, accessibilité, prochaines étapes).
- `planches.html` : les mêmes planches dans le navigateur (elles utilisent les images de `planches/`).

Les textes, prix, noms, horaires et photos sont fictifs : ils seront remplacés par les vraies informations.

Animations : calmes et rares. Le contenu apparaît en douceur au défilement, les pages se succèdent en
fondu, les cartes réagissent au survol. Elles s'arrêtent d'elles-mêmes si l'appareil demande de réduire
les animations, et le contraste renforcé de l'appareil est lui aussi pris en compte.

## Sources

Les maquettes et le site en ligne partagent le même code, à la racine du dépôt :

- `src/styles.css` : jetons de couleur, typographie, composants (date façon calendrier, bouton de
  réservation, cartes, listes groupées, contrôles segmentés…).
- `content/*.json` : contenus (fêtes, albums, contact, membres, étapes d'organisation, modèles).
- `src/illus.js` : dessins des fêtes et icônes (SVG).
- `src/pages.js`, `src/shell.js`, `src/espace.js`, `src/app.js` : pages, navigation, espace bénévoles
  et interactions.
- `src/fonts` : Inter (licence SIL OFL, fichier de licence inclus).

## Régénérer

```bash
npm run maquettes               # assemble prototype.html et prototype-benevoles.html
node maquettes/captures.js      # captures des planches (Playwright + Chromium)
node maquettes/pdf.js           # planches.pdf
```
