import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { map, of, switchMap } from 'rxjs';
import { API_URL } from '../core/api-url';
import { Cart, CartItem } from '../models/cart';
import { Product } from '../models/product';
import { SessionUser } from '../models/user';
import { AuthService } from './auth';
import { ToastService } from './toast';

export type AddToCartResult = 'added' | 'limit' | 'unavailable';

/**
 * Panier du client connecté.
 * Chaque panier est rattaché à un utilisateur (`userId`) et sauvegardé dans l'API :
 * le client retrouve donc ses produits après déconnexion, reconnexion ou rafraîchissement.
 */
@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly url = `${API_URL}/carts`;

  private readonly cart = signal<Cart | null>(null);

  readonly items = computed<CartItem[]>(() => this.cart()?.items ?? []);
  readonly itemCount = computed(() => this.items().reduce((total, item) => total + item.quantity, 0));

  constructor() {
    // À chaque connexion / déconnexion, on charge le panier de l'utilisateur concerné.
    effect(() => {
      const user = this.auth.currentUser();
      untracked(() => this.loadCartFor(user));
    });
  }

  quantityOf(productId: string): number {
    return this.items().find((item) => item.productId === productId)?.quantity ?? 0;
  }

  /** Ajoute un produit sans jamais dépasser le stock disponible. */
  add(product: Product, quantity = 1): AddToCartResult {
    if (!this.cart() || product.stock <= 0) {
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
    if (quantity < 1) {
      this.remove(productId);
      return;
    }
    this.persist(this.withQuantity(productId, quantity));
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

  /** Mise à jour immédiate de l'écran, puis sauvegarde ; en cas d'échec on recharge le panier. */
  private persist(items: CartItem[]): void {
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

    this.http
      .get<Cart[]>(this.url)
      .pipe(
        map((carts) => carts.find((cart) => cart.userId === user.id)),
        switchMap((existing) =>
          existing ? of(existing) : this.http.post<Cart>(this.url, { userId: user.id, items: [] }),
        ),
      )
      .subscribe({
        next: (cart) => {
          // Ignore une réponse tardive si l'utilisateur a changé entre-temps.
          if (this.auth.currentUser()?.id === user.id) {
            this.cart.set(cart);
          }
        },
        error: () => this.cart.set(null),
      });
  }
}
