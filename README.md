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

Le build produit `dist/index.html`, une page par phrase, une image Open Graph (1200×630,
générée avec satori et resvg) par phrase dans `dist/img/og/`, et les ressources.
Les anciennes adresses `/1`, `/1/`… sont servies avec `index.html` (comme le fait la
configuration Apache, y compris dans le serveur de prévisualisation) ; un petit script
de la page d’accueil redirige alors vers la page canonique.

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
première après la dernière. Son état est indiqué par le paramètre `?playing=1` dans
l’adresse de la page, et se propage aux liens entre phrases. Le bouton l’arrête
immédiatement ; un retour à l’accueil l’arrête aussi.

## Déploiement Apache

Construire le site puis publier **le contenu de `dist/` à la racine du site**. Node.js
n’est nécessaire qu’au build, pas en production. Les favicons et le fichier de vérification
Google sont copiés depuis `public/`. Aucun `.htaccess` n’est généré.

Le vhost doit servir `index.html` pour la racine et pour les adresses numériques
(`/1`, `/1/`, `/123`…) qui n’existent pas comme fichiers :

```apache
RewriteRule ^$ /index.html [L]
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^[0-9]+/?$ /index.html [L]
```

La page d’accueil contient un script qui, pour `/N` ou `/N/`, redirige (`location.replace`)
vers la page canonique en conservant la requête et le fragment. Un identifiant inconnu
affiche simplement l’accueil. Ces redirections nécessitent JavaScript et ne sont pas
des 301 : les moteurs de recherche suivent les pages canoniques directement.

Vérification :

```sh
curl -s 'https://pasevident.be/1' | grep -c 'location.replace'
curl -I 'https://pasevident.be/1-c-est-pas-evident.html'
```

Le premier doit afficher `1` et le second répondre 200.

Les icônes de contrôle sont des SVG simples. Le SVG GitHub provient d’Octicons
(licence MIT, notice dans `LICENSE-OCTICONS`).
