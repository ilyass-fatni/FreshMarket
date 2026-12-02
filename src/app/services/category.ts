import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { API_URL } from '../core/api-url';
import { Category, NewCategory } from '../models/category';

/**
 * Les catégories sont affichées partout (filtres, cartes, formulaires) :
 * elles sont donc chargées une seule fois et partagées via un signal.
 */
@Injectable({ providedIn: 'root' })
export class CategoryService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/categories`;

  private readonly store = signal<Category[]>([]);
  private loaded = false;

  readonly categories = this.store.asReadonly();
  private readonly namesById = computed(
    () => new Map(this.store().map((category) => [category.id, category.name])),
  );

  /** Charge les catégories une seule fois (appel sans effet si déjà chargées). */
  ensureLoaded(): void {
    if (!this.loaded) {
      this.load().subscribe({ error: () => (this.loaded = false) });
    }
  }

  load(): Observable<Category[]> {
    this.loaded = true;
    return this.http.get<Category[]>(this.url).pipe(tap((categories) => this.store.set(categories)));
  }

  nameOf(categoryId: string): string {
    return this.namesById().get(categoryId) ?? '';
  }

  create(category: NewCategory): Observable<Category> {
    return this.http
      .post<Category>(this.url, category)
      .pipe(tap((created) => this.store.update((list) => [...list, created])));
  }

  update(id: string, category: NewCategory): Observable<Category> {
    return this.http
      .put<Category>(`${this.url}/${id}`, { ...category, id })
      .pipe(
        tap((updated) =>
          this.store.update((list) => list.map((item) => (item.id === id ? updated : item))),
        ),
      );
  }

  delete(id: string): Observable<unknown> {
    return this.http
      .delete(`${this.url}/${id}`)
      .pipe(tap(() => this.store.update((list) => list.filter((item) => item.id !== id))));
  }
}
