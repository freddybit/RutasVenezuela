import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { CoberturaTerritorialReportePageComponent } from './cobertura-territorial-reporte.page';

describe('CoberturaTerritorialReportePageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;
  const exportarPdfMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(async () => {
    window.sessionStorage.clear();
    exportarPdfMock.mockClear();

    await TestBed.configureTestingModule({
      imports: [CoberturaTerritorialReportePageComponent],
      providers: [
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

  it('debe cargar REP-04 para ente_publico con competencia mia, abrir modal de detalle y exportar PDF', async () => {
    authService.establecerSesion({
      id: 2,
      idPerfil: 62,
      rol: 'ente_publico',
      nombre: 'Ente Territorial',
    });

    const fixture = TestBed.createComponent(CoberturaTerritorialReportePageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [{ id: 1, nombre: 'Distrito Capital', totalMunicipios: 1, totalParroquias: 2, totalHitos: 3 }],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/municipios').flush({
      data: [
        {
          id: 1,
          idEstado: 1,
          nombreEstado: 'Distrito Capital',
          nombre: 'Libertador',
          totalParroquias: 2,
          totalHitos: 3,
          ocurrenciasNombre: 1,
        },
      ],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });

    const reqRep = httpMock.expectOne((r) => r.url === '/api/reportes/cobertura-territorial');
    expect(reqRep.request.params.get('competencia')).toBe('mia');
    reqRep.flush({
      generadoEn: '2026-12-05T15:00:00.000Z',
      filtros: {
        idEstado: null,
        idMunicipio: null,
        estadoOperativo: null,
        soloSinHitos: false,
        competencia: 'mia',
      },
      totales: {
        totalEstados: 1,
        totalMunicipios: 1,
        totalParroquias: 2,
        parroquiasSinHitos: 1,
        municipiosSinHitos: 0,
        porcentajeCoberturaParroquial: 50,
        totalHitos: 3,
        disponibles: 2,
        enRestauracion: 1,
        clausurados: 0,
        cerrados: 0,
      },
      resumenEstados: [
        {
          idEstado: 1,
          estado: 'Distrito Capital',
          totalMunicipios: 1,
          totalParroquias: 2,
          parroquiasSinHitos: 1,
          totalHitos: 3,
          disponibles: 2,
          enRestauracion: 1,
          clausurados: 0,
          cerrados: 0,
          porcentajeCobertura: 50,
        },
      ],
      resumenMunicipios: [
        {
          idEstado: 1,
          estado: 'Distrito Capital',
          idMunicipio: 1,
          municipio: 'Libertador',
          totalParroquias: 2,
          parroquiasSinHitos: 1,
          totalHitos: 3,
          disponibles: 2,
          enRestauracion: 1,
          clausurados: 0,
          cerrados: 0,
          porcentajeCobertura: 50,
        },
      ],
      parroquias: [
        {
          idEstado: 1,
          estado: 'Distrito Capital',
          idMunicipio: 1,
          municipio: 'Libertador',
          idParroquia: 5,
          parroquia: 'San Agustín',
          sinHitos: true,
          totalHitos: 0,
          disponibles: 0,
          enRestauracion: 0,
          clausurados: 0,
          cerrados: 0,
        },
      ],
    });

    fixture.detectChanges();
    fixture.componentInstance.abrirDetalle(fixture.componentInstance.reporte()!.parroquias[0]);
    expect(fixture.componentInstance.parroquiaSeleccionada()?.parroquia).toBe('San Agustín');
    fixture.componentInstance.alPresionarEscape();
    expect(fixture.componentInstance.parroquiaSeleccionada()).toBeNull();

    await fixture.componentInstance.exportarPdf();
    expect(exportarPdfMock).toHaveBeenCalledTimes(1);
    expect(exportarPdfMock.mock.calls[0][0].codigoReporte).toBe('REP-04');
  });
});
