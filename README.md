# pasevident.be

Un site statique de phrases démotivationnelles. Chaque phrase possède sa propre page HTML :
`/1-c-est-pas-evident.html`. Aucun framework ni JavaScript n’est nécessaire pour lire les
phrases ou suivre les liens. Un petit script active la lecture automatique et actualise le
jour de la semaine dans les phrases concernées.

## Développement

Node.js doit respecter la version indiquée dans `package.json`.

```sh
npm ci
npm run dev
```

Ouvrir `http://127.0.0.1:5173`. Le serveur reconstruit le site lors des modifications dans
`src/`, `public/`, `scripts/` ou du modèle `index.html`.
Actualiser le navigateur pour voir les changements.

```sh
npm run build
npm run preview
npm test
npm run lint
```

Le build produit `dist/index.html`, une page par phrase, les ressources et `.htaccess`.
Le serveur de développement/prévisualisation simule aussi les redirections des anciennes
adresses, mais ne remplace pas les tests de configuration Apache.

## Ajouter ou modifier une phrase

Faire une pull request sur
[src/assets/sentences/index.js](https://github.com/Thib-G/pasevident.be/blob/main/src/assets/sentences/index.js).

Chaque entrée possède :
- `id` : entier positif unique, conservé lors des modifications ;
- `slug` : texte en minuscules, sans accents, séparé par des tirets ;
- `html` : contenu de la phrase, avec le balisage voulu.

Pour une nouvelle phrase, choisir un slug inspiré du texte (par exemple
`C’est pas évident.` → `c-est-pas-evident`). Le helper `slugify` dans `scripts/site.js`
permet de dériver ce slug en décodant le HTML. **Ne pas changer un slug déjà publié
lors d’une correction du texte**, afin de conserver les liens existants.

Les fragments `<span data-weekday>jour comme les autres</span>` sont remplacés par
le jour local du visiteur. Sans JavaScript, le texte de remplacement reste lisible.
Ils ne changent jamais l’adresse de la page.

La lecture automatique passe à la phrase suivante après trois secondes, revient à la
première après la dernière et conserve son état dans l’onglet via `sessionStorage`.
Le bouton l’arrête immédiatement ; un retour à l’accueil l’arrête aussi. Si le stockage
est bloqué, un message explique pourquoi cette fonction n’est pas disponible.

## Déploiement Apache

Construire le site puis publier **le contenu de `dist/` à la racine du site**, y compris
le fichier caché `.htaccess`. Node.js n’est nécessaire qu’au build, pas en production.
Les favicons et le fichier de vérification Google sont copiés depuis `public/`.

Apache doit disposer de `mod_rewrite` et autoriser les directives utilisées
(`AllowOverride FileInfo Indexes Options=MultiViews`, ou l’équivalent autorisé par l’hébergeur).
Le fichier généré désactive `MultiViews`, définit `index.html` comme index et ajoute
des règles exactes de redirection **HTTP 301** de `/1` et `/1/` vers la page canonique.
Les paramètres de requête sont conservés.

Avant de publier :
1. Examiner les directives Apache/.htaccess existantes et intégrer les réglages
   propres à l’hébergement ; ne pas les écraser sans vérification.
2. Supprimer l’ancien fallback SPA (`FallbackResource`, règles vers `index.html`,
   ou gestion des erreurs 404 renvoyant l’application).
3. Vérifier que les pages canoniques sont bien présentes avant d’activer les 301.
4. Tester sur Apache, car les navigateurs mettent les redirections permanentes en cache :

```sh
curl -I 'https://pasevident.be/1?source=test'
curl -I 'https://pasevident.be/1/'
curl -I 'https://pasevident.be/1-c-est-pas-evident.html'
curl -I 'https://pasevident.be/99999'
```

Les deux premières réponses doivent être 301 avec la bonne destination (et le paramètre
conservé), la troisième 200 et la dernière 404. Les URL inconnues ne doivent pas afficher
l’accueil à la place d’une erreur.

Les icônes de contrôle sont des SVG simples. Le SVG GitHub provient d’Octicons
(licence MIT, notice dans `LICENSE-OCTICONS`).
