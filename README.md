# FreshMarket — Plateforme e-commerce Angular

Application e-commerce Angular (fruits, légumes et épices) connectée à une API REST locale simulée par `json-server`.

## Fonctionnalités réalisées

### 1. Catalogue public (`/`, `/products/:id`)
- Accessible à tous les visiteurs sans authentification.
- 40 produits (fruits, légumes, épices et 4 paniers **Anti-Gaspi -40 %**) illustrés par des images locales stockées dans `public/images/products/`.
- Affichage des produits sous forme de cartes réutilisables (`ProductCard`) avec image, catégorie, origine, prix/unité, promotions (`-X%` + prix barré), badge **Anti-Gaspi** avec date d'expiration très courte (`expirationLabel`) et disponibilité factorisée (`stockLabel` dans `utils/product-filter.ts`) :
  - **Visiteur (non connecté)** : voit uniquement **Disponible** ou **Rupture de stock** (la quantité exacte est masquée).
  - **Client / Administrateur (connecté)** : voit la quantité disponible (`En stock (X)`).
- Consultation de la fiche détaillée d'un produit (`/products/:id`), incluant pour l'administrateur les boutons **Modifier** et **Supprimer** (avec modale de confirmation).
- Recherche insensible aux accents et à la casse (`normalizeText`).
- Filtrage par catégorie dynamique (Fruits, Légumes, Épices, et toute catégorie créée par l'administrateur), filtre rapide **Promotions** et filtre **Anti-Gaspi -40 %**.
- Filtrage par intervalle de prix (`Prix min` / `Prix max`, basé sur le prix après remise) et tri par prix croissant ou décroissant.
- Pagination des résultats (**6 produits par page**, grille de **3 produits par ligne** via `PaginationComponent`) et affichage d'un message lorsqu'aucun produit ne correspond.

### 2. Authentification, inscription, rôles et Guards (`/login`, `/register`)
- Distinction des rôles `client` et `admin` via `AuthService`.
- **Connexion** et **Inscription client** (`Nom d'utilisateur`, `Adresse email`, `Mot de passe`) accessibles via les onglets dédiés de `/login` ou la route `/register`.
- Après inscription réussie, le nouveau client est enregistré dans `db.json` sans connexion automatique : un message de confirmation (**« Inscription réussie »**) s'affiche et l'utilisateur est redirigé vers `/login` pour saisir son email et son mot de passe.
- Validation des formulaires réactifs (`ReactiveFormsModule`).
- Persistance de la session dans `localStorage` (`freshmarket.session`) après actualisation de la page.
- Barre de navigation (`NavbarComponent`) adaptée au rôle et à l'état de connexion avec accès au panier (visiteur et client), bouton **Déconnexion** et bascule de thème.
- Protection des routes avec `adminGuard`, `cartGuard`, `clientGuard` et `guestGuard` (`auth.guard.ts`) et redirection automatique des utilisateurs non autorisés.

### 3. Espace administrateur (`/admin`, `/admin/products/new`, `/admin/products/:id/edit`, `/admin/categories`)
- Liste des produits en grille de **3 cartes par ligne**, paginée à **6 produits par page** via `PaginationComponent`, avec statistiques, filtre par nom/origine ou catégorie, ajustement rapide en ligne du prix, de la promotion (`%`) et du stock, et suppression après confirmation (`ConfirmModalComponent`).
- **Composant formulaire unique réutilisable (DRY)** : `ProductFormComponent` sert à la fois à l'ajout et à la modification des produits (incluant la gestion de `Promotion (%)` et l'option **Anti-Gaspi**) via `AdminProductFormPageComponent`.
- Gestion complète des catégories (ajout, modification, suppression protégée si des produits sont associés).

### 4. Interface, thèmes & identité visuelle
- **Double thème Clair / Sombre (`ThemeService`)** : mode sombre par défaut **Forêt & Agrumes** et mode clair **Blanc & Menthe**, sélectionnables depuis la barre de navigation et mémorisés dans `localStorage` (`freshmarket_theme`).
- Typographie **Outfit** (titres & boutons) + **DM Sans** (textes), boutons au style **Soft 3D** et icône de navigateur dédiée (`public/favicon.svg`, `public/favicon.ico`).

