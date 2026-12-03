import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { OrdenDireccion, RespuestaPaginada } from '../../../shared/models/paginacion.model';
import {
  ActualizarResenaPayload,
  CrearResenaPayload,
  DestinosElegiblesResena,
  EstadoResena,
  ResenaItem,
  TipoDestinoResena,
} from '../models/resena.model';

export interface FiltrosResenasConsulta {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  q?: string;
  tipoDestino?: TipoDestinoResena | '';
  calificacionMin?: number | null;
  estado?: EstadoResena | '';
  mias?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ResenasService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/resenas`;

  listarResenas(filtros: FiltrosResenasConsulta = {}): Observable<RespuestaPaginada<ResenaItem>> {
    let params = new HttpParams();
    if (filtros.page !== undefined) {
      params = params.set('page', filtros.page);
    }
    if (filtros.limit !== undefined) {
      params = params.set('limit', filtros.limit);
    }
    if (filtros.sortBy) {
      params = params.set('sortBy', filtros.sortBy);
    }
    if (filtros.order) {
      params = params.set('order', filtros.order);
    }
    if (filtros.q?.trim()) {
      params = params.set('q', filtros.q.trim());
    }
    if (filtros.tipoDestino) {
      params = params.set('tipoDestino', filtros.tipoDestino);
    }
    if (filtros.calificacionMin !== undefined && filtros.calificacionMin !== null) {
      params = params.set('calificacionMin', filtros.calificacionMin);
    }
    if (filtros.estado) {
      params = params.set('estado', filtros.estado);
    }
    if (filtros.mias) {
      params = params.set('mias', 'true');
    }

    return this.http.get<RespuestaPaginada<ResenaItem>>(this.baseUrl, { params });
  }

  obtenerElegibles(): Observable<DestinosElegiblesResena> {
    return this.http.get<DestinosElegiblesResena>(`${this.baseUrl}/elegibles`);
  }

  crearResena(payload: CrearResenaPayload): Observable<ResenaItem> {
    return this.http.post<ResenaItem>(this.baseUrl, payload);
  }

  actualizarResena(id: number, payload: ActualizarResenaPayload): Observable<ResenaItem> {
    return this.http.patch<ResenaItem>(`${this.baseUrl}/${id}`, payload);
  }

  moderarResena(id: number, estadoResenia: EstadoResena): Observable<ResenaItem> {
    return this.http.patch<ResenaItem>(`${this.baseUrl}/${id}/moderar`, { estadoResenia });
  }
}
