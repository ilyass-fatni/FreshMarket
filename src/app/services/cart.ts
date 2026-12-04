import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { API_URL } from '../core/api-url';
import { Cart, CartItem } from '../models/cart';
import { Product } from '../models/product';
import { SessionUser } from '../models/user';
import { AuthService } from './auth';
import { ToastService } from './toast';

export type AddToCartResult = 'added' | 'limit' | 'unavailable';

export const GUEST_CART_STORAGE_KEY = 'freshmarket.guest_cart';

function readStoredGuestItems(): CartItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CartItem =>
          Boolean(item) &&
          typeof item.productId === 'string' &&
          item.productId.length > 0 &&
          typeof item.quantity === 'number' &&
          Number.isFinite(item.quantity) &&
          item.quantity > 0,
      )
      .map((item) => ({ productId: item.productId, quantity: Math.floor(item.quantity) }));
  } catch {
    return [];
  }
}

/** Fusionne un panier client existant et les articles ajoutés en mode visiteur en additionnant les quantités. */
export function mergeCartItems(
  existingItems: readonly CartItem[],
  guestItems: readonly CartItem[],
  stockByProductId?: ReadonlyMap<string, number>,
): CartItem[] {
  const merged = new Map<string, number>();

  const append = (item: CartItem): void => {
    const qty = Math.floor(Number(item.quantity));
    if (!item.productId || Number.isNaN(qty) || qty <= 0) return;

    const current = merged.get(item.productId) ?? 0;
    let next = current + qty;

    if (stockByProductId?.has(item.productId)) {
      const maxStock = stockByProductId.get(item.productId) ?? 0;
      if (maxStock <= 0) {
        merged.delete(item.productId);
        return;
      }
      next = Math.min(next, maxStock);
    }

    if (next > 0) {
      merged.set(item.productId, next);
    }
  };

  for (const item of existingItems) append(item);
  for (const item of guestItems) append(item);

  return Array.from(merged, ([productId, quantity]) => ({ productId, quantity }));
}

/**
 * Panier visiteur (localStorage) et client connecté (API `json-server`).
 * À la connexion ou après inscription suivie de connexion, le panier visiteur est
 * conservé ou fusionné automatiquement avec le panier existant du client.
 */
