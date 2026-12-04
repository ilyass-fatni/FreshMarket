import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth';
import { ToastService } from '../services/toast';

/** Vérifie qu'un utilisateur est connecté ; sinon redirige vers /login. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  if (auth.isAuthenticated()) {
    return true;
  }

  toast.show('Veuillez vous connecter pour accéder à cette page.', 'warning');
  return router.createUrlTree(['/login'], { queryParams: { redirect: state.url } });
};

/** Réserve la route aux administrateurs uniquement. */
export const adminGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  if (!auth.isAuthenticated()) {
    toast.show('Connexion administrateur requise.', 'warning');
    return router.createUrlTree(['/login'], { queryParams: { redirect: state.url } });
  }

  if (!auth.isAdmin()) {
    toast.show('Accès refusé : espace réservé aux administrateurs.', 'danger');
    return router.createUrlTree(['/']);
  }

  return true;
};

/** Autorise visiteurs et clients à consulter/remplir le panier ; bloque uniquement les administrateurs. */
export const cartGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  if (!auth.isAdmin()) {
    return true;
  }

  toast.show('Le panier est réservé aux comptes clients et visiteurs.', 'info');
  return router.createUrlTree(['/admin']);
};

/** Réserve la route aux clients (ex. panier personnel). */
export const clientGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  if (!auth.isAuthenticated()) {
    toast.show('Connectez-vous en tant que client pour accéder à votre panier.', 'info');
    return router.createUrlTree(['/login'], { queryParams: { redirect: state.url } });
  }

  if (!auth.isClient()) {
    toast.show("Le panier est réservé aux comptes clients.", 'info');
    return router.createUrlTree(['/admin']);
  }

  return true;
};

/** Empêche un utilisateur déjà connecté de revenir sur la page de connexion. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree([auth.homeUrl()]);
};
