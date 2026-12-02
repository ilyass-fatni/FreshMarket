import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ProductFormComponent } from '../../../components/product-form/product-form';
import { NewProduct, Product } from '../../../models/product';
import { CategoryService } from '../../../services/category';
import { ProductService } from '../../../services/product';
import { ToastService } from '../../../services/toast';

/**
 * Page unique gérant à la fois la création (/admin/products/new)
 * et l'édition (/admin/products/:id/edit) en réutilisant <app-product-form>.
 */
@Component({
  selector: 'app-admin-product-form',
  standalone: true,
  imports: [RouterLink, ProductFormComponent],
  templateUrl: './admin-product-form.html',
  styleUrl: './admin-product-form.css',
})
export class AdminProductFormPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);
  private readonly toast = inject(ToastService);

  readonly categories = this.categoryService.categories;
  readonly product = signal<Product | null>(null);
  readonly isEditMode = signal(false);
  readonly isLoading = signal(false);
  readonly submitting = signal(false);

  private productId: string | null = null;

  ngOnInit(): void {
    this.categoryService.ensureLoaded();
    this.productId = this.route.snapshot.paramMap.get('id');

    if (this.productId) {
      this.isEditMode.set(true);
      this.isLoading.set(true);
      this.productService.getProductById(this.productId).subscribe({
        next: (existing) => {
          this.product.set(existing);
          this.isLoading.set(false);
        },
        error: () => {
          this.toast.show('Produit introuvable.', 'danger');
          this.isLoading.set(false);
          this.router.navigate(['/admin']);
        },
      });
    }
  }

  onSave(payload: NewProduct): void {
    this.submitting.set(true);

    if (this.productId) {
      this.productService.updateProduct(this.productId, payload).subscribe({
        next: (updated) => {
          this.submitting.set(false);
          this.toast.show(`Produit « ${updated.name} » modifié.`);
          this.router.navigate(['/admin']);
        },
        error: () => {
          this.submitting.set(false);
          this.toast.show('Erreur lors de la modification du produit.', 'danger');
        },
      });
    } else {
      this.productService.createProduct(payload).subscribe({
        next: (created) => {
          this.submitting.set(false);
          this.toast.show(`Produit « ${created.name} » ajouté au catalogue.`);
          this.router.navigate(['/admin']);
        },
        error: () => {
          this.submitting.set(false);
          this.toast.show("Erreur lors de l'ajout du produit.", 'danger');
        },
      });
    }
  }

  onCancel(): void {
    this.router.navigate(['/admin']);
  }
}
