import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { UsuarioSesion } from '../models/auth.model';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    window.sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    window.sessionStorage.clear();
  });

  it('debe autenticar por POST /api/auth/login y persistir la sesión en sessionStorage', () => {
    const respuestaEsperada: UsuarioSesion = {
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Freddy Fernández',
      subtitulo: 'V-10111222',
    };

    let usuarioRecibido: UsuarioSesion | undefined;
    service
      .login({
        rol: 'administrador',
        identificador: 'V-10111222',
        contrasena: 'admin01.rutas',
      })
      .subscribe((u) => {
        usuarioRecibido = u;
      });

    const req = httpMock.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush(respuestaEsperada);

    expect(usuarioRecibido).toEqual(respuestaEsperada);
    expect(service.estaAutenticado()).toBe(true);
    expect(service.rolActual()).toBe('administrador');
    expect(JSON.parse(window.sessionStorage.getItem('rv_sesion') ?? 'null')).toEqual(
      respuestaEsperada,
    );
  });

  it('debe verificar sesión contra GET /api/auth/me', () => {
    const perfilActualizado: UsuarioSesion = {
      id: 2,
      idPerfil: 2,
      rol: 'visitante',
      nombre: 'María Gabriela González Silva',
      subtitulo: 'V-20987654',
    };

    let resultado: UsuarioSesion | undefined;
    service.verificarSesion().subscribe((u) => {
      resultado = u;
    });

    const req = httpMock.expectOne('/api/auth/me');
    expect(req.request.method).toBe('GET');
    req.flush(perfilActualizado);

    expect(resultado).toEqual(perfilActualizado);
    expect(service.sesion()).toEqual(perfilActualizado);
  });

  it('debe limpiar la sesión y el storage al llamar cerrarSesion()', () => {
    service.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Andrés Pérez Rojas',
    });

    service.cerrarSesion();

    expect(service.estaAutenticado()).toBe(false);
    expect(service.sesion()).toBeNull();
    expect(window.sessionStorage.getItem('rv_sesion')).toBeNull();
  });

  it('debe descartar sesiones corruptas o incompatibles al inicializar', () => {
    window.sessionStorage.setItem('rv_sesion', JSON.stringify({ id: 'malo', rol: 'invalido' }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    const nuevoServicio = TestBed.inject(AuthService);
    expect(nuevoServicio.estaAutenticado()).toBe(false);
    expect(window.sessionStorage.getItem('rv_sesion')).toBeNull();
  });
});
