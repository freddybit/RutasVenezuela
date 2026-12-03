import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { CoberturaRutasReportePageComponent } from './cobertura-rutas-reporte.page';

describe('CoberturaRutasReportePageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;
  const exportarPdfMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(async () => {
    window.sessionStorage.clear();
    exportarPdfMock.mockClear();

    await TestBed.configureTestingModule({
      imports: [CoberturaRutasReportePageComponent],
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

  it('debe cargar REP-02 sin consultar visitantes si entra como guía y exportar PDF', async () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 71,
      rol: 'guia',
      nombre: 'Guía Caracas',
    });

    const fixture = TestBed.createComponent(CoberturaRutasReportePageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/rutas/catalogos/filtros').flush({
      estados: [{ id: 24, nombre: 'Distrito Capital' }],
      municipios: [{ id: 12, idEstado: 24, nombre: 'Libertador' }],
      categorias: ['histórico'],
      hitos: [],
      vias: [],
    });

    httpMock.expectOne((r) => r.url === '/api/reportes/cobertura-rutas').flush({
      generadoEn: '2026-12-03T16:00:00.000Z',
      filtros: {
        idEstado: null,
        idMunicipio: null,
        categoria: null,
        dificultad: null,
        tipo: null,
        idVisitante: null,
      },
      visitanteEvaluado: null,
      totales: {
        totalRutas: 1,
        rutasCompletadas: 0,
        promedioCobertura: 0,
        totalRecorridosRealizados: 4,
      },
      rutas: [
        {
          idRuta: 1,
          nombreRecorrido: 'Ruta Bolivariana',
          municipio: 'Libertador',
          estado: 'Distrito Capital',
          esFija: true,
          nivelDificultad: 'baja',
          duracion: 3,
          recorridosRealizados: 4,
          categorias: ['histórico'],
          secuencia: [{ orden: 1, tipo: 'hito', nombre: 'Panteón', sellado: false }],
          totalHitos: 1,
          hitosVisitados: 0,
          porcentajeAvance: 0,
          completado: false,
          fechaCompletado: null,
        },
      ],
    });

    fixture.detectChanges();
    await fixture.componentInstance.exportarPdf();

    expect(exportarPdfMock).toHaveBeenCalledTimes(1);
    expect(exportarPdfMock.mock.calls[0][0].codigoReporte).toBe('REP-02');
  });
});
