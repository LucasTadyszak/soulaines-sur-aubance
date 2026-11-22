# Maquettes du site (version 3)

Claire et aérée : fond ivoire, cartes blanches, grands titres en Instrument Serif, dates en forme de
calendrier, peu de texte. Vert pour le texte et les actions, terracotta en petites touches.
Des billets pour tout ce qui se réserve ; pour les bénévoles, les fêtes à gauche et les étapes à droite.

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

Animations : la guirlande d'ampoules du logo s'allume en vague lente sous l'en-tête, les grands dessins
bougent doucement, le contenu apparaît en fondu au changement de page. Elles s'arrêtent avec
« Animations décoratives » dans le bouton « Aa », ou automatiquement si l'appareil demande moins d'animations.

## Sources

- `src/styles.css` : jetons de couleur, typographies, composants (date en calendrier, billet, cartes…).
- `src/data.js` : contenus de démonstration (fêtes, albums, membres, étapes d'organisation, modèles,
  missions déjà faites).
- `src/illus.js` : dessins des fêtes et icônes (SVG).
- `src/pages.js`, `src/app.js` : pages et interactions.
- `src/fonts` : Instrument Serif et Atkinson Hyperlegible Next (licence SIL OFL, fichiers de licence inclus).

## Régénérer

```bash
python3 maquettes/build.py      # assemble prototype.html et prototype-benevoles.html
node maquettes/captures.js      # captures des planches (Playwright + Chromium)
node maquettes/pdf.js           # planches.pdf
```
