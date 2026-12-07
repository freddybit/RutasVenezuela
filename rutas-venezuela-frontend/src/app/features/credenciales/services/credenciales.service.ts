import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { OrdenDireccion, RespuestaPaginada } from '../../../shared/models/paginacion.model';
import {
  CatalogosDestinosCredencial,
  CrearCredencialPayload,
  CredencialItem,
  EstadoPase,
  TipoDestinoCredencial,
  VerificacionCredencialRespuesta,
} from '../models/credencial.model';

export interface FiltrosCredencialesConsulta {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  q?: string;
  estadoPase?: EstadoPase | '';
  tipoDestino?: TipoDestinoCredencial | '';
  desde?: string;
  hasta?: string;
  idVisitante?: number | null;
}

@Injectable({ providedIn: 'root' })
export class CredencialesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/credenciales`;

  listarCredenciales(
    filtros: FiltrosCredencialesConsulta = {},
  ): Observable<RespuestaPaginada<CredencialItem>> {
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
    if (filtros.estadoPase) {
      params = params.set('estadoPase', filtros.estadoPase);
    }
    if (filtros.tipoDestino) {
      params = params.set('tipoDestino', filtros.tipoDestino);
    }
    if (filtros.desde) {
      params = params.set('desde', filtros.desde);
    }
    if (filtros.hasta) {
      params = params.set('hasta', filtros.hasta);
    }
    if (filtros.idVisitante !== undefined && filtros.idVisitante !== null) {
      params = params.set('idVisitante', filtros.idVisitante);
    }

    return this.http.get<RespuestaPaginada<CredencialItem>>(this.baseUrl, { params });
  }

  obtenerCatalogosDestinos(): Observable<CatalogosDestinosCredencial> {
    return this.http.get<CatalogosDestinosCredencial>(`${this.baseUrl}/catalogos/destinos`);
  }

  emitirCredencial(payload: CrearCredencialPayload): Observable<CredencialItem> {
    return this.http.post<CredencialItem>(this.baseUrl, payload);
  }

  cancelarCredencial(id: number): Observable<CredencialItem> {
    return this.http.patch<CredencialItem>(`${this.baseUrl}/${id}/cancelar`, {});
  }

  marcarVencida(id: number): Observable<CredencialItem> {
    return this.http.patch<CredencialItem>(`${this.baseUrl}/${id}/vencer`, {});
  }

  verificarPorCodigo(codigo: string): Observable<VerificacionCredencialRespuesta> {
    return this.http.get<VerificacionCredencialRespuesta>(
      `${this.baseUrl}/verificar/${encodeURIComponent(codigo.trim())}`,
    );
  }

  canjearPorCodigo(codigo: string, fechaHoraCanje?: string): Observable<CredencialItem> {
    return this.http.post<CredencialItem>(
      `${this.baseUrl}/${encodeURIComponent(codigo.trim())}/canjear`,
      fechaHoraCanje ? { fechaHoraCanje } : {},
    );
  }
}
