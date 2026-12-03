import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { PasaportePageComponent } from './pasaporte.page';

describe('PasaportePageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [PasaportePageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe cargar mi-pasaporte y bitácora de sellos cuando entra un visitante', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
      subtitulo: 'V-18456723',
    });

    const fixture = TestBed.createComponent(PasaportePageComponent);
    fixture.detectChanges();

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
        fechaApertura: '2026-01-05T00:00:00.000Z',
        estadoPasaporte: 'activo',
      },
      rangoActual: { id: 2, nombreRango: 'Caminante', sellosMinimos: 2 },
      siguienteRango: { id: 3, nombreRango: 'Explorador', sellosMinimos: 5, sellosFaltantes: 2 },
      rangos: [
        { id: 1, nombreRango: 'Novato', sellosMinimos: 0, alcanzado: true },
        { id: 2, nombreRango: 'Caminante', sellosMinimos: 2, alcanzado: true },
      ],
      resumen: {
        sellosValidos: 3,
        insigniasObtenidas: 1,
        totalInsignias: 2,
        rutasCompletadas: 1,
        estadosVisitados: 2,
      },
      insignias: [
        {
          id: 1,
          titulo: 'Primeros pasos históricos',
          descripcion: 'Visita 1 hito histórico',
          icono: 'workspace_premium',
          tipoRegla: 'categoría',
          categoriaRequerida: 'histórico',
          cantidadSellos: 1,
          idRutaTuristica: null,
          nombreRecorrido: null,
          progresoActual: 1,
          progresoObjetivo: 1,
          porcentajeProgreso: 100,
          obtenida: true,
          fechaObtencion: '2026-02-01T00:00:00.000Z',
        },
      ],
      insigniaMasCercana: null,
    });

    httpMock.expectOne((r) => r.url === '/api/pasaporte/sellos').flush({
      data: [
        {
          id: 1,
          idVisitante: 1,
          nombreVisitante: 'Carlos Pérez',
          idHito: 4,
          nombreHito: 'Panteón Nacional',
          categorias: ['histórico'],
          parroquia: 'Altagracia',
          municipio: 'Libertador',
          estado: 'Distrito Capital',
          latitud: 10.5117,
          longitud: -66.9122,
          elevacionSobreNivelMar: 920,
          alturaDentroEstructura: 0,
          fechaPaso: '2026-03-14T00:00:00.000Z',
          horaPaso: '09:30:00',
          validado: true,
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1, sortBy: 'fechaPaso', order: 'DESC' },
    });

    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('PAS-2026-0001');
    expect(text).toContain('Caminante');
    expect(text).toContain('Panteón Nacional');
  });

  it('debe permitir al administrador seleccionar visitante y recalcular su pasaporte', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Freddy Fernández',
    });

    const fixture = TestBed.createComponent(PasaportePageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/visitantes').flush({
      data: [
        {
          id: 2,
          idPerfil: 2,
          cedulaPasaporte: 'V-19000111',
          nombres: 'Elena',
          apellidos: 'Gómez',
          paisOrigen: 'Venezuela',
          idiomaNativo: 'Español',
          telefonoEmergencia: '+58-414-0000002',
          grupoSanguineo: 'O+',
          especificacionesAccesibilidad: null,
          estadoCuenta: 'activo',
          codigoPasaporte: 'PAS-2026-0002',
          estadoPasaporte: 'activo',
          rangoActual: 'Novato',
          sellosValidos: 0,
        },
      ],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1, sortBy: 'apellidos', order: 'ASC' },
    });

    const pasaporteMock = {
      visitante: {
        id: 2,
        cedulaPasaporte: 'V-19000111',
        nombres: 'Elena',
        apellidos: 'Gómez',
        estadoCuenta: 'activo',
        especificacionesAccesibilidad: null,
      },
      pasaporte: {
        id: 2,
        codigoPasaporte: 'PAS-2026-0002',
        fechaApertura: '2026-01-05T00:00:00.000Z',
        estadoPasaporte: 'activo',
      },
      rangoActual: { id: 1, nombreRango: 'Novato', sellosMinimos: 0 },
      siguienteRango: null,
      rangos: [],
      resumen: {
        sellosValidos: 0,
        insigniasObtenidas: 0,
        totalInsignias: 0,
        rutasCompletadas: 0,
        estadosVisitados: 0,
      },
      insignias: [],
      insigniaMasCercana: null,
    };

    httpMock.expectOne('/api/pasaporte/visitantes/2').flush(pasaporteMock);
    httpMock.expectOne((r) => r.url === '/api/pasaporte/sellos').flush({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0, sortBy: 'fechaPaso', order: 'DESC' },
    });

    fixture.componentInstance.recalcularActual();
    httpMock
      .expectOne('/api/pasaporte/visitantes/2/recalcular')
      .flush(pasaporteMock);

    expect(fixture.componentInstance.toastExito()).toContain('recalculado');
  });
});
