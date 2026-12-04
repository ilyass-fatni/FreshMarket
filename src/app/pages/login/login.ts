import { Component, OnInit, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { API_URL } from '../../core/api-url';
import { SessionUser } from '../../models/user';
import {
  AuthService,
  EmailAlreadyUsedError,
  InvalidCredentialsError,
  UsernameAlreadyUsedError,
} from '../../services/auth';
import { ToastService } from '../../services/toast';

export type AuthMode = 'login' | 'register';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly mode = signal<AuthMode>('login');
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly submitting = signal(false);
  readonly showPassword = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(3)]],
  });

  readonly registerForm = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(2), Validators.pattern(/.*\S.*/)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  ngOnInit(): void {
    this.route.data.subscribe((data) => {
      const targetMode: AuthMode = data['mode'] === 'register' ? 'register' : 'login';
      this.setMode(targetMode, false);
    });

    this.route.queryParamMap?.subscribe((params) => {
      if (params.get('registered') === '1') {
        this.setMode('login', false);
        this.successMessage.set(
          'Inscription réussie ! Saisissez votre email et votre mot de passe pour vous connecter.',
        );
      }
    });
  }

  setMode(next: AuthMode, clearSuccess = true): void {
    if (clearSuccess) {
      this.successMessage.set('');
    }
    if (this.mode() === next) return;
    this.mode.set(next);
    this.errorMessage.set('');
    this.showPassword.set(false);
  }

  hasError(field: 'email' | 'password'): boolean {
    return this.isControlInvalid(this.form.controls[field]);
  }

  hasRegisterError(field: 'username' | 'email' | 'password'): boolean {
    return this.isControlInvalid(this.registerForm.controls[field]);
  }

  fillDemo(email: string, password: string): void {
    this.setMode('login');
    this.errorMessage.set('');
    this.form.setValue({ email, password });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
    const { email, password } = this.form.getRawValue();

    this.auth.login(email, password).subscribe({
      next: (user) => {
        this.submitting.set(false);
        this.toast.show(`Bienvenue, ${user.username || user.firstName} !`);
        this.navigateAfterAuth(user);
      },
      error: (err) => {
        this.submitting.set(false);
        if (err instanceof InvalidCredentialsError) {
          this.errorMessage.set('Email ou mot de passe incorrect.');
        } else {
          this.errorMessage.set(
            API_URL === '/api'
              ? "Impossible de joindre le serveur d'authentification."
              : "Impossible de joindre le serveur d'authentification (port 3000).",
          );
        }
      },
    });
  }

  onRegisterSubmit(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set('');
    const { username, email, password } = this.registerForm.getRawValue();

    this.auth.register({ username, email, password }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.registerForm.reset({ username: '', email: '', password: '' });
        this.form.reset({ email: '', password: '' });
        this.setMode('login', false);
        this.successMessage.set(
          'Inscription réussie ! Saisissez votre email et votre mot de passe pour vous connecter.',
        );
        this.toast.show('Inscription réussie ! Connectez-vous pour accéder à votre compte.');

        const redirect = this.route.snapshot.queryParamMap.get('redirect');
        this.router.navigate(['/login'], {
          queryParams: {
            registered: '1',
            ...(redirect ? { redirect } : {}),
          },
        });
      },
      error: (err) => {
        this.submitting.set(false);
        if (err instanceof EmailAlreadyUsedError || err instanceof UsernameAlreadyUsedError) {
          this.errorMessage.set(err.message);
        } else {
          this.errorMessage.set(
            API_URL === '/api'
              ? "Impossible de joindre le serveur d'inscription."
              : "Impossible de joindre le serveur d'inscription (port 3000).",
          );
        }
      },
    });
  }

  private isControlInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.touched || control.dirty);
  }

  private navigateAfterAuth(user: SessionUser): void {
    const redirect = this.route.snapshot.queryParamMap.get('redirect');
    const target =
      redirect && redirect.startsWith('/') && (!redirect.startsWith('/admin') || user.role === 'admin')
        ? redirect
        : this.auth.homeUrl();
    this.router.navigateByUrl(target);
  }
}
