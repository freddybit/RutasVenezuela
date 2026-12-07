import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { FRANJAS_VISITA, ImpactoPatrimonial } from './models/impacto-patrimonial.model';
import { ImpactoPatrimonialReportePageComponent } from './impacto-patrimonial-reporte.page';

describe('REP-08 impacto patrimonial', () => {
  const exportarReporte = vi.fn().mockResolvedValue(undefined);
  const endpoint = '/api/reportes/impacto-patrimonial';
  let http: HttpTestingController;

  beforeEach(() => {
    exportarReporte.mockClear();
    TestBed.configureTestingModule({
      imports: [ImpactoPatrimonialReportePageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { sesion: () => ({ id: 1, rol: 'ente_publico', nombre: 'Ana' }) },
        },
        { provide: PdfExportService, useValue: { exportarReporte } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function abrirPagina() {
    const fixture = TestBed.createComponent(ImpactoPatrimonialReportePageComponent);
    fixture.detectChanges();
    for (const url of ['/api/estados', '/api/municipios', '/api/hitos']) {
      http
        .expectOne((req) => req.url === url)
        .flush({ data: [], meta: { page: 1, totalPages: 1 } });
    }
    return fixture;
  }

  it('conserva los máximos empatados en pantalla y PDF y exporta el período consultado', async () => {
    const fixture = abrirPagina();
    const conteo = { porFranja: [0, 2, 2, 0, 0, 0, 0, 0], total: 4 };
    const rep: ImpactoPatrimonial = {
      codigoReporte: 'REP-08',
      generadoEn: '2026-12-06T09:00:00Z',
      generador: { idActor: 1, rol: 'ente_publico' },
      filtros: {
        inicio: null,
        fin: null,
        franja: null,
        idEstado: null,
        idMunicipio: null,
        idHito: null,
      },
      franjas: [...FRANJAS_VISITA],
      kpis: { visitas: 4, municipios: 1, hitos: 1, franjasPico: ['08-10', '10-12'] },
      municipios: [
        {
          idMunicipio: 10,
          municipio: 'Libertador',
          idEstado: 1,
          estado: 'Mérida',
          hitos: [{ idHito: 100, hito: 'Plaza', parroquia: 'Centro', ...conteo }],
          subtotal: conteo,
        },
      ],
      totalGeneral: conteo,
    };
    http.expectOne(endpoint).flush(rep);
    fixture.detectChanges();
    const total = (fixture.nativeElement as HTMLElement).querySelector('tfoot')!;
    expect([...total.querySelectorAll('td.font-bold')].map((td) => td.textContent?.trim())).toEqual(
      ['2', '2', '4'],
    );
    fixture.componentInstance.filtros.inicio = '2026-11-01';
    await fixture.componentInstance.exportarPdf();
    const config = exportarReporte.mock.calls[0][0];
    expect(config.filtrosResumen[0].valor).toBe('Todas las fechas');
    expect(config.tablas[0].filas[0]).toEqual(['Plaza', 'Centro', 0, '2*', '2*', 0, 0, 0, 0, 0, 4]);
    expect(config.subtitulo).toContain('Ana');
  });

  it('envía filtros y cancela la consulta anterior al aplicar un período inválido', () => {
    const fixture = abrirPagina();
    const consultaInicial = http.expectOne(endpoint);
    const pagina = fixture.componentInstance;
    pagina.filtros.franja = '06-08';
    pagina.filtros.idHito = 20;
    pagina.cargar();
    expect(consultaInicial.cancelled).toBe(true);
    const filtrada = http.expectOne(
      (req) =>
        req.url === endpoint &&
        req.params.get('franja') === '06-08' &&
        req.params.get('idHito') === '20',
    );
    pagina.filtros.inicio = '2026-12-02';
    pagina.filtros.fin = '2026-12-01';
    pagina.cargar();
    expect(filtrada.cancelled).toBe(true);
    expect(pagina.error()).toContain('fecha inicial');
  });
});
