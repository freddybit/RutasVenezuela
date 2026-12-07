import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { OrdenDireccion, RespuestaPaginada } from '../../../shared/models/paginacion.model';
import {
  ActualizarRutaPayload,
  CatalogosRutasRespuesta,
  CrearRutaPayload,
  EstadoRuta,
  RutaDetalle,
  RutaPorHitoItem,
  RutaResumen,
} from '../models/ruta.model';

export interface FiltrosRutasConsulta {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  q?: string;
  idEstado?: number | null;
  idMunicipio?: number | null;
  categoria?: string;
  dificultad?: string;
  tipo?: 'fija' | 'dinamica' | '';
  estadoRuta?: EstadoRuta | '';
  soloFavoritas?: 'true' | 'false' | '';
  soloAsignadas?: 'true' | 'false' | '';
  soloMias?: 'true' | 'false' | '';
}

@Injectable({ providedIn: 'root' })
export class RutasService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/rutas`;

  listarRutas(filtros: FiltrosRutasConsulta = {}): Observable<RespuestaPaginada<RutaResumen>> {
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
    if (filtros.idEstado) {
      params = params.set('idEstado', filtros.idEstado);
    }
    if (filtros.idMunicipio) {
      params = params.set('idMunicipio', filtros.idMunicipio);
    }
    if (filtros.categoria) {
      params = params.set('categoria', filtros.categoria);
    }
    if (filtros.dificultad) {
      params = params.set('dificultad', filtros.dificultad);
    }
    if (filtros.tipo) {
      params = params.set('tipo', filtros.tipo);
    }
    if (filtros.estadoRuta) {
      params = params.set('estadoRuta', filtros.estadoRuta);
    }
    if (filtros.soloFavoritas) {
      params = params.set('soloFavoritas', filtros.soloFavoritas);
    }
    if (filtros.soloAsignadas) {
      params = params.set('soloAsignadas', filtros.soloAsignadas);
    }
    if (filtros.soloMias) {
      params = params.set('soloMias', filtros.soloMias);
    }

    return this.http.get<RespuestaPaginada<RutaResumen>>(this.baseUrl, { params });
  }

  obtenerCatalogos(): Observable<CatalogosRutasRespuesta> {
    return this.http.get<CatalogosRutasRespuesta>(`${this.baseUrl}/catalogos/filtros`);
  }

  obtenerDetalle(
    id: number,
    opciones: { horaSalida?: string; modoTransporte?: string } = {},
  ): Observable<RutaDetalle> {
    let params = new HttpParams();
    if (opciones.horaSalida) {
      params = params.set('horaSalida', opciones.horaSalida);
    }
    if (opciones.modoTransporte) {
      params = params.set('modoTransporte', opciones.modoTransporte);
    }
    return this.http.get<RutaDetalle>(`${this.baseUrl}/${id}`, { params });
  }

  listarPorHito(idHito: number): Observable<RutaPorHitoItem[]> {
    return this.http.get<RutaPorHitoItem[]>(`${this.baseUrl}/por-hito/${idHito}`);
  }

  crearRuta(payload: CrearRutaPayload): Observable<RutaDetalle> {
    return this.http.post<RutaDetalle>(this.baseUrl, payload);
  }

  actualizarRuta(id: number, payload: ActualizarRutaPayload): Observable<RutaDetalle> {
    return this.http.patch<RutaDetalle>(`${this.baseUrl}/${id}`, payload);
  }

  cambiarEstado(id: number, estadoRuta: EstadoRuta): Observable<RutaDetalle> {
    return this.http.patch<RutaDetalle>(`${this.baseUrl}/${id}/estado`, { estadoRuta });
  }

  agregarFavorita(id: number): Observable<{ esFavorita: boolean; idRuta: number }> {
    return this.http.post<{ esFavorita: boolean; idRuta: number }>(
      `${this.baseUrl}/${id}/favorita`,
      {},
    );
  }

  quitarFavorita(id: number): Observable<{ esFavorita: boolean; idRuta: number }> {
    return this.http.delete<{ esFavorita: boolean; idRuta: number }>(
      `${this.baseUrl}/${id}/favorita`,
    );
  }
}
