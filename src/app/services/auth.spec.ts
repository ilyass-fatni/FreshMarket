import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../core/api-url';
import {
  AuthService,
  EmailAlreadyUsedError,
  SESSION_STORAGE_KEY,
  UsernameAlreadyUsedError,
} from './auth';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.removeItem(SESSION_STORAGE_KEY);
  });

  it('registers a new client user without opening a session yet', () => {
    let resultRole = '';
    let resultUsername = '';

    service
      .register({ username: 'yassine_fm', email: 'Yassine@Mail.fr', password: 'Secret123' })
      .subscribe((user) => {
        resultRole = user.role;
        resultUsername = user.username ?? '';
      });

    const getReq = httpMock.expectOne(`${API_URL}/users`);
    expect(getReq.request.method).toBe('GET');
    getReq.flush([]);

    const postReq = httpMock.expectOne(`${API_URL}/users`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      username: 'yassine_fm',
      firstName: 'yassine_fm',
      lastName: '',
      email: 'yassine@mail.fr',
      password: 'Secret123',
      role: 'client',
    });
    postReq.flush({ id: '99', ...postReq.request.body });

    expect(resultRole).toBe('client');
    expect(resultUsername).toBe('yassine_fm');
    expect(service.isAuthenticated()).toBe(false);
    expect(service.currentUser()).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('rejects registration when email is already taken', () => {
    let caughtError: unknown;
    service
      .register({ username: 'nouveau', email: 'camille.martin@mail.fr', password: 'Secret123' })
      .subscribe({ error: (err) => (caughtError = err) });

    const getReq = httpMock.expectOne(`${API_URL}/users`);
    getReq.flush([
      {
        id: '2',
        firstName: 'Camille',
        lastName: 'Martin',
        email: 'camille.martin@mail.fr',
        password: 'x',
        role: 'client',
      },
    ]);

    expect(caughtError).toBeInstanceOf(EmailAlreadyUsedError);
    expect(service.isAuthenticated()).toBe(false);
  });

  it('rejects registration when username is already taken', () => {
    let caughtError: unknown;
    service
      .register({ username: 'Yassine', email: 'other@mail.fr', password: 'Secret123' })
      .subscribe({ error: (err) => (caughtError = err) });

    const getReq = httpMock.expectOne(`${API_URL}/users`);
    getReq.flush([
      {
        id: '4',
        username: 'yassine',
        firstName: 'yassine',
        lastName: '',
        email: 'yassine@mail.fr',
        password: 'x',
        role: 'client',
      },
    ]);

    expect(caughtError).toBeInstanceOf(UsernameAlreadyUsedError);
    expect(service.isAuthenticated()).toBe(false);
  });
});
