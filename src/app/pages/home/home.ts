import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { API_URL } from '../../core/api-url';
import { PaginationComponent } from '../../components/pagination/pagination';
import { ProductCard } from '../../components/product-card/product-card';
import { Product } from '../../models/product';
import { AuthService } from '../../services/auth';
import { CartService } from '../../services/cart';
import { CategoryService } from '../../services/category';
import { ProductService } from '../../services/product';
import { ToastService } from '../../services/toast';
import {
  DEFAULT_PRODUCT_FILTER,
  ProductFilter,
  SortOrder,
  discountPercentOf,
  discountedPrice,
  filterProducts,
  hasPromo,
  isDefaultFilter,
  pageCount,
  paginate,
} from '../../utils/product-filter';

const PAGE_SIZE = 6;

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ProductCard, PaginationComponent],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomeComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);
  private readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly products = signal<Product[]>([]);
  readonly categories = this.categoryService.categories;
  readonly isLoading = signal(true);
  readonly loadError = signal('');

  readonly filter = signal<ProductFilter>({ ...DEFAULT_PRODUCT_FILTER });
  readonly currentPage = signal(1);

  readonly hasPromo = hasPromo;
  readonly discountPercentOf = discountPercentOf;
  readonly discountedPrice = discountedPrice;

  /** 4 produits mis en avant dans le Hero (en priorité ceux en promotion). */
  readonly featuredProducts = computed(() => {
    const all = this.products();
    const promos = all.filter((product) => hasPromo(product));
    const source = promos.length >= 4 ? promos : [...promos, ...all.filter((p) => !hasPromo(p))];
    return source.slice(0, 4);
  });

  readonly filteredProducts = computed(() => filterProducts(this.products(), this.filter()));
  readonly totalPages = computed(() => pageCount(this.filteredProducts().length, PAGE_SIZE));
  readonly pagedProducts = computed(() =>
    paginate(this.filteredProducts(), this.currentPage(), PAGE_SIZE),
  );
  readonly hasActiveFilter = computed(() => !isDefaultFilter(this.filter()));

  ngOnInit(): void {
    this.categoryService.ensureLoaded();
    this.loadProducts();

    this.route.queryParamMap.subscribe((params) => {
      const q = params.get('q');
      const promo = params.get('promo');
      const antiGaspi = params.get('antigaspi');
      if (q !== null || promo !== null || antiGaspi !== null) {
        this.filter.update((current) => ({
          ...current,
          search: q ?? '',
          promoOnly: promo === '1',
          antiGaspiOnly: antiGaspi === '1',
        }));
        this.currentPage.set(1);
      }
    });
  }

  loadProducts(): void {
    this.isLoading.set(true);
    this.loadError.set('');
    this.productService.getProducts().subscribe({
      next: (data) => {
        this.products.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.loadError.set(
          API_URL === '/api'
            ? "Impossible de joindre le serveur FreshMarket. Veuillez patienter quelques secondes puis actualiser."
            : "Impossible de joindre l'API locale (http://localhost:3000). Vérifiez que json-server est démarré.",
        );
        this.isLoading.set(false);
      },
    });
  }

  scrollToCatalog(): void {
    document.getElementById('catalogue')?.scrollIntoView?.({ behavior: 'smooth' });
  }

  setSearch(search: string): void {
    this.updateFilter({ search });
  }

  setCategory(categoryId: string): void {
    this.updateFilter({ categoryId });
  }

  setMinPrice(raw: string): void {
    const parsed = raw === '' ? null : Number(raw);
    this.updateFilter({ minPrice: parsed !== null && !Number.isNaN(parsed) ? parsed : null });
  }

  setMaxPrice(raw: string): void {
    const parsed = raw === '' ? null : Number(raw);
    this.updateFilter({ maxPrice: parsed !== null && !Number.isNaN(parsed) ? parsed : null });
  }

  setSort(sort: SortOrder): void {
    this.updateFilter({ sort });
  }

  togglePromoOnly(): void {
    this.updateFilter({ promoOnly: !this.filter().promoOnly });
  }

  toggleAntiGaspiOnly(): void {
    this.updateFilter({ antiGaspiOnly: !this.filter().antiGaspiOnly });
  }

  resetFilters(): void {
    this.filter.set({ ...DEFAULT_PRODUCT_FILTER });
    this.currentPage.set(1);
    this.router.navigate(['/']);
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    this.scrollToCatalog();
  }

  handleAddToCart(product: Product): void {
    if (this.auth.isAdmin()) {
      this.toast.show('Le panier est réservé aux comptes clients et visiteurs.', 'info');
      return;
    }
    this.cart.addAndNotify(product);
  }

  private updateFilter(patch: Partial<ProductFilter>): void {
    this.filter.update((current) => ({ ...current, ...patch }));
    this.currentPage.set(1);
  }
}
