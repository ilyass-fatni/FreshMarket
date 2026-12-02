import { Routes } from '@angular/router';
import { adminGuard, clientGuard, guestGuard } from './guards/auth.guard';
import { AdminCategoriesComponent } from './pages/admin/admin-categories/admin-categories';
import { AdminProductFormPageComponent } from './pages/admin/admin-product-form/admin-product-form';
import { AdminProductsComponent } from './pages/admin/admin-products/admin-products';
import { CartComponent } from './pages/cart/cart';
import { HomeComponent } from './pages/home/home';
import { LoginComponent } from './pages/login/login';
import { ProductDetailComponent } from './pages/product-detail/product-detail';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'products/:id', component: ProductDetailComponent },
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'register', component: LoginComponent, canActivate: [guestGuard], data: { mode: 'register' } },
  { path: 'cart', component: CartComponent, canActivate: [clientGuard] },
  { path: 'admin', component: AdminProductsComponent, canActivate: [adminGuard] },
  { path: 'admin/products/new', component: AdminProductFormPageComponent, canActivate: [adminGuard] },
  { path: 'admin/products/:id/edit', component: AdminProductFormPageComponent, canActivate: [adminGuard] },
  { path: 'admin/categories', component: AdminCategoriesComponent, canActivate: [adminGuard] },
  { path: '**', redirectTo: '' },
];
