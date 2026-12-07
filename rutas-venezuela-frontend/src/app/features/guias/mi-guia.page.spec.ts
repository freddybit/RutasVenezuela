import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MiGuiaPageComponent } from './mi-guia.page';

describe('MiGuiaPageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MiGuiaPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function responderCarga(conRutaFueraDeZona = true): void {
    httpMock.expectOne('/api/guias/mi-perfil').flush({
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
      rutasAsignadas: [
        {
          id: 1,
          nombreRecorrido: 'Casco Histórico',
          idMunicipio: 12,
          nombreMunicipio: 'Libertador',
          idEstado: 1,
          nombreEstado: 'Distrito Capital',
          duracion: 3,
          nivelDificultad: 'baja',
          estadoRuta: 'activa',
          coincideConZona: true,
        },
      ],
      conteos: { totalExperiencias: 1, totalCredencialesValidadas: 4, totalReportes: 0 },
      resumen: {
        totalZonas: 1,
        totalRutasAsignadas: 1,
        totalExperiencias: 1,
        totalCredencialesValidadas: 4,
      },
    });
    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/municipios').flush({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne('/api/guias/catalogos').flush({
      especialidades: ['historia'],
      idiomas: ['español'],
      rutasFijasActivas: conRutaFueraDeZona
        ? [
            {
              id: 2,
              nombreRecorrido: 'Ruta Chacao',
              idMunicipio: 19,
              nombreMunicipio: 'Chacao',
              idEstado: 2,
              nombreEstado: 'Miranda',
              duracion: 2.5,
              nivelDificultad: 'baja',
            },
            {
              id: 3,
              nombreRecorrido: 'Ruta Bellas Artes',
              idMunicipio: 12,
              nombreMunicipio: 'Libertador',
              idEstado: 1,
              nombreEstado: 'Distrito Capital',
              duracion: 2.0,
              nivelDificultad: 'baja',
            },
          ]
        : [],
    });
  }

  it('debe mostrar solo rutas disponibles dentro de trabaja y ocultar rutas fuera de zona', () => {
    const fixture = TestBed.createComponent(MiGuiaPageComponent);
    fixture.detectChanges();
    responderCarga(true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('RTN-10037');
    expect(el.textContent).toContain('Casco Histórico');
    expect(el.textContent).toContain('Ruta Bellas Artes');
    expect(el.textContent).not.toContain('Ruta Chacao');
  });

  it('debe enviar PATCH /api/guias/mi-perfil sin rtn ni codigoLicencia', () => {
    const fixture = TestBed.createComponent(MiGuiaPageComponent);
    fixture.detectChanges();
    responderCarga(false);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.formTarifaHoraria.set('22');
    comp.guardarPerfil();

    const req = httpMock.expectOne('/api/guias/mi-perfil');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).not.toHaveProperty('rtn');
    expect(req.request.body).not.toHaveProperty('codigoLicencia');
    expect(req.request.body.tarifaHoraria).toBe(22);
  });
});
