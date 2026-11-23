# Site du Comité des Fêtes de Soulaines-sur-Aubance

Le site du comité : l'agenda des fêtes, les réservations, le retour en images, le comité, le contact
et un **espace réservé aux bénévoles** (planning partagé des fêtes, inscriptions aux missions).

- Pages publiques : lisibles sans JavaScript, bien référencées, adaptées au téléphone. Le public voit la
  prochaine fête sur l'accueil et les fêtes à réserver dans *Réservations*.
- **Agenda réservé** : la programmation annuelle complète (dates, lieux, affiches) n'est visible que des
  membres du bureau et des bénévoles, dans l'onglet *Agenda* de l'espace bénévoles. L'ancienne adresse
  `/agenda` y mène (après saisie du code). Les pages de chaque fête restent ouvertes, mais ne sont plus
  listées publiquement.
- Espace bénévoles : on entre avec un code donné par le bureau, puis on choisit son prénom.
  Les inscriptions sont gardées sur le serveur : tout le monde voit les mêmes données.
- Boîte du bureau : les messages du formulaire de contact, les abonnés à la lettre et les photos
  envoyées par les visiteurs arrivent dans l'onglet **Gestion** (réservé au bureau).
- Hébergement : [Vercel](https://vercel.com). Données : Vercel Blob (stockage privé).

## Modifier les contenus

Tout ce qui s'affiche vient de quatre fichiers, dans `content/`. Après une modification, le site
se met à jour tout seul à la prochaine publication.

| Fichier | Contenu |
| --- | --- |
| `content/site.json` | téléphone, e-mail, adresse, réseaux sociaux ; partenaires ; documents de l'association ; assemblée générale ; adhésion et don |
| `content/evenements.json` | les fêtes : date, horaires, lieu, tarifs, déroulé, ouverture des réservations |
| `content/albums.json` | les albums du « Retour en images » |
| `content/espace.json` | les prénoms de départ de l'espace bénévoles, les plannings modèles |

À remplacer en priorité (les valeurs actuelles sont des exemples) :

- **Contact** : `contact` dans `site.json` (téléphone, e-mail, adresse, Facebook, Instagram).
- **Réservation en ligne** : pour chaque fête, adhésion et don, renseigner `helloasso` avec l'adresse
  de la page HelloAsso. Tant qu'elle est vide, la page « Réserver » propose de réserver par
  téléphone ; dès qu'elle est remplie, un bouton mène à HelloAsso.
- **Ouverture des réservations** : une fête « bientôt » (`"statut": "bientot"`) s'ouvre toute seule à
  sa date `ouverture`.
- **Documents** : `documents` dans `site.json`, ajouter l'adresse du fichier dans `url`
  (par exemple un PDF déposé dans `public/`).
- **Bureau** : la liste affichée sur la page « Le comité » vient des membres du bureau de
  `espace.json`.

## Mise en service (une seule fois)

Les pages publiques fonctionnent dès la publication. L'espace bénévoles, les formulaires et la boîte du
bureau demandent deux réglages dans le tableau de bord Vercel du projet :

1. **Un stockage** : onglet *Storage* → *Create* → *Blob* → accès **Private** (région Paris si elle est
   proposée) → relier au projet, pour tous les environnements.
2. **Trois variables** (*Settings → Environment Variables*), pour *Production* et *Preview* :
   `SESSION_SECRET`, `CODE_BENEVOLE`, `CODE_BUREAU` (voir ci-dessous).
   Facultatif : `PREFIXE_DONNEES` = `essais`, pour *Preview* seulement, afin que les aperçus d'une
   modification n'écrivent pas dans les vraies données.
3. *Deployments → Redeploy* : les variables et le stockage ne s'appliquent qu'aux publications suivantes.

Tant que ces réglages manquent, les formulaires et l'espace bénévoles affichent « pas encore ouvert »,
jamais une fausse confirmation.

## Les codes d'accès de l'espace bénévoles

Ils ne sont écrits nulle part dans le dépôt : ce sont des variables d'environnement du projet Vercel
(*Settings → Environment Variables*).

| Variable | Rôle |
| --- | --- |
| `CODE_BENEVOLE` | code donné à tous les bénévoles |
| `CODE_BUREAU` | code du bureau (création de fêtes, gestion, boîte de réception) |
| `SESSION_SECRET` | clé qui protège les connexions (au moins 32 caractères, ne jamais la communiquer) |

Pour changer un code : modifier la variable, puis relancer une publication (*Deployments → Redeploy*).
Les personnes connectées avec l'ancien code doivent alors le saisir de nouveau.
Les prénoms proposés à l'entrée se gèrent dans **Gestion → Bénévoles et bureau**.

## Où sont gardées les données

Dans un stockage Vercel Blob **privé**, relié au projet (variable `BLOB_READ_WRITE_TOKEN`) :

- `espace/etat.json` : bénévoles, plannings, inscriptions, fêtes créées ;
- `espace/boite.json` : messages, abonnés à la lettre, photos reçues ;
- `photos/` : les photos envoyées (réduites à 1 800 px).

Deux personnes qui enregistrent en même temps ne s'écrasent pas : une écriture est refusée et refaite
si le fichier a changé entre-temps. Pour une sauvegarde, télécharger ces fichiers depuis le tableau de
bord Vercel (*Storage*).

## Travailler en local

```bash
npm install
npm run dev        # construit le site puis l'ouvre sur http://localhost:3000
npm test           # tests du back-end
npm run maquettes  # régénère les maquettes (maquettes/prototype*.html)
```

En local, les données sont gardées dans `.local-data/` et les codes sont `FETE-2027` (bénévoles) et
`BUREAU-2027` (bureau).

## Organisation du dépôt

```
content/     les contenus (JSON)
src/         pages, navigation, espace bénévoles, styles, polices, dessins
scripts/     construction du site (build-site.mjs), serveur local, maquettes
serveur/     le back-end : sessions, règles du planning, formulaires, stockage
api/app.js   point d'entrée du back-end sur Vercel
public/      icônes, image de partage
tests/       tests du back-end
maquettes/   maquettes de présentation (planches PDF, prototypes à ouvrir dans un navigateur)
vercel.json  réglages de publication : adresses, en-têtes de sécurité
```

`npm run build` écrit le site dans `dist/` : chaque page en HTML complet (lisible sans JavaScript),
un script et une feuille de style minifiés, le plan du site (`sitemap.xml`), `robots.txt`, le manifeste
et le QR code du pied de page, généré à partir de l'adresse du site.

## Sécurité et vie privée

- Connexion par code, comparaison sans fuite de temps, freinage après plusieurs échecs ; session dans
  un cookie signé (`HttpOnly`, `Secure`, `SameSite`) qui s'invalide si le code change.
- Les actions du bureau sont vérifiées côté serveur, pas seulement masquées dans la page.
- Les textes saisis par les visiteurs sont affichés comme du texte, jamais comme du HTML.
- Formulaires publics : champ piège contre les robots, limites de taille et de débit, rejet des
  requêtes venues d'un autre site.
- En-têtes de sécurité (`Content-Security-Policy`, etc.) dans `vercel.json`.
- Aucun cookie publicitaire, aucun outil de mesure d'audience. Un seul cookie technique, déposé quand
  un bénévole entre dans son espace. Les mentions légales du site en parlent.

## Pour aller plus loin

- Avertir le bureau par e-mail à chaque nouveau message (nécessite un service d'envoi d'e-mails).
- Publier les photos reçues dans les albums (aujourd'hui, le bureau les consulte dans **Gestion**).
- Brancher un nom de domaine propre (*Settings → Domains* sur Vercel).
