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
}

/** Produit à créer ou à modifier : l'identifiant est attribué par l'API. */
export type NewProduct = Omit<Product, 'id'>;
