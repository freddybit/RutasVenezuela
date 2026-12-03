import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { CredencialesPageComponent } from './credenciales.page';

describe('CredencialesPageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [CredencialesPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe cargar catálogos de destinos y listado paginado y permitir emitir credencial', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixture = TestBed.createComponent(CredencialesPageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/credenciales/catalogos/destinos').flush({
      hitosPagados: [
        {
          id: 2,
          nombre: 'Teleférico Warairarepano',
          parroquia: 'San Bernardino',
          municipio: 'Libertador',
          estado: 'Distrito Capital',
          estadoOperativo: 'disponible',
          horarios: [{ diaSemana: 'lunes', horaApertura: '09:00', horaCierre: '17:00', diaEspecial: false, fecha: null }],
        },
      ],
      experienciasVigentes: [],
    });

    httpMock.expectOne((r) => r.url === '/api/credenciales').flush({
      data: [
        {
          id: 1,
          codigoCredencial: 'CRED-2026-0001',
          fechaCredencial: '2026-12-10T00:00:00.000Z',
          horaCredencial: '10:00:00',
          montoAbonado: 15,
          cantidadBeneficiarios: 1,
          estadoPase: 'emitido',
          idVisitante: 1,
          nombreVisitante: 'Carlos Pérez',
          cedulaVisitante: 'V-18456723',
          tipoDestino: 'hito',
          idHito: 2,
          nombreHito: 'Teleférico Warairarepano',
          idExperienciaTuristica: null,
          tituloExperiencia: null,
          codigoPromocional: null,
          idPerfilValida: null,
          validadorNombre: null,
          fechaHoraCanje: null,
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1, sortBy: 'fechaCredencial', order: 'DESC' },
    });

    fixture.detectChanges();
    const comp = fixture.componentInstance;
    expect(comp.credenciales()[0].codigoCredencial).toBe('CRED-2026-0001');

    comp.abrirModalEmitir();
    comp.guardarCredencial();

    const reqPost = httpMock.expectOne('/api/credenciales');
    expect(reqPost.request.method).toBe('POST');
    reqPost.flush({
      id: 2,
      codigoCredencial: 'CRED-2026-0002',
      fechaCredencial: '2026-12-10T00:00:00.000Z',
      horaCredencial: '10:00:00',
      montoAbonado: 10,
      cantidadBeneficiarios: 1,
      estadoPase: 'emitido',
      idVisitante: 1,
      nombreVisitante: 'Carlos Pérez',
      cedulaVisitante: 'V-18456723',
      tipoDestino: 'hito',
      idHito: 2,
      nombreHito: 'Teleférico Warairarepano',
      idExperienciaTuristica: null,
      tituloExperiencia: null,
      codigoPromocional: null,
      idPerfilValida: null,
      validadorNombre: null,
      fechaHoraCanje: null,
    });

    httpMock.expectOne((r) => r.url === '/api/credenciales').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 2, totalPages: 1, sortBy: 'fechaCredencial', order: 'DESC' },
    });

    expect(comp.toastExito()).toContain('CRED-2026-0002');
  });
});
