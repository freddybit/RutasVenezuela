import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { ExpedienteReportePageComponent } from './expediente-reporte.page';

describe('ExpedienteReportePageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;
  const exportarPdfMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(async () => {
    window.sessionStorage.clear();
    exportarPdfMock.mockClear();

    await TestBed.configureTestingModule({
      imports: [ExpedienteReportePageComponent],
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

  it('debe cargar REP-01 para visitante y exportar el PDF institucional', async () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixture = TestBed.createComponent(ExpedienteReportePageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/reportes/expediente-visitante').flush({
      generadoEn: '2026-12-03T16:00:00.000Z',
      filtros: { idVisitante: 1, desde: null, hasta: null, soloValidos: true },
      expediente: {
        id: 1,
        cedulaPasaporte: 'V-18456723',
        nombres: 'Carlos',
        apellidos: 'Pérez',
        paisOrigen: 'Venezuela',
        idiomaNativo: 'Español',
        telefonoEmergencia: '+58-414-0000001',
        grupoSanguineo: 'O+',
        especificacionesAccesibilidad: 'Rampa',
        estadoCuenta: 'activo',
      },
      pasaporte: {
        codigoPasaporte: 'PAS-2026-0001',
        fechaApertura: '2026-01-05T00:00:00.000Z',
        estadoPasaporte: 'activo',
        rangoActual: 'Explorador',
        totalSellosValidos: 5,
        totalMedallasObtenidas: 2,
        totalRutasCompletadas: 1,
        totalEstadosVisitados: 2,
      },
      medallasObtenidas: [],
      sellos3D: [],
    });

    fixture.detectChanges();
    await fixture.componentInstance.exportarPdf();

    expect(exportarPdfMock).toHaveBeenCalledTimes(1);
    expect(exportarPdfMock.mock.calls[0][0].codigoReporte).toBe('REP-01');
  });
});
