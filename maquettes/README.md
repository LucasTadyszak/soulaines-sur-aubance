# Maquettes du site (version 2)

Version épurée : fond ivoire sur toutes les pages, vert forêt pour les textes et les boutons,
terracotta en petites touches. Une affiche par fête, et des billets pour tout ce qui se réserve.

## Fichiers à ouvrir

- `prototype.html` : maquette cliquable et responsive (téléphone, tablette, ordinateur), dans un seul
  fichier qui s'ouvre sans connexion. Pour tester l'espace bénévoles, entrez le code `FETE27`
  (bénévoles) ou `BUREAU27` (bureau).
- `planches.pdf` : 20 planches de présentation (concept, couleurs, arborescence, chaque écran sur
  téléphone, tablette et ordinateur, accessibilité, prochaines étapes).
- `planches.html` : les mêmes planches dans le navigateur (elles utilisent les images de `planches/`).

Les textes, prix, noms, horaires et photos sont fictifs : ils seront remplacés par les vraies informations.

Animations : la guirlande d'ampoules du logo s'allume en vague lente sous l'en-tête, les grands dessins
bougent doucement, le contenu apparaît en fondu au changement de page. Elles s'arrêtent avec
« Animations décoratives » dans le bouton « Aa », ou automatiquement si l'appareil demande moins d'animations.

## Sources

- `src/styles.css` : jetons de couleur, typographies, composants (affiche, billet, tampon…).
- `src/data.js` : contenus de démonstration (fêtes, albums, membres, étapes d'organisation, modèles).
- `src/illus.js` : dessins des fêtes et icônes (SVG).
- `src/pages.js`, `src/app.js` : pages et interactions.
- `src/fonts` : Rokkitt et Atkinson Hyperlegible Next (licence SIL OFL, fichiers de licence inclus).

## Régénérer

```bash
python3 maquettes/build.py      # assemble prototype.html
node maquettes/captures.js      # captures des planches (Playwright + Chromium)
node maquettes/pdf.js           # planches.pdf
```
