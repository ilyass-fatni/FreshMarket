import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../core/api-url';
import { NewProduct, Product } from '../models/product';

@Injectable({
  providedIn: 'root', // instance unique (singleton) pour toute l'application
})
export class ProductService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/products`;

  getProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(this.url);
  }

  getProductById(id: string): Observable<Product> {
    return this.http.get<Product>(`${this.url}/${id}`);
  }

  createProduct(product: NewProduct): Observable<Product> {
    return this.http.post<Product>(this.url, product);
  }

  updateProduct(id: string, product: NewProduct): Observable<Product> {
    return this.http.put<Product>(`${this.url}/${id}`, { ...product, id });
  }

  deleteProduct(id: string): Observable<unknown> {
    return this.http.delete(`${this.url}/${id}`);
  }
}
