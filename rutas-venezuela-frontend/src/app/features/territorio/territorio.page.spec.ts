import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TerritorioPageComponent } from './territorio.page';

describe('TerritorioPageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TerritorioPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe cargar estados al iniciar y mostrar municipios homónimos, parroquias, KPIs y slot de hitos', () => {
    const fixture = TestBed.createComponent(TerritorioPageComponent);
    fixture.detectChanges();

    const reqEstados = httpMock.expectOne((r) => r.url === '/api/estados');
    reqEstados.flush({
      data: [
        { id: 14, nombre: 'Mérida', totalMunicipios: 23, totalParroquias: 86, totalHitos: 14 },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.seleccionarEstado(comp.estados()[0]);
    const reqMun = httpMock.expectOne((r) => r.url === '/api/estados/14/municipios');
    reqMun.flush({
      data: [
        {
          id: 145,
          idEstado: 14,
          nombreEstado: 'Mérida',
          nombre: 'Libertador',
          totalParroquias: 15,
          totalHitos: 9,
          ocurrenciasNombre: 4,
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('en 4 estados');

    comp.seleccionarMunicipio(comp.municipios()[0]);
    const reqPar = httpMock.expectOne((r) => r.url === '/api/municipios/145/parroquias');
    reqPar.flush({
      data: [
        {
          id: 512,
          idMunicipio: 145,
          nombreMunicipio: 'Libertador',
          idEstado: 14,
          nombreEstado: 'Mérida',
          nombre: 'El Sagrario',
          totalHitos: 9,
          resumenHitos: {
            total: 9,
            disponibles: 7,
            enRestauracion: 1,
            clausurados: 1,
            cerrados: 0,
          },
          ocurrenciasNombre: 1,
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });
    fixture.detectChanges();

    comp.seleccionarParroquia(comp.parroquias()[0]);
    fixture.detectChanges();

    const reqHitosParroquia = httpMock.expectOne((r) => r.url === '/api/hitos');
    expect(reqHitosParroquia.request.params.get('idParroquia')).toBe('512');
    reqHitosParroquia.flush({
      data: [
        {
          id: 8,
          nombre: 'Catedral Basílica Menor de Mérida',
          descripcion: null,
          estadoOperativo: 'disponible',
          libreAcceso: true,
          admiteActividades: true,
          categorias: ['religioso', 'histórico'],
          parroquia: { id: 512, nombre: 'El Sagrario' },
          municipio: { id: 145, nombre: 'Libertador' },
          estado: { id: 14, nombre: 'Mérida' },
          ubicacion: {
            id: 8,
            latitud: 8.5979,
            longitud: -71.1435,
            elevacionSobreNivelMar: 1600,
            alturaDentroEstructura: 0,
          },
          enMiCompetencia: false,
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });
    fixture.detectChanges();

    expect(el.textContent).toContain('El Sagrario');
    expect(el.textContent).toContain('Hitos registrados');
    expect(el.textContent).toContain('Catedral Basílica Menor de Mérida');
    expect(el.querySelector('[data-slot="hitos-parroquia"]')).not.toBeNull();
  });

  it('debe validar RR-01 en cliente al intentar crear estado sin municipio inicial', () => {
    const fixture = TestBed.createComponent(TerritorioPageComponent);
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });

    const comp = fixture.componentInstance;
    comp.abrirModalNuevoEstado();
    comp.formEstadoNombre.set('Nuevo Estado');
    comp.formEstadoMunicipios.set(['   ']);
    comp.guardarEstado();

    expect(comp.errorModalEstado()).toContain('RR-01');
  });

  it('debe cambiar a la pestaña de horarios y validar horaApertura < horaCierre (RR-03)', () => {
    const fixture = TestBed.createComponent(TerritorioPageComponent);
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });

    const comp = fixture.componentInstance;
    comp.cambiarPestana('horarios');
    const reqHorarios = httpMock.expectOne((r) => r.url === '/api/horarios');
    reqHorarios.flush({
      data: [
        {
          id: 1,
          diaSemana: 'lunes',
          horaApertura: '08:00',
          horaCierre: '16:00',
          usos: { hitos: 0, comercios: 0, paradas: 0, total: 0 },
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1, sortBy: 'diaSemana', order: 'ASC' },
    });
    fixture.detectChanges();

    comp.abrirModalNuevoHorario();
    comp.formHorarioApertura.set('18:00');
    comp.formHorarioCierre.set('12:00');
    comp.guardarHorario();

    expect(comp.errorModalHorario()).toContain('RR-03');
  });
});
