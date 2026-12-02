import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmModalComponent } from '../../../components/confirm-modal/confirm-modal';
import { Category, NewCategory } from '../../../models/category';
import { Product } from '../../../models/product';
import { CategoryService } from '../../../services/category';
import { ProductService } from '../../../services/product';
import { ToastService } from '../../../services/toast';
import { slugify } from '../../../utils/text';

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, ConfirmModalComponent],
  templateUrl: './admin-categories.html',
  styleUrl: './admin-categories.css',
})
export class AdminCategoriesComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly categoryService = inject(CategoryService);
  private readonly productService = inject(ProductService);
  private readonly toast = inject(ToastService);

  readonly categories = this.categoryService.categories;
  readonly products = signal<Product[]>([]);
  readonly editingCategory = signal<Category | null>(null);
  readonly categoryToDelete = signal<Category | null>(null);
  readonly submitting = signal(false);

  readonly productCountByCategory = computed(() => {
    const counts = new Map<string, number>();
    for (const product of this.products()) {
      counts.set(product.categoryId, (counts.get(product.categoryId) ?? 0) + 1);
    }
    return counts;
  });

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.pattern(/.*\S.*/)]],
    slug: ['', [Validators.required, Validators.pattern(/^[a-z0-9-]+$/)]],
    description: ['', [Validators.required, Validators.minLength(5), Validators.pattern(/.*\S.*/)]],
  });

  ngOnInit(): void {
    this.categoryService.load().subscribe({
      error: () => this.toast.show('Erreur lors du chargement des catégories.', 'danger'),
    });
    this.productService.getProducts().subscribe({
      next: (products) => this.products.set(products),
    });
  }

  onNameInput(name: string): void {
    if (!this.editingCategory() && !this.form.controls.slug.dirty) {
      this.form.controls.slug.setValue(slugify(name), { emitEvent: false });
    }
  }

  hasError(field: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || control.dirty);
  }

  startEdit(category: Category): void {
    this.editingCategory.set(category);
    this.form.reset({
      name: category.name,
      slug: category.slug,
      description: category.description,
    });
  }

  cancelEdit(): void {
    this.editingCategory.set(null);
    this.form.reset({ name: '', slug: '', description: '' });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload: NewCategory = {
      name: raw.name.trim(),
      slug: slugify(raw.slug || raw.name),
      description: raw.description.trim(),
    };

    this.submitting.set(true);
    const current = this.editingCategory();

    if (current) {
      this.categoryService.update(current.id, payload).subscribe({
        next: (updated) => {
          this.submitting.set(false);
          this.toast.show(`Catégorie « ${updated.name} » modifiée.`);
          this.cancelEdit();
        },
        error: () => {
          this.submitting.set(false);
          this.toast.show('Erreur lors de la modification de la catégorie.', 'danger');
        },
      });
    } else {
      this.categoryService.create(payload).subscribe({
        next: (created) => {
          this.submitting.set(false);
          this.toast.show(`Catégorie « ${created.name} » ajoutée.`);
          this.cancelEdit();
        },
        error: () => {
          this.submitting.set(false);
          this.toast.show("Erreur lors de l'ajout de la catégorie.", 'danger');
        },
      });
    }
  }

  countFor(categoryId: string): number {
    return this.productCountByCategory().get(categoryId) ?? 0;
  }

  askDelete(category: Category): void {
    const usedBy = this.countFor(category.id);
    if (usedBy > 0) {
      this.toast.show(
        `Impossible de supprimer « ${category.name} » : ${usedBy} produit(s) y sont associés.`,
        'warning',
      );
      return;
    }
    this.categoryToDelete.set(category);
  }

  cancelDelete(): void {
    this.categoryToDelete.set(null);
  }

  confirmDelete(): void {
    const target = this.categoryToDelete();
    if (!target) return;

    this.categoryService.delete(target.id).subscribe({
      next: () => {
        this.toast.show(`Catégorie « ${target.name} » supprimée.`);
        if (this.editingCategory()?.id === target.id) {
          this.cancelEdit();
        }
        this.categoryToDelete.set(null);
      },
      error: () => {
        this.toast.show('Erreur lors de la suppression de la catégorie.', 'danger');
        this.categoryToDelete.set(null);
      },
    });
  }
}
