import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { ReporteMonitoreo } from './models/monitoreo-infraestructura.model';
import { MonitoreoInfraestructuraReportePageComponent } from './monitoreo-infraestructura-reporte.page';

describe('Monitoreo de infraestructura REP-07', () => {
  const endpoint = '/api/reportes/monitoreo-infraestructura';
  const exportarReporte = vi.fn().mockResolvedValue(undefined);
  let http: HttpTestingController;

  beforeEach(() => {
    exportarReporte.mockClear();
    TestBed.configureTestingModule({
      imports: [MonitoreoInfraestructuraReportePageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PdfExportService, useValue: { exportarReporte } },
        {
          provide: AuthService,
          useValue: { sesion: () => ({ id: 1, rol: 'administrador', nombre: 'Diego' }) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('exporta el detalle, KPIs y recurrencia visibles con los filtros aplicados', async () => {
    const fixture = TestBed.createComponent(MonitoreoInfraestructuraReportePageComponent);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === '/api/municipios')
      .flush({ data: [], meta: { page: 1, totalPages: 1 } });
    const reporte: ReporteMonitoreo = {
      codigoReporte: 'REP-07',
      generadoEn: '2026-12-05T14:00:00.000Z',
      generador: { idActor: 1, rol: 'administrador' },
      filtros: { inicio: null, fin: null, idMunicipio: null, estado: null, severidad: null },
      kpis: { totalReportes: 1, critica: 1, media: 0, baja: 0 },
      grupos: [
        {
          severidad: 'critica',
          elementos: [
            {
              id: 5,
              tipo: 'via',
              elemento: 'V-05 · Sendero',
              reportes: [
                {
                  numeroReporte: 4,
                  estado: 'activo',
                  fechaDeteccion: '2026-10-10',
                  fechaEstimadaResolucion: '2026-11-10',
                  diasActivo: 56,
                  fechaProrroga: '2026-12-20',
                },
              ],
            },
          ],
        },
      ],
      recurrencia: [
        { id: 5, tipo: 'via', elemento: 'V-05 · Sendero', total: 1, critica: 1, media: 0, baja: 0 },
      ],
    };
    http.expectOne(endpoint).flush(reporte);
    fixture.detectChanges();
    const pagina = fixture.componentInstance;
    pagina.filtros.inicio = '2027-01-01';
    expect(fixture.nativeElement.textContent).toContain('20/12/2026');
    await pagina.exportarPdf();
    expect(exportarReporte).toHaveBeenCalledWith(
      expect.objectContaining({
        subtitulo: 'Generado por Diego',
        generadoEn: reporte.generadoEn,
        orientacion: 'landscape',
        filtrosResumen: expect.arrayContaining([
          { etiqueta: 'Período de detección', valor: 'Todas las fechas' },
        ]),
        kpis: expect.arrayContaining([{ etiqueta: 'Reportes abiertos', valor: '1' }]),
        tablas: [
          expect.objectContaining({
            filas: [
              [4, 'V-05 · Sendero', 'Vía', 'Activo', '10/10/2026', '10/11/2026', 56, '20/12/2026'],
            ],
          }),
          expect.objectContaining({ filas: [['V-05 · Sendero', 'Vía', 1, 0, 0, 1]] }),
        ],
      }),
    );
  });

  it('cancela la consulta anterior y evita descargar un resultado obsoleto al invertir el rango', async () => {
    const fixture = TestBed.createComponent(MonitoreoInfraestructuraReportePageComponent);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === '/api/municipios')
      .flush({ data: [], meta: { page: 1, totalPages: 1 } });
    const anterior = http.expectOne(endpoint);
    const pagina = fixture.componentInstance;
    pagina.filtros.inicio = '2026-11-12';
    pagina.filtros.fin = '2026-10-01';
    pagina.cargar();
    expect(anterior.cancelled).toBe(true);
    expect(pagina.error()).toContain('fecha de inicio');
    await pagina.exportarPdf();
    expect(exportarReporte).not.toHaveBeenCalled();
    http.expectNone((r) => r.url === endpoint);
  });
});
