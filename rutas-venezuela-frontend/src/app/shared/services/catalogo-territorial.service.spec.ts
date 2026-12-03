import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CatalogoTerritorialService } from './catalogo-territorial.service';

describe('CatalogoTerritorialService', () => {
  let service: CatalogoTerritorialService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CatalogoTerritorialService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe consultar estados con limit=100 por defecto para selects en cascada', () => {
    service.listarEstados({ q: 'Mérida' }).subscribe();

    const req = httpMock.expectOne(
      (r) =>
        r.url === '/api/estados' &&
        r.params.get('limit') === '100' &&
        r.params.get('q') === 'Mérida',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ data: [], meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' } });
  });

  it('debe consultar municipios de un estado y parroquias de un municipio por ruta jerárquica', () => {
    service.listarMunicipiosPorEstado(14).subscribe();
    const reqMun = httpMock.expectOne(
      (r) => r.url === '/api/estados/14/municipios' && r.params.get('limit') === '100',
    );
    reqMun.flush({ data: [], meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' } });

    service.listarParroquiasPorMunicipio(145).subscribe();
    const reqPar = httpMock.expectOne(
      (r) => r.url === '/api/municipios/145/parroquias' && r.params.get('limit') === '100',
    );
    reqPar.flush({ data: [], meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' } });
  });
});
