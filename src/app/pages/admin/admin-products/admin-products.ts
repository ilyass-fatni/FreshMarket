import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmModalComponent } from '../../../components/confirm-modal/confirm-modal';
import { PaginationComponent } from '../../../components/pagination/pagination';
import { Product } from '../../../models/product';
import { CategoryService } from '../../../services/category';
import { ProductService } from '../../../services/product';
import { ToastService } from '../../../services/toast';
import {
  discountPercentOf,
  discountedPrice,
  hasPromo,
  pageCount,
  paginate,
} from '../../../utils/product-filter';
import { normalizeText } from '../../../utils/text';

const PAGE_SIZE = 6;

@Component({
  selector: 'app-admin-products',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ConfirmModalComponent, PaginationComponent],
  templateUrl: './admin-products.html',
  styleUrl: './admin-products.css',
})
export class AdminProductsComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);
  private readonly toast = inject(ToastService);

  readonly products = signal<Product[]>([]);
  readonly categories = this.categoryService.categories;
  readonly isLoading = signal(true);
  readonly search = signal('');
  readonly categoryFilter = signal('');
  readonly currentPage = signal(1);
  readonly productToDelete = signal<Product | null>(null);

  /** Édition rapide en ligne (prix + promotion % + stock) identifiée par l'id du produit. */
  readonly quickEditId = signal<string | null>(null);
  readonly quickPrice = signal(0);
  readonly quickDiscount = signal(0);
  readonly quickStock = signal(0);

  readonly hasPromo = hasPromo;
  readonly discountPercentOf = discountPercentOf;
  readonly discountedPrice = discountedPrice;

  readonly filteredProducts = computed(() => {
    const term = normalizeText(this.search());
    const cat = this.categoryFilter();
    return this.products().filter((product) => {
      if (cat && product.categoryId !== cat) return false;
      if (!term) return true;
      return normalizeText(`${product.name} ${product.origin}`).includes(term);
    });
  });

  readonly totalPages = computed(() => pageCount(this.filteredProducts().length, PAGE_SIZE));
  readonly safePage = computed(() => Math.min(this.currentPage(), this.totalPages()));
  readonly pagedProducts = computed(() =>
    paginate(this.filteredProducts(), this.safePage(), PAGE_SIZE),
  );

  readonly outOfStockCount = computed(
    () => this.products().filter((product) => product.stock === 0).length,
  );

  readonly promoCount = computed(
    () => this.products().filter((product) => hasPromo(product)).length,
  );

  ngOnInit(): void {
    this.categoryService.ensureLoaded();
    this.loadProducts();
  }

  loadProducts(): void {
    this.isLoading.set(true);
    this.productService.getProducts().subscribe({
      next: (data) => {
        this.products.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.toast.show('Erreur lors du chargement des produits.', 'danger');
        this.isLoading.set(false);
      },
    });
  }

  categoryName(categoryId: string): string {
    return this.categoryService.nameOf(categoryId) || '—';
  }

  setSearch(term: string): void {
    this.search.set(term);
    this.currentPage.set(1);
    this.quickEditId.set(null);
  }

  setCategoryFilter(categoryId: string): void {
    this.categoryFilter.set(categoryId);
    this.currentPage.set(1);
    this.quickEditId.set(null);
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    this.quickEditId.set(null);
    document.getElementById('admin-products-table')?.scrollIntoView?.({
      behavior: 'smooth',
      block: 'start',
    });
  }

  startQuickEdit(product: Product): void {
    this.quickEditId.set(product.id);
    this.quickPrice.set(product.price);
    this.quickDiscount.set(discountPercentOf(product));
    this.quickStock.set(product.stock);
  }

  cancelQuickEdit(): void {
    this.quickEditId.set(null);
  }

  saveQuickEdit(product: Product): void {
    const price = Number(this.quickPrice());
    const discountPercent = Math.floor(Number(this.quickDiscount()));
    const stock = Math.floor(Number(this.quickStock()));

    if (
      Number.isNaN(price) ||
      price <= 0 ||
      Number.isNaN(discountPercent) ||
      discountPercent < 0 ||
      discountPercent > 90 ||
      Number.isNaN(stock) ||
      stock < 0
    ) {
      this.toast.show('Prix (> 0), promo (0 à 90 %) ou stock (>= 0) invalide.', 'warning');
      return;
    }

    const { id, ...rest } = product;
    this.productService.updateProduct(id, { ...rest, price, discountPercent, stock }).subscribe({
      next: (updated) => {
        this.products.update((list) => list.map((item) => (item.id === id ? updated : item)));
        this.quickEditId.set(null);
        this.toast.show(`Tarif, promotion et stock mis à jour pour « ${updated.name} ».`);
      },
      error: () => {
        this.toast.show('Impossible de mettre à jour le produit.', 'danger');
      },
    });
  }

  askDelete(product: Product): void {
    this.productToDelete.set(product);
  }

  cancelDelete(): void {
    this.productToDelete.set(null);
  }

  confirmDelete(): void {
    const target = this.productToDelete();
    if (!target) return;

    this.productService.deleteProduct(target.id).subscribe({
      next: () => {
        this.products.update((list) => list.filter((item) => item.id !== target.id));
        this.currentPage.set(Math.min(this.currentPage(), this.totalPages()));
        this.toast.show(`Produit « ${target.name} » supprimé.`);
        this.productToDelete.set(null);
      },
      error: () => {
        this.toast.show('Erreur lors de la suppression du produit.', 'danger');
        this.productToDelete.set(null);
      },
    });
  }
}
