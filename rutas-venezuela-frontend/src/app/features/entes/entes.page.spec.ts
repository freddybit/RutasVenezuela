import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EntesPageComponent } from './entes.page';

describe('EntesPageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EntesPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe cargar catálogo de estados y listado paginado de entes públicos', () => {
    const fixture = TestBed.createComponent(EntesPageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [{ id: 24, nombre: 'Distrito Capital', totalMunicipios: 1, totalParroquias: 22, totalHitos: 8 }],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });

    httpMock.expectOne((r) => r.url === '/api/entes').flush({
      data: [
        {
          id: 1,
          idPerfil: 61,
          rif: 'G-20004111-3',
          denominacion: 'Ministerio del Poder Popular para el Turismo',
          nivelTerritorial: 'nacional',
          funcionarioEnlace: 'Ana Beatriz Lozada',
          decretoAdscripcion: 'Decreto N° 4013',
          totalCompetencias: 5,
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1, sortBy: 'denominacion', order: 'ASC' },
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('G-20004111-3');
    expect(el.textContent).toContain('Ministerio del Poder Popular para el Turismo');
    expect(el.textContent).toContain('5 municipios');
  });

  it('debe validar RIF y contraseña obligatoria en creación y permitir contraseña opcional en edición', () => {
    const fixture = TestBed.createComponent(EntesPageComponent);
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/entes').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'denominacion', order: 'ASC' },
    });

    const comp = fixture.componentInstance;
    comp.abrirModalNuevo();
    httpMock.expectOne((r) => r.url === '/api/municipios').flush({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });

    comp.formRif.set('INVALIDO');
    comp.guardarEnte();
    expect(comp.errorModalFormulario()).toContain('RIF');

    comp.formRif.set('G-20099999-1');
    comp.formDenominacion.set('Ente Nuevo');
    comp.formFuncionario.set('Ana');
    comp.formDecreto.set('Decreto 1');
    comp.formContrasena.set('');
    comp.guardarEnte();
    expect(comp.errorModalFormulario()).toContain('contraseña');
  });

  it('debe enviar PATCH sin campo rif al editar un ente existente', () => {
    const fixture = TestBed.createComponent(EntesPageComponent);
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/entes').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'denominacion', order: 'ASC' },
    });

    const comp = fixture.componentInstance;
    comp.abrirModalEditar({
      id: 1,
      idPerfil: 61,
      rif: 'G-20004111-3',
      denominacion: 'MPPT',
      nivelTerritorial: 'nacional',
      funcionarioEnlace: 'Ana',
      decretoAdscripcion: 'Decreto 1',
      totalCompetencias: 0,
    });

    httpMock.expectOne('/api/entes/1').flush({
      id: 1,
      idPerfil: 61,
      rif: 'G-20004111-3',
      denominacion: 'MPPT',
      nivelTerritorial: 'nacional',
      funcionarioEnlace: 'Ana',
      decretoAdscripcion: 'Decreto 1',
      totalCompetencias: 0,
      competencias: [],
    });
    httpMock.expectOne((r) => r.url === '/api/municipios').flush({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });

    comp.formDenominacion.set('MPPT Actualizado');
    comp.guardarEnte();

    const patchReq = httpMock.expectOne('/api/entes/1');
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).not.toHaveProperty('rif');
    expect(patchReq.request.body).not.toHaveProperty('contrasena');

    patchReq.flush({
      id: 1,
      idPerfil: 61,
      rif: 'G-20004111-3',
      denominacion: 'MPPT Actualizado',
      nivelTerritorial: 'nacional',
      funcionarioEnlace: 'Ana',
      decretoAdscripcion: 'Decreto 1',
      totalCompetencias: 0,
      competencias: [],
    });
    httpMock.expectOne((r) => r.url === '/api/entes').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'denominacion', order: 'ASC' },
    });
  });
});
