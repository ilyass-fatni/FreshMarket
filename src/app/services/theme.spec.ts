import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.removeItem('freshmarket_theme');
    delete document.documentElement.dataset['theme'];
    delete document.documentElement.dataset['bsTheme'];
  });

  afterEach(() => {
    localStorage.removeItem('freshmarket_theme');
    delete document.documentElement.dataset['theme'];
    delete document.documentElement.dataset['bsTheme'];
  });

  it('defaults to dark mode when no preference is stored', () => {
    TestBed.configureTestingModule({});
    const service = TestBed.inject(ThemeService);
    TestBed.flushEffects();

    expect(service.theme()).toBe('dark');
    expect(service.isDark()).toBe(true);
    expect(service.isLight()).toBe(false);
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(document.documentElement.dataset['bsTheme']).toBe('dark');
  });

  it('restores light theme from localStorage on startup', () => {
    localStorage.setItem('freshmarket_theme', 'light');
    TestBed.configureTestingModule({});
    const service = TestBed.inject(ThemeService);
    TestBed.flushEffects();

    expect(service.theme()).toBe('light');
    expect(service.isLight()).toBe(true);
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(document.documentElement.dataset['bsTheme']).toBe('light');
  });

  it('toggles between dark and light and persists choice', () => {
    TestBed.configureTestingModule({});
    const service = TestBed.inject(ThemeService);
    TestBed.flushEffects();

    service.toggle();
    TestBed.flushEffects();
    expect(service.theme()).toBe('light');
    expect(localStorage.getItem('freshmarket_theme')).toBe('light');
    expect(document.documentElement.dataset['theme']).toBe('light');

    service.toggle();
    TestBed.flushEffects();
    expect(service.theme()).toBe('dark');
    expect(localStorage.getItem('freshmarket_theme')).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });
});
