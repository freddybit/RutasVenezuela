import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ActividadDetalle,
  ActualizarActividadPayload,
  ActualizarCronogramaPayload,
  ConsultarActividadesQuery,
  ConsultarCronogramasQuery,
  CrearActividadPayload,
  CrearCronogramaPayload,
  CronogramaDetalle,
  MensajeEliminacionActividad,
  MensajeEliminacionCronograma,
  RespuestaActividadesHito,
  RespuestaCronogramasHito,
  ResultadoFinalizacionVencidos,
  TipoActividadConteo,
} from '../models/cronograma.model';

@Injectable({ providedIn: 'root' })
export class CronogramasService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  listarCronogramas(
    idHito: number,
    query: ConsultarCronogramasQuery = {},
  ): Observable<RespuestaCronogramasHito> {
    let params = new HttpParams();
    if (query.page !== undefined) params = params.set('page', String(query.page));
    if (query.limit !== undefined) params = params.set('limit', String(query.limit));
    if (query.sortBy) params = params.set('sortBy', query.sortBy);
    if (query.order) params = params.set('order', query.order);
    if (query.q && query.q.trim().length > 0) params = params.set('q', query.q.trim());
    if (query.estado) params = params.set('estado', query.estado);
    if (query.desde) params = params.set('desde', query.desde);
    if (query.hasta) params = params.set('hasta', query.hasta);

    return this.http.get<RespuestaCronogramasHito>(`${this.apiUrl}/hitos/${idHito}/cronogramas`, {
      params,
    });
  }

  obtenerCronograma(id: number): Observable<CronogramaDetalle> {
    return this.http.get<CronogramaDetalle>(`${this.apiUrl}/cronogramas/${id}`);
  }

  crearCronograma(
    idHito: number,
    payload: CrearCronogramaPayload,
  ): Observable<CronogramaDetalle> {
    return this.http.post<CronogramaDetalle>(`${this.apiUrl}/hitos/${idHito}/cronogramas`, payload);
  }

  actualizarCronograma(
    id: number,
    payload: ActualizarCronogramaPayload,
  ): Observable<CronogramaDetalle> {
    return this.http.patch<CronogramaDetalle>(`${this.apiUrl}/cronogramas/${id}`, payload);
  }

  eliminarCronograma(id: number): Observable<MensajeEliminacionCronograma> {
    return this.http.delete<MensajeEliminacionCronograma>(`${this.apiUrl}/cronogramas/${id}`);
  }

  finalizarVencidos(): Observable<ResultadoFinalizacionVencidos> {
    return this.http.post<ResultadoFinalizacionVencidos>(
      `${this.apiUrl}/cronogramas/finalizar-vencidos`,
      {},
    );
  }

  listarActividades(
    idHito: number,
    query: ConsultarActividadesQuery = {},
  ): Observable<RespuestaActividadesHito> {
    let params = new HttpParams();
    if (query.page !== undefined) params = params.set('page', String(query.page));
    if (query.limit !== undefined) params = params.set('limit', String(query.limit));
    if (query.sortBy) params = params.set('sortBy', query.sortBy);
    if (query.order) params = params.set('order', query.order);
    if (query.idCronograma !== undefined && query.idCronograma !== null) {
      params = params.set('idCronograma', String(query.idCronograma));
    }
    if (query.q && query.q.trim().length > 0) params = params.set('q', query.q.trim());
    if (query.desde) params = params.set('desde', query.desde);
    if (query.hasta) params = params.set('hasta', query.hasta);
    if (query.tipo && query.tipo.trim().length > 0) {
      params = params.set('tipo', query.tipo.trim().toLowerCase());
    }
    if (query.estado) params = params.set('estado', query.estado);

    return this.http.get<RespuestaActividadesHito>(`${this.apiUrl}/hitos/${idHito}/actividades`, {
      params,
    });
  }

  listarTiposActividad(filtros?: {
    idHito?: number;
    idCronograma?: number;
  }): Observable<{ data: TipoActividadConteo[] }> {
    let params = new HttpParams();
    if (filtros?.idHito) params = params.set('idHito', String(filtros.idHito));
    if (filtros?.idCronograma) params = params.set('idCronograma', String(filtros.idCronograma));

    return this.http.get<{ data: TipoActividadConteo[] }>(`${this.apiUrl}/actividades/tipos`, {
      params,
    });
  }

  obtenerActividad(id: number): Observable<ActividadDetalle> {
    return this.http.get<ActividadDetalle>(`${this.apiUrl}/actividades/${id}`);
  }

  crearActividad(
    idCronograma: number,
    payload: CrearActividadPayload,
  ): Observable<ActividadDetalle> {
    return this.http.post<ActividadDetalle>(
      `${this.apiUrl}/cronogramas/${idCronograma}/actividades`,
      payload,
    );
  }

  actualizarActividad(
    id: number,
    payload: ActualizarActividadPayload,
  ): Observable<ActividadDetalle> {
    return this.http.patch<ActividadDetalle>(`${this.apiUrl}/actividades/${id}`, payload);
  }

  cancelarActividad(id: number): Observable<ActividadDetalle> {
    return this.http.patch<ActividadDetalle>(`${this.apiUrl}/actividades/${id}/cancelar`, {});
  }

  eliminarActividad(id: number): Observable<MensajeEliminacionActividad> {
    return this.http.delete<MensajeEliminacionActividad>(`${this.apiUrl}/actividades/${id}`);
  }
}
