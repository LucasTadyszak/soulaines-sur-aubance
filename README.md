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
- **Nouvel événement, pas à pas** (onglet *Créer*) : un seul parcours, sans modèle par genre. Le bureau choisit
  d'abord qui voit l'événement : *le village* (visible sur le site, avec tarif, réservation HelloAsso et une illustration que l'on dépose par glisser-déposer, avec aperçu),
  *l'association* (affiché sur le site seulement dans la rubrique « L'association » de la page *Le comité* : date, titre, heure et lieu, sans agenda ni réservation ; l'assemblée générale de `site.json` en est le premier exemple), *bureau et bénévoles* ou *bureau seulement* (réunions, préparation… visibles dans l'espace bénévoles, jamais sur
  le site). Les questions communes : nom, catégorie libre, dates, lieu, description, programme ou ordre du jour,
  bénévoles (ou personnes attendues) ; un lien (visio, compte rendu) pour les événements privés. La visibilité se
  change plus tard dans *Événements*. Code : `src/assistant.js`, règles dans `serveur/evenements.js`.
- Boîte du bureau : les messages du formulaire de contact, les abonnés à la lettre et les photos
  envoyées par les visiteurs arrivent dans l'onglet **Gestion** (réservé au bureau).
- Photos des visiteurs : dans **Gestion**, chaque photo d'un envoi s'approuve ou se refuse à part (ou toutes d'un
  coup). Une photo est publiée dans l'album de la fête dès que **deux membres différents du bureau** l'ont approuvée ;
  un refus la retire (elle peut être remise en attente). Le bureau peut ranger un envoi dans un autre album. Le site
  public ne reçoit que les photos publiées et le nom de leur auteur, jamais l'e-mail (`/api/photos-publiees`,
  `/api/photo/…`). Règles : `serveur/regles.js` (`deciderPhoto`, `APPROBATIONS_REQUISES`).
- Hébergement : [Vercel](https://vercel.com). Données : [Supabase](https://supabase.com) (base et fichiers privés).

## Modifier les contenus

Tout ce qui s'affiche vient de quatre fichiers, dans `content/`. Les fichiers `evenements.json`, `albums.json` et `espace.json` (membres, plannings, historique) sont **livrés vides** : les fêtes, bénévoles et plannings se créent depuis l'espace du bureau. Les tests utilisent leurs propres données d'exemple (`tests/fixtures/`). Les albums se créent tout seuls : chaque fête **publique** a son album (`id-année`) dès le jour où elle a lieu, et l'envoi de photos n'est accepté que pour un album existant (fêtes à venir et événements privés : jamais). La règle est dans `albumsDesFetes` (`serveur/evenements.js`) ; `albums.json` ne sert qu'à ajouter des albums à la main. Après une modification, le site
se met à jour tout seul à la prochaine publication.

| Fichier | Contenu |
| --- | --- |
| `content/site.json` | téléphone, e-mail, adresse, réseaux sociaux ; documents de l'association ; assemblée générale ; adhésion et don |
| `content/evenements.json` | les fêtes : date, horaires, lieu, tarifs, déroulé, ouverture des réservations |
| `content/albums.json` | les albums du « Retour en images » |
| `content/espace.json` | les prénoms de départ de l'espace bénévoles, les plannings modèles |

À remplacer en priorité (les valeurs actuelles sont des exemples) :

- **Contact** : `contact` dans `site.json` (téléphone, e-mail, adresse, Facebook, Instagram).
- **Réservation en ligne** : pour chaque fête, adhésion et don, renseigner `helloasso` avec l'adresse
  de la page HelloAsso. Tant qu'elle est vide, la page « Réserver » affiche « Réservations bientôt
  ouvertes » avec un bouton « Être prévenu » (lettre du comité) ; dès qu'elle est remplie, un bouton
  mène à HelloAsso. La carte « Soutenir le comité » reste masquée tant que le lien du don est vide.
- **Ouverture des réservations** : une fête « bientôt » (`"statut": "bientot"`) s'ouvre toute seule à
  sa date `ouverture`.
- **Documents** : `documents` dans `site.json`, ajouter l'adresse du fichier dans `url`
  (par exemple un PDF déposé dans `public/`).
- **Bureau** : la liste affichée sur la page « Le comité » vient des membres du bureau de
  `espace.json`.

## Mise en service (une seule fois)

Les pages publiques fonctionnent dès la publication. L'espace bénévoles, les formulaires et la boîte du
bureau demandent deux réglages :

1. **Un projet Supabase** (les données). Dans son éditeur SQL, exécuter le fichier
   `supabase/migrations/…_stockage.sql` : il crée la table `documents` et le bucket privé `donnees`, et ferme
   l'accès au public. Puis, dans Vercel (*Settings → Environment Variables*, tous les environnements) :
   `NEXT_PUBLIC_SUPABASE_URL` (adresse du projet, `https://<projet>.supabase.co`) et `SUPABASE_SECRET_KEY` (la clé
   **secrète**, *Project Settings → API Keys → Secret keys*, à ne jamais communiquer). La clé *publiable*
   (`sb_publishable_…`) n'ouvre aucune donnée et n'est pas utilisée par le site. Vérifier ensuite la connexion
   avec `npm run verifier:supabase` (voir « Où sont gardées les données »).
2. **Trois variables** (*Settings → Environment Variables*), pour *Production* et *Preview* :
   `SESSION_SECRET`, `CODE_BENEVOLE`, `CODE_BUREAU` (voir ci-dessous).
   Pas de variable à régler pour séparer la preprod des vraies données : les aperçus (preprod comprise) écrivent
   d'eux-mêmes sous le préfixe `essais/` (voir « Production et preprod » plus bas). `PREFIXE_DONNEES` ne sert qu'à
   choisir un autre nom.
3. Facultatif mais conseillé : `CODE_SECOURS` (voir « Le bureau et la présidence »).
4. Conseillé : `SITE_URL` = l'adresse publique du site (`https://cdfsoulaines-sur-aubance.vercel.app`, ou le
   nom de domaine propre une fois branché), pour *Production* : liens canoniques, plan du site, aperçus de
   partage (voir « Référencement »).
