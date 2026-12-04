import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { RespuestaPaginada } from '../../../shared/models/paginacion.model';
import {
  ActualizarIncidenciaPreliminarPayload,
  CatalogosIncidencias,
  CrearIncidenciaPayload,
  FiltroIncidencias,
  IncidenciaDetalle,
  IncidenciaResumen,
  ProrrogarIncidenciaPayload,
  VerificarIncidenciaPayload,
} from '../models/incidencia.model';

/** Servicio HTTP para reportes de incidencias en ruta (`[REQ-18]`, `[REQ-19]`, `D-33`). */
@Injectable({ providedIn: 'root' })
export class IncidenciasService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/incidencias`;

  obtenerCatalogos(): Observable<CatalogosIncidencias> {
    return this.http.get<CatalogosIncidencias>(`${this.baseUrl}/catalogos`);
  }

  listar(filtros: FiltroIncidencias = {}): Observable<RespuestaPaginada<IncidenciaResumen>> {
    let params = new HttpParams();
    if (filtros.page !== undefined) params = params.set('page', String(filtros.page));
    if (filtros.limit !== undefined) params = params.set('limit', String(filtros.limit));
    if (filtros.sortBy) params = params.set('sortBy', filtros.sortBy);
    if (filtros.order) params = params.set('order', filtros.order);
    if (filtros.q?.trim()) params = params.set('q', filtros.q.trim());
    if (filtros.estadoOperativo) params = params.set('estadoOperativo', filtros.estadoOperativo);
    if (filtros.nivelSeveridad) params = params.set('nivelSeveridad', filtros.nivelSeveridad);
    if (filtros.tipoAfectado) params = params.set('tipoAfectado', filtros.tipoAfectado);
    if (filtros.idHito !== undefined) params = params.set('idHito', String(filtros.idHito));
    if (filtros.idInfraestructuraFisica !== undefined) {
      params = params.set('idInfraestructuraFisica', String(filtros.idInfraestructuraFisica));
    }
    if (filtros.desde) params = params.set('desde', filtros.desde);
    if (filtros.hasta) params = params.set('hasta', filtros.hasta);
    if (filtros.soloMios) params = params.set('soloMios', 'true');
    if (filtros.competencia) params = params.set('competencia', filtros.competencia);
    if (filtros.vencidos) params = params.set('vencidos', 'true');

    return this.http.get<RespuestaPaginada<IncidenciaResumen>>(this.baseUrl, { params });
  }

  obtenerPorId(id: number): Observable<IncidenciaDetalle> {
    return this.http.get<IncidenciaDetalle>(`${this.baseUrl}/${id}`);
  }

  crear(payload: CrearIncidenciaPayload): Observable<IncidenciaDetalle> {
    return this.http.post<IncidenciaDetalle>(this.baseUrl, payload);
  }

  actualizarPreliminar(
    id: number,
    payload: ActualizarIncidenciaPreliminarPayload,
  ): Observable<IncidenciaDetalle> {
    return this.http.patch<IncidenciaDetalle>(`${this.baseUrl}/${id}`, payload);
  }

  verificar(id: number, payload: VerificarIncidenciaPayload): Observable<IncidenciaDetalle> {
    return this.http.patch<IncidenciaDetalle>(`${this.baseUrl}/${id}/verificar`, payload);
  }

  prorrogar(id: number, payload: ProrrogarIncidenciaPayload): Observable<IncidenciaDetalle> {
    return this.http.patch<IncidenciaDetalle>(`${this.baseUrl}/${id}/prorrogar`, payload);
  }

  cerrar(id: number): Observable<IncidenciaDetalle> {
    return this.http.patch<IncidenciaDetalle>(`${this.baseUrl}/${id}/cerrar`, {});
  }
}
