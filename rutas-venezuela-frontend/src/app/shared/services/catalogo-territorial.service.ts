import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { RespuestaPaginada } from '../models/paginacion.model';
import {
  EstadoResumen,
  HorarioResumen,
  MunicipioResumen,
  ParametrosConsultaHorarios,
  ParametrosConsultaTerritorio,
  ParroquiaResumen,
} from '../models/territorio.model';

/**
 * Servicio compartido de solo lectura para catálogos territoriales en cascada (`D-18`)
 * y catálogo maestro de horarios, reutilizable en toda la aplicación.
 */
@Injectable({ providedIn: 'root' })
export class CatalogoTerritorialService {
  private readonly http = inject(HttpClient);

  listarEstados(
    filtros: ParametrosConsultaTerritorio = {},
  ): Observable<RespuestaPaginada<EstadoResumen>> {
    const params = this.construirParams({ limit: 100, sortBy: 'nombre', order: 'ASC', ...filtros });
    return this.http.get<RespuestaPaginada<EstadoResumen>>(`${environment.apiUrl}/estados`, {
      params,
    });
  }

  listarMunicipiosPorEstado(
    idEstado: number,
    filtros: ParametrosConsultaTerritorio = {},
  ): Observable<RespuestaPaginada<MunicipioResumen>> {
    const params = this.construirParams({ limit: 100, sortBy: 'nombre', order: 'ASC', ...filtros });
    return this.http.get<RespuestaPaginada<MunicipioResumen>>(
      `${environment.apiUrl}/estados/${idEstado}/municipios`,
      { params },
    );
  }

  listarTodosMunicipios(
    filtros: ParametrosConsultaTerritorio & { idEstado?: number } = {},
  ): Observable<RespuestaPaginada<MunicipioResumen>> {
    let params = this.construirParams({ limit: 100, sortBy: 'nombre', order: 'ASC', ...filtros });
    if (filtros.idEstado !== undefined) {
      params = params.set('idEstado', String(filtros.idEstado));
    }
    return this.http.get<RespuestaPaginada<MunicipioResumen>>(`${environment.apiUrl}/municipios`, {
      params,
    });
  }

  listarParroquiasPorMunicipio(
    idMunicipio: number,
    filtros: ParametrosConsultaTerritorio = {},
  ): Observable<RespuestaPaginada<ParroquiaResumen>> {
    const params = this.construirParams({ limit: 100, sortBy: 'nombre', order: 'ASC', ...filtros });
    return this.http.get<RespuestaPaginada<ParroquiaResumen>>(
      `${environment.apiUrl}/municipios/${idMunicipio}/parroquias`,
      { params },
    );
  }

  listarHorarios(
    filtros: ParametrosConsultaHorarios = {},
  ): Observable<RespuestaPaginada<HorarioResumen>> {
    let params = this.construirParams({
      limit: 100,
      sortBy: 'diaSemana',
      order: 'ASC',
      ...filtros,
    });
    if (filtros.diaSemana) {
      params = params.set('diaSemana', filtros.diaSemana);
    }
    return this.http.get<RespuestaPaginada<HorarioResumen>>(`${environment.apiUrl}/horarios`, {
      params,
    });
  }

  private construirParams(filtros: ParametrosConsultaTerritorio): HttpParams {
    let params = new HttpParams();
    if (filtros.page !== undefined) params = params.set('page', String(filtros.page));
    if (filtros.limit !== undefined) params = params.set('limit', String(filtros.limit));
    if (filtros.sortBy) params = params.set('sortBy', filtros.sortBy);
    if (filtros.order) params = params.set('order', filtros.order);
    if (filtros.q && filtros.q.trim().length > 0) params = params.set('q', filtros.q.trim());
    return params;
  }
}
