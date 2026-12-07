import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { RutasPageComponent } from './rutas.page';

describe('RutasPageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RutasPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe cargar catálogos y listado paginado de rutas y permitir toggle favorita al visitante', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixture = TestBed.createComponent(RutasPageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/rutas/catalogos/filtros').flush({
      estados: [{ id: 24, nombre: 'Distrito Capital' }],
      municipios: [{ id: 12, idEstado: 24, nombre: 'Libertador' }],
      categorias: ['histórico'],
      hitos: [
        {
          id: 1,
          nombre: 'Panteón Nacional',
          idMunicipio: 12,
          municipio: 'Libertador',
          estado: 'Distrito Capital',
          estadoOperativo: 'disponible',
          categorias: ['histórico'],
        },
        {
          id: 2,
          nombre: 'Casa Natal',
          idMunicipio: 12,
          municipio: 'Libertador',
          estado: 'Distrito Capital',
          estadoOperativo: 'disponible',
          categorias: ['histórico'],
        },
      ],
      vias: [
        {
          id: 1,
          codigoVia: 'AV-01',
          tipoVia: 'avenida',
          estadoVia: 'abierta',
          modosPermitidos: ['a pie'],
        },
      ],
    });

    const rutaMock = {
      id: 1,
      idMunicipio: 12,
      municipio: 'Libertador',
      idEstado: 24,
      estado: 'Distrito Capital',
      nombreRecorrido: 'Ruta Bolivariana',
      duracion: 3,
      nivelDificultad: 'baja',
      recorridosRealizados: 4,
      preferenciaTransporte: 'a pie',
      horaInicio: '09:00:00',
      estadoRuta: 'activa' as const,
      esFija: true,
      idVisitanteCreador: null,
      creadorNombre: null,
      categorias: ['histórico'],
      totalHitos: 2,
      totalParadas: 1,
      esFavorita: false,
      asignadaAlGuia: false,
      hitosSellados: 1,
      porcentajeAvance: 50,
    };

    httpMock.expectOne((r) => r.url === '/api/rutas').flush({
      data: [rutaMock],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });

    fixture.detectChanges();
    const comp = fixture.componentInstance;
    expect(comp.rutas()[0].nombreRecorrido).toBe('Ruta Bolivariana');

    comp.alternarFavorita(rutaMock);
    const reqFav = httpMock.expectOne('/api/rutas/1/favorita');
    expect(reqFav.request.method).toBe('POST');
    reqFav.flush({ esFavorita: true, idRuta: 1 });
    expect(comp.rutas()[0].esFavorita).toBe(true);
  });

  it('debe validar mínimo 2 hitos ([RR-15]) en el modal constructor de ruta', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Freddy Fernández',
    });

    const fixture = TestBed.createComponent(RutasPageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/rutas/catalogos/filtros').flush({
      estados: [],
      municipios: [{ id: 12, idEstado: 24, nombre: 'Libertador' }],
      categorias: [],
      hitos: [],
      vias: [{ id: 1, codigoVia: 'AV-01', tipoVia: 'avenida', estadoVia: 'abierta', modosPermitidos: ['a pie'] }],
    });
    httpMock.expectOne((r) => r.url === '/api/rutas').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });

    const comp = fixture.componentInstance;
    comp.abrirModalNueva();
    comp.formNombre.set('Ruta Corta');
    comp.guardarRuta();
    expect(comp.errorModal()).toContain('RR-15');
  });

  it('debe priorizar y filtrar hitos según el municipio base seleccionado en el modal', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixture = TestBed.createComponent(RutasPageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/rutas/catalogos/filtros').flush({
      estados: [
        { id: 1, nombre: 'Distrito Capital' },
        { id: 2, nombre: 'Mérida' },
      ],
      municipios: [
        { id: 12, idEstado: 1, nombre: 'Libertador' },
        { id: 25, idEstado: 2, nombre: 'Libertador (Mérida)' },
      ],
      categorias: ['histórico'],
      hitos: [
        {
          id: 1,
          nombre: 'Basílica Santa Teresa',
          idMunicipio: 12,
          municipio: 'Libertador',
          estado: 'Distrito Capital',
          estadoOperativo: 'disponible',
          categorias: ['histórico'],
        },
        {
          id: 2,
          nombre: 'Teleférico Mukumbarí',
          idMunicipio: 25,
          municipio: 'Libertador (Mérida)',
          estado: 'Mérida',
          estadoOperativo: 'disponible',
          categorias: ['natural'],
        },
        {
          id: 3,
          nombre: 'Arco de la Federación',
          idMunicipio: 12,
          municipio: 'Libertador',
          estado: 'Distrito Capital',
          estadoOperativo: 'disponible',
          categorias: ['histórico'],
        },
      ],
      vias: [{ id: 1, codigoVia: 'AV-01', tipoVia: 'avenida', estadoVia: 'abierta', modosPermitidos: ['a pie'] }],
    });
    httpMock.expectOne((r) => r.url === '/api/rutas').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });

    const comp = fixture.componentInstance;
    comp.abrirModalNueva();

    // Con municipio 12 primero, los hitos de 12 aparecen ordenados alfabéticamente antes que los de 25
    expect(comp.hitosDisponiblesParaAgregar().map((h) => h.id)).toEqual([3, 1, 2]);
    expect(comp.hitoAAgregarId()).toBe(3);

    // Al cambiar al municipio 25, el hito de 25 pasa al frente y se selecciona por defecto
    comp.alCambiarMunicipioModal(25);
    expect(comp.hitosDisponiblesParaAgregar().map((h) => h.id)).toEqual([2, 3, 1]);
    expect(comp.hitoAAgregarId()).toBe(2);

    // Al activar "Solo hitos de este municipio", se filtran estrictamente los del municipio 25
    comp.alCambiarFiltroHitosMunicipio(true);
    expect(comp.hitosDisponiblesParaAgregar().map((h) => h.id)).toEqual([2]);
    expect(comp.hitoAAgregarId()).toBe(2);
  });
});
