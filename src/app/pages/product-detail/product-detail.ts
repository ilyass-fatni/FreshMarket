import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { ConfirmModalComponent } from '../../components/confirm-modal/confirm-modal';
import { Product } from '../../models/product';
import { AuthService } from '../../services/auth';
import { CartService } from '../../services/cart';
import { CategoryService } from '../../services/category';
import { ProductService } from '../../services/product';
import { ToastService } from '../../services/toast';
import {
  discountPercentOf,
  discountedPrice,
  expirationLabel,
  hasPromo,
  isAntiGaspi,
  stockLabel as formatStockLabel,
} from '../../utils/product-filter';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ConfirmModalComponent],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.css',
})
export class ProductDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);
  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);

  readonly product = signal<Product | null>(null);
  readonly isLoading = signal(true);
  readonly notFound = signal(false);
  readonly quantity = signal(1);
  readonly confirmDeleteOpen = signal(false);
  readonly deleting = signal(false);
  imageFailed = false;

  readonly hasPromo = hasPromo;
  readonly discountPercentOf = discountPercentOf;
  readonly discountedPrice = discountedPrice;
  readonly isAntiGaspi = isAntiGaspi;
  readonly expirationLabel = expirationLabel;

  ngOnInit(): void {
    this.categoryService.ensureLoaded();

    this.route.paramMap
      .pipe(
        switchMap((params) => {
          this.isLoading.set(true);
          this.notFound.set(false);
          this.imageFailed = false;
          this.quantity.set(1);
          const id = params.get('id') ?? '';
          return this.productService.getProductById(id);
        }),
      )
      .subscribe({
        next: (product) => {
          this.product.set(product);
          this.isLoading.set(false);
        },
        error: () => {
          this.product.set(null);
          this.notFound.set(true);
          this.isLoading.set(false);
        },
      });
  }

  categoryName(categoryId: string): string {
    return this.categoryService.nameOf(categoryId);
  }

  /** Visiteur : n'affiche jamais la quantité exacte en stock. */
  stockLabel(item: Product): string {
    return formatStockLabel(item.stock, this.auth.isAuthenticated());
  }

  setQuantity(raw: number, maxStock: number): void {
    const clamped = Math.max(1, Math.min(Math.floor(Number(raw) || 1), Math.max(1, maxStock)));
    this.quantity.set(clamped);
  }

  addToCart(product: Product): void {
    if (!this.auth.isAuthenticated()) {
      this.toast.show('Connectez-vous en tant que client pour ajouter des produits au panier.', 'info');
      this.router.navigate(['/login'], { queryParams: { redirect: `/products/${product.id}` } });
      return;
    }
    this.cart.addAndNotify(product, this.quantity());
  }

  askDelete(): void {
    if (!this.auth.isAdmin() || !this.product()) return;
    this.confirmDeleteOpen.set(true);
  }

  cancelDelete(): void {
    this.confirmDeleteOpen.set(false);
  }

  confirmDelete(): void {
    const target = this.product();
    if (!target || !this.auth.isAdmin() || this.deleting()) return;

    this.deleting.set(true);
    this.productService.deleteProduct(target.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.confirmDeleteOpen.set(false);
        this.toast.show(`Produit « ${target.name} » supprimé.`);
        this.router.navigate(['/']);
      },
      error: () => {
        this.deleting.set(false);
        this.confirmDeleteOpen.set(false);
        this.toast.show('Erreur lors de la suppression du produit.', 'danger');
      },
    });
  }
}
