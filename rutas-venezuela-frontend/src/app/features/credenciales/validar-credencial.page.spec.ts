import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { ValidarCredencialPageComponent } from './validar-credencial.page';

describe('ValidarCredencialPageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ValidarCredencialPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe verificar una credencial por código y permitir su canje al guía', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 71,
      rol: 'guia',
      nombre: 'Guía Caracas',
    });

    const fixture = TestBed.createComponent(ValidarCredencialPageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/credenciales').flush({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0, sortBy: 'fechaCredencial', order: 'DESC' },
    });

    const comp = fixture.componentInstance;
    comp.codigoBusqueda.set('CRED-2026-0001');
    comp.verificarCodigo();

    httpMock.expectOne('/api/credenciales/verificar/CRED-2026-0001').flush({
      credencial: {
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
        nombreHito: 'Teleférico',
        idExperienciaTuristica: null,
        tituloExperiencia: null,
        codigoPromocional: null,
        idPerfilValida: null,
        validadorNombre: null,
        fechaHoraCanje: null,
      },
      titular: {
        id: 1,
        cedulaPasaporte: 'V-18456723',
        nombres: 'Carlos',
        apellidos: 'Pérez',
        especificacionesAccesibilidad: 'Rampa preferencial',
      },
      horariosHito: [{ diaSemana: 'jueves', horaApertura: '09:00', horaCierre: '17:00', diaEspecial: false, fecha: null }],
      responsableExperiencia: null,
      puedeCanjear: true,
      motivoBloqueo: null,
      promocionesVigentes: [],
    });

    expect(comp.resultado()?.puedeCanjear).toBe(true);

    comp.confirmarCanje();
    const reqCanje = httpMock.expectOne('/api/credenciales/CRED-2026-0001/canjear');
    expect(reqCanje.request.method).toBe('POST');
    reqCanje.flush({
      id: 1,
      codigoCredencial: 'CRED-2026-0001',
      fechaCredencial: '2026-12-10T00:00:00.000Z',
      horaCredencial: '10:00:00',
      montoAbonado: 15,
      cantidadBeneficiarios: 1,
      estadoPase: 'canjeado',
      idVisitante: 1,
      nombreVisitante: 'Carlos Pérez',
      cedulaVisitante: 'V-18456723',
      tipoDestino: 'hito',
      idHito: 2,
      nombreHito: 'Teleférico',
      idExperienciaTuristica: null,
      tituloExperiencia: null,
      codigoPromocional: null,
      idPerfilValida: 71,
      validadorNombre: 'Guía Caracas',
      fechaHoraCanje: '2026-12-10T10:15:00.000Z',
    });

    httpMock.expectOne((r) => r.url === '/api/credenciales').flush({
      data: [],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1, sortBy: 'fechaCredencial', order: 'DESC' },
    });

    expect(comp.resultado()?.credencial.estadoPase).toBe('canjeado');
    expect(comp.toastExito()).toContain('CRED-2026-0001');
  });

  it('debe permitir cancelar una credencial emitido cuando [RR-36] impide canjearla', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 71,
      rol: 'guia',
      nombre: 'Guía Caracas',
    });

    const fixture = TestBed.createComponent(ValidarCredencialPageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/credenciales').flush({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0, sortBy: 'fechaCredencial', order: 'DESC' },
    });

    const comp = fixture.componentInstance;
    comp.codigoBusqueda.set('CRED-2026-0099');
    comp.verificarCodigo();

    httpMock.expectOne('/api/credenciales/verificar/CRED-2026-0099').flush({
      credencial: {
        id: 99,
        codigoCredencial: 'CRED-2026-0099',
        fechaCredencial: '2026-12-07T00:00:00.000Z',
        horaCredencial: '10:00:00',
        montoAbonado: 10,
        cantidadBeneficiarios: 1,
        estadoPase: 'emitido',
        idVisitante: 1,
        nombreVisitante: 'Carlos Pérez',
        cedulaVisitante: 'V-18456723',
        tipoDestino: 'hito',
        idHito: 2,
        nombreHito: 'Museo',
        idExperienciaTuristica: null,
        tituloExperiencia: null,
        codigoPromocional: null,
        idPerfilValida: null,
        validadorNombre: null,
        fechaHoraCanje: null,
      },
      titular: {
        id: 1,
        cedulaPasaporte: 'V-18456723',
        nombres: 'Carlos',
        apellidos: 'Pérez',
        especificacionesAccesibilidad: null,
      },
      horariosHito: [
        { diaSemana: 'martes', horaApertura: '09:00', horaCierre: '17:00', diaEspecial: false, fecha: null },
      ],
      responsableExperiencia: null,
      puedeCanjear: false,
      motivoBloqueo: 'RR-36: El hito no atiende el día programado.',
      promocionesVigentes: [],
    });

    expect(comp.puedeCancelarEmitida()).toBe(true);

    comp.cancelarCredencialVerificada();
    const reqPatch = httpMock.expectOne('/api/credenciales/99/cancelar');
    expect(reqPatch.request.method).toBe('PATCH');
    reqPatch.flush({
      id: 99,
      codigoCredencial: 'CRED-2026-0099',
      fechaCredencial: '2026-12-07T00:00:00.000Z',
      horaCredencial: '10:00:00',
      montoAbonado: 10,
      cantidadBeneficiarios: 1,
      estadoPase: 'cancelado',
      idVisitante: 1,
      nombreVisitante: 'Carlos Pérez',
      cedulaVisitante: 'V-18456723',
      tipoDestino: 'hito',
      idHito: 2,
      nombreHito: 'Museo',
      idExperienciaTuristica: null,
      tituloExperiencia: null,
      codigoPromocional: null,
      idPerfilValida: null,
      validadorNombre: null,
      fechaHoraCanje: null,
    });

    httpMock.expectOne((r) => r.url === '/api/credenciales').flush({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0, sortBy: 'fechaCredencial', order: 'DESC' },
    });

    expect(comp.resultado()?.credencial.estadoPase).toBe('cancelado');
    expect(comp.toastExito()).toContain('CRED-2026-0099');
  });

  it('debe enviar el parámetro estadoPase al filtrar el historial de credenciales', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 71,
      rol: 'guia',
      nombre: 'Guía Caracas',
    });

    const fixture = TestBed.createComponent(ValidarCredencialPageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/credenciales').flush({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0, sortBy: 'fechaCredencial', order: 'DESC' },
    });

    const comp = fixture.componentInstance;
    comp.alCambiarEstadoHistorial('cancelado');

    const reqFiltrado = httpMock.expectOne(
      (r) => r.url === '/api/credenciales' && r.params.get('estadoPase') === 'cancelado',
    );
    expect(reqFiltrado.request.method).toBe('GET');
    reqFiltrado.flush({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0, sortBy: 'fechaCredencial', order: 'DESC' },
    });
  });
});
