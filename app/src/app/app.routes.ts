import type { Routes } from '@angular/router';

import { authGuard } from './auth/auth.guard';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./auth/login.page').then((m) => m.LoginPage) },
  {
    path: 'home',
    canActivate: [authGuard],
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
  },
  {
    path: 'perfil',
    canActivate: [authGuard],
    loadComponent: () => import('./profile/profile.page').then((m) => m.ProfilePage),
  },
  {
    path: 'inspecciones/nueva',
    canActivate: [authGuard],
    loadComponent: () => import('./inspections/inspection-form.page').then((m) => m.InspectionFormPage),
  },
  {
    path: 'inspecciones/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./inspections/inspection-detail.page').then((m) => m.InspectionDetailPage),
  },
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: '**', redirectTo: 'home' },
];
