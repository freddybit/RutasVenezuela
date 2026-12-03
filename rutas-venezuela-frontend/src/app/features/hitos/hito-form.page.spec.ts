import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HitoFormPageComponent } from './hito-form.page';

describe('HitoFormPageComponent', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HitoFormPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
              queryParamMap: convertToParamMap({
                idEstado: '15',
                idMunicipio: '17',
                idParroquia: '24',
                retorno: 'territorio',
              }),
            },
          },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function responderCargaInicial() {
    httpMock.expectOne((r) => r.url === '/api/hitos/categorias').flush({
      data: [{ categoria: 'histórico', totalHitos: 5 }],
    });
    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [{ id: 15, nombre: 'Mérida', totalMunicipios: 2, totalParroquias: 3, totalHitos: 2 }],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/estados/15/municipios').flush({
      data: [
        {
          id: 17,
          idEstado: 15,
          nombreEstado: 'Mérida',
          nombre: 'Libertador',
          totalParroquias: 2,
          totalHitos: 2,
          ocurrenciasNombre: 2,
        },
      ],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/municipios/17/parroquias').flush({
      data: [
        {
          id: 24,
          idMunicipio: 17,
          nombreMunicipio: 'Libertador',
          idEstado: 15,
          nombreEstado: 'Mérida',
          nombre: 'El Sagrario',
          totalHitos: 1,
          resumenHitos: {
            total: 1,
            disponibles: 1,
            enRestauracion: 0,
            clausurados: 0,
            cerrados: 0,
          },
          ocurrenciasNombre: 1,
        },
      ],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });
  }

  it('debe preseleccionar territorio por query params y validar RR-06, RR-05 y RR-02', () => {
    const fixture = TestBed.createComponent(HitoFormPageComponent);
    fixture.detectChanges();
    responderCargaInicial();
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.idParroquia()).toBe(24);
    expect(comp.retornoTerritorio()).toBe(true);

    comp.nombre.set('Mirador Catedral');
    comp.libreAcceso.set(false);
    comp.latitud.set('120');
    comp.longitud.set('-71.14461');
    comp.elevacion.set('1628');
    comp.alturaInterna.set('-2');

    comp.guardar(false);

    const resumen = comp.erroresResumen().join(' ');
    expect(resumen).toContain('RR-06');
    expect(resumen).toContain('RR-05');
    expect(resumen).toContain('RR-02');
  });

  it('debe enviar POST /api/hitos con días especiales y navegar al detalle creado', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(HitoFormPageComponent);
    fixture.detectChanges();
    responderCargaInicial();
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.nombre.set('Mirador de la Catedral');
    comp.alternarCategoria('mirador');
    comp.latitud.set('8.59842');
    comp.longitud.set('-71.14461');
    comp.elevacion.set('1628');
    comp.alturaInterna.set('32.5');
    comp.libreAcceso.set(false);
    comp.especialFecha.set('2026-12-24');
    comp.especialApertura.set('09:00');
    comp.especialCierre.set('12:00');
    comp.agregarDiaEspecial();

    comp.guardar(false);

    const reqPost = httpMock.expectOne((r) => r.url === '/api/hitos' && r.method === 'POST');
    expect(reqPost.request.body.horarios).toEqual([
      {
        diaEspecial: true,
        fecha: '2026-12-24',
        horaApertura: '09:00',
        horaCierre: '12:00',
      },
    ]);
    reqPost.flush({
      id: 21,
      nombre: 'Mirador de la Catedral',
      descripcion: null,
      estadoOperativo: 'disponible',
      libreAcceso: false,
      admiteActividades: true,
      categorias: ['mirador'],
      parroquia: { id: 24, nombre: 'El Sagrario' },
      municipio: { id: 17, nombre: 'Libertador' },
      estado: { id: 15, nombre: 'Mérida' },
      ubicacion: {
        id: 61,
        latitud: 8.59842,
        longitud: -71.14461,
        elevacionSobreNivelMar: 1628,
        alturaDentroEstructura: 32.5,
      },
      enMiCompetencia: false,
      horarios: [],
      hitosMismaCoordenada: [],
      resumenOperativo: {
        actividadesActivas: 0,
        totalCronogramas: 0,
        totalRutas: 0,
        totalPuntosRa: 0,
      },
    });

    expect(navSpy).toHaveBeenCalledWith(['/hitos', 21]);
  });
});
