import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, switchMap, tap } from 'rxjs';
import { API_URL } from '../core/api-url';
import { RegisterPayload, SessionUser, User } from '../models/user';

export const SESSION_STORAGE_KEY = 'freshmarket.session';

export class InvalidCredentialsError extends Error {
  constructor() {
    super('Identifiants invalides');
    this.name = 'InvalidCredentialsError';
  }
}

export class EmailAlreadyUsedError extends Error {
  constructor() {
    super('Cette adresse email est déjà utilisée.');
    this.name = 'EmailAlreadyUsedError';
  }
}

export class UsernameAlreadyUsedError extends Error {
  constructor() {
    super("Ce nom d'utilisateur est déjà utilisé.");
    this.name = 'UsernameAlreadyUsedError';
  }
}

/** Relit la session sauvegardée : c'est ce qui conserve la connexion après un rafraîchissement. */
function readStoredSession(): SessionUser | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const user = JSON.parse(raw) as Partial<SessionUser>;
    const validRole = user.role === 'admin' || user.role === 'client';
    return user.id && user.email && validRole ? (user as SessionUser) : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly session = signal<SessionUser | null>(readStoredSession());

  readonly currentUser = this.session.asReadonly();
  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly isAdmin = computed(() => this.session()?.role === 'admin');
  readonly isClient = computed(() => this.session()?.role === 'client');
  /** Page d'accueil de l'utilisateur connecté selon son rôle. */
  readonly homeUrl = computed(() => (this.isAdmin() ? '/admin' : '/'));

  login(email: string, password: string): Observable<SessionUser> {
    const normalizedEmail = email.trim().toLowerCase();

    return this.http
      .get<User[]>(`${API_URL}/users`, { params: { email: normalizedEmail } })
      .pipe(
        map((users) => {
          const user = users.find(
            (candidate) =>
              candidate.email.toLowerCase() === normalizedEmail && candidate.password === password,
          );
          if (!user) {
            throw new InvalidCredentialsError();
          }
          return this.toSessionUser(user);
        }),
        tap((user) => this.startSession(user)),
      );
  }

  /** Inscrit un nouveau compte client (email et nom d'utilisateur uniques) et ouvre la session. */
  register(payload: RegisterPayload): Observable<SessionUser> {
    const username = payload.username.trim();
    const email = payload.email.trim().toLowerCase();

    return this.http.get<User[]>(`${API_URL}/users`).pipe(
      switchMap((users) => {
        if (users.some((u) => u.email.toLowerCase() === email)) {
          throw new EmailAlreadyUsedError();
        }
        if (users.some((u) => (u.username ?? '').trim().toLowerCase() === username.toLowerCase())) {
          throw new UsernameAlreadyUsedError();
        }
        return this.http.post<User>(`${API_URL}/users`, {
          username,
          firstName: username,
          lastName: '',
          email,
          password: payload.password,
          role: 'client',
        });
      }),
      map((created) => this.toSessionUser(created)),
      tap((user) => this.startSession(user)),
    );
  }

  logout(): void {
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // stockage indisponible : la déconnexion en mémoire suffit
    }
    this.session.set(null);
  }

  private toSessionUser(user: User): SessionUser {
    return {
      id: user.id,
      ...(user.username ? { username: user.username } : {}),
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
    };
  }

  private startSession(user: SessionUser): void {
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
    } catch {
      // stockage indisponible : la session ne survivra pas au rafraîchissement
    }
    this.session.set(user);
  }
}
