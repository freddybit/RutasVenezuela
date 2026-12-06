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

  it('debe sugerir próximo día abierto y mostrar aviso preventivo [RR-36] si la fecha cae en día cerrado', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixture = TestBed.createComponent(CredencialesPageComponent);
    fixture.detectChanges();

    // Hito que abre solo los martes 09:00-17:00
    httpMock.expectOne('/api/credenciales/catalogos/destinos').flush({
      hitosPagados: [
        {
          id: 5,
          nombre: 'Museo Colonial',
          parroquia: 'Altagracia',
          municipio: 'Libertador',
          estado: 'Distrito Capital',
          estadoOperativo: 'disponible',
          horarios: [
            {
              diaSemana: 'martes',
              horaApertura: '09:00',
              horaCierre: '17:00',
              diaEspecial: false,
              fecha: null,
            },
          ],
        },
      ],
      experienciasVigentes: [],
    });

    httpMock.expectOne((r) => r.url === '/api/credenciales').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'fechaCredencial', order: 'DESC' },
    });

    const comp = fixture.componentInstance;
    comp.abrirModalEmitir();

    // La sugerencia calculada debe caer en martes con hora 09:00
    expect(comp.sugerenciaHorarioHito()?.horaApertura).toBe('09:00');
    expect(comp.formHora()).toBe('09:00');
    expect(comp.evaluacionHorarioModal().valido).toBe(true);

    // Si el usuario elige explícitamente un lunes (2026-12-07 es lunes), avisa [RR-36]
    comp.formFecha.set('2026-12-07');
    expect(comp.evaluacionHorarioModal().valido).toBe(false);
    expect(comp.evaluacionHorarioModal().motivo).toContain('RR-36');

    comp.usarSugerenciaHorarioHito();
    expect(comp.evaluacionHorarioModal().valido).toBe(true);
  });

  it('debe bloquear fechas pasadas o cerradas y fijar el monto automático para experiencias promocionales', () => {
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
          id: 5,
          nombre: 'Museo Colonial',
          parroquia: 'Altagracia',
          municipio: 'Libertador',
          estado: 'Distrito Capital',
          estadoOperativo: 'disponible',
          horarios: [
            { diaSemana: 'martes', horaApertura: '09:00', horaCierre: '17:00', diaEspecial: false, fecha: null },
          ],
        },
      ],
      experienciasVigentes: [
        {
          id: 9,
          titulo: 'Ruta Gastronómica del Cacao',
          codigoPromocional: 'CACAO-10',
          precioTotal: 18,
          porcentajeDescuento: 10,
          cupoMaximoPorGrupo: 5,
          fechaActivacion: '2026-12-01T00:00:00.000Z',
          fechaVencimiento: '2027-01-31T00:00:00.000Z',
          idComercio: 4,
          comercioRazonSocial: 'Chocolatería Caracas',
          nombreRecorrido: 'Centro Histórico',
        },
      ],
    });

    httpMock.expectOne((r) => r.url === '/api/credenciales').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'fechaCredencial', order: 'DESC' },
    });

    const comp = fixture.componentInstance;
    comp.abrirModalEmitir();

    // Fecha pasada debe bloquear sin llamar al backend
    comp.formFecha.set('2020-01-01');
    comp.guardarCredencial();
    expect(comp.esFechaPasadaModal()).toBe(true);
    expect(comp.errorModal()).toContain('anteriores a hoy');
    httpMock.expectNone('/api/credenciales');

    // Cambiar a experiencia promocional calcula tarifa fija precioTotal * beneficiarios
    comp.alCambiarTipoDestinoModal('experiencia');
    comp.alCambiarBeneficiariosModal(3);
    expect(comp.formMonto()).toBe(54);

    // Aunque se altere manualmente formMonto, guardarCredencial envía el monto fijo calculado
    comp.formMonto.set(1);
    comp.guardarCredencial();

    const reqPost = httpMock.expectOne('/api/credenciales');
    expect(reqPost.request.method).toBe('POST');
    expect(reqPost.request.body.montoAbonado).toBe(54);
    reqPost.flush({
      id: 30,
      codigoCredencial: 'CRED-2026-0030',
      fechaCredencial: comp.formFecha(),
      horaCredencial: '10:00:00',
      montoAbonado: 54,
      cantidadBeneficiarios: 3,
      estadoPase: 'emitido',
      idVisitante: 1,
      nombreVisitante: 'Carlos Pérez',
      cedulaVisitante: 'V-18456723',
      tipoDestino: 'experiencia',
      idHito: null,
      nombreHito: null,
      idExperienciaTuristica: 9,
      tituloExperiencia: 'Ruta Gastronómica del Cacao',
      codigoPromocional: 'CACAO-10',
      idPerfilValida: null,
      validadorNombre: null,
      fechaHoraCanje: null,
    });

    httpMock.expectOne((r) => r.url === '/api/credenciales').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1, sortBy: 'fechaCredencial', order: 'DESC' },
    });
  });
});
