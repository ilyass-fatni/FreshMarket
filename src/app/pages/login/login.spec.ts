import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../services/auth';
import { ToastService } from '../../services/toast';
import { LoginComponent } from './login';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let registerSpy: ReturnType<typeof vi.fn>;
  let toastSpy: ReturnType<typeof vi.fn>;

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
            snapshot: {
              data: {},
              queryParamMap: { get: () => null },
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

    fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('switches to Inscription tab and registers a client with username, email and password', () => {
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
    expect(registerSpy).toHaveBeenCalledWith({
      username: 'sarah_k',
      email: 'sarah@mail.fr',
      password: 'Password123',
    });
    expect(toastSpy).toHaveBeenCalledWith('Compte créé ! Bienvenue, sarah_k !');
  });
});
