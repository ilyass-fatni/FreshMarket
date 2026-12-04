import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { API_URL } from '../core/api-url';
import { Product } from '../models/product';
import { SessionUser } from '../models/user';
import { AuthService } from './auth';
import { CartService, GUEST_CART_STORAGE_KEY, mergeCartItems } from './cart';
import { ToastService } from './toast';

const APPLE: Product = {
  id: '1',
  name: 'Pomme Golden',
  description: 'Pomme croquante',
  image: '/images/products/pomme.jpg',
  price: 2.9,
  unit: 'kg',
  categoryId: '1',
  stock: 4,
  origin: 'France',
};

const CARROT: Product = {
  id: '4',
  name: 'Carotte Nouvelle',
  description: 'Carotte douce',
  image: '/images/products/carotte.jpg',
  price: 1.9,
  unit: 'kg',
  categoryId: '2',
  stock: 5,
  origin: 'France',
};

describe('CartService', () => {
  let service: CartService;
  let httpMock: HttpTestingController;
  let currentUser: ReturnType<typeof signal<SessionUser | null>>;
  let toastSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.removeItem(GUEST_CART_STORAGE_KEY);
    currentUser = signal<SessionUser | null>(null);
    toastSpy = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { currentUser: currentUser.asReadonly() },
        },
        {
          provide: ToastService,
          useValue: { show: toastSpy },
        },
      ],
    });

    service = TestBed.inject(CartService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.removeItem(GUEST_CART_STORAGE_KEY);
  });

  it('stores guest cart items in localStorage without HTTP calls and enforces stock limits', () => {
    expect(service.addAndNotify(APPLE, 2)).toBe('added');
    expect(service.addAndNotify(CARROT, 1)).toBe('added');
    expect(service.itemCount()).toBe(3);
    expect(service.quantityOf('1')).toBe(2);

    // Stock de Pomme = 4 : ajouter 5 plafonne à 4, puis tout nouvel ajout retourne 'limit'.
    expect(service.addAndNotify(APPLE, 5)).toBe('added');
    expect(service.quantityOf('1')).toBe(4);
    expect(service.addAndNotify(APPLE, 1)).toBe('limit');

    const stored = JSON.parse(localStorage.getItem(GUEST_CART_STORAGE_KEY) ?? '[]');
    expect(stored).toEqual([
      { productId: '1', quantity: 4 },
      { productId: '4', quantity: 1 },
    ]);
  });

  it('keeps guest cart items when a newly registered client logs in with no prior cart', () => {
    service.add(APPLE, 2);
    service.add(CARROT, 1);

    currentUser.set({
      id: '10',
      username: 'nouveau_client',
      firstName: 'nouveau_client',
      lastName: '',
      email: 'nouveau@mail.fr',
      role: 'client',
    });
    TestBed.flushEffects();

    const cartsReq = httpMock.expectOne(`${API_URL}/carts`);
    const productsReq = httpMock.expectOne(`${API_URL}/products`);
    cartsReq.flush([]);
    productsReq.flush([APPLE, CARROT]);

    const postReq = httpMock.expectOne(`${API_URL}/carts`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      userId: '10',
      items: [
        { productId: '1', quantity: 2 },
        { productId: '4', quantity: 1 },
      ],
    });
    postReq.flush({ id: 'cart-10', ...postReq.request.body });

    expect(service.items()).toEqual([
      { productId: '1', quantity: 2 },
      { productId: '4', quantity: 1 },
    ]);
    expect(service.itemCount()).toBe(3);
    expect(localStorage.getItem(GUEST_CART_STORAGE_KEY)).toBeNull();
  });

  it('merges guest cart items onto existing client cart upon login', () => {
    service.add(APPLE, 2);
    service.add(CARROT, 1);

    currentUser.set({
      id: '2',
      firstName: 'Camille',
      lastName: 'Martin',
      email: 'camille.martin@mail.fr',
      role: 'client',
    });
    TestBed.flushEffects();

    const cartsReq = httpMock.expectOne(`${API_URL}/carts`);
    const productsReq = httpMock.expectOne(`${API_URL}/products`);
    cartsReq.flush([
      {
        id: 'c2',
        userId: '2',
        items: [
          { productId: '1', quantity: 3 },
          { productId: '2', quantity: 1 },
        ],
      },
    ]);
    productsReq.flush([APPLE, { ...APPLE, id: '2', stock: 10 }, CARROT]);

    const putReq = httpMock.expectOne(`${API_URL}/carts/c2`);
    expect(putReq.request.method).toBe('PUT');
    // Pomme: 3 + 2 = 5 -> plafonné au stock (4) ; Produit 2 conservé ; Carotte ajoutée (1)
    expect(putReq.request.body.items).toEqual([
      { productId: '1', quantity: 4 },
      { productId: '2', quantity: 1 },
      { productId: '4', quantity: 1 },
    ]);
    putReq.flush(putReq.request.body);

    expect(service.items()).toEqual([
      { productId: '1', quantity: 4 },
      { productId: '2', quantity: 1 },
      { productId: '4', quantity: 1 },
    ]);
    expect(localStorage.getItem(GUEST_CART_STORAGE_KEY)).toBeNull();
    expect(toastSpy).toHaveBeenCalledWith(
      'Votre panier visiteur a été ajouté à votre panier existant.',
      'info',
    );
  });

  it('keeps guest storage intact and hides cart items when an admin logs in', () => {
    service.add(APPLE, 2);

    currentUser.set({
      id: '1',
      firstName: 'Admin',
      lastName: 'FreshMarket',
      email: 'admin@freshmarket.fr',
      role: 'admin',
    });
    TestBed.flushEffects();

    expect(service.items()).toEqual([]);
    expect(service.itemCount()).toBe(0);
    expect(JSON.parse(localStorage.getItem(GUEST_CART_STORAGE_KEY) ?? '[]')).toEqual([
      { productId: '1', quantity: 2 },
    ]);
  });

  it('mergeCartItems combines existing and guest quantities additively', () => {
    const merged = mergeCartItems(
      [
        { productId: '1', quantity: 2 },
        { productId: '5', quantity: 3 },
      ],
      [
        { productId: '1', quantity: 4 },
        { productId: '9', quantity: 2 },
      ],
    );

    expect(merged).toEqual([
      { productId: '1', quantity: 6 },
      { productId: '5', quantity: 3 },
      { productId: '9', quantity: 2 },
    ]);
  });
});
