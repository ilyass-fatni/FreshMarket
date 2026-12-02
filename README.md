# FreshMarket — Plateforme e-commerce Angular

Application e-commerce Angular (fruits, légumes et épices) connectée à une API REST locale simulée par `json-server`.

## Fonctionnalités réalisées

### 1. Catalogue public (`/`, `/products/:id`)
- Accessible à tous les visiteurs sans authentification.
- 40 produits (fruits, légumes, épices et 4 paniers **Anti-Gaspi -40 %**) illustrés par des images locales stockées dans `public/images/products/`.
- Affichage des produits sous forme de cartes réutilisables (`ProductCard`) avec image, catégorie, origine, prix/unité, promotions (`-X%` + prix barré), badge **Anti-Gaspi** avec date d'expiration très courte (`expirationLabel`) et disponibilité factorisée (`stockLabel` dans `utils/product-filter.ts`) :
  - **Visiteur (non connecté)** : voit uniquement **Disponible** ou **Rupture de stock** (la quantité exacte est masquée).
  - **Client / Administrateur (connecté)** : voit la quantité disponible (`En stock (X)`).
- Consultation de la fiche détaillée d'un produit (`/products/:id`).
- Recherche insensible aux accents et à la casse (`normalizeText`).
- Filtrage par catégorie dynamique (Fruits, Légumes, Épices, et toute catégorie créée par l'administrateur), filtre rapide **Promotions** et filtre **Anti-Gaspi -40 %**.
- Filtrage par intervalle de prix (`Prix min` / `Prix max`, basé sur le prix après remise) et tri par prix croissant ou décroissant.
- Pagination des résultats (`PaginationComponent`) et affichage d'un message lorsqu'aucun produit ne correspond.

### 2. Authentification, inscription, rôles et Guards (`/login`, `/register`)
- Distinction des rôles `client` et `admin` via `AuthService`.
- **Connexion** et **Inscription client** (`Nom d'utilisateur`, `Adresse email`, `Mot de passe`) accessibles via les onglets dédiés de `/login` ou la route `/register`, avec sauvegarde du nouveau client dans `db.json` et connexion automatique.
- Validation des formulaires réactifs (`ReactiveFormsModule`).
- Persistance de la session dans `localStorage` (`freshmarket.session`) après actualisation de la page.
- Barre de navigation (`NavbarComponent`) adaptée au rôle et à l'état de connexion avec bouton **Déconnexion**.
- Protection des routes avec `adminGuard`, `clientGuard` et `guestGuard` (`auth.guard.ts`) et redirection automatique des utilisateurs non autorisés.

### 3. Espace administrateur (`/admin`, `/admin/products/new`, `/admin/products/:id/edit`, `/admin/categories`)
- Liste des produits avec statistiques, filtre, ajustement rapide en ligne du prix, de la promotion (`%`) et du stock, et suppression après confirmation (`ConfirmModalComponent`).
- **Composant formulaire unique réutilisable (DRY)** : `ProductFormComponent` sert à la fois à l'ajout et à la modification des produits (incluant la gestion de `Promotion (%)`) via `AdminProductFormPageComponent`.
- Gestion complète des catégories (ajout, modification, suppression protégée si des produits sont associés).

### 4. Bonus : Panier client, paiement simulé & persistance par utilisateur (`/cart`)
- Ajout au panier (limité au stock disponible), modification des quantités, suppression d'un article, vidage avec confirmation, calcul des sous-totaux et du montant total.
- Pop-up **« Passer au paiement »** (simulation de règlement par carte bancaire ou paiement à la livraison) lors de la validation de la commande via `ConfirmModalComponent`.
- Persistance du panier dans `db.json` (`carts` associés à `userId`) : chaque client retrouve son panier après déconnexion, reconnexion ou actualisation.

---

## Architecture du projet

```text
public/images/products/            # 40 images locales des produits et paniers anti-gaspi
src/app/
├── core/
│   └── api-url.ts                 # URL de base de l'API (http://localhost:3000)
├── models/                        # Interfaces TypeScript (Product, Category, User, Cart)
├── utils/                         # Fonctions pures (normalisation, slugify, filtres, stockLabel, pagination)
├── services/                      # AuthService, ProductService, CategoryService, CartService, ToastService
├── guards/
│   └── auth.guard.ts              # adminGuard, clientGuard, guestGuard, authGuard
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
