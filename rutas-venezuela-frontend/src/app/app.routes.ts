import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { noAuthGuard } from './core/guards/no-auth.guard';
import { rolGuard } from './core/guards/rol.guard';
import { ShellComponent } from './core/layout/shell.component';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [noAuthGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPageComponent),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/inicio/inicio.page').then((m) => m.InicioPageComponent),
      },
      {
        path: 'territorio',
        canActivate: [rolGuard],
        data: { roles: ['administrador'] },
        loadComponent: () =>
          import('./features/territorio/territorio.page').then((m) => m.TerritorioPageComponent),
      },
      {
        path: 'entes',
        canActivate: [rolGuard],
        data: { roles: ['administrador'] },
        loadComponent: () =>
          import('./features/entes/entes.page').then((m) => m.EntesPageComponent),
      },
      {
        path: 'mi-ente',
        canActivate: [rolGuard],
        data: { roles: ['ente_publico'] },
        loadComponent: () =>
          import('./features/entes/mi-ente.page').then((m) => m.MiEntePageComponent),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
