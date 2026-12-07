import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PerfilVisitantePageComponent } from './perfil-visitante.page';

describe('PerfilVisitantePageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PerfilVisitantePageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe cargar mi-perfil y enviar PATCH con los campos editados', () => {
    const fixture = TestBed.createComponent(PerfilVisitantePageComponent);
    fixture.detectChanges();

    const detalleMock = {
      id: 1,
      idPerfil: 1,
      cedulaPasaporte: 'V-18456723',
      nombres: 'Carlos',
      apellidos: 'Pérez',
      paisOrigen: 'Venezuela',
      idiomaNativo: 'Español',
      telefonoEmergencia: '+58-414-0000001',
      grupoSanguineo: 'O+',
      especificacionesAccesibilidad: 'Sin requerimientos',
      estadoCuenta: 'activo',
      codigoPasaporte: 'PAS-2026-0001',
      estadoPasaporte: 'activo',
      rangoActual: 'Explorador',
      sellosValidos: 5,
      fechaAperturaPasaporte: '2026-01-05T00:00:00.000Z',
      insigniasObtenidas: 2,
      rutasCompletadas: 1,
    };

    httpMock.expectOne('/api/visitantes/mi-perfil').flush(detalleMock);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.formulario.patchValue({
      telefonoEmergencia: '+58-424-1112233',
      especificacionesAccesibilidad: 'Audioguía',
    });

    comp.guardar();

    const req = httpMock.expectOne('/api/visitantes/mi-perfil');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      paisOrigen: 'Venezuela',
      idiomaNativo: 'Español',
      telefonoEmergencia: '+58-424-1112233',
      especificacionesAccesibilidad: 'Audioguía',
      nuevaContrasena: undefined,
    });
    req.flush({ ...detalleMock, telefonoEmergencia: '+58-424-1112233' });

    expect(comp.toastExito()).toContain('actualizados');
  });
});
