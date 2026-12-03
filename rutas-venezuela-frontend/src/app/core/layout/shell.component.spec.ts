import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../services/auth.service';
import { ShellComponent } from './shell.component';

describe('ShellComponent', () => {
  let authService: AuthService;
  let router: Router;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ShellComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  it('debe mostrar secciones de administrador y ocultar secciones de visitante', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Freddy Fernández',
      subtitulo: 'V-10111222',
    });

    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();

    const titulos = fixture.componentInstance.seccionesVisibles().map((s) => s.titulo);
    expect(titulos).toContain('TERRITORIO');
    expect(titulos).toContain('SEGURIDAD');
    expect(titulos).not.toContain('MI CUENTA');
    expect(titulos).not.toContain('MI COMERCIO');
  });

  it('debe mostrar secciones de visitante y ocultar secciones administrativas', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Andrés Pérez Rojas',
      subtitulo: 'V-18456723',
    });

    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();

    const titulos = fixture.componentInstance.seccionesVisibles().map((s) => s.titulo);
    expect(titulos).toContain('EXPLORAR');
    expect(titulos).toContain('MI CUENTA');
    expect(titulos).not.toContain('TERRITORIO');
    expect(titulos).not.toContain('REPORTES');
  });

  it('debe limpiar sesión y navegar a /login al cerrar sesión', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Andrés Pérez Rojas',
    });
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();

    fixture.componentInstance.cerrarSesion();

    expect(authService.estaAutenticado()).toBe(false);
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });
});
