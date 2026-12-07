import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { CoberturaRaReportePageComponent } from './cobertura-ra-reporte.page';

describe('CoberturaRaReportePageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;
  const exportarPdfMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(async () => {
    window.sessionStorage.clear();
    exportarPdfMock.mockClear();

    await TestBed.configureTestingModule({
      imports: [CoberturaRaReportePageComponent],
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

  it('debe cargar REP-05 para administrador, mostrar detalle de anclajes y exportar PDF', async () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Freddy Fernández',
    });

    const fixture = TestBed.createComponent(CoberturaRaReportePageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/rutas/catalogos/filtros').flush({
      estados: [{ id: 1, nombre: 'Distrito Capital' }],
      municipios: [{ id: 1, idEstado: 1, nombre: 'Libertador' }],
      categorias: ['arquitectura'],
      hitos: [],
      vias: [],
    });

    const reqRep = httpMock.expectOne((r) => r.url === '/api/reportes/cobertura-ra');
    expect(reqRep.request.params.get('competencia')).toBe('todas');
    reqRep.flush({
      generadoEn: '2026-12-05T15:00:00.000Z',
      filtros: {
        idEstado: null,
        idMunicipio: null,
        categoria: null,
        estadoOperativo: null,
        soloSinAnclajes: false,
        competencia: 'todas',
      },
      totales: {
        totalHitos: 1,
        hitosConRa: 1,
        hitosSinRa: 0,
        hitosDisponiblesSinRa: 0,
        totalPuntosAnclaje: 1,
        porcentajeCoberturaRa: 100,
      },
      resumenMunicipios: [
        {
          idEstado: 1,
          estado: 'Distrito Capital',
          idMunicipio: 1,
          municipio: 'Libertador',
          totalHitos: 1,
          hitosConRa: 1,
          hitosSinRa: 0,
          totalPuntosAnclaje: 1,
          porcentajeCoberturaRa: 100,
        },
      ],
      hitos: [
        {
          idHito: 15,
          nombreHito: 'Teatro Teresa Carreño',
          idEstado: 1,
          estado: 'Distrito Capital',
          idMunicipio: 1,
          municipio: 'Libertador',
          parroquia: 'San Agustín',
          categorias: ['arquitectura'],
          estadoOperativo: 'disponible',
          tieneRa: true,
          cantidadPuntosAnclaje: 1,
          codigosRecursos3d: ['ttc.glb'],
          puntosAnclaje: [
            {
              idPunto: 4,
              recursoTridimensional: 'ttc.glb',
              latitud: 10.50071,
              longitud: -66.89759,
              altitudRespectoSuelo: 1.5,
              azimut: 45,
              inclinacion: 0,
              rotacion: 90,
              radioEfectivo: 15,
              escalaVisualizacion: 1,
            },
          ],
        },
      ],
    });

    fixture.detectChanges();
    fixture.componentInstance.abrirDetalle(fixture.componentInstance.reporte()!.hitos[0]);
    expect(fixture.componentInstance.hitoSeleccionado()?.nombreHito).toBe('Teatro Teresa Carreño');
    fixture.componentInstance.cerrarDetalle();
    expect(fixture.componentInstance.hitoSeleccionado()).toBeNull();

    await fixture.componentInstance.exportarPdf();
    expect(exportarPdfMock).toHaveBeenCalledTimes(1);
    expect(exportarPdfMock.mock.calls[0][0].codigoReporte).toBe('REP-05');
  });
});
