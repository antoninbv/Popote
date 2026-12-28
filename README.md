# Popote : mon carnet de recettes

Application personnelle de recettes, inspirée de *My Recipe Box*. C'est une **PWA** (application web
installable) : elle s'installe sur Android comme sur iPhone depuis le navigateur, fonctionne hors
connexion et se met à jour toute seule quand je publie une nouvelle version. Pas de store, pas de
compte développeur, pas de serveur à maintenir.

## Fonctions

| | |
|---|---|
| **Import depuis un site web** | Coller un lien : titre, photo, portions, temps, ingrédients et étapes sont récupérés (données schema.org, présentes sur la plupart des sites de cuisine). Sur Android, on peut aussi faire « Partager → Popote » depuis le navigateur. |
| **Import depuis un texte** | Coller une recette copiée d'un message ou d'une note : le texte est découpé en titre, ingrédients et étapes. |
| **Saisie manuelle** | Photo (appareil photo ou galerie), sous-titres d'ingrédients et d'étapes avec `#`, commentaires d'ingrédient avec `//` (`1 rôti de porc // environ 1,2 kg`, ou une ligne `// remarque`), mots-clés, note, notes perso. |
| **Portions ajustables** | Les quantités sont recalculées (fractions ½ ¼ ⅓ pour les cuillères et les pièces). |
| **Mode cuisine** | Une étape à la fois en grand, balayage gauche/droite, écran maintenu allumé. |
| **Minuteurs** | Les durées des étapes (« cuire 20 min ») sont cliquables et lancent un minuteur, qui sonne et vibre et reste visible sur tous les écrans. |
| **Liste de courses** | Ajout depuis une recette ou toute la semaine planifiée. Les quantités identiques sont additionnées (500 g + 1 kg = 1,5 kg), les articles sont rangés par rayon (le rayon corrigé à la main est retenu), les basiques (sel, poivre…) sont décochés, et la liste se partage par SMS ou WhatsApp. |
| **Saisie rapide des courses** | Pendant la frappe, l'appli propose les produits connus (accents et fautes de frappe tolérés) et le choix du magasin ; après l'ajout, un appui suffit pour changer de magasin. Un produit inconnu est enregistré avec son magasin et proposé la fois suivante (menu ⋮ → Mes produits pour le gérer). |
| **Magasins** | Chaque article peut être rattaché à un magasin (Marché, Grand Frais, Intermarché… liste modifiable dans les Réglages). La liste est découpée par magasin puis par rayon, et un filtre n'affiche que le magasin où l'on se trouve (avec les articles « sans magasin précis »). Le magasin choisi pour un produit est retenu. |
| **Produits toujours en stock** | Quand on ajoute une recette aux courses, une liste par défaut d'environ 90 produits de placard (sel, poivre, huiles, vinaigres, épices, bouillons, farine, sucre, levure…) est décochée d'office. Ajouts perso possibles dans les Réglages. Le frais (beurre, œufs, lait, crème) reste coché. |
| **Mots-clés** | Écran dédié (Réglages ou « Gérer » sur l'accueil) : créer, renommer, fusionner, supprimer un mot-clé dans toutes les recettes d'un coup. |
| **Planning des repas** | Semaine par semaine, midi / soir, recettes ou repas libres (« restes », « resto »). |
| **Recherche et tri** | Par titre, ingrédient ou mot-clé ; favoris, mots-clés, tri (récentes, notées, plus cuisinées, rapides, « pas faites depuis longtemps »), bouton « au hasard ». |
| **Historique** | « J'ai cuisiné cette recette » : compteur et date de dernière fois. |
| **Sauvegarde** | Export / restauration d'un fichier JSON (photos comprises), avec rappel mensuel. Sert aussi à transférer les recettes vers un autre téléphone. |
| **Divers** | Thème sombre, impression d'une recette, partage d'une recette en texte, duplication pour créer une variante. |

## Ce qu'il faut savoir

- **Les données restent sur le téléphone** (IndexedDB du navigateur). Il n'y a pas de synchronisation
  entre appareils. **Exportez régulièrement une sauvegarde** (Réglages → Exporter) vers Drive, iCloud ou par e-mail.
- **Import web** : un navigateur n'a pas le droit de lire directement la page d'un autre site. L'appli
  passe donc par un « relais CORS ». Des relais publics sont configurés par défaut ; ils peuvent être
  lents ou indisponibles et voient passer l'adresse de la recette importée. Pour plus de fiabilité,
  voir [Mon propre relais](#mon-propre-relais-facultatif).
- **Minuteurs** : ils sonnent tant que l'appli est ouverte. Si le téléphone se verrouille, l'alarme
  part au retour dans l'appli (le mode cuisine garde l'écran allumé pour éviter ça).
- **iPhone** : le « Partager → Popote » n'existe pas sur iOS (limite d'Apple). Il faut copier le lien et
  le coller dans l'appli.

## Organisation du code

Pas de framework ni d'étape de compilation : du HTML, du CSS et du JavaScript (modules ES), modifiables
directement.

