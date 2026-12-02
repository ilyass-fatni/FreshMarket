import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { SessionUser } from '../../models/user';
import { AuthService } from '../../services/auth';
import { CartService } from '../../services/cart';
import { ToastService } from '../../services/toast';
import { NavbarComponent } from './navbar';

describe('NavbarComponent', () => {
  let fixture: ComponentFixture<NavbarComponent>;
  let currentUser: ReturnType<typeof signal<SessionUser | null>>;
  let isAdmin: ReturnType<typeof signal<boolean>>;
  let isClient: ReturnType<typeof signal<boolean>>;
  let logoutSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    currentUser = signal<SessionUser | null>(null);
    isAdmin = signal(false);
    isClient = signal(false);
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
          useValue: { itemCount: signal(0).asReadonly() },
        },
        {
          provide: ToastService,
          useValue: { show: vi.fn() },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
  });

  it('shows Inscription and Connexion buttons for guests', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Inscription');
    expect(text).toContain('Connexion');
    expect(text).not.toContain('Déconnexion');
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
});
