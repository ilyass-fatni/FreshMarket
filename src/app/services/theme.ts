import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';

export type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'freshmarket_theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  readonly theme = signal<ThemeMode>(this.readInitialTheme());
  readonly isLight = computed(() => this.theme() === 'light');
  readonly isDark = computed(() => this.theme() === 'dark');

  constructor() {
    effect(() => {
      const mode = this.theme();
      this.applyToDocument(mode);
      this.persistTheme(mode);
    });
  }

  setTheme(mode: ThemeMode): void {
    this.theme.set(mode);
  }

  toggle(): void {
    this.theme.update((current) => (current === 'dark' ? 'light' : 'dark'));
  }

  private readInitialTheme(): ThemeMode {
    try {
      const saved = this.document.defaultView?.localStorage?.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
    return 'dark';
  }

  private applyToDocument(mode: ThemeMode): void {
    const root = this.document.documentElement;
    if (!root) {
      return;
    }
    root.dataset['theme'] = mode;
    root.dataset['bsTheme'] = mode;
    root.style.colorScheme = mode;
  }

  private persistTheme(mode: ThemeMode): void {
    try {
      this.document.defaultView?.localStorage?.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }
}