```
index.html               page unique
manifest.webmanifest     nom, icônes, partage Android, raccourcis
sw.js                    service worker (cache hors ligne, mises à jour)
css/app.css              tous les styles (thème clair/sombre en variables CSS)
js/app.js                démarrage, routage entre les écrans, barre d'onglets
js/views/*.js            un fichier par écran (accueil, fiche, édition, cuisine, courses, planning, réglages)
js/sheets.js             fenêtres partagées (import, ajout aux courses, planification)
js/store.js              données : recettes, courses, planning, réglages, sauvegarde
js/db.js                 accès IndexedDB
js/ingredients.js        analyse des ingrédients, commentaires //, portions, fusion des quantités, rayons
js/pantry.js             produits toujours en stock par défaut, suggestions de saisie
js/recipe-parse.js       import schema.org, texte libre, durées, détection des minuteurs
js/importer.js           récupération d'une page web via les relais, compression des photos
js/timers.js             minuteurs
js/ui.js                 petites briques d'interface et icônes
tests/                   tests de la logique (node --test)
tools/                   serveur local, génération des icônes, numéro de version
worker/cors-proxy.js     relais CORS personnel (facultatif)
.github/workflows/       publication automatique sur GitHub Pages
```

## Travailler en local

Prérequis : [Node.js](https://nodejs.org) 20 ou plus (aucune dépendance à installer).

```bash
npm run serve     # http://localhost:4173
npm test          # tests de la logique (ingrédients, import, durées)
```

En local, le service worker est en mode `dev` : il ne met rien en cache de façon agressive, donc un
simple rechargement de la page affiche vos modifications.

## Publier l'appli (une seule fois)

1. Créez un compte sur [github.com](https://github.com) puis un dépôt, par exemple `popote`.
   Il peut être **privé** si votre offre GitHub le permet pour Pages, sinon public : il ne contient que
   le code, jamais vos recettes.
2. Envoyez le projet :
   ```bash
   git init -b main
   git add .
   git commit -m "Première version de Popote"
   git remote add origin https://github.com/<votre-compte>/popote.git
   git push -u origin main
   ```
3. Sur GitHub : **Settings → Pages → Build and deployment → Source : GitHub Actions**.
4. L'onglet **Actions** montre la publication en cours. Au bout d'une minute environ, l'appli est en
   ligne à l'adresse `https://<votre-compte>.github.io/<nom-du-dépôt>/`.

> **Majuscules et minuscules comptent** : l'adresse reprend exactement le nom du dépôt. Ici le dépôt
> s'appelle `Popote`, donc l'appli est à **<https://antoninbv.github.io/Popote/>** ; `/popote/` renvoie une erreur 404.

## Installer sur le téléphone

- **Android (Chrome)** : ouvrir l'adresse, menu ⋮ → **Installer l'application** (ou « Ajouter à l'écran d'accueil »).
- **iPhone (Safari)** : ouvrir l'adresse, bouton Partager → **Sur l'écran d'accueil**.

Ouvrez ensuite Popote depuis son icône, puis Réglages → **Protéger mes données** si le bouton est affiché :
le navigateur évitera alors d'effacer les données quand le téléphone manque de place.

Pour faire installer l'appli à quelqu'un : Réglages → **Partager l'appli** → *Partager le lien*.

## Utiliser l'appli sur un ordinateur

Ouvrir <https://antoninbv.github.io/Popote/> dans n'importe quel navigateur récent ; l'installation est facultative.
Le carnet y est vide au départ, car chaque navigateur a ses propres données. Pour retrouver ses recettes :
Réglages → **Exporter** sur le téléphone, puis Réglages → **Restaurer / importer** sur l'ordinateur.
Les modifications faites ensuite d'un côté n'apparaissent pas de l'autre. Sur un poste partagé, terminer par
Réglages → **Tout effacer**.

## Mettre à jour l'appli

1. Modifiez le code, testez avec `npm run serve` et `npm test`.
2. `git commit -am "Ce que j'ai changé"` puis `git push`.

GitHub lance les tests, calcule un nouveau numéro de version (`tools/release.mjs`) et publie. Sur le
téléphone, au prochain lancement, un bandeau **« Une nouvelle version est disponible »** apparaît :
un appui sur *Mettre à jour* recharge l'appli. Les recettes ne sont pas touchées.
Réglages → *Rechercher une mise à jour* force la vérification.

> Si le stockage des données change un jour (nouveau champ dans IndexedDB), incrémentez `DB_VERSION`
> dans `js/db.js` et complétez `onupgradeneeded`, pour que les données existantes soient migrées.

## Mon propre relais (facultatif)

Pour ne plus dépendre des relais publics :

1. Créez un compte gratuit sur [Cloudflare](https://dash.cloudflare.com) → **Workers & Pages → Create → Worker**.
2. Remplacez le code par celui de `worker/cors-proxy.js`, puis **Deploy**.
3. Facultatif mais conseillé : dans *Settings → Variables*, ajoutez une variable secrète `KEY` avec un mot
   de passe de votre choix, pour que personne d'autre n'utilise votre relais.
4. Dans Popote, Réglages → Import depuis le web, mettez en première ligne :
   `https://<nom-du-worker>.<compte>.workers.dev/?key=<votre-KEY>&url={url}`

## Idées pour la suite

- Synchronisation entre appareils (par exemple via un fichier sur Google Drive ou Dropbox).
- Import d'une recette à partir d'une photo d'un livre (reconnaissance de texte).
- Valeurs nutritionnelles, conversion d'unités américaines (cups, °F).
- Collections (« Noël », « Recettes de mamie ») en plus des mots-clés.
