import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { ExperienciasPageComponent, ModoVistaExperiencias } from './experiencias.page';
import { ExperienciaResumen } from './models/experiencia.model';

describe('ExperienciasPageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;
  let modoVistaMock: { modoVista?: ModoVistaExperiencias };

  beforeEach(async () => {
    window.sessionStorage.clear();
    modoVistaMock = { modoVista: 'gestion' };

    await TestBed.configureTestingModule({
      imports: [ExperienciasPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            get snapshot() {
              return { data: modoVistaMock };
            },
          },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function crearExperienciaMock(overrides: Partial<ExperienciaResumen> = {}): ExperienciaResumen {
    return {
      id: 1,
      titulo: 'Caracas Bolivariana con almuerzo criollo',
      descripcion: 'Experiencia promocional con guía y almuerzo.',
      fechaActivacion: '2026-01-15T00:00:00.000Z',
      fechaVencimiento: '2026-12-31T23:59:00.000Z',
      estadoVigencia: 'vigente',
      precioTotal: 45,
      cupoMaximoPorGrupo: 15,
      porcentajeDescuento: 10,
      codigoPromocional: 'BOLIVAR10',
      idRutaTuristica: 1,
      nombreRecorrido: 'Ruta Bolivariana del Centro Histórico',
      idMunicipio: 12,
      nombreMunicipio: 'Libertador',
      nombreEstado: 'Distrito Capital',
      idGuia: 1,
      guiaRtn: 'RTN-10037',
      guiaAcreditacion: 'Guía nacional INATUR',
      idComercio: 1,
      comercioRazonSocial: 'Restaurant El Techo de la Plaza C.A.',
      totalHitos: 2,
      totalCredenciales: 1,
      hitosResumen: [
        { id: 1, nombre: 'Plaza Bolívar' },
        { id: 2, nombre: 'Casa Natal' },
      ],
      ...overrides,
    };
  }

  function responderCatalogos(): void {
    httpMock.expectOne((r) => r.url === '/api/experiencias/catalogos').flush({
      rutas: [
        {
          id: 1,
          nombreRecorrido: 'Ruta Bolivariana del Centro Histórico',
          idMunicipio: 12,
          nombreMunicipio: 'Libertador',
          idEstado: 1,
          nombreEstado: 'Distrito Capital',
          duracion: 3,
          nivelDificultad: 'baja',
          guiasIds: [1],
          hitos: [
            {
              id: 1,
              nombre: 'Plaza Bolívar',
              orden: 1,
              estadoOperativo: 'disponible',
              parroquia: 'Catedral',
            },
            {
              id: 2,
              nombre: 'Casa Natal',
              orden: 2,
              estadoOperativo: 'disponible',
              parroquia: 'Catedral',
            },
          ],
        },
      ],
      guias: [
        {
          id: 1,
          rtn: 'RTN-10037',
          codigoLicencia: 'LIC-GT-2017-001',
          acreditacion: 'Guía nacional INATUR',
          municipiosIds: [12],
          rutasIds: [1],
        },
      ],
      comercios: [
        {
          id: 1,
          rif: 'J-40101371-1',
          razonSocial: 'Restaurant El Techo de la Plaza C.A.',
          categoriaComercial: 'restaurante',
        },
      ],
      hitos: [
        {
          id: 1,
          nombre: 'Plaza Bolívar',
          parroquia: 'Catedral',
          municipio: 'Libertador',
          estado: 'Distrito Capital',
          estadoOperativo: 'disponible',
        },
      ],
    });

    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [{ id: 1, nombre: 'Distrito Capital', totalMunicipios: 1, totalParroquias: 22, totalHitos: 8 }],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });
  }

  function responderCargaInicial(
    endpointEsperado: '/api/experiencias' | '/api/experiencias/vigentes' = '/api/experiencias',
    experiencias = [crearExperienciaMock()],
  ) {
    responderCatalogos();
    const req = httpMock.expectOne((r) => r.url === endpointEsperado);
    req.flush({
      data: experiencias,
      meta: {
        page: 1,
        limit: 10,
        total: experiencias.length,
        totalPages: 1,
        sortBy: endpointEsperado.endsWith('/vigentes') ? 'fechaVencimiento' : 'fechaActivacion',
        order: endpointEsperado.endsWith('/vigentes') ? 'ASC' : 'DESC',
      },
    });
    return req;
  }

  it('en modo promociones debe iniciar en /api/experiencias/vigentes en solo lectura con pestañas visibles incluso para admin', () => {
    modoVistaMock.modoVista = 'promociones';
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Admin',
    });

    const fixture = TestBed.createComponent(ExperienciasPageComponent);
    fixture.detectChanges();
    responderCargaInicial('/api/experiencias/vigentes');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Promociones vigentes');
    expect(el.textContent).not.toContain('Nueva experiencia');
    expect(el.querySelector('[role="tablist"]')).not.toBeNull();
    expect(el.querySelector('button[aria-label^="Editar "]')).toBeNull();

    const comp = fixture.componentInstance;
    comp.cambiarTabVigencia('todas');
    const reqTodas = httpMock.expectOne((r) => r.url === '/api/experiencias');
    expect(reqTodas.request.params.get('soloMias')).toBeNull();
    expect(reqTodas.request.params.get('competencia')).toBeNull();
    reqTodas.flush({
      data: [crearExperienciaMock()],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1, sortBy: 'fechaActivacion', order: 'DESC' },
    });
  });

  it('en modo gestion para guia/comercio debe forzar soloMias=true y permitir crear y gestionar', () => {
    modoVistaMock.modoVista = 'gestion';
    authService.establecerSesion({
      id: 1,
      idPerfil: 21,
      rol: 'guia',
      nombre: 'Guía 1',
    });

    const fixture = TestBed.createComponent(ExperienciasPageComponent);
    fixture.detectChanges();
    const req = responderCargaInicial('/api/experiencias', [
      crearExperienciaMock({ id: 1, titulo: 'Exp Propia', idGuia: 1 }),
    ]);
    expect(req.request.params.get('soloMias')).toBe('true');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Mis experiencias');
    expect(el.textContent).toContain('Nueva experiencia');
    expect(el.querySelector('button[aria-label="Editar Exp Propia"]')).not.toBeNull();
  });

  it('en modo gestion para ente_publico debe forzar competencia=mia en solo lectura', () => {
    modoVistaMock.modoVista = 'gestion';
    authService.establecerSesion({
      id: 1,
      idPerfil: 61,
      rol: 'ente_publico',
      nombre: 'Ente Libertador',
    });

    const fixture = TestBed.createComponent(ExperienciasPageComponent);
    fixture.detectChanges();
    const req = responderCargaInicial('/api/experiencias');
    expect(req.request.params.get('competencia')).toBe('mia');
    expect(req.request.params.get('soloMias')).toBeNull();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Experiencias en mi competencia');
    expect(el.textContent).not.toContain('Nueva experiencia');
    expect(el.querySelector('button[aria-label^="Editar "]')).toBeNull();
  });

  it('en modo gestion para administrador debe mostrar todas, filtrar sirve/conforma y mostrar 409 al eliminar', () => {
    modoVistaMock.modoVista = 'gestion';
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Admin',
    });

    const fixture = TestBed.createComponent(ExperienciasPageComponent);
    fixture.detectChanges();
    const req = responderCargaInicial('/api/experiencias');
    expect(req.request.params.get('soloMias')).toBeNull();
    expect(req.request.params.get('competencia')).toBeNull();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Gestión de experiencias');
    expect(el.querySelectorAll('thead th').length).toBe(5);

    const comp = fixture.componentInstance;
    comp.abrirModalNuevo();
    comp.alCambiarRutaFormulario('1');
    expect(comp.guiasDisponiblesFormulario().map((g) => g.id)).toEqual([1]);
    expect(comp.hitosDisponiblesFormulario().map((h) => h.id)).toEqual([1, 2]);

    comp.abrirModalEliminar(crearExperienciaMock());
    comp.confirmarEliminar();

    const reqDel = httpMock.expectOne(
      (r) => r.url === '/api/experiencias/1' && r.method === 'DELETE',
    );
    reqDel.flush(
      {
        statusCode: 409,
        message: 'No se puede eliminar la experiencia porque tiene 1 credencial digital asociada.',
      },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(comp.errorEliminar()).toContain('credencial digital');
    expect(el.textContent).toContain('Finalizar vigencia en su lugar');
  });
});
