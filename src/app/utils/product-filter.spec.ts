import { Product } from '../models/product';
import {
  DEFAULT_PRODUCT_FILTER,
  discountedPrice,
  expirationLabel,
  filterProducts,
  hasPromo,
  isAntiGaspi,
  pageCount,
  paginate,
  stockLabel,
} from './product-filter';
import { normalizeText, slugify } from './text';

const PRODUCTS: Product[] = [
  {
    id: '1',
    name: 'Pomme Golden',
    description: 'Pomme sucrée',
    image: 'https://example.com/1.jpg',
    price: 10,
    discountPercent: 50,
    unit: 'kg',
    categoryId: '1',
    stock: 10,
    origin: 'France',
  },
  {
    id: '2',
    name: 'Épice Safran',
    description: 'Safran pur',
    image: 'https://example.com/2.jpg',
    price: 12.5,
    unit: 'boîte',
    categoryId: '3',
    stock: 4,
    origin: 'Iran',
  },
  {
    id: '3',
    name: 'Carotte',
    description: 'Carotte croquante',
    image: 'https://example.com/3.jpg',
    price: 1.5,
    unit: 'kg',
    categoryId: '2',
    stock: 50,
    origin: 'France',
  },
];

describe('text & product-filter utils', () => {
  it('normalizes accents and generates slugs', () => {
    expect(normalizeText('Épices d’Été')).toBe('epices d’ete');
    expect(slugify('Épices & aromates')).toBe('epices-aromates');
  });

  it('computes promotions and discounted prices', () => {
    expect(hasPromo(PRODUCTS[0])).toBe(true);
    expect(discountedPrice(PRODUCTS[0])).toBe(5);
    expect(hasPromo(PRODUCTS[1])).toBe(false);
    expect(discountedPrice(PRODUCTS[1])).toBe(12.5);
  });

  it('filters by keyword, promoOnly, discounted price range and sort', () => {
    const byKeyword = filterProducts(PRODUCTS, { ...DEFAULT_PRODUCT_FILTER, search: 'epice' });
    expect(byKeyword.map((p) => p.id)).toEqual(['2']);

    const promos = filterProducts(PRODUCTS, { ...DEFAULT_PRODUCT_FILTER, promoOnly: true });
    expect(promos.map((p) => p.id)).toEqual(['1']);

    // Pomme Golden passe à 5 € après remise : incluse dans [2, 10]
    const byDiscountedPrice = filterProducts(PRODUCTS, {
      ...DEFAULT_PRODUCT_FILTER,
      minPrice: 2,
      maxPrice: 10,
      sort: 'price-asc',
    });
    expect(byDiscountedPrice.map((p) => p.id)).toEqual(['1']);
  });

  it('paginates results cleanly', () => {
    expect(pageCount(9, 4)).toBe(3);
    expect(pageCount(0, 8)).toBe(1);
    expect(paginate([1, 2, 3, 4, 5], 2, 2)).toEqual([3, 4]);
  });

  it('formats stock label according to authentication state', () => {
    expect(stockLabel(0, false)).toBe('Rupture de stock');
    expect(stockLabel(0, true)).toBe('Rupture de stock');
    expect(stockLabel(12, false)).toBe('Disponible');
    expect(stockLabel(12, true)).toBe('En stock (12)');
  });

  it('filters anti-gaspi baskets and formats short expiration labels', () => {
    const basket: Product = {
      id: '37',
      name: 'Panier Anti-Gaspi Fruits',
      description: 'Fruits à sauver',
      image: '/images/products/panier-anti-gaspi-fruits.jpg',
      price: 12,
      discountPercent: 40,
      antiGaspi: true,
      expiresInDays: 1,
      unit: 'panier',
      categoryId: '1',
      stock: 5,
      origin: 'France',
    };

    const list = [...PRODUCTS, basket];
    const filtered = filterProducts(list, { ...DEFAULT_PRODUCT_FILTER, antiGaspiOnly: true });
    expect(filtered.map((p) => p.id)).toEqual(['37']);
    expect(discountedPrice(basket)).toBe(7.2);
    expect(isAntiGaspi(basket)).toBe(true);
    expect(isAntiGaspi(PRODUCTS[0])).toBe(false);

    const refNow = new Date('2026-12-02T10:00:00Z').getTime();
    expect(expirationLabel(basket, refNow)).toBe('Expire sous 24 h (le 03/12)');
    expect(expirationLabel({ antiGaspi: true, expiresInDays: 2 }, refNow)).toBe(
      'Expire sous 48 h (le 04/12)',
    );
    expect(expirationLabel(PRODUCTS[0], refNow)).toBe('');
  });
});
