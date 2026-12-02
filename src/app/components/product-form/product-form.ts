import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Category } from '../../models/category';
import { NewProduct, Product } from '../../models/product';
import { discountedPrice } from '../../utils/product-filter';

/**
 * Composant de formulaire réutilisable (principe DRY) :
 * sert à la fois pour l'ajout et la modification d'un produit.
 */
@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './product-form.html',
  styleUrl: './product-form.css',
})
export class ProductFormComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);

  @Input() product: Product | null = null;
  @Input() categories: Category[] = [];
  @Input() submitting = false;
  @Input() submitLabel = 'Enregistrer';

  @Output() save = new EventEmitter<NewProduct>();
  @Output() cancelled = new EventEmitter<void>();

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.pattern(/.*\S.*/)]],
    description: ['', [Validators.required, Validators.minLength(5), Validators.pattern(/.*\S.*/)]],
    image: ['', [Validators.required, Validators.pattern(/^(https?:\/\/.+|\/images\/.+)/i)]],
    price: [0, [Validators.required, Validators.min(0.01)]],
    discountPercent: [0, [Validators.required, Validators.min(0), Validators.max(90), Validators.pattern(/^\d+$/)]],
    unit: ['kg', [Validators.required, Validators.pattern(/.*\S.*/)]],
    categoryId: ['', [Validators.required]],
    stock: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    origin: ['', [Validators.required, Validators.minLength(2), Validators.pattern(/.*\S.*/)]],
    antiGaspi: [false],
    expiresInDays: [1, [Validators.required, Validators.min(1), Validators.max(7), Validators.pattern(/^\d+$/)]],
  });

  get previewFinalPrice(): number {
    const { price, discountPercent } = this.form.getRawValue();
    return discountedPrice({ price: Number(price) || 0, discountPercent: Number(discountPercent) || 0 });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['product']) {
      if (this.product) {
        this.form.reset({
          name: this.product.name,
          description: this.product.description,
          image: this.product.image,
          price: this.product.price,
          discountPercent: this.product.discountPercent ?? 0,
          unit: this.product.unit,
          categoryId: this.product.categoryId,
          stock: this.product.stock,
          origin: this.product.origin,
          antiGaspi: Boolean(this.product.antiGaspi),
          expiresInDays: this.product.expiresInDays ?? 1,
        });
      } else {
        this.form.reset({
          name: '',
          description: '',
          image: '',
          price: 0,
          discountPercent: 0,
          unit: 'kg',
          categoryId: this.categories[0]?.id ?? '',
          stock: 0,
          origin: '',
          antiGaspi: false,
          expiresInDays: 1,
        });
      }
    } else if (changes['categories'] && !this.product && !this.form.controls.categoryId.value) {
      const firstId = this.categories[0]?.id ?? '';
      if (firstId) {
        this.form.controls.categoryId.setValue(firstId);
      }
    }
  }

  onAntiGaspiToggle(checked: boolean): void {
    if (checked && Number(this.form.controls.discountPercent.value) === 0) {
      this.form.controls.discountPercent.setValue(40);
    }
  }

  hasError(field: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || control.dirty);
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    this.save.emit({
      name: raw.name.trim(),
      description: raw.description.trim(),
      image: raw.image.trim(),
      price: Number(raw.price),
      discountPercent: Number(raw.discountPercent),
      unit: raw.unit.trim(),
      categoryId: raw.categoryId,
      stock: Number(raw.stock),
      origin: raw.origin.trim(),
      antiGaspi: raw.antiGaspi,
      ...(raw.antiGaspi ? { expiresInDays: Number(raw.expiresInDays) } : {}),
    });
  }

  onCancel(): void {
    this.cancelled.emit();
  }
}
