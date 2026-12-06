import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { ResenasPageComponent } from './resenas.page';

describe('ResenasPageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ResenasPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe cargar reseñas y permitir publicar una nueva sobre un destino elegible', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixture = TestBed.createComponent(ResenasPageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/resenas').flush({
      data: [
        {
          id: 1,
          codigoResenia: 'RES-2026-0001',
          calificacion: 5,
          indiceSeguridad: 5,
          fechaEmision: '2026-12-01T00:00:00.000Z',
          opinion: 'Excelente experiencia patrimonial',
          verificacion: true,
          estadoResenia: 'visible',
          idVisitante: 1,
          nombreVisitante: 'Carlos Pérez',
          tipoDestino: 'hito',
          idHito: 1,
          nombreHito: 'Panteón Nacional',
          idRutaTuristica: null,
          nombreRecorrido: null,
          ubicacionDestino: 'Libertador, Distrito Capital',
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1, sortBy: 'fechaEmision', order: 'DESC' },
    });

    fixture.detectChanges();
    const comp = fixture.componentInstance;
    expect(comp.resenas()[0].codigoResenia).toBe('RES-2026-0001');

    comp.abrirModalNueva();
    httpMock.expectOne('/api/resenas/elegibles').flush({
      hitos: [{ id: 4, nombre: 'Casa Natal', ubicacion: 'Libertador, Distrito Capital' }],
      rutas: [],
    });

    expect(comp.formIdDestino()).toBe(4);
    comp.formOpinion.set('Muy buena señalización y guía claro.');
    comp.guardarResena();

    const reqPost = httpMock.expectOne('/api/resenas');
    expect(reqPost.request.method).toBe('POST');
    reqPost.flush({
      id: 2,
      codigoResenia: 'RES-2026-0002',
      calificacion: 5,
      indiceSeguridad: 5,
      fechaEmision: '2026-12-03T00:00:00.000Z',
      opinion: 'Muy buena señalización y guía claro.',
      verificacion: true,
      estadoResenia: 'visible',
      idVisitante: 1,
      nombreVisitante: 'Carlos Pérez',
      tipoDestino: 'hito',
      idHito: 4,
      nombreHito: 'Casa Natal',
      idRutaTuristica: null,
      nombreRecorrido: null,
      ubicacionDestino: 'Libertador, Distrito Capital',
    });

    httpMock.expectOne((r) => r.url === '/api/resenas').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 2, totalPages: 1, sortBy: 'fechaEmision', order: 'DESC' },
    });

    expect(comp.toastExito()).toContain('RES-2026-0002');
  });

  it('debe ocultar la columna estado para visitante y mostrarla para administrador', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixtureVis = TestBed.createComponent(ResenasPageComponent);
    fixtureVis.detectChanges();
    httpMock.expectOne((r) => r.url === '/api/resenas').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'fechaEmision', order: 'DESC' },
    });

    const colsVis = fixtureVis.componentInstance.columnas().map((c) => c.id);
    expect(colsVis).not.toContain('estado');

    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Admin Sistema',
    });

    const fixtureAdm = TestBed.createComponent(ResenasPageComponent);
    fixtureAdm.detectChanges();
    httpMock.expectOne((r) => r.url === '/api/resenas').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'fechaEmision', order: 'DESC' },
    });

    const colsAdm = fixtureAdm.componentInstance.columnas().map((c) => c.id);
    expect(colsAdm).toContain('estado');
  });
});
