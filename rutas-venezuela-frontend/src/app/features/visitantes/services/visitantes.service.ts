import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { OrdenDireccion, RespuestaPaginada } from '../../../shared/models/paginacion.model';
import {
  ActualizarMiPerfilPayload,
  ActualizarVisitanteAdminPayload,
  CrearVisitantePayload,
  EstadoCuentaVisitante,
  GrupoSanguineo,
  RegistroVisitanteRespuesta,
  VisitanteDetalle,
  VisitanteResumen,
} from '../models/visitante.model';

export interface FiltrosVisitantesConsulta {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  q?: string;
  estadoCuenta?: EstadoCuentaVisitante | '';
  grupoSanguineo?: GrupoSanguineo | '';
  conAccesibilidad?: 'true' | 'false' | '';
}

@Injectable({ providedIn: 'root' })
export class VisitantesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/visitantes`;

  registrarPublico(payload: CrearVisitantePayload): Observable<RegistroVisitanteRespuesta> {
    return this.http.post<RegistroVisitanteRespuesta>(`${this.baseUrl}/registro`, payload);
  }

  obtenerMiPerfil(): Observable<VisitanteDetalle> {
    return this.http.get<VisitanteDetalle>(`${this.baseUrl}/mi-perfil`);
  }

  actualizarMiPerfil(payload: ActualizarMiPerfilPayload): Observable<VisitanteDetalle> {
    return this.http.patch<VisitanteDetalle>(`${this.baseUrl}/mi-perfil`, payload);
  }

  listarVisitantes(
    filtros: FiltrosVisitantesConsulta = {},
  ): Observable<RespuestaPaginada<VisitanteResumen>> {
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
    if (filtros.estadoCuenta) {
      params = params.set('estadoCuenta', filtros.estadoCuenta);
    }
    if (filtros.grupoSanguineo) {
      params = params.set('grupoSanguineo', filtros.grupoSanguineo);
    }
    if (filtros.conAccesibilidad) {
      params = params.set('conAccesibilidad', filtros.conAccesibilidad);
    }

    return this.http.get<RespuestaPaginada<VisitanteResumen>>(this.baseUrl, { params });
  }

  obtenerVisitante(id: number): Observable<VisitanteDetalle> {
    return this.http.get<VisitanteDetalle>(`${this.baseUrl}/${id}`);
  }

  crearVisitante(payload: CrearVisitantePayload): Observable<VisitanteDetalle> {
    return this.http.post<VisitanteDetalle>(this.baseUrl, payload);
  }

  actualizarVisitante(
    id: number,
    payload: ActualizarVisitanteAdminPayload,
  ): Observable<VisitanteDetalle> {
    return this.http.patch<VisitanteDetalle>(`${this.baseUrl}/${id}`, payload);
  }

  cambiarEstado(id: number, estadoCuenta: EstadoCuentaVisitante): Observable<VisitanteDetalle> {
    return this.http.patch<VisitanteDetalle>(`${this.baseUrl}/${id}/estado`, { estadoCuenta });
  }
}
