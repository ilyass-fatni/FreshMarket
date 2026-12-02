import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../services/auth';
import { ToastService } from '../../services/toast';
import { LoginComponent } from './login';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let registerSpy: ReturnType<typeof vi.fn>;
  let toastSpy: ReturnType<typeof vi.fn>;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    registerSpy = vi.fn(() =>
      of({
        id: '10',
        username: 'sarah_k',
        firstName: 'sarah_k',
        lastName: '',
        email: 'sarah@mail.fr',
        role: 'client' as const,
      }),
    );
    toastSpy = vi.fn();

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            data: of({}),
            queryParamMap: of(convertToParamMap({})),
            snapshot: {
              data: {},
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        {
          provide: AuthService,
          useValue: {
            login: vi.fn(),
            register: registerSpy,
            homeUrl: () => '/',
          },
        },
        {
          provide: ToastService,
          useValue: { show: toastSpy },
        },
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('registers a client, shows success message, and redirects to login form without connecting', () => {
    const el = fixture.nativeElement as HTMLElement;
    const registerTab = Array.from(el.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
      (btn) => btn.textContent?.includes('Inscription'),
    );
    expect(registerTab).toBeTruthy();

    registerTab!.click();
    fixture.detectChanges();

    expect(el.textContent).toContain('Créer un compte client');
    const component = fixture.componentInstance;
    component.registerForm.setValue({
      username: 'sarah_k',
      email: 'sarah@mail.fr',
      password: 'Password123',
    });

    component.onRegisterSubmit();
    fixture.detectChanges();

    expect(registerSpy).toHaveBeenCalledWith({
      username: 'sarah_k',
      email: 'sarah@mail.fr',
      password: 'Password123',
    });
    expect(toastSpy).toHaveBeenCalledWith(
      'Inscription réussie ! Connectez-vous pour accéder à votre compte.',
    );
    expect(navigateSpy).toHaveBeenCalledWith(['/login'], {
      queryParams: { registered: '1' },
    });
    expect(component.mode()).toBe('login');
    expect(el.querySelector('.fm-alert-success')?.textContent).toContain('Inscription réussie');
    expect(el.querySelector<HTMLInputElement>('#loginEmail')?.value).toBe('');
    expect(el.querySelector<HTMLInputElement>('#loginPassword')?.value).toBe('');
  });
});
