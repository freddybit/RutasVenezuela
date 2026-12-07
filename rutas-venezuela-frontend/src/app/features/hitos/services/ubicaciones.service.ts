import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { RespuestaPaginada } from '../../../shared/models/paginacion.model';
import {
  ConsultarUbicacionesQuery,
  ResultadoObtenerOCrearUbicacion,
  UbicacionHitoPayload,
  UbicacionResumen,
} from '../models/hito.model';

@Injectable({ providedIn: 'root' })
export class UbicacionesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/ubicaciones`;

  listar(query: ConsultarUbicacionesQuery = {}): Observable<RespuestaPaginada<UbicacionResumen>> {
    let params = new HttpParams();
    if (query.page !== undefined) params = params.set('page', String(query.page));
    if (query.limit !== undefined) params = params.set('limit', String(query.limit));
    if (query.sortBy) params = params.set('sortBy', query.sortBy);
    if (query.order) params = params.set('order', query.order);
    if (query.q && query.q.trim().length > 0) params = params.set('q', query.q.trim());
    if (query.soloSinUso) params = params.set('soloSinUso', 'true');
    return this.http.get<RespuestaPaginada<UbicacionResumen>>(this.baseUrl, { params });
  }

  obtener(id: number): Observable<UbicacionResumen> {
    return this.http.get<UbicacionResumen>(`${this.baseUrl}/${id}`);
  }

  obtenerOCrear(payload: UbicacionHitoPayload): Observable<ResultadoObtenerOCrearUbicacion> {
    return this.http.post<ResultadoObtenerOCrearUbicacion>(
      `${this.baseUrl}/obtener-o-crear`,
      payload,
    );
  }

  actualizar(
    id: number,
    payload: Partial<UbicacionHitoPayload>,
  ): Observable<UbicacionResumen> {
    return this.http.patch<UbicacionResumen>(`${this.baseUrl}/${id}`, payload);
  }

  eliminar(id: number): Observable<{ mensaje: string; id: number }> {
    return this.http.delete<{ mensaje: string; id: number }>(`${this.baseUrl}/${id}`);
  }
}
