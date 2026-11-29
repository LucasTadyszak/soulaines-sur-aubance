# Variantes de design (desktop)

Trois pistes plus colorées pour l'accueil et le haut de la page « Le comité ».
Points communs : bandeau avec la photo du village, logo agrandi dans la barre de navigation (68 px au lieu de 32 px),
lien « Tous nos évènements à venir », nouveau texte de présentation du comité.

- **A, Soleil de fête** : fond crème réchauffé de taches jaunes, corail et menthe, carte « Prochaine fête » posée sur la photo.
- **B, Vignes et tuffeau** : dégradé ciel bleu vers vert vigne inspiré de la photo, titres à empattements, pied ardoise.
- **C, Guinguette chatoyante** : proche de la maquette de référence, titres manuscrits, cartes des prochains évènements, tuiles de raccourcis.

Régénérer : `node scripts/build-variantes.mjs` puis `node maquettes/variantes/captures.cjs`.

## Planning : étapes terminées repliées + barre d'avancement

`planning-avancement.html` : quatre variantes animées du planning d'une fête (ouvrir le fichier, choisir la
variante en haut ; lien direct possible : `#tiroir`, `#cases`, `#fil`, `#guirlande`). Dans chaque variante les
étapes terminées sont rangées dans un tiroir fermé (les prochaines étapes restent en tête) et une barre
d'avancement compte les étapes terminées. Le menu « À faire / En cours / Terminé » de chaque étape est actif :
le passer à « Terminé » joue l'animation, le remettre « À faire » rouvre l'étape.

- **Tiroir** : barre pleine avec reflet, tiroir sobre ; la ligne terminée se barre, se replie, le compteur rebondit.
- **Cases** : une case par étape (la prochaine pulse, « En cours » à moitié), rappel de la prochaine étape ; la pastille de l'étape terminée vole jusqu'au tiroir.
- **Fil** : un fil relie les étapes, le tiroir en est un nœud, l'étape à faire pulse ; barre d'avancement collante au défilement.
- **Guirlande** : une ampoule par étape, qui s'allume avec des étincelles ; toute la guirlande scintille à 100 %.

Accessibilité : barre en `role="progressbar"` (valeur et texte), tiroir en bouton `aria-expanded`, annonces
vocales à chaque changement, aucune animation avec « réduire les animations » (case à cocher dans la
maquette pour le simuler).

Sources dans `planning/` (`avancement.css`, `avancement.js`, `page.html`) ; la maquette utilise la vraie
feuille de style du site. Régénérer : `node scripts/build-variantes-planning.mjs`.
