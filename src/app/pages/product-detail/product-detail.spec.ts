import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { Product } from '../../models/product';
import { AuthService } from '../../services/auth';
import { CartService } from '../../services/cart';
import { CategoryService } from '../../services/category';
import { ProductService } from '../../services/product';
import { ToastService } from '../../services/toast';
import { ProductDetailComponent } from './product-detail';

registerLocaleData(localeFr);

const MOCK_PRODUCT: Product = {
  id: '1',
  name: 'Pomme Golden',
  description: 'Pomme sucrée du Limousin',
  image: '/images/products/pomme-golden.jpg',
  price: 2.9,
  unit: 'kg',
  categoryId: '1',
  stock: 20,
  origin: 'France',
};

describe('ProductDetailComponent', () => {
  let fixture: ComponentFixture<ProductDetailComponent>;
  let isAdmin: ReturnType<typeof signal<boolean>>;
  let isClient: ReturnType<typeof signal<boolean>>;
  let isAuthenticated: ReturnType<typeof signal<boolean>>;
  let deleteSpy: ReturnType<typeof vi.fn>;
  let toastSpy: ReturnType<typeof vi.fn>;
  let router: Router;

  beforeEach(async () => {
    isAdmin = signal(true);
    isClient = signal(false);
    isAuthenticated = signal(true);
    deleteSpy = vi.fn(() => of({}));
    toastSpy = vi.fn();

    await TestBed.configureTestingModule({
      imports: [ProductDetailComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'fr-FR' },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: '1' })) },
        },
        {
          provide: ProductService,
          useValue: {
            getProductById: () => of(MOCK_PRODUCT),
            deleteProduct: deleteSpy,
          },
        },
        {
          provide: CategoryService,
          useValue: {
            ensureLoaded: vi.fn(),
            nameOf: () => 'Fruits',
          },
        },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal(null).asReadonly(),
            isAdmin: isAdmin.asReadonly(),
            isClient: isClient.asReadonly(),
            isAuthenticated: isAuthenticated.asReadonly(),
          },
        },
        {
          provide: CartService,
          useValue: {
            quantityOf: () => 0,
            addAndNotify: vi.fn(),
          },
        },
        {
          provide: ToastService,
          useValue: { show: toastSpy },
        },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(ProductDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('shows both Modifier and Supprimer buttons for admin and hides Supprimer for non-admins', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Modifier ce produit');
    expect(el.textContent).toContain('Supprimer ce produit');

    isAdmin.set(false);
    isClient.set(true);
    fixture.detectChanges();
    expect(el.textContent).not.toContain('Supprimer ce produit');
    expect(el.textContent).not.toContain('Modifier ce produit');
  });

  it('requires confirmation before deleting product and navigates back on confirm', () => {
    const el = fixture.nativeElement as HTMLElement;
    const deleteBtn = Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Supprimer ce produit'),
    );
    expect(deleteBtn).toBeTruthy();

    deleteBtn!.click();
    fixture.detectChanges();

    const dialog = el.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog!.textContent).toContain('Pomme Golden');
    expect(deleteSpy).not.toHaveBeenCalled();

    const confirmBtn = Array.from(
      el.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    ).find((b) => b.textContent?.trim() === 'Supprimer');
    expect(confirmBtn).toBeTruthy();

    confirmBtn!.click();
    fixture.detectChanges();

    expect(deleteSpy).toHaveBeenCalledWith('1');
    expect(toastSpy).toHaveBeenCalledWith('Produit « Pomme Golden » supprimé.');
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });
});
