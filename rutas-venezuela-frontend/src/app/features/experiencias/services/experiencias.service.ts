import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { RespuestaPaginada } from '../../../shared/models/paginacion.model';
import { RespuestaEliminacion } from '../../territorio/services/territorio-admin.service';
import {
  ActualizarExperienciaPayload,
  CatalogosExperienciasRespuesta,
  CrearExperienciaPayload,
  ExperienciaDetalle,
  ExperienciaResumen,
  ParametrosConsultaExperiencias,
} from '../models/experiencia.model';

/** Servicio HTTP para experiencias turísticas promocionales y promociones vigentes (`[REQ-13]`..`[REQ-15]`, `[REQ-29]`). */
@Injectable({ providedIn: 'root' })
export class ExperienciasService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/experiencias`;

  obtenerCatalogos(): Observable<CatalogosExperienciasRespuesta> {
    return this.http.get<CatalogosExperienciasRespuesta>(`${this.baseUrl}/catalogos`);
  }

  listarExperiencias(
    filtros: ParametrosConsultaExperiencias = {},
  ): Observable<RespuestaPaginada<ExperienciaResumen>> {
    const params = this.construirParams(filtros, true);
    return this.http.get<RespuestaPaginada<ExperienciaResumen>>(this.baseUrl, { params });
  }

  listarVigentes(
    filtros: ParametrosConsultaExperiencias = {},
  ): Observable<RespuestaPaginada<ExperienciaResumen>> {
    const params = this.construirParams(filtros, false);
    return this.http.get<RespuestaPaginada<ExperienciaResumen>>(`${this.baseUrl}/vigentes`, {
      params,
    });
  }

  obtenerDetalle(id: number): Observable<ExperienciaDetalle> {
    return this.http.get<ExperienciaDetalle>(`${this.baseUrl}/${id}`);
  }

  crearExperiencia(payload: CrearExperienciaPayload): Observable<ExperienciaDetalle> {
    return this.http.post<ExperienciaDetalle>(this.baseUrl, payload);
  }

  actualizarExperiencia(
    id: number,
    payload: ActualizarExperienciaPayload,
  ): Observable<ExperienciaDetalle> {
    return this.http.patch<ExperienciaDetalle>(`${this.baseUrl}/${id}`, payload);
  }

  finalizarExperiencia(id: number): Observable<ExperienciaDetalle> {
    return this.http.patch<ExperienciaDetalle>(`${this.baseUrl}/${id}/finalizar`, {});
  }

  eliminarExperiencia(id: number): Observable<RespuestaEliminacion> {
    return this.http.delete<RespuestaEliminacion>(`${this.baseUrl}/${id}`);
  }

  private construirParams(
    filtros: ParametrosConsultaExperiencias,
    incluirVigencia: boolean,
  ): HttpParams {
    let params = new HttpParams();
    if (filtros.page !== undefined) params = params.set('page', String(filtros.page));
    if (filtros.limit !== undefined) params = params.set('limit', String(filtros.limit));
    if (filtros.sortBy) params = params.set('sortBy', filtros.sortBy);
    if (filtros.order) params = params.set('order', filtros.order);
    if (filtros.q?.trim()) params = params.set('q', filtros.q.trim());
    if (incluirVigencia && filtros.vigencia) params = params.set('vigencia', filtros.vigencia);
    if (filtros.idRuta) params = params.set('idRuta', String(filtros.idRuta));
    if (filtros.idHito) params = params.set('idHito', String(filtros.idHito));
    if (filtros.idComercio) params = params.set('idComercio', String(filtros.idComercio));
    if (filtros.idGuia) params = params.set('idGuia', String(filtros.idGuia));
    if (filtros.idEstado) params = params.set('idEstado', String(filtros.idEstado));
    if (filtros.idMunicipio) params = params.set('idMunicipio', String(filtros.idMunicipio));
    if (filtros.conDescuento) params = params.set('conDescuento', filtros.conDescuento);
    if (filtros.soloMias) params = params.set('soloMias', 'true');
    if (filtros.competencia) params = params.set('competencia', filtros.competencia);
    if (filtros.precioMin !== undefined && filtros.precioMin !== null) {
      params = params.set('precioMin', String(filtros.precioMin));
    }
    if (filtros.precioMax !== undefined && filtros.precioMax !== null) {
      params = params.set('precioMax', String(filtros.precioMax));
    }
    if (filtros.cupoMin !== undefined && filtros.cupoMin !== null) {
      params = params.set('cupoMin', String(filtros.cupoMin));
    }
    if (filtros.codigoPromocional?.trim()) {
      params = params.set('codigoPromocional', filtros.codigoPromocional.trim().toUpperCase());
    }
    return params;
  }
}
