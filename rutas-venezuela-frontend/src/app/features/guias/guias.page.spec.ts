import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { GuiasPageComponent } from './guias.page';

describe('GuiasPageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [GuiasPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function responderCargaInicial(): void {
    httpMock.expectOne((r) => r.url === '/api/guias/catalogos').flush({
      especialidades: ['historia'],
      idiomas: ['español'],
      rutasFijasActivas: [
        {
          id: 1,
          nombreRecorrido: 'Casco Histórico',
          idMunicipio: 12,
          nombreMunicipio: 'Libertador',
          idEstado: 1,
          nombreEstado: 'Distrito Capital',
          duracion: 3,
          nivelDificultad: 'baja',
        },
      ],
    });
    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [{ id: 1, nombre: 'Distrito Capital', totalMunicipios: 1, totalParroquias: 22, totalHitos: 8 }],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/municipios').flush({
      data: [
        {
          id: 12,
          idEstado: 1,
          nombreEstado: 'Distrito Capital',
          nombre: 'Libertador',
          totalParroquias: 22,
          totalHitos: 8,
          ocurrenciasNombre: 4,
        },
      ],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/guias').flush({
      data: [
        {
          id: 1,
          idPerfil: 21,
          rtn: 'RTN-10037',
          codigoLicencia: 'LIC-GT-2017-001',
          acreditacion: 'Guía nacional INATUR',
          aniosTrayectoria: 12,
          tarifaHoraria: 15,
          especialidades: ['historia'],
          idiomas: ['español'],
          municipios: [{ id: 12, nombre: 'Libertador', idEstado: 1, nombreEstado: 'Distrito Capital' }],
          totalRutas: 2,
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1, sortBy: 'rtn', order: 'ASC' },
    });
  }

  it('debe mostrar botón Nuevo guía para administrador y renderizar tabla de guías', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Admin',
    });

    const fixture = TestBed.createComponent(GuiasPageComponent);
    fixture.detectChanges();
    responderCargaInicial();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Nuevo guía');
    expect(el.textContent).toContain('RTN-10037');
    expect(el.textContent).toContain('Guía nacional INATUR');
    expect(el.textContent).not.toContain('LIC-GT-2017-001');
  });

  it('debe ocultar botón Nuevo guía para visitante (solo lectura)', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Turista',
    });

    const fixture = TestBed.createComponent(GuiasPageComponent);
    fixture.detectChanges();
    responderCargaInicial();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Nuevo guía');
    expect(el.textContent).toContain('RTN-10037');
  });

  it('debe filtrar en el modal sirve solo rutas fijas activas dentro de las zonas trabaja del guía', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Admin',
    });

    const fixture = TestBed.createComponent(GuiasPageComponent);
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url === '/api/guias/catalogos').flush({
      especialidades: ['historia'],
      idiomas: ['español'],
      rutasFijasActivas: [
        {
          id: 1,
          nombreRecorrido: 'Casco Histórico',
          idMunicipio: 12,
          nombreMunicipio: 'Libertador',
          idEstado: 1,
          nombreEstado: 'Distrito Capital',
          duracion: 3,
          nivelDificultad: 'baja',
        },
        {
          id: 2,
          nombreRecorrido: 'Mérida Andina',
          idMunicipio: 17,
          nombreMunicipio: 'Libertador',
          idEstado: 14,
          nombreEstado: 'Mérida',
          duracion: 6,
          nivelDificultad: 'alta',
        },
      ],
    });
    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/municipios').flush({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/guias').flush({
      data: [
        {
          id: 1,
          idPerfil: 21,
          rtn: 'RTN-10037',
          codigoLicencia: 'LIC-GT-2017-001',
          acreditacion: 'Guía nacional INATUR',
          aniosTrayectoria: 12,
          tarifaHoraria: 15,
          especialidades: ['historia'],
          idiomas: ['español'],
          municipios: [{ id: 12, nombre: 'Libertador', idEstado: 1, nombreEstado: 'Distrito Capital' }],
          totalRutas: 1,
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1, sortBy: 'rtn', order: 'ASC' },
    });
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.abrirModalRutas(comp.guias()[0]);
    httpMock.expectOne('/api/guias/1').flush({
      ...comp.guias()[0],
      rutasAsignadas: [],
      conteos: { totalExperiencias: 0, totalCredencialesValidadas: 0, totalReportes: 0 },
    });
    fixture.detectChanges();

    expect(comp.rutasModalFiltradas().map((r) => r.id)).toEqual([1]);
  });

  it('debe validar tarifa negativa y enviar PATCH sin rtn ni codigoLicencia en edición', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Admin',
    });

    const fixture = TestBed.createComponent(GuiasPageComponent);
    fixture.detectChanges();
    responderCargaInicial();
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.abrirModalEditar(comp.guias()[0]);
    comp.formTarifaHoraria.set('-5');
    comp.guardarGuia();
    expect(comp.errorForm()).toContain('RR-56');

    comp.formTarifaHoraria.set('18');
    comp.guardarGuia();

    const req = httpMock.expectOne('/api/guias/1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).not.toHaveProperty('rtn');
    expect(req.request.body).not.toHaveProperty('codigoLicencia');
    expect(req.request.body.tarifaHoraria).toBe(18);
  });
});
