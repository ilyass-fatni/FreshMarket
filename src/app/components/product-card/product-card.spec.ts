import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../services/auth';
import { ProductCard } from './product-card';

describe('ProductCard', () => {
  let component: ProductCard;
  let fixture: ComponentFixture<ProductCard>;
  const isAuthenticated = signal(false);
  const isAdmin = signal(false);
  const isClient = signal(false);

  beforeEach(async () => {
    isAuthenticated.set(false);
    isAdmin.set(false);
    isClient.set(false);

    await TestBed.configureTestingModule({
      imports: [ProductCard],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: isAuthenticated.asReadonly(),
            isAdmin: isAdmin.asReadonly(),
            isClient: isClient.asReadonly(),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductCard);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('product', {
      id: '1',
      name: 'Pomme Golden',
      description: 'Pomme sucrée et croquante',
      image: 'https://example.com/pomme.jpg',
      price: 10,
      discountPercent: 20,
      unit: 'kg',
      categoryId: '1',
      stock: 10,
      origin: 'France',
    });
    await fixture.whenStable();
  });

  it('hides exact stock quantity for visitors and shows promotion badge', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Pomme Golden');
    expect(text).toContain('Disponible');
    expect(text).not.toContain('En stock (10)');
    expect(text).toContain('-20%');
  });

  it('shows current guest cart quantity on Ajouter button and disables at stock limit', async () => {
    fixture.componentRef.setInput('cartQuantity', 2);
    await fixture.whenStable();
    let el = fixture.nativeElement as HTMLElement;
    let addBtn = el.querySelector<HTMLButtonElement>('button.btn-card-add');
    expect(addBtn?.textContent).toContain('Ajouter (2)');
    expect(addBtn?.disabled).toBe(false);

    fixture.componentRef.setInput('cartQuantity', 10);
    await fixture.whenStable();
    el = fixture.nativeElement as HTMLElement;
    addBtn = el.querySelector<HTMLButtonElement>('button.btn-card-add');
    expect(addBtn?.disabled).toBe(true);
  });

  it('shows exact stock quantity when authenticated', async () => {
    isAuthenticated.set(true);
    isClient.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('En stock (10)');
  });

  it('disables add button and shows Rupture de stock when stock is zero', async () => {
    fixture.componentRef.setInput('product', { ...component.product, stock: 0 });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Rupture de stock');
    const button = el.querySelector('button');
    expect(button?.disabled).toBe(true);
  });

  it('shows Anti-Gaspi badge and short expiration notice for anti-waste baskets', async () => {
    fixture.componentRef.setInput('product', {
      ...component.product,
      name: 'Panier Anti-Gaspi Fruits',
      discountPercent: 40,
      antiGaspi: true,
      expiresInDays: 1,
    });
    await fixture.whenStable();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Anti-Gaspi');
    expect(text).toContain('-40%');
    expect(text).toContain('Expire sous 24 h');
  });
});
