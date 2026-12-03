import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Adjunta `X-Usuario-Id` y `X-Rol` en cada petición HTTP cuando existe sesión activa.
 * Ante `401 Unauthorized`, limpia la sesión y redirige a `/`.
 */
export const authHeadersInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const sesion = authService.sesion();

  const peticionConHeaders = sesion
    ? req.clone({
        setHeaders: {
          'X-Usuario-Id': String(sesion.id),
          'X-Rol': sesion.rol,
        },
      })
    : req;

  return next(peticionConHeaders).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        authService.cerrarSesion();
        const tieneRutaLogin = router.config.some((ruta) => ruta.path === 'login');
        void router.navigate([tieneRutaLogin ? '/login' : '/']);
      }
      return throwError(() => error);
    }),
  );
};
