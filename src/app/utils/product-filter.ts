import { Product } from '../models/product';
import { normalizeText } from './text';

export type SortOrder = 'none' | 'price-asc' | 'price-desc';

export interface ProductFilter {
  search: string;
  categoryId: string;
  minPrice: number | null;
  maxPrice: number | null;
  sort: SortOrder;
  promoOnly?: boolean;
  antiGaspiOnly?: boolean;
}

export const DEFAULT_PRODUCT_FILTER: ProductFilter = {
  search: '',
  categoryId: '',
  minPrice: null,
  maxPrice: null,
  sort: 'none',
  promoOnly: false,
  antiGaspiOnly: false,
};

/** Normalise le pourcentage de promotion (0 si absent ou invalide). */
export function discountPercentOf(product: Pick<Product, 'discountPercent'>): number {
  const raw = Number(product.discountPercent ?? 0);
  if (Number.isNaN(raw) || raw <= 0) return 0;
  return Math.min(99, Math.round(raw));
}

export function hasPromo(product: Pick<Product, 'discountPercent'>): boolean {
  return discountPercentOf(product) > 0;
}

export function isAntiGaspi(product: Pick<Product, 'antiGaspi'>): boolean {
  return Boolean(product.antiGaspi);
}

/**
 * Formate l'indication de date d'expiration très courte pour les produits/paniers anti-gaspi.
 * Calcule la date relative par rapport à `nowMs` pour rester toujours d'actualité en démonstration.
 */
export function expirationLabel(
  product: Pick<Product, 'antiGaspi' | 'expiresInDays'>,
  nowMs = Date.now(),
): string {
  if (!isAntiGaspi(product)) return '';
  const rawDays = Number(product.expiresInDays ?? 0);
  if (Number.isNaN(rawDays) || rawDays <= 0) {
    return 'DLC très courte';
  }
  const days = Math.max(1, Math.round(rawDays));
  const targetDate = new Date(nowMs + days * 86_400_000);
  const formattedDate = new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
  }).format(targetDate);
  const delay = days === 1 ? '24 h' : `${days * 24} h`;
  return `Expire sous ${delay} (le ${formattedDate})`;
}

/** Libellé de disponibilité : quantité exacte masquée pour les visiteurs non connectés. */
export function stockLabel(stock: number, isAuthenticated: boolean): string {
  if (stock <= 0) {
    return 'Rupture de stock';
  }
  return isAuthenticated ? `En stock (${stock})` : 'Disponible';
}

/** Prix unitaire après application éventuelle de la promotion. */
export function discountedPrice(product: Pick<Product, 'price' | 'discountPercent'>): number {
  const discount = discountPercentOf(product);
  if (discount === 0) return product.price;
  return Number((product.price * (1 - discount / 100)).toFixed(2));
}

export function isDefaultFilter(filter: ProductFilter): boolean {
  return (
    filter.search.trim() === '' &&
    filter.categoryId === '' &&
    filter.minPrice === null &&
    filter.maxPrice === null &&
    filter.sort === 'none' &&
    !filter.promoOnly &&
    !filter.antiGaspiOnly
  );
}

/**
 * Applique recherche par mot-clé, catégorie, promo, anti-gaspi, intervalle de prix (prix final) puis tri.
 * Fonction pure : la liste d'origine n'est jamais modifiée.
 */
export function filterProducts(products: readonly Product[], filter: ProductFilter): Product[] {
  const term = normalizeText(filter.search);

  const result = products.filter((product) => {
    const finalPrice = discountedPrice(product);
    if (filter.categoryId && product.categoryId !== filter.categoryId) return false;
    if (filter.promoOnly && !hasPromo(product)) return false;
    if (filter.antiGaspiOnly && !isAntiGaspi(product)) return false;
    if (filter.minPrice !== null && finalPrice < filter.minPrice) return false;
    if (filter.maxPrice !== null && finalPrice > filter.maxPrice) return false;
    if (term) {
      const haystack = normalizeText(`${product.name} ${product.description} ${product.origin}`);
      if (!haystack.includes(term)) return false;
    }
    return true;
  });

  if (filter.sort === 'price-asc') {
    return result.sort((a, b) => discountedPrice(a) - discountedPrice(b));
  }
  if (filter.sort === 'price-desc') {
    return result.sort((a, b) => discountedPrice(b) - discountedPrice(a));
  }
  return result;
}

/** Extrait la page demandée (numérotation à partir de 1). */
export function paginate<T>(items: readonly T[], page: number, pageSize: number): T[] {
  const start = (Math.max(page, 1) - 1) * pageSize;
  return items.slice(start, start + pageSize);
}

/** Nombre de pages nécessaires (au minimum 1, même pour une liste vide). */
export function pageCount(totalItems: number, pageSize: number): number {
  return Math.max(1, Math.ceil(totalItems / pageSize));
}
