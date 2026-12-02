export type Role = 'admin' | 'client';

export interface User {
  id: string;
  username?: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: Role;
}

/** Données saisies lors de l'inscription d'un nouveau client. */
export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
}

/** Utilisateur conservé en session : on ne garde jamais le mot de passe dans le navigateur. */
export type SessionUser = Omit<User, 'password'>;
