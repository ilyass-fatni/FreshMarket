import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { Category } from '../../../models/category';
import { Product } from '../../../models/product';
import { CategoryService } from '../../../services/category';
import { ProductService } from '../../../services/product';
import { ToastService } from '../../../services/toast';
import { AdminProductsComponent } from './admin-products';

function makeProducts(count: number): Product[] {
  return Array.from({ length: count }, (_, index) => ({
    id: String(index + 1),
    name: `Produit ${index + 1}`,
    description: `Description ${index + 1}`,
    image: '/images/products/pomme-golden.jpg',
    price: 3.5 + index,
    unit: 'kg',
    categoryId: index % 2 === 0 ? '1' : '2',
    stock: 10,
    origin: 'France',
  }));
}

describe('AdminProductsComponent', () => {
  let fixture: ComponentFixture<AdminProductsComponent>;
  let component: AdminProductsComponent;
  let productsData: Product[];
  let deleteProductSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    productsData = makeProducts(10);
    deleteProductSpy = vi.fn().mockReturnValue(of(void 0));

    const categoriesSignal = signal<Category[]>([
      { id: '1', name: 'Fruits', slug: 'fruits', description: 'Fruits frais' },
      { id: '2', name: 'Légumes', slug: 'legumes', description: 'Légumes de saison' },
    ]);

    await TestBed.configureTestingModule({
      imports: [AdminProductsComponent],
      providers: [
        provideRouter([]),
        {
          provide: ProductService,
          useValue: {
            getProducts: () => of(productsData),
            updateProduct: vi.fn(),
            deleteProduct: deleteProductSpy,
          },
        },
        {
          provide: CategoryService,
          useValue: {
            categories: categoriesSignal.asReadonly(),
            ensureLoaded: vi.fn(),
            nameOf: (id: string) => (id === '1' ? 'Fruits' : 'Légumes'),
          },
        },
        {
          provide: ToastService,
          useValue: { show: vi.fn() },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminProductsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('paginates products at 6 per page (3 per row grid) and navigates to page 2', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.admin-product-card').length).toBe(6);
    expect(el.querySelectorAll('#admin-products-table > .col-lg-4').length).toBe(6);
    expect(el.querySelector('app-pagination')?.textContent).toContain('Page 1 sur 2 (10 produit(s))');
    expect(el.textContent).toContain('Produit 1');
    expect(el.textContent).not.toContain('Produit 7');

    const page2Btn = Array.from(el.querySelectorAll<HTMLButtonElement>('app-pagination button')).find(
      (b) => b.textContent?.trim() === '2',
    );
    page2Btn?.click();
    fixture.detectChanges();

    expect(component.currentPage()).toBe(2);
    expect(el.querySelectorAll('.admin-product-card').length).toBe(4);
    expect(el.textContent).toContain('Produit 7');
    expect(el.textContent).toContain('Produit 10');
  });

  it('resets to page 1 when filtering products by search or category', () => {
    component.onPageChange(2);
    fixture.detectChanges();
    expect(component.currentPage()).toBe(2);

    component.setSearch('Produit 1');
    fixture.detectChanges();
    expect(component.currentPage()).toBe(1);

    component.setSearch('');
    component.onPageChange(2);
    expect(component.currentPage()).toBe(2);

    component.setCategoryFilter('1');
    fixture.detectChanges();
    expect(component.currentPage()).toBe(1);
  });

  it('opens confirmation modal before deleting and clamps back when deleting last item on page 2', () => {
    component.products.set(makeProducts(7));
    component.onPageChange(2);
    fixture.detectChanges();

    expect(component.pagedProducts().map((p) => p.id)).toEqual(['7']);

    const el = fixture.nativeElement as HTMLElement;
    const deleteIconBtn = el.querySelector<HTMLButtonElement>('.admin-product-card button[title="Supprimer"]');
    deleteIconBtn?.click();
    fixture.detectChanges();

    expect(deleteProductSpy).not.toHaveBeenCalled();
    const confirmBtn = Array.from(el.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')).find(
      (b) => b.textContent?.trim() === 'Supprimer',
    );
    expect(confirmBtn).toBeTruthy();

    confirmBtn?.click();
    fixture.detectChanges();

    expect(deleteProductSpy).toHaveBeenCalledWith('7');
    expect(component.totalPages()).toBe(1);
    expect(component.safePage()).toBe(1);
    expect(component.pagedProducts().length).toBe(6);
  });
});
