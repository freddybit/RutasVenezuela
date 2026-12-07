import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { RespuestaPaginada } from '../../../shared/models/paginacion.model';
import { RespuestaEliminacion } from '../../territorio/services/territorio-admin.service';
import {
  ActualizarComercioPayload,
  CatalogosComerciosRespuesta,
  ComercioDetalle,
  ComercioResumen,
  CrearComercioPayload,
  HorarioComercioItem,
  MiComercioRespuesta,
  ParametrosConsultaComercios,
} from '../models/comercio.model';

/** Servicio HTTP para comercios aliados, ubicación 3D, horarios `disponible` y `/mi-comercio`. */
@Injectable({ providedIn: 'root' })
export class ComerciosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/comercios`;

  obtenerCatalogos(): Observable<CatalogosComerciosRespuesta> {
    return this.http.get<CatalogosComerciosRespuesta>(`${this.baseUrl}/catalogos`);
  }

  listarComercios(
    filtros: ParametrosConsultaComercios = {},
  ): Observable<RespuestaPaginada<ComercioResumen>> {
    let params = new HttpParams();
    if (filtros.page !== undefined) params = params.set('page', String(filtros.page));
    if (filtros.limit !== undefined) params = params.set('limit', String(filtros.limit));
    if (filtros.sortBy) params = params.set('sortBy', filtros.sortBy);
    if (filtros.order) params = params.set('order', filtros.order);
    if (filtros.q?.trim()) params = params.set('q', filtros.q.trim());
    if (filtros.categoriaComercial) {
      params = params.set('categoriaComercial', filtros.categoriaComercial);
    }
    if (filtros.diaSemana) params = params.set('diaSemana', filtros.diaSemana);
    if (filtros.aforoMin !== undefined && filtros.aforoMin !== null) {
      params = params.set('aforoMin', String(filtros.aforoMin));
    }
    return this.http.get<RespuestaPaginada<ComercioResumen>>(this.baseUrl, { params });
  }

  obtenerComercio(id: number): Observable<ComercioDetalle> {
    return this.http.get<ComercioDetalle>(`${this.baseUrl}/${id}`);
  }

  crearComercio(payload: CrearComercioPayload): Observable<ComercioDetalle> {
    return this.http.post<ComercioDetalle>(this.baseUrl, payload);
  }

  actualizarComercio(id: number, payload: ActualizarComercioPayload): Observable<ComercioDetalle> {
    return this.http.patch<ComercioDetalle>(`${this.baseUrl}/${id}`, payload);
  }

  eliminarComercio(id: number): Observable<RespuestaEliminacion> {
    return this.http.delete<RespuestaEliminacion>(`${this.baseUrl}/${id}`);
  }

  sincronizarHorarios(
    idComercio: number,
    horarios: HorarioComercioItem[],
  ): Observable<ComercioDetalle> {
    return this.http.put<ComercioDetalle>(`${this.baseUrl}/${idComercio}/horarios`, { horarios });
  }

  obtenerMiComercio(): Observable<MiComercioRespuesta> {
    return this.http.get<MiComercioRespuesta>(`${this.baseUrl}/mi-comercio`);
  }

  actualizarMiComercio(payload: ActualizarComercioPayload): Observable<MiComercioRespuesta> {
    return this.http.patch<MiComercioRespuesta>(`${this.baseUrl}/mi-comercio`, payload);
  }

  sincronizarMisHorarios(horarios: HorarioComercioItem[]): Observable<ComercioDetalle> {
    return this.http.put<ComercioDetalle>(`${this.baseUrl}/mi-comercio/horarios`, { horarios });
  }
}
