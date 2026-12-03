import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, RouterStateSnapshot, UrlTree } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../services/auth.service';
import { authGuard } from './auth.guard';
import { noAuthGuard } from './no-auth.guard';

@Component({ template: '', standalone: true })
class DummyComponent {}

describe('Guards de autenticación', () => {
  let authService: AuthService;
  const dummyRoute = {} as ActivatedRouteSnapshot;
  const dummyState = {} as RouterStateSnapshot;

  beforeEach(() => {
    window.sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'login', component: DummyComponent },
          { path: '', component: DummyComponent },
        ]),
      ],
    });
    authService = TestBed.inject(AuthService);
  });

  it('authGuard debe redirigir a /login cuando no hay sesión', () => {
    const resultado = TestBed.runInInjectionContext(() => authGuard(dummyRoute, dummyState));
    expect(resultado).toBeInstanceOf(UrlTree);
    expect((resultado as UrlTree).toString()).toBe('/login');
  });

  it('authGuard debe permitir acceso cuando hay sesión activa', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Freddy Fernández',
    });

    const resultado = TestBed.runInInjectionContext(() => authGuard(dummyRoute, dummyState));
    expect(resultado).toBe(true);
  });

  it('noAuthGuard debe permitir acceso a /login sin sesión', () => {
    const resultado = TestBed.runInInjectionContext(() => noAuthGuard(dummyRoute, dummyState));
    expect(resultado).toBe(true);
  });

  it('noAuthGuard debe redirigir a / cuando ya existe sesión activa', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const resultado = TestBed.runInInjectionContext(() => noAuthGuard(dummyRoute, dummyState));
    expect(resultado).toBeInstanceOf(UrlTree);
    expect((resultado as UrlTree).toString()).toBe('/');
  });
});
