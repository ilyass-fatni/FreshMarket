import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth';
import { CartService } from '../../services/cart';
import { ThemeService } from '../../services/theme';
import { ToastService } from '../../services/toast';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [FormsModule, RouterLink, RouterLinkActive],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class NavbarComponent {
  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly searchTerm = signal('');

  onSearchSubmit(): void {
    const q = this.searchTerm().trim();
    this.router.navigate(['/'], { queryParams: q ? { q } : {} });
  }

  logout(): void {
    this.auth.logout();
    this.toast.show('Vous avez été déconnecté.', 'info');
    this.router.navigate(['/']);
  }
}
