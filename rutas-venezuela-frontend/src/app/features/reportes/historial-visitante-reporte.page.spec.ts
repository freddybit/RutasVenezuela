import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { HistorialVisitanteReportePageComponent } from './historial-visitante-reporte.page';

describe('HistorialVisitanteReportePageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;
  const exportarPdfMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(async () => {
    window.sessionStorage.clear();
    exportarPdfMock.mockClear();

    await TestBed.configureTestingModule({
      imports: [HistorialVisitanteReportePageComponent],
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

  it('debe cargar REP-06 para visitante, abrir modal de detalle y exportar PDF', async () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'María Fernanda Rojas',
    });

    const fixture = TestBed.createComponent(HistorialVisitanteReportePageComponent);
    fixture.detectChanges();

    const reqRep = httpMock.expectOne((r) => r.url === '/api/reportes/historial-visitante');
    expect(reqRep.request.params.has('idVisitante')).toBe(false);
    reqRep.flush({
      generadoEn: '2026-12-05T15:00:00.000Z',
      filtros: {
        idVisitante: 1,
        desde: null,
        hasta: null,
        tipoRegistro: 'todos',
      },
      visitante: {
        id: 1,
        cedulaPasaporte: 'V-27561556',
        nombreCompleto: 'María Fernanda Rojas',
        codigoPasaporte: 'RV-P-004127',
        estadoCuenta: 'activo',
      },
      totales: {
        rutasCompletadas: 1,
        rutasEnCurso: 0,
        hitosVisitados: 1,
        credencialesEmitidas: 1,
        credencialesCanjeadas: 1,
        evaluacionesEmitidas: 1,
        incidenciasReportadas: 0,
        montoTotalAbonado: 300,
      },
      meses: [
        {
          claveMes: '2026-10',
          etiquetaMes: 'Octubre 2026',
          rutasCompletadas: 1,
          hitosVisitados: 1,
          montoAbonado: 300,
          registros: [
            {
              idRegistro: 'paso-101',
              fecha: '2026-10-18',
              tipo: 'hito',
              nombreDestino: 'Panteón Nacional',
              ubicacion: 'Altagracia, Libertador (Distrito Capital)',
              rutaCompletada: null,
              evaluacionEmitida: true,
              codigoResenia: 'RES-00012',
              calificacion: 5,
              codigoCredencial: 'RV-4HT10',
              estadoPase: 'canjeado',
              cantidadBeneficiarios: 2,
              montoAbonado: 300,
            },
          ],
        },
      ],
      credenciales: [],
      resenas: [],
      incidenciasReportadas: [],
    });

    fixture.detectChanges();
    const reg = fixture.componentInstance.reporte()!.meses[0].registros[0];
    fixture.componentInstance.abrirDetalle(reg);
    expect(fixture.componentInstance.registroSeleccionado()?.nombreDestino).toBe('Panteón Nacional');
    fixture.componentInstance.alPresionarEscape();
    expect(fixture.componentInstance.registroSeleccionado()).toBeNull();

    await fixture.componentInstance.exportarPdf();
    expect(exportarPdfMock).toHaveBeenCalledTimes(1);
    expect(exportarPdfMock.mock.calls[0][0].codigoReporte).toBe('REP-06');
  });

  it('debe validar rango desde > hasta sin disparar llamada HTTP', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'María Fernanda Rojas',
    });

    const fixture = TestBed.createComponent(HistorialVisitanteReportePageComponent);
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url === '/api/reportes/historial-visitante').flush({
      generadoEn: '2026-12-05T15:00:00.000Z',
      filtros: { idVisitante: 1, desde: null, hasta: null, tipoRegistro: 'todos' },
      visitante: {
        id: 1,
        cedulaPasaporte: 'V-27561556',
        nombreCompleto: 'María Fernanda Rojas',
        codigoPasaporte: 'RV-P-004127',
        estadoCuenta: 'activo',
      },
      totales: {
        rutasCompletadas: 0,
        rutasEnCurso: 0,
        hitosVisitados: 0,
        credencialesEmitidas: 0,
        credencialesCanjeadas: 0,
        evaluacionesEmitidas: 0,
        incidenciasReportadas: 0,
        montoTotalAbonado: 0,
      },
      meses: [],
      credenciales: [],
      resenas: [],
      incidenciasReportadas: [],
    });

    fixture.componentInstance.desde.set('2026-11-01');
    fixture.componentInstance.hasta.set('2026-10-01');
    fixture.componentInstance.cargarReporte();
    expect(fixture.componentInstance.error()).toContain('fecha inicial');
  });
});
