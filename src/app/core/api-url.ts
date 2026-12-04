/**
 * URL de base de l'API REST :
 * - En développement local (`ng serve` sur :4200) ou tests Vitest : `http://localhost:3000` (`npm run api`).
 * - En déploiement (Render / serveur Node unifié `server.mjs`) : `/api` sur la même origine.
 */
export function resolveApiUrl(loc?: Pick<Location, 'hostname' | 'port'>): string {
  const target = loc ?? (typeof window !== 'undefined' ? window.location : undefined);
  if (target) {
    const { hostname, port } = target;
    const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1';
    if (isLocalHost && (port === '4200' || port === '')) {
      return 'http://localhost:3000';
    }
    if (hostname !== '') {
      return '/api';
    }
  }
  return 'http://localhost:3000';
}

export const API_URL = resolveApiUrl();
