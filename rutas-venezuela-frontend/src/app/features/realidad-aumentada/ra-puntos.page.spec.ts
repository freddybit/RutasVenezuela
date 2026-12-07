import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PuntoFormComponent } from './components/punto-form.component';
import { DatosPuntoAnclaje } from './models/realidad-aumentada.model';
import { RaPuntosPageComponent } from './ra-puntos.page';

const anclaje = {
  id: 4,
  idHito: 4,
  nombreHito: 'Teatro Teresa Carreño',
  latitud: 10.50071,
  longitud: -66.89759,
  altitudRespectoSuelo: 1.5,
  azimut: 148,
  inclinacion: -1,
  rotacion: 212,
  radioEfectivo: 15,
  escalaVisualizacion: 1,
  recursoTridimensional: 'ar/modelos/hito_04_principal.glb',
};

describe('Gestión administrativa de anclajes', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RaPuntosPageComponent, PuntoFormComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('mantiene los filtros combinados al ordenar y paginar del lado del servidor', () => {
    const fixture = TestBed.createComponent(RaPuntosPageComponent);
    const pagina = fixture.componentInstance;
    const respuesta = { data: [], meta: { page: 1, totalPages: 3, total: 55 } };
    const listar = () => http.expectOne((r) => r.url.endsWith('/ra/puntos'));
    fixture.detectChanges();
    http
      .expectOne((r) => r.url.endsWith('/hitos'))
      .flush({ data: [], meta: { page: 1, totalPages: 1 } });
    listar().flush(respuesta);

    pagina.idHitoFiltro = 4;
    pagina.radioMinTexto = '10,50';
    pagina.aplicarFiltros();
    pagina.cambiarConsulta({ recurso: 'detalle' });
    pagina.cambiarOrden({ sortBy: 'radioEfectivo', order: 'DESC' });
    fixture.detectChanges();
    const orden = listar();
    expect(orden.request.params.get('page')).toBe('1');
    expect(orden.request.params.get('order')).toBe('DESC');
    expect(orden.request.params.get('radioMin')).toBe('10.5');
    expect(orden.request.params.get('sortBy')).toBe('radioEfectivo');
    orden.flush(respuesta);

    pagina.paginar({ page: 2, limit: 20 });
    fixture.detectChanges();
    const segunda = listar();
    expect(segunda.request.params.get('page')).toBe('2');
    expect(segunda.request.params.get('recurso')).toBe('detalle');
    expect(segunda.request.params.get('idHito')).toBe('4');
    segunda.flush(respuesta);
  });

  it('valida coma decimal, límites angulares y precisión antes de guardar', () => {
    const fixture = TestBed.createComponent(PuntoFormComponent);
    fixture.componentRef.setInput('punto', anclaje);
    fixture.componentRef.setInput('hitos', []);
    fixture.detectChanges();
    const formulario = fixture.componentInstance;
    const enviados: DatosPuntoAnclaje[] = [];
    formulario.guardar.subscribe((dato) => enviados.push(dato));

    formulario.valores.azimut = '360';
    formulario.enviar();
    expect(enviados).toHaveLength(0);
    expect(formulario.error()).toContain('Azimut');
    formulario.valores.azimut = '359,999';
    formulario.valores.radioEfectivo = '15.001';
    formulario.enviar();
    expect(enviados).toHaveLength(0);
    formulario.valores.radioEfectivo = '15,01';
    formulario.enviar();
    expect(enviados[0]).toMatchObject({ azimut: 359.999, radioEfectivo: 15.01, idHito: 4 });
  });
});
