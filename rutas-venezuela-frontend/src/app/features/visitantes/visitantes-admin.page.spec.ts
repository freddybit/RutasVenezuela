import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { VisitantesAdminPageComponent } from './visitantes-admin.page';

describe('VisitantesAdminPageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VisitantesAdminPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe cargar visitantes al iniciar y permitir cambiar a pestañas de rangos e insignias', () => {
    const fixture = TestBed.createComponent(VisitantesAdminPageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/visitantes').flush({
      data: [
        {
          id: 1,
          idPerfil: 1,
          cedulaPasaporte: 'V-18456723',
          nombres: 'Carlos',
          apellidos: 'Pérez',
          paisOrigen: 'Venezuela',
          idiomaNativo: 'Español',
          telefonoEmergencia: '+58-414-0000001',
          grupoSanguineo: 'O+',
          especificacionesAccesibilidad: null,
          estadoCuenta: 'activo',
          codigoPasaporte: 'PAS-2026-0001',
          estadoPasaporte: 'activo',
          rangoActual: 'Novato',
          sellosValidos: 0,
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1, sortBy: 'apellidos', order: 'ASC' },
    });

    const comp = fixture.componentInstance;
    comp.cambiarPestana('rangos');
    httpMock.expectOne((r) => r.url === '/api/pasaporte/rangos').flush({
      data: [{ id: 1, nombreRango: 'Novato', sellosMinimos: 0, totalPasaportes: 5 }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1, sortBy: 'sellosMinimos', order: 'ASC' },
    });

    expect(comp.rangos()[0].nombreRango).toBe('Novato');

    comp.cambiarPestana('insignias');
    httpMock.expectOne((r) => r.url === '/api/pasaporte/insignias').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'titulo', order: 'ASC' },
    });
    httpMock.expectOne('/api/pasaporte/catalogos/rutas').flush([
      { id: 1, nombreRecorrido: 'Ruta Bolivariana', estadoRuta: 'activa' },
    ]);

    expect(comp.rutasCatalogo()).toHaveLength(1);
  });

  it('debe cambiar el estado de cuenta de un visitante y notificar [RR-63]', () => {
    const fixture = TestBed.createComponent(VisitantesAdminPageComponent);
    fixture.detectChanges();

    const visitanteMock = {
      id: 1,
      idPerfil: 1,
      cedulaPasaporte: 'V-18456723',
      nombres: 'Carlos',
      apellidos: 'Pérez',
      paisOrigen: 'Venezuela',
      idiomaNativo: 'Español',
      telefonoEmergencia: '+58-414-0000001',
      grupoSanguineo: 'O+' as const,
      especificacionesAccesibilidad: null,
      estadoCuenta: 'activo' as const,
      codigoPasaporte: 'PAS-2026-0001',
      estadoPasaporte: 'activo' as const,
      rangoActual: 'Novato',
      sellosValidos: 0,
    };

    httpMock.expectOne((r) => r.url === '/api/visitantes').flush({
      data: [visitanteMock],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1, sortBy: 'apellidos', order: 'ASC' },
    });

    const comp = fixture.componentInstance;
    comp.solicitarCambioEstado(visitanteMock);
    comp.confirmarCambioEstado();

    const req = httpMock.expectOne('/api/visitantes/1/estado');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ estadoCuenta: 'inactivo' });
    req.flush({ ...visitanteMock, estadoCuenta: 'inactivo', estadoPasaporte: 'inactivo' });

    httpMock.expectOne((r) => r.url === '/api/visitantes').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'apellidos', order: 'ASC' },
    });

    expect(comp.toastExito()).toContain('RR-63');
  });
});
