export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
}

/** Catégorie à créer ou à modifier : l'identifiant est attribué par l'API. */
export type NewCategory = Omit<Category, 'id'>;
