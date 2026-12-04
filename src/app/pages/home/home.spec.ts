import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Product } from '../../models/product';
import { ProductService } from '../../services/product';
import { HomeComponent } from './home';

const MOCK_PRODUCTS: Product[] = [
  {
    id: '1',
    name: 'Pomme Golden',
    description: 'Pomme sucrée du Limousin',
    image: 'https://example.com/pomme.jpg',
    price: 2.9,
    unit: 'kg',
    categoryId: '1',
    stock: 20,
    origin: 'France',
  },
  {
    id: '2',
    name: 'Safran en filaments',
    description: 'Épice précieuse',
    image: 'https://example.com/safran.jpg',
    price: 12.5,
    unit: 'boîte',
    categoryId: '3',
    stock: 5,
    origin: 'Iran',
  },
];

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ProductService,
          useValue: {
            getProducts: () => of(MOCK_PRODUCTS),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders product cards and empty state on unmatched search', () => {
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('app-product-card').length).toBe(2);

    component.setSearch('introuvable');
    fixture.detectChanges();
    expect(page.querySelectorAll('app-product-card').length).toBe(0);
    expect(page.textContent).toContain('Aucun produit ne correspond à votre recherche');
  });

  it('filters anti-gaspi products when clicking Anti-Gaspi filter pill', () => {
    component.products.set([
      ...MOCK_PRODUCTS,
      {
        id: '37',
        name: 'Panier Anti-Gaspi Fruits',
        description: 'Fruits à sauver',
        image: '/images/products/sac-anti-gaspi-fruits.jpg',
        price: 10,
        discountPercent: 40,
        antiGaspi: true,
        expiresInDays: 1,
        unit: 'panier',
        categoryId: '1',
        stock: 5,
        origin: 'France',
      },
    ]);
    fixture.detectChanges();

    component.toggleAntiGaspiOnly();
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('app-product-card').length).toBe(1);
    expect(page.textContent).toContain('Panier Anti-Gaspi Fruits');
  });

  it('paginates catalog at maximum 6 products per page in a 3-per-row grid', () => {
    const nineProducts: Product[] = Array.from({ length: 9 }, (_, i) => ({
      ...MOCK_PRODUCTS[0],
      id: String(i + 1),
      name: `Produit ${i + 1}`,
    }));
    component.products.set(nineProducts);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const cards = Array.from(page.querySelectorAll('app-product-card'));
    expect(cards.length).toBe(6);
    expect(cards.every((c) => c.parentElement?.classList.contains('col-md-4'))).toBe(true);
    expect(page.querySelector('app-pagination')?.textContent).toContain('Page 1 sur 2 (9 produit(s))');

    component.onPageChange(2);
    fixture.detectChanges();
    expect(page.querySelectorAll('app-product-card').length).toBe(3);
  });
});
