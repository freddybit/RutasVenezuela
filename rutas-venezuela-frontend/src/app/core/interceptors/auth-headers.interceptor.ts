import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Adjunta `X-Usuario-Id` y `X-Rol` en cada petición HTTP cuando existe sesión activa.
 * Ante `401 Unauthorized` (salvo en `/auth/login`), limpia la sesión y redirige a `/login`.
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
      const esEndpointLogin = req.url.includes('/auth/login');
      if (error instanceof HttpErrorResponse && error.status === 401 && !esEndpointLogin) {
        authService.cerrarSesion();
        void router.navigate(['/login'], {
          queryParams: { motivo: 'sesion-expirada' },
        });
      }
      return throwError(() => error);
    }),
  );
};
