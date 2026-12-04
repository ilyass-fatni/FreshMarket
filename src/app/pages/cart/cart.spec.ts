import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID, computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { CartItem } from '../../models/cart';
import { Product } from '../../models/product';
import { AuthService } from '../../services/auth';
import { CartService } from '../../services/cart';
import { ProductService } from '../../services/product';
import { ToastService } from '../../services/toast';
import { CartComponent } from './cart';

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

describe('CartComponent', () => {
  let fixture: ComponentFixture<CartComponent>;
  let currentUser: ReturnType<typeof signal<{
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: 'client';
  } | null>>;
  let cartItems: ReturnType<typeof signal<CartItem[]>>;
  let clearSpy: ReturnType<typeof vi.fn>;
  let toastSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    currentUser = signal({
      id: '2',
      firstName: 'Camille',
      lastName: 'Martin',
      email: 'camille.martin@mail.fr',
      role: 'client',
    });
    cartItems = signal<CartItem[]>([{ productId: '1', quantity: 2 }]);
    clearSpy = vi.fn(() => cartItems.set([]));
    toastSpy = vi.fn();

    await TestBed.configureTestingModule({
      imports: [CartComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'fr-FR' },
        {
          provide: ProductService,
          useValue: { getProducts: () => of([MOCK_PRODUCT]) },
        },
        {
          provide: AuthService,
          useValue: {
            currentUser: currentUser.asReadonly(),
          },
        },
        {
          provide: CartService,
          useValue: {
            items: cartItems.asReadonly(),
            itemCount: computed(() => cartItems().reduce((sum, item) => sum + item.quantity, 0)),
            clear: clearSpy,
            setQuantity: vi.fn(),
            remove: vi.fn(),
          },
        },
        {
          provide: ToastService,
          useValue: { show: toastSpy },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CartComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('opens the payment popup when clicking Valider la commande without clearing the cart yet', () => {
    const el = fixture.nativeElement as HTMLElement;
    const checkoutBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Valider la commande'),
    );
    expect(checkoutBtn).toBeTruthy();

    checkoutBtn!.click();
    fixture.detectChanges();

    const dialog = el.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog!.textContent).toContain('Passer au paiement');
    expect(dialog!.textContent).toContain('Veuillez passer au paiement');
    expect(dialog!.textContent).toContain('5,80 €');
    expect(clearSpy).not.toHaveBeenCalled();
  });

  it('closes the payment popup without clearing the cart when cancelling', () => {
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.checkout();
    fixture.detectChanges();

    const cancelBtn = Array.from(
      el.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    ).find((b) => b.textContent?.includes('Retour au panier'));
    expect(cancelBtn).toBeTruthy();

    cancelBtn!.click();
    fixture.detectChanges();

    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(clearSpy).not.toHaveBeenCalled();
  });

  it('clears the cart and shows confirmation toast when confirming simulated payment', () => {
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.checkout();
    fixture.detectChanges();

    const cashBtn = Array.from(
      el.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    ).find((b) => b.textContent?.includes('Paiement à la livraison'));
    cashBtn?.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.paymentMethod()).toBe('cash');

    const confirmBtn = Array.from(
      el.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    ).find((b) => b.textContent?.includes('Confirmer le paiement'));
    expect(confirmBtn).toBeTruthy();

    confirmBtn!.click();
    fixture.detectChanges();

    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(toastSpy).toHaveBeenCalledWith(
      expect.stringContaining('Paiement simulé validé'),
      'success',
      4500,
    );
  });

  it('prompts visitor on /cart to sign in or register while preserving cart items and hiding exact stock', () => {
    currentUser.set(null);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent ?? '';
    expect(text).toContain('Se connecter pour commander');
    expect(text).toContain('Créer un compte client');
    expect(text).toContain('Produit disponible');
    expect(text).not.toContain('Stock disponible : 20');
    expect(text).not.toContain('Valider la commande');
  });
});
