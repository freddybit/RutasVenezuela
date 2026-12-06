import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { InicioPageComponent } from './inicio.page';

describe('InicioPageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [InicioPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe cargar recomendaciones reales de hitos, rutas y pasaporte para visitante', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixture = TestBed.createComponent(InicioPageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/hitos').flush({
      data: [
        {
          id: 1,
          nombre: 'Panteón Nacional',
          descripcion: null,
          estadoOperativo: 'disponible',
          libreAcceso: true,
          admiteActividades: true,
          categorias: ['histórico'],
          parroquia: { id: 1, nombre: 'Altagracia' },
          municipio: { id: 1, nombre: 'Libertador' },
          estado: { id: 1, nombre: 'Distrito Capital' },
          ubicacion: {
            id: 1,
            latitud: 10.51,
            longitud: -66.91,
            elevacionSobreNivelMar: 920,
            alturaDentroEstructura: 0,
          },
          enMiCompetencia: false,
        },
      ],
      meta: { page: 1, limit: 3, total: 12, totalPages: 4, sortBy: 'nombre', order: 'ASC' },
    });

    httpMock.expectOne((r) => r.url === '/api/rutas').flush({
      data: [
        {
          id: 2,
          idMunicipio: 1,
          municipio: 'Libertador',
          idEstado: 1,
          estado: 'Distrito Capital',
          nombreRecorrido: 'Casco Histórico de Caracas',
          duracion: 90,
          nivelDificultad: 'baja',
          recorridosRealizados: 4,
          preferenciaTransporte: 'a pie',
          horaInicio: '09:00',
          estadoRuta: 'activa',
          esFija: true,
          idVisitanteCreador: null,
          creadorNombre: null,
          categorias: ['histórico'],
          totalHitos: 4,
          totalParadas: 2,
          esFavorita: false,
          asignadaAlGuia: false,
          hitosSellados: 1,
          porcentajeAvance: 25,
        },
      ],
      meta: { page: 1, limit: 3, total: 5, totalPages: 2, sortBy: 'nombreRecorrido', order: 'ASC' },
    });

    httpMock.expectOne('/api/pasaporte/mi-pasaporte').flush({
      visitante: {
        id: 1,
        cedulaPasaporte: 'V-18456723',
        nombres: 'Carlos',
        apellidos: 'Pérez',
        estadoCuenta: 'activo',
        especificacionesAccesibilidad: null,
      },
      pasaporte: {
        id: 1,
        codigoPasaporte: 'PAS-2026-0001',
        fechaApertura: '2026-10-01',
        estadoPasaporte: 'activo',
      },
      rangoActual: { id: 1, nombreRango: 'Viajero Curioso', sellosMinimos: 2 },
      siguienteRango: {
        id: 2,
        nombreRango: 'Explorador Cultural',
        sellosMinimos: 5,
        sellosFaltantes: 3,
      },
      rangos: [],
      resumen: {
        sellosValidos: 2,
        insigniasObtenidas: 1,
        totalInsignias: 6,
        rutasCompletadas: 1,
        estadosVisitados: 1,
      },
      insignias: [],
      insigniaMasCercana: null,
    });

    fixture.detectChanges();
    const comp = fixture.componentInstance;
    expect(comp.totalHitos()).toBe(12);
    expect(comp.totalRutas()).toBe(5);
    expect(comp.hitosRecomendados().length).toBe(1);
    expect(comp.rutasRecomendadas().length).toBe(1);
    expect(comp.resumenPasaporte()?.rangoActual?.nombreRango).toBe('Viajero Curioso');
    expect(fixture.nativeElement.textContent).toContain('Panteón Nacional');
    expect(fixture.nativeElement.textContent).toContain('Casco Histórico de Caracas');
  });

  it('no debe consultar mi-pasaporte para rol administrador', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Freddy Fernández',
    });

    const fixture = TestBed.createComponent(InicioPageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/hitos').flush({
      data: [],
      meta: { page: 1, limit: 3, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/rutas').flush({
      data: [],
      meta: { page: 1, limit: 3, total: 0, totalPages: 0, sortBy: 'nombreRecorrido', order: 'ASC' },
    });
    httpMock.expectNone('/api/pasaporte/mi-pasaporte');
  });
});