@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly url = `${API_URL}/carts`;

  private readonly cart = signal<Cart | null>(null);
  private readonly guestItems = signal<CartItem[]>(readStoredGuestItems());

  readonly items = computed<CartItem[]>(() => {
    const user = this.auth.currentUser();
    if (!user) {
      return this.guestItems();
    }
    if (user.role === 'client') {
      return this.cart()?.items ?? [];
    }
    return [];
  });

  readonly itemCount = computed(() =>
    this.items().reduce((total, item) => total + item.quantity, 0),
  );

  constructor() {
    // À chaque connexion / déconnexion, on charge ou fusionne le panier correspondant.
    effect(() => {
      const user = this.auth.currentUser();
      untracked(() => this.loadCartFor(user));
    });
  }

  quantityOf(productId: string): number {
    return this.items().find((item) => item.productId === productId)?.quantity ?? 0;
  }

  /** Ajoute un produit (visiteur ou client) sans jamais dépasser le stock disponible. */
  add(product: Product, quantity = 1): AddToCartResult {
    const user = this.auth.currentUser();
    if (user?.role === 'admin' || product.stock <= 0) {
      return 'unavailable';
    }
    if (user?.role === 'client' && !this.cart()) {
      return 'unavailable';
    }

    const current = this.quantityOf(product.id);
    const target = Math.min(current + quantity, product.stock);
    if (target === current) {
      return 'limit';
    }

    this.persist(this.withQuantity(product.id, target));
    return 'added';
  }

  /** Ajoute au panier et prévient l'utilisateur du résultat. */
  addAndNotify(product: Product, quantity = 1): AddToCartResult {
    const result = this.add(product, quantity);
    if (result === 'added') {
      this.toast.show(`« ${product.name} » a été ajouté au panier.`);
    } else if (result === 'limit') {
      this.toast.show('Vous avez déjà atteint le stock disponible pour ce produit.', 'warning');
    } else {
      this.toast.show("Ce produit n'est pas disponible pour le moment.", 'danger');
    }
    return result;
  }

  setQuantity(productId: string, quantity: number): void {
    const next = Math.floor(quantity);
    if (next < 1) {
      this.remove(productId);
      return;
    }
    this.persist(this.withQuantity(productId, next));
  }

  remove(productId: string): void {
    this.persist(this.items().filter((item) => item.productId !== productId));
  }

  clear(): void {
    this.persist([]);
  }

  private withQuantity(productId: string, quantity: number): CartItem[] {
    const exists = this.items().some((item) => item.productId === productId);
    return exists
      ? this.items().map((item) => (item.productId === productId ? { ...item, quantity } : item))
      : [...this.items(), { productId, quantity }];
  }

  private setGuestItems(items: CartItem[]): void {
    this.guestItems.set(items);
    try {
      if (items.length === 0) {
        localStorage.removeItem(GUEST_CART_STORAGE_KEY);
      } else {
        localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(items));
      }
    } catch {
      // stockage indisponible : le panier visiteur reste actif en mémoire
    }
  }

  /** Mise à jour immédiate (localStorage en visiteur, API en client avec rollback). */
  private persist(items: CartItem[]): void {
    const user = this.auth.currentUser();
    if (!user) {
      this.setGuestItems(items);
      return;
    }
    if (user.role !== 'client') {
      return;
    }

    const cart = this.cart();
    if (!cart) return;

    const updated: Cart = { ...cart, items };
    this.cart.set(updated);
    this.http.put<Cart>(`${this.url}/${cart.id}`, updated).subscribe({
      error: () => {
        this.toast.show("Le panier n'a pas pu être sauvegardé.", 'danger');
        this.loadCartFor(this.auth.currentUser());
      },
    });
  }

  private loadCartFor(user: SessionUser | null): void {
    if (!user || user.role !== 'client') {
      this.cart.set(null);
      return;
    }

    const pendingGuestItems = this.guestItems();
    const productsRequest$ =
      pendingGuestItems.length > 0
        ? this.http.get<Product[]>(`${API_URL}/products`).pipe(catchError(() => of([] as Product[])))
        : of([] as Product[]);

    forkJoin({
      carts: this.http.get<Cart[]>(this.url),
      products: productsRequest$,
    })
      .pipe(
        switchMap(({ carts, products }) => {
          const existing = carts.find((cart) => cart.userId === user.id);

          if (pendingGuestItems.length === 0) {
            return (
              existing
                ? of(existing)
                : this.http.post<Cart>(this.url, { userId: user.id, items: [] })
            ).pipe(map((saved) => ({ saved, hadGuestItems: false, hadExistingItems: false })));
          }

          const stockById =
            products.length > 0
              ? new Map(products.map((product) => [product.id, product.stock]))
              : undefined;
          const hadExistingItems = (existing?.items.length ?? 0) > 0;
          const mergedItems = mergeCartItems(existing?.items ?? [], pendingGuestItems, stockById);

          const save$ = existing
            ? this.http.put<Cart>(`${this.url}/${existing.id}`, { ...existing, items: mergedItems })
            : this.http.post<Cart>(this.url, { userId: user.id, items: mergedItems });

          return save$.pipe(
            map((saved) => ({ saved, hadGuestItems: true, hadExistingItems })),
          );
        }),
      )
      .subscribe({
        next: ({ saved, hadGuestItems, hadExistingItems }) => {
          // Ignore une réponse tardive si l'utilisateur a changé entre-temps.
          if (this.auth.currentUser()?.id !== user.id) return;

          this.cart.set(saved);
          if (hadGuestItems) {
            this.setGuestItems([]);
            this.toast.show(
              hadExistingItems
                ? 'Votre panier visiteur a été ajouté à votre panier existant.'
                : 'Votre panier visiteur a été conservé sur votre compte.',
              'info',
            );
          }
        },
        error: () => this.cart.set(null),
      });
  }
}
