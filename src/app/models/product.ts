export interface Product {
  id: string;
  name: string;
  description: string;
  image: string;
  price: number;
  unit: string;
  categoryId: string;
  stock: number;
  origin: string;
  /** Pourcentage de promotion optionnel (0 à 90 %). */
  discountPercent?: number;
  /** Indique un panier ou produit anti-gaspillage à DLC très courte (-40 %). */
  antiGaspi?: boolean;
  /** Nombre de jours restants avant expiration (ex. 1 ou 2 jours). */
  expiresInDays?: number;
}

/** Produit à créer ou à modifier : l'identifiant est attribué par l'API. */
export type NewProduct = Omit<Product, 'id'>;
