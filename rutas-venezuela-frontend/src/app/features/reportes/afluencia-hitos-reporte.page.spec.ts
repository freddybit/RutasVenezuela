import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { AfluenciaHitosReportePageComponent } from './afluencia-hitos-reporte.page';

describe('AfluenciaHitosReportePageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;
  const exportarPdfMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(async () => {
    window.sessionStorage.clear();
    exportarPdfMock.mockClear();

    await TestBed.configureTestingModule({
      imports: [AfluenciaHitosReportePageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PdfExportService, useValue: { exportarReporte: exportarPdfMock } },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe cargar REP-03 para ente_publico con competencia mia y exportar PDF', async () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 61,
      rol: 'ente_publico',
      nombre: 'Ana Lozada',
    });

    const fixture = TestBed.createComponent(AfluenciaHitosReportePageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/rutas/catalogos/filtros').flush({
      estados: [{ id: 24, nombre: 'Distrito Capital' }],
      municipios: [{ id: 12, idEstado: 24, nombre: 'Libertador' }],
      categorias: ['histórico'],
      hitos: [],
      vias: [],
    });

    const reqRep = httpMock.expectOne((r) => r.url === '/api/reportes/afluencia-hitos');
    expect(reqRep.request.params.get('competencia')).toBe('mia');
    reqRep.flush({
      generadoEn: '2026-12-03T16:00:00.000Z',
      filtros: {
        idEstado: null,
        idMunicipio: null,
        categoria: null,
        estadoOperativo: null,
        soloMismaCoordenada: false,
        competencia: 'mia',
      },
      totales: {
        totalHitos: 1,
        disponibles: 1,
        enRestauracion: 0,
        clausurados: 0,
        cerrados: 0,
        hitosConCoubicacion: 0,
        totalSellosPresenciales: 8,
      },
      hitos: [
        {
          idHito: 1,
          nombreHito: 'Panteón Nacional',
          parroquia: 'Altagracia',
          municipio: 'Libertador',
          estado: 'Distrito Capital',
          categorias: ['histórico'],
          estadoOperativo: 'disponible',
          libreAcceso: true,
          latitud: 10.5117,
          longitud: -66.9122,
          elevacionSobreNivelMar: 920,
          alturaDentroEstructura: 0,
          hitosMismaCoordenadaHorizontal: [],
          totalSellosPresenciales: 8,
        },
      ],
    });

    fixture.detectChanges();
    await fixture.componentInstance.exportarPdf();

    expect(exportarPdfMock).toHaveBeenCalledTimes(1);
    expect(exportarPdfMock.mock.calls[0][0].codigoReporte).toBe('REP-03');
  });
});
