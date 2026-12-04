import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { SessionUser } from '../../models/user';
import { AuthService } from '../../services/auth';
import { CartService } from '../../services/cart';
import { ThemeService } from '../../services/theme';
import { ToastService } from '../../services/toast';
import { NavbarComponent } from './navbar';

describe('NavbarComponent', () => {
  let fixture: ComponentFixture<NavbarComponent>;
  let currentUser: ReturnType<typeof signal<SessionUser | null>>;
  let isAdmin: ReturnType<typeof signal<boolean>>;
  let isClient: ReturnType<typeof signal<boolean>>;
  let cartCount: ReturnType<typeof signal<number>>;
  let logoutSpy: ReturnType<typeof vi.fn>;
  let themeService: ThemeService;

  beforeEach(async () => {
    localStorage.removeItem('freshmarket_theme');
    delete document.documentElement.dataset['theme'];
    delete document.documentElement.dataset['bsTheme'];

    currentUser = signal<SessionUser | null>(null);
    isAdmin = signal(false);
    isClient = signal(false);
    cartCount = signal(0);
    logoutSpy = vi.fn();

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: currentUser.asReadonly(),
            isAdmin: isAdmin.asReadonly(),
            isClient: isClient.asReadonly(),
            logout: logoutSpy,
          },
        },
        {
          provide: CartService,
          useValue: { itemCount: cartCount.asReadonly() },
        },
        {
          provide: ToastService,
          useValue: { show: vi.fn() },
        },
      ],
    }).compileComponents();

    themeService = TestBed.inject(ThemeService);
    fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem('freshmarket_theme');
    delete document.documentElement.dataset['theme'];
    delete document.documentElement.dataset['bsTheme'];
  });

  it('shows Inscription and Connexion buttons for guests without a search bar', () => {
    cartCount.set(3);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent ?? '';
    expect(text).toContain('Inscription');
    expect(text).toContain('Connexion');
    expect(text).toContain('Panier');
    expect(text).toContain('3');
    expect(text).not.toContain('Déconnexion');
    expect(el.querySelector('input[type="search"]')).toBeNull();
  });

  it('displays username and Déconnexion button instead of Quitter when signed in', () => {
    currentUser.set({
      id: '10',
      username: 'yassine_fm',
      firstName: 'yassine_fm',
      lastName: '',
      email: 'yassine@mail.fr',
      role: 'client',
    });
    isClient.set(true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('yassine_fm');
    expect(el.textContent).toContain('Déconnexion');
    expect(el.textContent).not.toContain('Quitter');

    const logoutBtn = Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Déconnexion'),
    );
    logoutBtn?.click();
    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });

  it('toggles between dark and Blanc & Menthe light mode from navbar button', () => {
    const el = fixture.nativeElement as HTMLElement;
    const toggleBtn = el.querySelector<HTMLButtonElement>('[data-testid="theme-toggle"]');
    expect(toggleBtn).not.toBeNull();
    expect(themeService.theme()).toBe('dark');

    toggleBtn?.click();
    fixture.detectChanges();
    TestBed.flushEffects();

    expect(themeService.theme()).toBe('light');
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(el.querySelector('nav')?.classList.contains('navbar-light')).toBe(true);

    toggleBtn?.click();
    fixture.detectChanges();
    TestBed.flushEffects();

    expect(themeService.theme()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(el.querySelector('nav')?.classList.contains('navbar-dark')).toBe(true);
  });
});
