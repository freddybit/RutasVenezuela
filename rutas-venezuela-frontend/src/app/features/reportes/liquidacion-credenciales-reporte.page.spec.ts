import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { LiquidacionCredencialesReportePageComponent } from './liquidacion-credenciales-reporte.page';
import { ReporteLiquidacion } from './models/liquidacion-credenciales.model';

const total = { credenciales: 1, beneficiarios: 2, montoBs: '81.00' };
const ejemplo: ReporteLiquidacion = {
  codigoReporte: 'REP-09',
  generadoEn: '2026-12-06T10:00:00Z',
  generador: { idActor: 1, rol: 'guia' },
  filtros: { inicio: null, fin: null, idHito: null, idExperiencia: null },
  kpis: { ...total, servicios: 1 },
  totalPeriodo: total,
  meses: [
    {
      mes: '2026-03',
      subtotal: total,
      servicios: [
        {
          tipo: 'experiencia',
          id: 1,
          nombre: 'Caracas Bolivariana',
          experiencia: {
            titulo: 'Caracas Bolivariana',
            fechaActivacion: '2026-01-15',
            precioTotalBs: '45.00',
            porcentajeDescuento: 10,
          },
          credenciales: [
            {
              codigo: 'CRED-2026-0013',
              fechaProgramada: '2026-03-14',
              horaProgramada: '09:00:00',
              beneficiarios: 2,
              montoBs: '81.00',
            },
          ],
        },
      ],
    },
  ],
};

describe('REP-09 liquidación', () => {
  const endpoint = '/api/reportes/liquidacion-credenciales';
  const exportarReporte = vi.fn().mockResolvedValue(undefined);
  let http: HttpTestingController;
  beforeEach(() => {
    exportarReporte.mockClear();
    TestBed.configureTestingModule({
      imports: [LiquidacionCredencialesReportePageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { sesion: () => ({ id: 1, rol: 'guia', nombre: 'Guía 1' }) },
        },
        { provide: PdfExportService, useValue: { exportarReporte } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('recupera el catálogo tras un error inicial y conserva los filtros de la consulta exportada', async () => {
    const f = TestBed.createComponent(LiquidacionCredencialesReportePageComponent);
    f.detectChanges();
    http.expectOne(endpoint).flush({}, { status: 500, statusText: 'Error' });
    expect(f.componentInstance.catalogoListo()).toBe(false);
    f.componentInstance.cargar();
    http.expectOne(endpoint).flush(ejemplo);
    f.detectChanges();
    expect(f.componentInstance.catalogoListo()).toBe(true);
    expect(f.nativeElement.textContent).toContain('CRED-2026-0013');
    expect(f.nativeElement.textContent).toContain('Bs. 81,00');
    f.componentInstance.seleccionado = f.componentInstance.servicios()[0];
    f.componentInstance.inicio = '2026-12-01';
    await f.componentInstance.exportarPdf();
    const config = exportarReporte.mock.calls[0][0];
    expect(config.filtrosResumen).toEqual([
      { etiqueta: 'Período programado', valor: 'Todas las fechas' },
      { etiqueta: 'Hito o servicio', valor: 'Todos' },
    ]);
    expect(JSON.stringify(config.tablas)).toContain('Descuento 10 %');
    expect(config.tablas.at(-1).filas).toEqual([[1, 2, 'Bs. 81,00']]);
    f.componentInstance.cargar();
    const consulta = http.expectOne(
      (req) =>
        req.url === endpoint &&
        req.params.get('idExperiencia') === '1' &&
        req.params.get('inicio') === '2026-12-01',
    );
    expect(consulta.request.params.has('idHito')).toBe(false);
    expect(f.componentInstance.reporte()).toBeNull();
    f.componentInstance.fin = '2025-12-01';
    f.componentInstance.cargar();
    expect(consulta.cancelled).toBe(true);
    expect(f.componentInstance.error()).toContain('fecha inicial');
  });
});
