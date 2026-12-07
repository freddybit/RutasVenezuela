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
    expect(titulos).toContain('INSTITUCIONES');
    expect(titulos).toContain('SEGURIDAD');
    expect(titulos).not.toContain('MI CUENTA');
    expect(titulos).not.toContain('MI COMERCIO');

    const territorio = fixture.componentInstance
      .seccionesVisibles()
      .find((s) => s.titulo === 'TERRITORIO');
    expect(territorio?.items.find((i) => i.ruta === '/territorio')?.deshabilitado).toBeFalsy();
    expect(territorio?.items.find((i) => i.ruta === '/hitos')?.deshabilitado).toBeFalsy();
    const cultura = fixture.componentInstance
      .seccionesVisibles()
      .find((s) => s.titulo === 'CULTURA');
    expect(cultura?.items.find((i) => i.ruta === '/hitos/cronogramas')?.deshabilitado).toBeFalsy();
    const instituciones = fixture.componentInstance
      .seccionesVisibles()
      .find((s) => s.titulo === 'INSTITUCIONES');
    expect(instituciones?.items.find((i) => i.ruta === '/incidencias')?.deshabilitado).toBeFalsy();
    const reportesAdmin = fixture.componentInstance
      .seccionesVisibles()
      .find((s) => s.titulo === 'REPORTES');
    expect(
      reportesAdmin?.items.find((i) => i.ruta === '/reportes/cobertura-territorial')?.deshabilitado,
    ).toBeFalsy();
    expect(
      reportesAdmin?.items.find((i) => i.ruta === '/reportes/cobertura-ra')?.deshabilitado,
    ).toBeFalsy();
    expect(
      reportesAdmin?.items.find((i) => i.ruta === '/reportes/historial-visitante')?.deshabilitado,
    ).toBeFalsy();
  });

  it('debe mostrar sección INSTITUCIÓN con Datos del ente habilitado para ente_publico', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 61,
      rol: 'ente_publico',
      nombre: 'Ana Beatriz Lozada',
      subtitulo: 'MPPT',
    });

    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();

    const secciones = fixture.componentInstance.seccionesVisibles();
    const institucion = secciones.find((s) => s.titulo === 'INSTITUCIÓN');
    expect(institucion).toBeDefined();
    expect(institucion?.items[0].ruta).toBe('/mi-ente');
    expect(institucion?.items[0].deshabilitado).toBeFalsy();
    const patrimonio = secciones.find((s) => s.titulo === 'PATRIMONIO');
    expect(patrimonio?.items.find((i) => i.ruta === '/hitos')?.deshabilitado).toBeFalsy();
    expect(
      patrimonio?.items.find((i) => i.ruta === '/hitos/cronogramas')?.deshabilitado,
    ).toBeFalsy();
    const supervision = secciones.find((s) => s.titulo === 'SUPERVISIÓN');
    expect(supervision?.items.find((i) => i.ruta === '/incidencias')?.deshabilitado).toBeFalsy();
    const reportesEnte = secciones.find((s) => s.titulo === 'REPORTES');
    expect(
      reportesEnte?.items.find((i) => i.ruta === '/reportes/cobertura-territorial')?.deshabilitado,
    ).toBeFalsy();
    expect(
      reportesEnte?.items.find((i) => i.ruta === '/reportes/cobertura-ra')?.deshabilitado,
    ).toBeFalsy();
    expect(
      reportesEnte?.items.find((i) => i.ruta === '/reportes/historial-visitante'),
    ).toBeUndefined();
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
    expect(titulos).toContain('MIS REPORTES');
    expect(titulos).not.toContain('TERRITORIO');
    expect(titulos).not.toContain('REPORTES');
    const general = fixture.componentInstance
      .seccionesVisibles()
      .find((s) => s.titulo === 'GENERAL');
    expect(general?.items[0].ruta).toBe('/');
    expect(general?.items.some((i) => i.ruta === '/vias')).toBe(false);
    const explorar = fixture.componentInstance
      .seccionesVisibles()
      .find((s) => s.titulo === 'EXPLORAR');
    expect(explorar?.items.find((i) => i.ruta === '/hitos')?.deshabilitado).toBeFalsy();
    expect(explorar?.items.find((i) => i.ruta === '/rutas')?.deshabilitado).toBeFalsy();
    expect(explorar?.items.find((i) => i.ruta === '/vias')?.deshabilitado).toBeFalsy();
    expect(explorar?.items.find((i) => i.ruta === '/agenda')?.deshabilitado).toBeFalsy();
    const miCuenta = fixture.componentInstance
      .seccionesVisibles()
      .find((s) => s.titulo === 'MI CUENTA');
    expect(miCuenta?.items.find((i) => i.ruta === '/pasaporte')?.deshabilitado).toBeFalsy();
    expect(miCuenta?.items.find((i) => i.ruta === '/credenciales')?.deshabilitado).toBeFalsy();
    expect(miCuenta?.items.find((i) => i.ruta === '/resenas')?.deshabilitado).toBeFalsy();
    expect(miCuenta?.items.find((i) => i.ruta === '/perfil')?.deshabilitado).toBeFalsy();
    const misReportes = fixture.componentInstance
      .seccionesVisibles()
      .find((s) => s.titulo === 'MIS REPORTES');
    expect(misReportes?.items.find((i) => i.ruta === '/reportes/expediente')?.deshabilitado).toBeFalsy();
    expect(misReportes?.items.find((i) => i.ruta === '/reportes/cobertura-rutas')?.deshabilitado).toBeFalsy();
    expect(misReportes?.items.find((i) => i.ruta === '/reportes/historial-visitante')?.deshabilitado).toBeFalsy();
    expect(explorar?.items.find((i) => i.ruta === '/guias')?.deshabilitado).toBeFalsy();
    expect(explorar?.items.find((i) => i.ruta === '/comercios')?.deshabilitado).toBeFalsy();
    expect(explorar?.items.find((i) => i.ruta === '/incidencias')?.deshabilitado).toBeFalsy();
  });

  it('debe mostrar CUENTA → Datos del guía para guia y CUENTA → Datos del comercio para comercio', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 21,
      rol: 'guia',
      nombre: 'Guía RTN-10037',
    });

    const fixtureGuia = TestBed.createComponent(ShellComponent);
    fixtureGuia.detectChanges();
    const seccionesGuia = fixtureGuia.componentInstance.seccionesVisibles();
    const cuentaGuia = seccionesGuia.find((s) => s.titulo === 'CUENTA');
    expect(cuentaGuia?.items.map((i) => i.ruta)).toEqual(['/mi-guia']);

    authService.establecerSesion({
      id: 1,
      idPerfil: 41,
      rol: 'comercio',
      nombre: 'Restaurant El Techo',
    });

    const fixtureCom = TestBed.createComponent(ShellComponent);
    fixtureCom.detectChanges();
    const seccionesCom = fixtureCom.componentInstance.seccionesVisibles();
    const cuentaCom = seccionesCom.find((s) => s.titulo === 'CUENTA');
    expect(cuentaCom?.items.map((i) => i.ruta)).toEqual(['/mi-comercio']);
    const expCom = seccionesCom.find((s) => s.titulo === 'EXPERIENCIAS');
    expect(expCom?.items.map((i) => ({ ruta: i.ruta, etiqueta: i.etiqueta }))).toEqual([
      { ruta: '/promociones', etiqueta: 'Promociones vigentes' },
      { ruta: '/experiencias', etiqueta: 'Mis experiencias' },
    ]);
  });

  it('debe mostrar la sección EXPERIENCIAS separada según rol (/promociones y /experiencias)', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Visitante',
    });
    const fixVis = TestBed.createComponent(ShellComponent);
    fixVis.detectChanges();
    const expVis = fixVis.componentInstance
      .seccionesVisibles()
      .find((s) => s.titulo === 'EXPERIENCIAS');
    expect(expVis?.items.map((i) => i.ruta)).toEqual(['/promociones']);

    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Admin',
    });
    const fixAdm = TestBed.createComponent(ShellComponent);
    fixAdm.detectChanges();
    const expAdm = fixAdm.componentInstance
      .seccionesVisibles()
      .find((s) => s.titulo === 'EXPERIENCIAS');
    expect(expAdm?.items.map((i) => ({ ruta: i.ruta, etiqueta: i.etiqueta }))).toEqual([
      { ruta: '/promociones', etiqueta: 'Promociones vigentes' },
      { ruta: '/experiencias', etiqueta: 'Gestión de experiencias' },
    ]);

    authService.establecerSesion({
      id: 1,
      idPerfil: 61,
      rol: 'ente_publico',
      nombre: 'Ente',
    });
    const fixEnte = TestBed.createComponent(ShellComponent);
    fixEnte.detectChanges();
    const expEnte = fixEnte.componentInstance
      .seccionesVisibles()
      .find((s) => s.titulo === 'EXPERIENCIAS');
    expect(expEnte?.items.map((i) => ({ ruta: i.ruta, etiqueta: i.etiqueta }))).toEqual([
      { ruta: '/promociones', etiqueta: 'Promociones vigentes' },
      { ruta: '/experiencias', etiqueta: 'En mi competencia' },
    ]);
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

  it('debe abrir y filtrar la paleta rápida Ctrl K por módulos visibles sin disparar HTTP en init', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.buscadorGlobalAbierto()).toBe(false);

    comp.abrirBuscadorGlobal();
    fixture.detectChanges();
    expect(comp.buscadorGlobalAbierto()).toBe(true);

    comp.terminoBusquedaGlobal.set('pasaporte');
    const resultados = comp.resultadosBuscadorGlobal();
    expect(resultados.some((r) => r.ruta === '/pasaporte')).toBe(true);

    comp.cerrarBuscadorGlobal();
    expect(comp.buscadorGlobalAbierto()).toBe(false);
  });
});
