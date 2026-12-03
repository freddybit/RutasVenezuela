import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Verifica que el usuario autenticado posea alguno de los roles indicados en `route.data['roles']`.
 */
export const rolGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.estaAutenticado()) {
    const tieneRutaLogin = router.config.some((ruta) => ruta.path === 'login');
    return router.createUrlTree([tieneRutaLogin ? '/login' : '/']);
  }

  const rolesPermitidos = route.data['roles'] as readonly string[] | undefined;
  if (!rolesPermitidos || rolesPermitidos.length === 0) {
    return true;
  }

  if (authService.tieneAlgunRol(rolesPermitidos)) {
    return true;
  }

  return router.createUrlTree(['/']);
};

/**
 * Fábrica de guard parametrizado para declarar roles permitidos directamente en las rutas.
 */
export function crearRolGuard(rolesPermitidos: readonly string[]): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (!authService.estaAutenticado()) {
      const tieneRutaLogin = router.config.some((ruta) => ruta.path === 'login');
      return router.createUrlTree([tieneRutaLogin ? '/login' : '/']);
    }

    if (authService.tieneAlgunRol(rolesPermitidos)) {
      return true;
    }

    return router.createUrlTree(['/']);
  };
}
