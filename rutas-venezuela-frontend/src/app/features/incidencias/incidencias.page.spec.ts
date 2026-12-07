import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { IncidenciasPageComponent } from './incidencias.page';
import { IncidenciaDetalle, IncidenciaResumen } from './models/incidencia.model';

describe('IncidenciasPageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();

    await TestBed.configureTestingModule({
      imports: [IncidenciasPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function crearResumenMock(overrides: Partial<IncidenciaResumen> = {}): IncidenciaResumen {
    return {
      id: 1,
      numeroReporte: 1,
      fechaDeteccion: '2026-12-04 09:30:00',
      horaDeteccion: '09:30',
      fechaResolucion: null,
      fechaProrroga: null,
      estadoOperativo: 'preliminar',
      nivelSeveridad: 'medio',
      tipoAfectado: 'hito',
      idHito: 4,
      nombreHito: 'Basílica Menor',
      idInfraestructuraFisica: null,
      codigoVia: null,
      tipoVia: null,
      estaVencido: false,
      esAutor: true,
      enMiCompetencia: false,
      ...overrides,
    };
  }

  function crearDetalleMock(overrides: Partial<IncidenciaDetalle> = {}): IncidenciaDetalle {
    return {
      ...crearResumenMock(overrides),
      narrativaEvento: 'Desprendimiento menor en escalinata norte.',
      justificacionProrroga: null,
      estadoVia: null,
      condicionTerreno: null,
      parroquiaHito: 'El Sagrario',
      municipioHito: 'Libertador',
      estadoHito: 'Mérida',
      generador: {
        idPerfil: 12,
        rol: 'visitante',
        nombre: 'Ana Pérez',
      },
      enteVerifica: null,
      enteCierra: null,
      ...overrides,
    };
  }

  function responderCatalogos(): void {
    httpMock.expectOne((r) => r.url === '/api/incidencias/catalogos').flush({
      hitos: [
        {
          id: 4,
          nombreHito: 'Basílica Menor',
          estadoOperativo: 'disponible',
          parroquia: 'El Sagrario',
          municipio: 'Libertador',
          estado: 'Mérida',
        },
      ],
      vias: [
        {
          id: 9,
          codigoVia: 'VIA-009',
          tipoVia: 'sendero',
          estadoVia: 'abierta',
          condicionTerreno: 'Empedrado',
        },
      ],
    });
  }

  function responderListado(items: IncidenciaResumen[] = [crearResumenMock()]): void {
    httpMock
      .expectOne((r) => r.url === '/api/incidencias')
      .flush({
        data: items,
        meta: {
          page: 1,
          limit: 10,
          total: items.length,
          totalPages: items.length > 0 ? 1 : 0,
          sortBy: 'fechaDeteccion',
          order: 'DESC',
        },
      });
  }

  it('muestra tabla de 5 columnas y botón Reportar incidencia para visitante', () => {
    authService.establecerSesion({
      id: 7,
      idPerfil: 12,
      rol: 'visitante',
      nombre: 'Ana Pérez',
    });

    const fixture = TestBed.createComponent(IncidenciasPageComponent);
    fixture.detectChanges();

    responderCatalogos();
    responderListado();
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.columnas.map((c) => c.header)).toEqual([
      'N.º',
      'Afectado',
      'Severidad',
      'Estado',
      'Acciones',
    ]);
    expect(comp.puedeCrear()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Reportar incidencia');
    expect(fixture.nativeElement.textContent).toContain('Basílica Menor');
  });

  it('oculta Reportar incidencia para comercio y muestra estado Vencido si corresponde', () => {
    authService.establecerSesion({
      id: 2,
      idPerfil: 41,
      rol: 'comercio',
      nombre: 'Posada Los Andes',
    });

    const fixture = TestBed.createComponent(IncidenciasPageComponent);
    fixture.detectChanges();

    responderCatalogos();
    responderListado([
      crearResumenMock({
        id: 8,
        numeroReporte: 8,
        estadoOperativo: 'activo',
        estaVencido: true,
        esAutor: false,
      }),
    ]);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.puedeCrear()).toBe(false);
    expect(fixture.nativeElement.textContent).not.toContain('Reportar incidencia');
    expect(fixture.nativeElement.textContent).toContain('Activo · Vencido');
  });

  it('filtra por pestaña de estado y abre modal Ver detalle cargando la narrativa', () => {
    authService.establecerSesion({
      id: 3,
      idPerfil: 62,
      rol: 'ente_publico',
      nombre: 'IMATUR Mérida',
    });

    const fixture = TestBed.createComponent(IncidenciasPageComponent);
    fixture.detectChanges();

    responderCatalogos();
    responderListado([
      crearResumenMock({ id: 5, numeroReporte: 5, enMiCompetencia: true, esAutor: false }),
    ]);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.cambiarTabEstado('preliminar');

    const reqTab = httpMock.expectOne(
      (r) =>
        r.url === '/api/incidencias' && r.params.get('estadoOperativo') === 'preliminar',
    );
    reqTab.flush({
      data: [crearResumenMock({ id: 5, numeroReporte: 5, enMiCompetencia: true })],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1, sortBy: 'fechaDeteccion', order: 'DESC' },
    });

    comp.abrirDetalle(comp.incidencias()[0]);
    httpMock
      .expectOne((r) => r.url === '/api/incidencias/5')
      .flush(crearDetalleMock({ id: 5, numeroReporte: 5, enMiCompetencia: true }));
    fixture.detectChanges();

    expect(comp.modalDetalleAbierto()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Desprendimiento menor en escalinata norte.');
    expect(fixture.nativeElement.textContent).toContain('Verificar y activar');
  });

  it('permite crear reporte como visitante y verificarlo luego como ente público', () => {
    authService.establecerSesion({
      id: 7,
      idPerfil: 12,
      rol: 'visitante',
      nombre: 'Ana Pérez',
    });

    const fixture = TestBed.createComponent(IncidenciasPageComponent);
    fixture.detectChanges();
    responderCatalogos();
    responderListado([]);

    const comp = fixture.componentInstance;
    comp.abrirModalCrear();
    comp.formTipoAfectado.set('via');
    comp.formViaId.set(9);
    comp.formSeveridad.set('crítico');
    comp.formNarrativa.set('Derrumbe bloqueando por completo el sendero turístico.');
    comp.guardarNuevaIncidencia();

    const postReq = httpMock.expectOne((r) => r.method === 'POST' && r.url === '/api/incidencias');
    expect(postReq.request.body.idInfraestructuraFisica).toBe(9);
    expect(postReq.request.body.idHito).toBeUndefined();
    postReq.flush(
      crearDetalleMock({
        id: 22,
        numeroReporte: 22,
        tipoAfectado: 'via',
        idHito: null,
        nombreHito: null,
        idInfraestructuraFisica: 9,
        codigoVia: 'VIA-009',
        tipoVia: 'sendero',
      }),
    );

    responderListado([
      crearResumenMock({
        id: 22,
        numeroReporte: 22,
        tipoAfectado: 'via',
        idHito: null,
        nombreHito: null,
        idInfraestructuraFisica: 9,
        codigoVia: 'VIA-009',
        tipoVia: 'sendero',
      }),
    ]);

    expect(comp.modalCrearAbierto()).toBe(false);
    expect(comp.toastExito()).toContain('#0022');
  });
});
