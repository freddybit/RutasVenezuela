import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Impide el acceso a rutas protegidas si no hay sesión activa en `AuthService`.
 */
export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.estaAutenticado()) {
    return true;
  }

  const tieneRutaLogin = router.config.some((ruta) => ruta.path === 'login');
  return router.createUrlTree([tieneRutaLogin ? '/login' : '/']);
};
