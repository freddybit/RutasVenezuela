import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { RutaDetallePageComponent } from './ruta-detalle.page';

describe('RutaDetallePageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RutaDetallePageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '1' }) } },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe cargar secuencia unificada, cobertura y permitir simular ETA', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixture = TestBed.createComponent(RutaDetallePageComponent);
    fixture.detectChanges();

    const detalleMock = {
      id: 1,
      idMunicipio: 12,
      municipio: 'Libertador',
      idEstado: 24,
      estado: 'Distrito Capital',
      nombreRecorrido: 'Ruta Bolivariana',
      duracion: 3,
      nivelDificultad: 'baja',
      recorridosRealizados: 5,
      preferenciaTransporte: 'a pie',
      horaInicio: '09:00:00',
      estadoRuta: 'activa',
      esFija: true,
      idVisitanteCreador: null,
      creadorNombre: null,
      categorias: ['histórico'],
      totalHitos: 2,
      totalParadas: 1,
      esFavorita: false,
      asignadaAlGuia: false,
      hitosSellados: 1,
      porcentajeAvance: 50,
      secuencia: [
        { tipo: 'parada', orden: 1, horaEstimadaLlegada: '09:00', nombreParada: 'Estación Capitolio', modalidadTransporte: 'metro', estadoDisponibilidadParada: 'activa', frecuenciaPromedioPaso: 10 },
        { tipo: 'hito', orden: 2, horaEstimadaLlegada: '10:30', idHito: 1, nombreHito: 'Panteón Nacional', parroquia: 'Altagracia', municipio: 'Libertador', selladoPorVisitante: true },
      ],
      vias: [{ id: 1, codigoVia: 'AV-01', tipoVia: 'avenida', estadoVia: 'abierta', condicionTerreno: null, desnivel: null, modosPermitidos: ['a pie'] }],
      guias: [],
      experiencias: [],
      incidencias: [],
      cobertura: { totalHitos: 2, hitosSellados: 1, porcentajeAvance: 50, recorridoCompletado: false, hitosFaltantes: [] },
      eta: { horaSalida: '09:00', modoTransporte: 'a pie', duracionBaseMinutos: 180, recargoParadasMinutos: 5, recargoViasMinutos: 0, duracionEstimadaMinutos: 185, horaEstimadaFin: '12:05', alertas: [] },
    };

    httpMock.expectOne('/api/rutas/1').flush(detalleMock);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.ruta()?.eta.horaEstimadaFin).toBe('12:05');

    comp.horaSalida.set('11:00');
    comp.modoTransporte.set('bicicleta');
    comp.recalcularEta();

    const reqSim = httpMock.expectOne((r) => r.url === '/api/rutas/1');
    expect(reqSim.request.params.get('horaSalida')).toBe('11:00');
    expect(reqSim.request.params.get('modoTransporte')).toBe('bicicleta');
    reqSim.flush(detalleMock);
  });
});
