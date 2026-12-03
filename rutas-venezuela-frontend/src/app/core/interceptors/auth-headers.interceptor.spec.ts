import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../services/auth.service';
import { authHeadersInterceptor } from './auth-headers.interceptor';

describe('authHeadersInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authService: AuthService;
  let router: Router;

  beforeEach(() => {
    window.sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authHeadersInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
    window.sessionStorage.clear();
  });

  it('debe adjuntar X-Usuario-Id y X-Rol cuando existe sesión activa', () => {
    authService.establecerSesion({
      id: 5,
      idPerfil: 65,
      rol: 'ente_publico',
      nombre: 'Rafael Quintero',
      subtitulo: 'Protección Civil',
    });

    http.get('/api/hitos').subscribe();

    const req = httpMock.expectOne('/api/hitos');
    expect(req.request.headers.get('X-Usuario-Id')).toBe('5');
    expect(req.request.headers.get('X-Rol')).toBe('ente_publico');
    req.flush([]);
  });

  it('no debe cerrar sesión ni redirigir cuando /api/auth/login responde 401', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const cerrarSpy = vi.spyOn(authService, 'cerrarSesion');

    let statusError: number | undefined;
    http.post('/api/auth/login', {}).subscribe({
      error: (err: { status?: number }) => {
        statusError = err.status;
      },
    });

    const req = httpMock.expectOne('/api/auth/login');
    req.flush({ message: 'Credenciales inválidas' }, { status: 401, statusText: 'Unauthorized' });

    expect(statusError).toBe(401);
    expect(cerrarSpy).not.toHaveBeenCalled();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('debe cerrar sesión y redirigir a /login?motivo=sesion-expirada ante 401 en otra ruta', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    http.get('/api/auth/me').subscribe({ error: () => undefined });

    const req = httpMock.expectOne('/api/auth/me');
    req.flush({ message: 'Sesión requerida' }, { status: 401, statusText: 'Unauthorized' });

    expect(authService.estaAutenticado()).toBe(false);
    expect(navigateSpy).toHaveBeenCalledWith(['/login'], {
      queryParams: { motivo: 'sesion-expirada' },
    });
  });
});
