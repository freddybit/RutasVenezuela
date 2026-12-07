import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CronogramasService } from './cronogramas.service';

describe('CronogramasService', () => {
  let service: CronogramasService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CronogramasService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe consultar cronogramas de un hito con parámetros de paginación y filtro', () => {
    service
      .listarCronogramas(2, {
        page: 1,
        limit: 10,
        sortBy: 'fechaInicio',
        order: 'ASC',
        estado: 'Activo',
        q: 'Memoria',
      })
      .subscribe();

    const req = httpMock.expectOne(
      (r) =>
        r.url === '/api/hitos/2/cronogramas' &&
        r.params.get('estado') === 'Activo' &&
        r.params.get('q') === 'Memoria' &&
        r.params.get('sortBy') === 'fechaInicio',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ hito: null, data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } });
  });

  it('debe consultar actividades con idCronograma, tipo normalizado y fechas', () => {
    service
      .listarActividades(2, {
        idCronograma: 3,
        tipo: ' Taller ',
        desde: '2026-11-01',
        hasta: '2026-11-30',
        estado: 'Activa',
      })
      .subscribe();

    const req = httpMock.expectOne(
      (r) =>
        r.url === '/api/hitos/2/actividades' &&
        r.params.get('idCronograma') === '3' &&
        r.params.get('tipo') === 'taller' &&
        r.params.get('desde') === '2026-11-01',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ hito: null, filtros: {}, data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } });
  });

  it('debe invocar endpoints de escritura para cronogramas, actividades y finalizar-vencidos', () => {
    service.cancelarActividad(6).subscribe();
    const reqCancelar = httpMock.expectOne('/api/actividades/6/cancelar');
    expect(reqCancelar.request.method).toBe('PATCH');
    reqCancelar.flush({});

    service.eliminarActividad(6).subscribe();
    const reqEliminar = httpMock.expectOne('/api/actividades/6');
    expect(reqEliminar.request.method).toBe('DELETE');
    reqEliminar.flush({ mensaje: 'ok', id: 6, idCronograma: 3 });

    service.finalizarVencidos().subscribe();
    const reqFinalizar = httpMock.expectOne('/api/cronogramas/finalizar-vencidos');
    expect(reqFinalizar.request.method).toBe('POST');
    reqFinalizar.flush({ cronogramasFinalizados: 2, ejecutadoEn: '2026-12-03T00:00:00Z' });
  });
});
