import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'danger' | 'warning' | 'info';

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
}

/** Messages de confirmation ou d'erreur affichés brièvement à l'utilisateur. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 0;
  private readonly store = signal<Toast[]>([]);

  readonly toasts = this.store.asReadonly();

  show(message: string, kind: ToastKind = 'success', durationMs = 3500): void {
    const id = ++this.nextId;
    this.store.update((list) => [...list, { id, message, kind }]);
    setTimeout(() => this.dismiss(id), durationMs);
  }

  dismiss(id: number): void {
    this.store.update((list) => list.filter((toast) => toast.id !== id));
  }
}
