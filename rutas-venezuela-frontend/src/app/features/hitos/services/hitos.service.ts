import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { RespuestaPaginada } from '../../../shared/models/paginacion.model';
import {
  ActualizarHitoPayload,
  CategoriaHitoConteo,
  ConsultarHitosQuery,
  CrearHitoPayload,
  EstadoOperativoHito,
  HitoDetalle,
  HitoResumen,
  MensajeEliminacionHito,
  RespuestaCambioEstadoHito,
  RespuestaMismaCoordenada,
  VerificacionNombreHito,
} from '../models/hito.model';

@Injectable({ providedIn: 'root' })
export class HitosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/hitos`;

  listar(query: ConsultarHitosQuery = {}): Observable<RespuestaPaginada<HitoResumen>> {
    let params = new HttpParams();
    if (query.page !== undefined) params = params.set('page', String(query.page));
    if (query.limit !== undefined) params = params.set('limit', String(query.limit));
    if (query.sortBy) params = params.set('sortBy', query.sortBy);
    if (query.order) params = params.set('order', query.order);
    if (query.q && query.q.trim().length > 0) params = params.set('q', query.q.trim());
    if (query.idEstado) params = params.set('idEstado', String(query.idEstado));
    if (query.idMunicipio) params = params.set('idMunicipio', String(query.idMunicipio));
    if (query.idParroquia) params = params.set('idParroquia', String(query.idParroquia));
    if (query.estadoOperativo) params = params.set('estadoOperativo', query.estadoOperativo);
    if (query.categoria && query.categoria.trim().length > 0) {
      params = params.set('categoria', query.categoria.trim().toLowerCase());
    }
    if (query.libreAcceso !== undefined && query.libreAcceso !== null) {
      params = params.set('libreAcceso', String(query.libreAcceso));
    }
    if (query.competencia === 'mia') {
      params = params.set('competencia', 'mia');
    }

    return this.http.get<RespuestaPaginada<HitoResumen>>(this.baseUrl, { params });
  }

  listarCategorias(filtros?: {
    idEstado?: number | null;
    idMunicipio?: number | null;
    idParroquia?: number | null;
  }): Observable<{ data: CategoriaHitoConteo[] }> {
    let params = new HttpParams();
    if (filtros?.idEstado) params = params.set('idEstado', String(filtros.idEstado));
    if (filtros?.idMunicipio) params = params.set('idMunicipio', String(filtros.idMunicipio));
    if (filtros?.idParroquia) params = params.set('idParroquia', String(filtros.idParroquia));
    return this.http.get<{ data: CategoriaHitoConteo[] }>(`${this.baseUrl}/categorias`, {
      params,
    });
  }

  verificarNombre(
    idParroquia: number,
    nombre: string,
    excluirIdHito?: number,
  ): Observable<VerificacionNombreHito> {
    let params = new HttpParams()
      .set('idParroquia', String(idParroquia))
      .set('nombre', nombre.trim());
    if (excluirIdHito !== undefined) {
      params = params.set('excluirIdHito', String(excluirIdHito));
    }
    return this.http.get<VerificacionNombreHito>(`${this.baseUrl}/verificar-nombre`, { params });
  }

  buscarMismaCoordenada(
    latitud: number,
    longitud: number,
    excluirIdHito?: number,
  ): Observable<RespuestaMismaCoordenada> {
    let params = new HttpParams()
      .set('latitud', String(latitud))
      .set('longitud', String(longitud));
    if (excluirIdHito !== undefined) {
      params = params.set('excluirIdHito', String(excluirIdHito));
    }
    return this.http.get<RespuestaMismaCoordenada>(`${this.baseUrl}/misma-coordenada`, {
      params,
    });
  }

  obtener(id: number): Observable<HitoDetalle> {
    return this.http.get<HitoDetalle>(`${this.baseUrl}/${id}`);
  }

  crear(payload: CrearHitoPayload): Observable<HitoDetalle> {
    return this.http.post<HitoDetalle>(this.baseUrl, payload);
  }

  actualizar(id: number, payload: ActualizarHitoPayload): Observable<RespuestaCambioEstadoHito> {
    return this.http.patch<RespuestaCambioEstadoHito>(`${this.baseUrl}/${id}`, payload);
  }

  cambiarEstado(
    id: number,
    estadoOperativo: EstadoOperativoHito,
  ): Observable<RespuestaCambioEstadoHito> {
    return this.http.patch<RespuestaCambioEstadoHito>(`${this.baseUrl}/${id}/estado`, {
      estadoOperativo,
    });
  }

  cerrarPermanentemente(id: number): Observable<MensajeEliminacionHito> {
    return this.http.delete<MensajeEliminacionHito>(`${this.baseUrl}/${id}`);
  }
}
