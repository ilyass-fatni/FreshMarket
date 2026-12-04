import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ConfirmModalComponent } from '../../components/confirm-modal/confirm-modal';
import { Product } from '../../models/product';
import { AuthService } from '../../services/auth';
import { CartService } from '../../services/cart';
import { ProductService } from '../../services/product';
import { ToastService } from '../../services/toast';
import { discountPercentOf, discountedPrice, hasPromo } from '../../utils/product-filter';

export interface CartLine {
  product: Product;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, RouterLink, ConfirmModalComponent],
  templateUrl: './cart.html',
  styleUrl: './cart.css',
})
export class CartComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly router = inject(Router);
  readonly cart = inject(CartService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly isAuthenticated = computed(() => this.auth.currentUser() !== null);

  readonly products = signal<Product[]>([]);
  readonly isLoading = signal(true);
  readonly confirmClearOpen = signal(false);
  readonly paymentModalOpen = signal(false);
  readonly paymentMethod = signal<'card' | 'cash'>('card');

  readonly hasPromo = hasPromo;
  readonly discountPercentOf = discountPercentOf;

  private readonly productsById = computed(
    () => new Map(this.products().map((product) => [product.id, product])),
  );

  readonly lines = computed<CartLine[]>(() => {
    const byId = this.productsById();
    const result: CartLine[] = [];
    for (const item of this.cart.items()) {
      const product = byId.get(item.productId);
      if (product) {
        const safeQty = product.stock > 0 ? Math.min(item.quantity, product.stock) : item.quantity;
        const unitPrice = discountedPrice(product);
        result.push({
          product,
          quantity: safeQty,
          unitPrice,
          subtotal: unitPrice * safeQty,
        });
      }
    }
    return result;
  });

  readonly totalAmount = computed(() =>
    this.lines().reduce((sum, line) => sum + line.subtotal, 0),
  );

  readonly paymentConfirmLabel = computed(() => {
    const formatted = new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(this.totalAmount());
    return `Confirmer le paiement (${formatted} €)`;
  });

  ngOnInit(): void {
    this.productService.getProducts().subscribe({
      next: (data) => {
        this.products.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.toast.show('Impossible de charger les détails des produits du panier.', 'danger');
        this.isLoading.set(false);
      },
    });
  }

  decrement(line: CartLine): void {
    if (line.quantity <= 1) {
      this.remove(line.product);
      return;
    }
    this.cart.setQuantity(line.product.id, line.quantity - 1);
  }

  increment(line: CartLine): void {
    if (line.quantity >= line.product.stock) {
      this.toast.show('Stock maximum atteint pour ce produit.', 'warning');
      return;
    }
    this.cart.setQuantity(line.product.id, line.quantity + 1);
  }

  onQuantityInput(line: CartLine, rawValue: string): void {
    const parsed = Math.floor(Number(rawValue));
    if (Number.isNaN(parsed) || parsed < 1) {
      return;
    }
    const clamped = Math.min(parsed, Math.max(1, line.product.stock));
    this.cart.setQuantity(line.product.id, clamped);
  }

  remove(product: Product): void {
    this.cart.remove(product.id);
    this.toast.show(`« ${product.name} » retiré du panier.`, 'info');
  }

  askClear(): void {
    this.confirmClearOpen.set(true);
  }

  cancelClear(): void {
    this.confirmClearOpen.set(false);
  }

  confirmClear(): void {
    this.cart.clear();
    this.confirmClearOpen.set(false);
    this.toast.show('Votre panier a été vidé.', 'info');
  }

  checkout(): void {
    if (this.lines().length === 0) return;
    if (!this.isAuthenticated()) {
      this.toast.show('Connectez-vous ou créez un compte pour valider votre commande.', 'info');
      this.router.navigate(['/login'], { queryParams: { redirect: '/cart' } });
      return;
    }
    this.paymentModalOpen.set(true);
  }

  cancelPayment(): void {
    this.paymentModalOpen.set(false);
  }

  confirmPayment(): void {
    this.cart.clear();
    this.paymentModalOpen.set(false);
    this.toast.show(
      'Paiement simulé validé ! Merci pour votre commande sur FreshMarket.',
      'success',
      4500,
    );
  }
}
