import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { CronogramasPageComponent } from './cronogramas.page';

function crearRespuestaCronogramas(overrides: Record<string, unknown> = {}) {
  return {
    hito: {
      id: 2,
      nombre: 'Panteón Nacional',
      estadoOperativo: 'disponible',
      libreAcceso: false,
      admiteActividades: true,
      categorias: ['monumento', 'histórico'],
      parroquia: { id: 15, nombre: 'Altagracia' },
      municipio: { id: 12, nombre: 'Libertador' },
      estado: { id: 10, nombre: 'Distrito Capital' },
      enMiCompetencia: true,
      ...(overrides['hito'] as object | undefined),
    },
    data: overrides['data'] ?? [
      {
        id: 3,
        idHito: 2,
        nombre: 'Jornadas de Memoria Histórica',
        fechaInicio: '2026-10-01',
        fechaFin: '2026-12-15',
        estado: 'Activo',
        conteoActividades: {
          total: 2,
          activas: 1,
          canceladas: 0,
          finalizadas: 1,
        },
      },
    ],
    meta: { page: 1, limit: 10, total: 1, totalPages: 1, sortBy: 'fechaInicio', order: 'ASC' },
  };
}

function crearRespuestaActividades() {
  return {
    hito: crearRespuestaCronogramas().hito,
    filtros: {
      idCronograma: 3,
      q: null,
      desde: null,
      hasta: null,
      tipo: null,
      estado: null,
    },
    data: [
      {
        id: 6,
        idCronograma: 3,
        nombre: 'Recital de poesía',
        fecha: '2026-10-15',
        tipo: 'recital',
        horaInicio: '17:00',
        horaFin: '19:00',
        cupoMaximo: 60,
        costoEntrada: 0,
        estado: 'Activa',
        cronograma: {
          id: 3,
          nombre: 'Jornadas de Memoria Histórica',
          fechaInicio: '2026-10-01',
          fechaFin: '2026-12-15',
          estado: 'Activo',
        },
      },
    ],
    meta: { page: 1, limit: 20, total: 1, totalPages: 1, sortBy: 'fecha', order: 'ASC' },
  };
}

describe('CronogramasPageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [CronogramasPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ idHito: '2' })),
            snapshot: {
              queryParamMap: convertToParamMap({}),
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

  it('debe mostrar botones de escritura para administrador y seleccionar el primer cronograma', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Freddy Fernández',
    });

    const fixture = TestBed.createComponent(CronogramasPageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/actividades/tipos?idHito=2').flush({
      data: [{ tipo: 'recital', totalActividades: 1 }],
    });
    httpMock
      .expectOne((r) => r.url === '/api/hitos/2/cronogramas')
      .flush(crearRespuestaCronogramas());

    const reqsAct = httpMock.match((r) => r.url === '/api/hitos/2/actividades');
    expect(reqsAct.length).toBe(2);
    for (const req of reqsAct) {
      expect(req.request.params.get('idCronograma')).toBe('3');
      req.flush(crearRespuestaActividades());
    }
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Panteón Nacional');
    expect(el.textContent).toContain('Nuevo cronograma');
    expect(el.textContent).toContain('Jornadas de Memoria Histórica');
    expect(el.textContent).toContain('Recital de poesía');
    expect(el.textContent).toContain('Finalizar vencidos');
  });

  it('debe ocultar controles de escritura para visitante y seleccionar "Todas las actividades" por defecto', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixture = TestBed.createComponent(CronogramasPageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/actividades/tipos?idHito=2').flush({ data: [] });
    httpMock
      .expectOne((r) => r.url === '/api/hitos/2/cronogramas')
      .flush(crearRespuestaCronogramas());

    const reqsAct = httpMock.match((r) => r.url === '/api/hitos/2/actividades');
    expect(reqsAct.length).toBe(2);
    for (const req of reqsAct) {
      expect(req.request.params.has('idCronograma')).toBe(false);
      req.flush(crearRespuestaActividades());
    }
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Todas las actividades');
    expect(el.textContent).not.toContain('Nuevo cronograma');
    expect(el.textContent).not.toContain('Finalizar vencidos');
  });

  it('debe mostrar aviso de solo lectura cuando ente_publico consulta hito fuera de competencia (D-26)', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 61,
      rol: 'ente_publico',
      nombre: 'Ana Lozada',
    });

    const fixture = TestBed.createComponent(CronogramasPageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/actividades/tipos?idHito=2').flush({ data: [] });
    httpMock
      .expectOne((r) => r.url === '/api/hitos/2/cronogramas')
      .flush(crearRespuestaCronogramas({ hito: { enMiCompetencia: false } }));

    for (const req of httpMock.match((r) => r.url === '/api/hitos/2/actividades')) {
      req.flush(crearRespuestaActividades());
    }
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('fuera de tu competencia territorial');
    expect(el.textContent).not.toContain('Nuevo cronograma');
  });

  it('debe mostrar aviso RR-12 y deshabilitar Nuevo cronograma si hito no admite actividades', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Freddy Fernández',
    });

    const fixture = TestBed.createComponent(CronogramasPageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/actividades/tipos?idHito=2').flush({ data: [] });
    httpMock
      .expectOne((r) => r.url === '/api/hitos/2/cronogramas')
      .flush(
        crearRespuestaCronogramas({
          hito: {
            estadoOperativo: 'clausurado temporalmente',
            admiteActividades: false,
          },
        }),
      );

    for (const req of httpMock.match((r) => r.url === '/api/hitos/2/actividades')) {
      req.flush(crearRespuestaActividades());
    }
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('regla RR-12');
    const botonNuevo = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nuevo cronograma'),
    );
    expect(botonNuevo?.disabled).toBe(true);
  });
});