5. *Deployments → Redeploy* : les variables ne s'appliquent qu'aux publications suivantes.

Tant que ces réglages manquent, les formulaires et l'espace bénévoles affichent « pas encore ouvert »,
jamais une fausse confirmation.

## Alertes sur téléphone (nouveau message, nouvelles photos)

Chaque message du formulaire (renseignement, bénévolat, partenariat, **demande de retrait d'une photo**) et chaque
envoi de photos déclenche une notification push. Une demande de retrait de photo arrive en priorité haute.
Le service est [ntfy](https://ntfy.sh) : application gratuite (Android, iPhone), sans compte.

1. Choisir un nom de sujet long et impossible à deviner (il fait office de mot de passe), par ex. `comite-soulaines-x7k2q9m4p1`.
2. Chaque personne du bureau installe l'application **ntfy** et s'abonne à ce sujet.
3. Dans Vercel (*Settings → Environment Variables*, *Production* seulement), ajouter
   `NTFY_URL` = `https://ntfy.sh/<le sujet>`, puis redéployer. Facultatif : `SITE_URL` (adresse du site) pour que
   toucher la notification ouvre l'espace bénévoles.

La notification ne contient ni nom, ni e-mail, ni message : elle dit seulement d'ouvrir **Gestion**. Si le service est en
panne, le visiteur ne voit rien et son message est quand même enregistré (l'incident est écrit dans les logs).
Sans `NTFY_URL`, rien n'est envoyé : en attendant, désignez une personne qui consulte **Gestion** chaque semaine.

## Les codes d'accès de l'espace bénévoles

Ils ne sont écrits nulle part dans le dépôt : ce sont des variables d'environnement du projet Vercel
(*Settings → Environment Variables*).

| Variable | Rôle |
| --- | --- |
| `CODE_BENEVOLE` | code donné à tous les bénévoles |
| `CODE_BUREAU` | code d'inscription au bureau : il ne suffit **pas** pour entrer, il permet de *demander* un compte (voir ci-dessous) |
| `CODE_SECOURS` | accès de secours, à garder par la personne qui gère l'hébergement (présidence perdue ou injoignable) |
| `SESSION_SECRET` | clé qui protège les connexions (au moins 32 caractères, ne jamais la communiquer) |

**`CODE_BENEVOLE` et `CODE_BUREAU` ne sont que des valeurs de départ.** Une fois la présidence en place, elle les change
elle-même depuis le site (*Équipe → Codes d'accès*, avec son mot de passe pour confirmer), sans toucher à
l'hébergement ni redéployer. Le code choisi est gardé dans `espace/acces.json` et remplace la variable ; le code
en vigueur s'affiche dans cette page. Changer le code des bénévoles déconnecte les bénévoles (ils saisissent le nouveau) ;
changer le code du bureau ne touche pas les comptes existants. Les deux codes (et `CODE_SECOURS`) doivent rester
différents. Les changements sont notés au journal, sans le code. `CODE_SECOURS` et `SESSION_SECRET` ne se changent que
dans l'hébergement.

Pour changer un code depuis l'hébergement (par exemple si la présidence est bloquée) : un code choisi sur le site
l'emporte sur la variable ; il faut alors le changer depuis le site, ou supprimer `espace/acces.json` du stockage.
Les personnes connectées avec l'ancien code doivent le saisir de nouveau.
Les prénoms proposés à l'entrée se gèrent dans **Gestion → Bénévoles et bureau**.

## Le bureau et la présidence

Les bénévoles entrent avec le code commun puis choisissent leur prénom. **Le bureau a des comptes
personnels** (e-mail + mot de passe d'au moins 10 caractères, jamais conservé en clair) : c'est ce qui permet
de savoir qui fait quoi. Seul le bureau crée, modifie et supprime les fêtes, les plannings, et voit la boîte
de réception et le journal.

**La boîte de réception a des plafonds** (500 messages, 300 envois de photos, 3 000 abonnés) : une fois atteints,
le formulaire concerné refuse les nouveaux envois. Rien ne s'efface tout seul : « Marquer comme traité » ne supprime
pas. Le bureau supprime à la main (*Gestion* : **Supprimer** sur un message, sur une photo refusée ou sur toutes les
refusées d'un envoi ; retirer un abonné). Dès 80 % d'un plafond, un bandeau prévient le bureau sur son tableau de bord
et dans *Gestion*.

**Événement et planning.** Un événement (onglet *Événements*) est sa fiche : public sur le site, ou privé pour
l'équipe. Son **planning de bénévoles** se prépare à part, juste après la création (le site y mène directement), ou
plus tard depuis la liste des événements, la page *Planning* (rubrique « Sans planning ») ou le bouton *Nouveau
planning* (accueil de l'espace, pied du planning). Ce dernier sert aussi aux manifestations internes (réunion, chantier) qui ne paraissent pas sur le site.
Un événement privé peut avoir son planning ; celui d'un événement « bureau seulement » n'est jamais envoyé aux bénévoles.

**Planning des tâches.** À la préparation du planning, chaque tâche porte son nombre de participants,
sa date, et dans *Plus de détails* : horaires, date limite (« à terminer avant le »), responsable et consignes.
Dans le planning, les personnes inscrites à une tâche, sa ou son responsable et le bureau peuvent changer son
avancement (à faire, en cours, terminé) et écrire dans son **fil de suivi** : commentaires et pièces jointes
(photos réduites sur l'appareil, PDF, documents Word/Excel/LibreOffice, 5 Mo au plus). Tous les membres de l'espace
lisent le fil ; un message se retire par son auteur ou par le bureau. Une date limite dépassée s'affiche en rouge.

- **Première mise en service** : la première personne qui s'inscrit (*Espace bénévoles → Accès du bureau →
  Demander l'accès*, avec `CODE_BUREAU`) devient la présidence et entre aussitôt.
- **Nouveau membre du bureau** : il demande l'accès avec le code du bureau ; la présidence l'accepte ou le
  refuse dans l'onglet **Équipe**. Sans acceptation, aucun accès.
- **Changement de présidence** : *Équipe → Passer la présidence*. La présidence choisit la personne qui lui
  succède (même si elle n'a fait que demander l'accès : elle est acceptée au passage), dit ce qu'elle devient
  (reste au bureau, simple bénévole, ou quitte l'espace : son compte, son e-mail et son mot de passe sont
  alors supprimés) et confirme avec son mot de passe. Tout se fait d'un coup : il n'y a jamais deux présidences,
  ni aucune ; l'ancienne perd ses droits à la seconde.
- **Retirer un membre** : *Équipe → corbeille* (reste bénévole, ou quitte l'espace). Son accès s'arrête
  aussitôt. La présidence ne peut pas se retirer sans passation.
- **Mot de passe perdu** : la présidence en fixe un provisoire (*Équipe → cadenas*). Si c'est la présidence
  qui est bloquée, *Accès du bureau → Accès perdu* avec `CODE_SECOURS` : nouveau mot de passe et/ou
  nomination d'une nouvelle présidence.
- **Journal** (onglet *Journal*) : date, heure, prénom, fonction et action, pour les connexions (réussies ou
  non), les fêtes, plannings, étapes, inscriptions, comptes et passations de présidence. Un fichier par mois
  (`journal/AAAA-MM.json`), jamais modifié ni effacé par le site ; ni e-mail ni mot de passe dedans.

### Les partenaires du site

L'onglet **Partenaires** (réservé à la présidence) ajoute, modifie et supprime les partenaires : nom, adresse de leur
site (facultative) et logo (déposé par glisser-déposer, facultatif). Sur le site, la rubrique « Nos partenaires » (page
*Nous contacter*) affiche leur logo, ou leur nom sans logo, avec un lien vers leur site dans un nouvel onglet.
**Tant qu'il n'y a aucun partenaire, la rubrique n'apparaît pas.** Données : `espace/partenaires.json` et `partenaires/`
(logos) ; code : `serveur/partenaires.js`.
À la saisie de l'adresse du site, le serveur cherche tout seul son logo (`apple-touch-icon`, icône, image de partage, puis
`favicon.ico`) ; on peut ensuite le remplacer, le retirer, ou relancer la recherche (`serveur/logo.js`, refuse toute adresse
interne).

### Les fêtes du site

L'onglet **Événements** crée, modifie et supprime les fêtes de l'agenda, des réservations et du lien HelloAsso.
Elles sont gardées dans `espace/evenements.json` ; `content/evenements.json` ne sert que de point de départ
(tant que le bureau n'a rien modifié). Les pages publiques sont écrites par le serveur à chaque visite, avec
les fêtes du stockage : une fête créée ou modifiée est aussitôt visible, y compris des moteurs de recherche
(Vercel garde chaque page une minute), et entre dans le plan du site (voir « Référencement »).

### Les logs

- **Journal d'activité** (onglet *Journal*, et « Dernières actions » sur l'accueil du bureau) : ce que font les
  personnes, y compris les visiteurs (message envoyé, abonnement à la lettre, photos reçues). Jamais d'e-mail ni de
  mot de passe.
- **Logs du serveur** (Vercel → projet → *Logs*) : une ligne JSON par appel de l'API
  (`{"msg":"api","methode","chemin","statut","ms","role","membre","erreur"}`). Ni corps de requête, ni e-mail, ni
  adresse IP, ni cookie. Chercher `"erreur":"configuration"` pour un stockage ou une variable manquante, `"statut":401`
  pour les échecs de connexion, `"statut":429` pour les blocages après trop d'essais. `LOGS_HTTP=0` les coupe.

## Référencement

- **Pages écrites par le serveur** : l'accueil, *Réservations*, *Retour en images*, *Partagez vos photos*,
  *Le comité*, *Contact*, les fiches des fêtes (`/evenement/…`) et les albums (`/album/…`) sont écrits à chaque
  visite par la fonction (`serveur/site.js`, appelé par `serveur/app.js` ; adresses dans `vercel.json`), avec les
  données du stockage : la page complète, lisible sans JavaScript. Vercel garde chaque page une minute, puis la
  renouvelle en arrière-plan. Le script reprend la main dans le navigateur avec les mêmes données.
- **Vraies erreurs 404** pour une fête, un album ou une adresse qui n'existent pas, avec un plan du site.
- **Titres et descriptions** propres à chaque page (`metaDe` dans `src/shell.js`) : les mots-clés d'abord,
  80 caractères au plus pour le titre, 150 à 160 pour la description. Pour une fête : son nom et sa date, puis
  la catégorie, l'heure, le lieu et le début de la description.
- **Réglage à la main, fête par fête** (*Événements* → la fête → rubrique *4. Référencement*, fêtes du village
  seulement) : le bureau peut écrire le titre (70 caractères au plus, gardé tel quel) et la description
  (160 au plus) ; laissés vides, ils sont calculés comme ci-dessus (l'exemple s'affiche en gris dans le champ).
  On y change aussi l'**adresse de la page** (`/evenement/…`) : l'ancienne reste réservée et redirige de façon
  permanente (308) vers la nouvelle, de même que l'album (`/album/ancienne-AAAA`) ; le planning et les photos
  envoyées suivent. Champs `seoTitre`, `seoDescription` et `anciennes` de la fiche (`serveur/evenements.js`).
- **Données structurées** (JSON-LD, le format recommandé par Google) : `Organization` et `WebSite` sur
  l'accueil, `Event` (dates, lieu, tarif, ouverture des réservations) sur chaque fiche, `BreadcrumbList` avec
  le fil d'Ariane visible.
- **Plan du site** `/sitemap.xml`, écrit par le serveur (gardé une heure) : les pages publiques, les fêtes
  publiques (avec leur date de dernière modification) et les albums qui ont des photos publiées. Les pages
  privées (espace bénévoles, réservation en ligne, album sans photo) sont en `noindex`.
- **`robots.txt`** : laisse lire les images et les documents publics servis par l'API, ferme le reste de l'API,
  indique le plan du site.
- **Aperçus** (toute publication hors production, `preprod` compris) : pages en `noindex`, sans lien canonique,
  `robots.txt` qui ferme tout. Pour les protéger vraiment : *Settings → Deployment Protection* sur Vercel.
- **Adresse du site** : `SITE_URL`, sinon le domaine de production donné par Vercel. En cas de changement de
  domaine, mettre la nouvelle adresse dans `SITE_URL` et faire rediriger l'ancienne de façon **permanente**
  (*Settings → Domains* → *Redirect to*, code 308), puis déclarer le plan du site dans la
  [Search Console](https://search.google.com/search-console).
- **Validation de la Search Console** : `public/google9c1e7fe67c1540f3.html`, publié à la racine du site.
  **Ne pas le supprimer** : Google vérifie régulièrement sa présence, et le site perdrait sa validation.

## Où sont gardées les données

Dans **Supabase**, projet relié au site par `SUPABASE_URL` (ou `NEXT_PUBLIC_SUPABASE_URL`) et `SUPABASE_SECRET_KEY`.
Tout y est fermé au public (sécurité au niveau des lignes activée, aucune règle d'accès pour `anon` ni
`authenticated`) : seul le serveur du site, avec la clé secrète, lit et écrit. Schéma : `supabase/migrations/`.

Les **documents** sont dans la table `documents` (colonnes `nom`, `valeur`, `version`) :

- `espace/etat.json` : bénévoles, comptes du bureau (mots de passe hachés), plannings, inscriptions ;
- `espace/evenements.json` : les fêtes du site ;
- `espace/partenaires.json` : les partenaires du site (les logos sont dans `partenaires/`) ;
- `journal/AAAA-MM.json` : le journal d'activité ;
- `espace/boite.json` : messages, abonnés à la lettre, photos reçues.

Les **fichiers** sont dans le bucket privé `donnees` (*Storage*) :

- `pieces/` : les pièces jointes du suivi des tâches (lisibles par les membres de l'espace seulement) ;
- `photos/` : les photos envoyées (réduites à 1 800 px) ; `avatars/`, `evenements/`, `partenaires/` : les images.

Deux personnes qui enregistrent en même temps ne s'écrasent pas : chaque enregistrement d'un document n'est accepté
que si la `version` est celle qui a été lue ; sinon il est refusé puis refait avec les données à jour.
Pour une sauvegarde : *Database → Backups* sur Supabase (selon l'offre), ou exporter la table `documents`
(*Table Editor → Export*) et télécharger le bucket `donnees`.

### Production et preprod

Un seul projet Supabase sert aux deux, et leurs données sont séparées par un **préfixe** : tout ce que le site écrit
hors production (aperçus, `preprod` comprise) porte le préfixe `essais/`, dans la table comme dans le bucket. La
production n'a jamais de préfixe. Le préfixe s'applique tout seul (variable `VERCEL_ENV` de Vercel) ; une variable
`PREFIXE_DONNEES` pose un autre nom si besoin (vide : aucun préfixe, à éviter).

- Voir les données de la preprod : table `documents`, lignes dont le `nom` commence par `essais/` ; bucket `donnees`,
  dossier `essais/`.
- Repartir de zéro sur la preprod : `delete from documents where nom like 'essais/%';` (éditeur SQL) et supprimer le
  dossier `essais` du bucket (*Storage*). Les vraies données ne sont pas touchées.
- Limite : les deux partagent les mêmes clés. Pour une séparation complète, créer un second projet Supabase, y appliquer
  `supabase/migrations/`, et donner à *Preview* ses propres `NEXT_PUBLIC_SUPABASE_URL` et `SUPABASE_SECRET_KEY` (les noms
  de variables ne changent pas, seules les valeurs diffèrent).

**Vérifier la connexion** (clé secrète, table, bucket, écriture conditionnelle, bucket non public) : renseigner `.env.local`
(modèle : `.env.example`, fichier ignoré par git), puis `npm run verifier:supabase`. Le script écrit, relit et efface
quelques éléments sous `diagnostic/` ; il ne touche pas aux données du site.

**Reprise des données depuis Vercel Blob** (une seule fois, lors du passage de Blob à Supabase).

*Automatique, à la mise en ligne.* La commande de construction (`vercel.json` : `npm run build && npm run reprise:construction`)
copie les données de Blob dans Supabase, **en production seulement** (aperçus, CI et poste local n'y touchent pas) :

- elle s'exécute en dernière étape de la construction, avec l'accès au stockage Blob de la production (aucun jeton à
  créer) ; l'ancien site reste en ligne tant que la nouvelle version n'est pas prête ;
- si Supabase n'est pas configuré en production (adresse et clé secrète), ou si un élément ne peut pas être copié, la
  construction **échoue** et le site en ligne reste inchangé : on corrige, puis on relance ;
- elle ne remplace rien de ce qui est déjà dans Supabase, relit chaque copie et la compare à l'original ;
- une fois la copie réussie, elle écrit un repère (document `systeme/reprise-blob.json`) : les constructions suivantes ne
  copient plus rien. Ce repère évite qu'un redéploiement fasse réapparaître depuis Blob des fichiers que le site a supprimés
  depuis. Sans stockage Blob relié au projet, elle ne fait rien ;
- ne rien modifier sur le site pendant la mise en ligne : ce qui serait enregistré dans l'ancien site entre la copie et la
  bascule serait perdu ;
- si le déploiement échoue après la copie, tant que le site en ligne est l'ancien : supprimer le repère
  (`delete from documents where nom = 'systeme/reprise-blob.json';`, éditeur SQL de Supabase) et relancer. Les documents déjà
  copiés ne sont pas remplacés : pour qu'ils le soient, lancer `npm run migrer:blob -- --ecraser` **avant** que la nouvelle version
  ne reçoive du trafic.

*À la main, depuis un poste* (autre cas : relire un autre stockage, ou refaire une copie) :

```bash
# Accès à Blob : BLOB_READ_WRITE_TOKEN dans .env.local, ou (stockage relié au projet par BLOB_STORE_ID) :
npx vercel link
npx vercel env pull .env.vercel --environment=production   # écrit BLOB_STORE_ID + une connexion valable 12 h
# .env.local : NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SECRET_KEY
npm run migrer:blob -- --simuler   # dit ce qui serait copié, n'écrit rien
npm run migrer:blob                # copie tout (mêmes noms), relit et compare chaque élément
```

Rien n'est effacé dans Blob, et rien n'est écrasé dans Supabase (sauf avec `--ecraser`) : le script peut être relancé
sans risque en cas d'erreur. Une fois le site vérifié sur Supabase, retirer le stockage Blob du projet Vercel et supprimer
`scripts/migrer-blob-vers-supabase.mjs`, `scripts/reprise-a-la-construction.mjs` (et son appel dans `vercel.json`) ainsi que
la dépendance `@vercel/blob`.

## Travailler en local

```bash
npm install
npm run dev        # construit le site puis l'ouvre sur http://localhost:3000
npm test           # tests du back-end et des pages
npm run maquettes  # génère les maquettes dans maquettes/ (dossier non versionné)
```

Le serveur local suit les adresses de `vercel.json` : les pages publiques y sont écrites à chaque visite,
comme en ligne. En local, les données sont gardées dans `.local-data/` : les variables de `.env.local` ne sont pas lues
par `npm run dev`, pour ne jamais écrire par erreur dans les vraies données. (Pour essayer le serveur local sur Supabase :
`node --env-file=.env.local scripts/serve.mjs`, de préférence avec un projet Supabase d'essai.) Les codes d'accès se définissent par les variables
d'environnement `CODE_BENEVOLE`, `CODE_BUREAU` et `CODE_SECOURS` (voir `scripts/serve.mjs` pour les valeurs
par défaut du serveur local, à ne jamais réutiliser en production).

## Organisation du dépôt

```
content/     les contenus (JSON)
src/         pages, navigation, espace bénévoles, styles, polices, dessins
scripts/     construction du site (build-site.mjs), serveur local, maquettes
serveur/     le back-end : sessions, règles du planning, formulaires, stockage, pages publiques (site.js)
supabase/    le schéma de la base (migrations SQL)
api/app.js   point d'entrée du back-end et des pages publiques sur Vercel
public/      icônes, image de partage
tests/       tests du back-end et des pages
vercel.json  réglages de publication : adresses, en-têtes de sécurité
```

`npm run build` écrit dans `dist/` les pages qui ne changent pas en HTML complet (mentions légales,
accessibilité, page d'attente de l'espace bénévoles et de la réservation en ligne, page 404), un script et une
feuille de style minifiés nommés d'après leur contenu, les images, `robots.txt` et le manifeste. Les autres pages
et le plan du site sont écrits par le serveur à chaque visite (voir « Référencement »), avec les mêmes outils :
la construction vérifie qu'ils fonctionnent avant toute publication.

## Sécurité et vie privée

- Bureau : compte personnel, mot de passe haché (scrypt), freinage par adresse IP et par e-mail ; les droits sont relus à chaque requête (retrait ou fin de présidence immédiats).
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

- Avertir aussi le bureau par e-mail (nécessite un service d'envoi d'e-mails) ; l'alerte push existe déjà (voir « Alertes sur téléphone »).
- **Lettre du comité (à faire).** Aujourd'hui : chacun peut inscrire l'adresse d'un tiers, sans message de
  confirmation ; il n'existe pas de lien de désinscription ; l'envoi se fait à la main, en copiant les adresses
  dans le champ « Cci » d'une messagerie personnelle. Comme l'ouverture des réservations est annoncée par cette
  lettre (bouton « Être prévenu »), quelqu'un doit l'envoyer à la main à chaque ouverture. Prévu : utiliser un
  outil d'envoi gratuit avec confirmation par e-mail (double opt-in) et désinscription (Brevo, MailerLite ou
  Mailjet), à la place de la liste d'abonnés gardée dans `espace/boite.json`.
- Brancher un nom de domaine propre (*Settings → Domains* sur Vercel).

## Environnements et workflow de publication

| Branche | Environnement Vercel | Adresse |
|---|---|---|
| `main` | **Production** | `cdfsoulaines-sur-aubance.vercel.app` (l'ancienne adresse `soulaines-sur-aubance.vercel.app` y redirige ; et domaine propre) |
| `preprod` | **Preview** (pré-production, recette) | `soulaines-sur-aubance-git-preprod-lucastadyszaks-projects.vercel.app` |
| autres branches / PR | Preview éphémère | générée par Vercel à chaque push |

Circuit normal :

1. Travailler sur une branche de travail (`feature/...`, `fix/...`) créée depuis `preprod`.
2. Ouvrir une PR de cette branche vers `preprod`, la fusionner : Vercel déploie la pré-prod.
3. Le testeur valide sur l'adresse de pré-prod.
4. Si validé : ouvrir une PR `preprod` → `main`. Après revue et CI verte, la fusionner : Vercel déploie la production.

`main` est protégée (aucun push direct, PR obligatoire, CI obligatoire, source limitée à `preprod`).
La CI (`.github/workflows/ci.yml`) lance build et tests sur chaque PR.
