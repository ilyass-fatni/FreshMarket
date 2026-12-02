import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '../../models/product';
import { AuthService } from '../../services/auth';
import { CategoryService } from '../../services/category';
import {
  discountPercentOf,
  discountedPrice,
  expirationLabel,
  hasPromo,
  isAntiGaspi,
  stockLabel,
} from '../../utils/product-filter';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './product-card.html',
  styleUrl: './product-card.css',
})
export class ProductCard implements OnChanges {
  readonly auth = inject(AuthService);
  private readonly categoryService = inject(CategoryService);

  @Input({ required: true }) product!: Product;
  @Input() cartQuantity = 0;

  @Output() addToCart = new EventEmitter<Product>();

  imageFailed = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['product']) {
      this.imageFailed = false;
    }
  }

  get categoryName(): string {
    return this.categoryService.nameOf(this.product.categoryId);
  }

  get promoActive(): boolean {
    return hasPromo(this.product);
  }

  get discountPercent(): number {
    return discountPercentOf(this.product);
  }

  get finalPrice(): number {
    return discountedPrice(this.product);
  }

  get antiGaspi(): boolean {
    return isAntiGaspi(this.product);
  }

  get expiryLabel(): string {
    return expirationLabel(this.product);
  }

  /** Visiteur : « Disponible » / « Rupture de stock » uniquement ; Client & Admin : quantité visible. */
  get stockLabel(): string {
    return stockLabel(this.product.stock, this.auth.isAuthenticated());
  }

  onAddToCart(): void {
    this.addToCart.emit(this.product);
  }
}
