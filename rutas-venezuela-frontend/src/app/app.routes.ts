import { Routes } from '@angular/router';
import { ShellComponent } from './core/layout/shell.component';

export const routes: Routes = [
  {
    path: '',
    component: ShellComponent,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/inicio/inicio.page').then((m) => m.InicioPageComponent),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