### 5. Bonus : Panier visiteur/client, fusion à la connexion & paiement simulé (`/cart`)
- Remplissage du panier disponible **dès le mode visiteur** (`localStorage` sous `freshmarket.guest_cart`), modification des quantités, suppression d'un article, vidage avec confirmation, calcul des sous-totaux et du montant total.
- **Conservation et fusion à la connexion / inscription :** lors de la connexion d'un nouveau compte ou d'un client existant, les produits ajoutés en mode visiteur sont conservés ou additionnés au panier déjà présent dans `db.json` (dans la limite du stock disponible).
- Pop-up **« Passer au paiement »** (simulation de règlement par carte bancaire ou paiement à la livraison) lors de la validation de la commande par un client connecté via `ConfirmModalComponent`.
- Persistance du panier client dans `db.json` (`carts` associés à `userId`) : chaque client retrouve son panier après déconnexion, reconnexion ou actualisation.

---

## Architecture du projet

```text
public/
├── favicon.svg / favicon.ico      # Icône de navigateur FreshMarket
└── images/products/               # 40 images locales des produits et paniers anti-gaspi
src/app/
├── core/
│   └── api-url.ts                 # URL de base de l'API (http://localhost:3000)
├── models/                        # Interfaces TypeScript (Product, Category, User, Cart)
├── utils/                         # Fonctions pures (normalisation, slugify, filtres, stockLabel, pagination)
├── services/                      # AuthService, ProductService, CategoryService, CartService, ThemeService, ToastService
├── guards/
│   └── auth.guard.ts              # adminGuard, cartGuard, clientGuard, guestGuard, authGuard
├── components/                    # Composants réutilisables (Navbar, ProductCard, ProductForm, Pagination, ConfirmModal, ToastContainer)
└── pages/                         # HomeComponent, ProductDetailComponent, LoginComponent (/login & /register), CartComponent, Admin*
```

---

## Installation et lancement

### 1. Installer les dépendances
```bash
npm install
```

### 2. Lancer le serveur API (`json-server`) sur le port `3000`
Dans un premier terminal à la racine du projet :
```bash
npm run api
```
*(Équivalent à `npx json-server db.json --port 3000`.)*

### 3. Lancer l'application Angular
Dans un second terminal à la racine du projet :
```bash
npm start
```
*(Équivalent à `ng serve`.)*

Ouvrez ensuite votre navigateur sur `http://localhost:4200/`.

---

## Comptes de démonstration (`db.json`)

| Rôle | Email | Mot de passe |
| :--- | :--- | :--- |
| **Administrateur** | `admin@freshmarket.fr` | `Admin123` |
| **Client 1** *(panier pré-rempli)* | `camille.martin@mail.fr` | `Client123!` |
| **Client 2** | `lucas.bernard@mail.fr` | `Client123!` |

*(La page `/login` propose également des boutons **Remplir** pour tester rapidement chaque compte.)*

---

## Build et tests

```bash
npm run build
npm test
```

---

## Déploiement sur Render (`render.yaml` & `server.mjs`)

Le dépôt inclut `render.yaml`, `.node-version` (`24.15.0`) et `server.mjs` pour héberger **à la fois** l'application Angular compilée et l'API `json-server` sous `/api` sur un seul `Web Service` Node :

- En développement local (`ng serve` sur `:4200`), [api-url.ts](src/app/core/api-url.ts) pointe vers `http://localhost:3000`.
- En production (Render ou `npm run start:render`), les appels passent par `/api` sur la même origine, tandis que les routes Angular (`/cart`, `/login`, `/admin`, `/products/:id`) renvoient `index.html`.
- **Commandes Render :**
  - **Build Command :** `npm ci --include=dev && npm run build`
  - **Start Command :** `npm run start:render`
