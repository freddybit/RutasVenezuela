import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { OrdenDireccion, RespuestaPaginada } from '../../../shared/models/paginacion.model';
import {
  CompletarRecorridoRespuesta,
  CrearSelloPayload,
  CrearSelloRespuesta,
  GuardarInsigniaPayload,
  GuardarRangoPayload,
  HitoSellableItem,
  InsigniaCatalogoItem,
  InvalidarSelloRespuesta,
  MensajeEliminacionCatalogo,
  PasaporteCompleto,
  RangoExploradorCatalogoItem,
  RecorridoResumenItem,
  RutaCatalogoLigera,
  SelloBitacoraItem,
  TipoReglaInsignia,
} from '../models/pasaporte.model';

export interface FiltrosSellosConsulta {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  q?: string;
  idVisitante?: number;
  validado?: 'true' | 'false' | '';
  desde?: string;
  hasta?: string;
}

export interface FiltrosRecorridosConsulta {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  q?: string;
  idVisitante?: number;
  completado?: 'true' | 'false' | '';
}

export interface FiltrosCatalogoConsulta {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  q?: string;
  tipoRegla?: TipoReglaInsignia | '';
}

@Injectable({ providedIn: 'root' })
export class PasaporteService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/pasaporte`;

  obtenerMiPasaporte(): Observable<PasaporteCompleto> {
    return this.http.get<PasaporteCompleto>(`${this.baseUrl}/mi-pasaporte`);
  }

  obtenerPasaporteVisitante(idVisitante: number): Observable<PasaporteCompleto> {
    return this.http.get<PasaporteCompleto>(`${this.baseUrl}/visitantes/${idVisitante}`);
  }

  recalcularPasaporte(idVisitante: number): Observable<PasaporteCompleto> {
    return this.http.post<PasaporteCompleto>(
      `${this.baseUrl}/visitantes/${idVisitante}/recalcular`,
      {},
    );
  }

  listarSellos(filtros: FiltrosSellosConsulta = {}): Observable<RespuestaPaginada<SelloBitacoraItem>> {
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
    if (filtros.idVisitante !== undefined) {
      params = params.set('idVisitante', filtros.idVisitante);
    }
    if (filtros.validado) {
      params = params.set('validado', filtros.validado);
    }
    if (filtros.desde) {
      params = params.set('desde', filtros.desde);
    }
    if (filtros.hasta) {
      params = params.set('hasta', filtros.hasta);
    }

    return this.http.get<RespuestaPaginada<SelloBitacoraItem>>(`${this.baseUrl}/sellos`, { params });
  }

  listarHitosSellables(idVisitante?: number): Observable<HitoSellableItem[]> {
    let params = new HttpParams();
    if (idVisitante !== undefined) {
      params = params.set('idVisitante', idVisitante);
    }
    return this.http.get<HitoSellableItem[]>(`${this.baseUrl}/catalogos/hitos-sellables`, {
      params,
    });
  }

  registrarSello(payload: CrearSelloPayload): Observable<CrearSelloRespuesta> {
    return this.http.post<CrearSelloRespuesta>(`${this.baseUrl}/sellos`, payload);
  }

  invalidarSello(idPaso: number): Observable<InvalidarSelloRespuesta> {
    return this.http.patch<InvalidarSelloRespuesta>(
      `${this.baseUrl}/sellos/${idPaso}/invalidar`,
      {},
    );
  }

  listarRecorridos(
    filtros: FiltrosRecorridosConsulta = {},
  ): Observable<RespuestaPaginada<RecorridoResumenItem>> {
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
    if (filtros.idVisitante !== undefined) {
      params = params.set('idVisitante', filtros.idVisitante);
    }
    if (filtros.completado) {
      params = params.set('completado', filtros.completado);
    }
    return this.http.get<RespuestaPaginada<RecorridoResumenItem>>(`${this.baseUrl}/recorridos`, {
      params,
    });
  }

  completarRecorrido(
    idRuta: number,
    fechaCompletado?: string,
  ): Observable<CompletarRecorridoRespuesta> {
    return this.http.post<CompletarRecorridoRespuesta>(
      `${this.baseUrl}/recorridos/${idRuta}/completar`,
      fechaCompletado ? { fechaCompletado } : {},
    );
  }

  listarRangos(
    filtros: FiltrosCatalogoConsulta = {},
  ): Observable<RespuestaPaginada<RangoExploradorCatalogoItem>> {
    const params = this.construirParamsCatalogo(filtros);
    return this.http.get<RespuestaPaginada<RangoExploradorCatalogoItem>>(
      `${this.baseUrl}/rangos`,
      { params },
    );
  }

  crearRango(payload: GuardarRangoPayload): Observable<RangoExploradorCatalogoItem> {
    return this.http.post<RangoExploradorCatalogoItem>(`${this.baseUrl}/rangos`, payload);
  }

  actualizarRango(
    id: number,
    payload: Partial<GuardarRangoPayload>,
  ): Observable<RangoExploradorCatalogoItem> {
    return this.http.patch<RangoExploradorCatalogoItem>(`${this.baseUrl}/rangos/${id}`, payload);
  }

  eliminarRango(id: number): Observable<MensajeEliminacionCatalogo> {
    return this.http.delete<MensajeEliminacionCatalogo>(`${this.baseUrl}/rangos/${id}`);
  }

  listarInsignias(
    filtros: FiltrosCatalogoConsulta = {},
  ): Observable<RespuestaPaginada<InsigniaCatalogoItem>> {
    let params = this.construirParamsCatalogo(filtros);
    if (filtros.tipoRegla) {
      params = params.set('tipoRegla', filtros.tipoRegla);
    }
    return this.http.get<RespuestaPaginada<InsigniaCatalogoItem>>(`${this.baseUrl}/insignias`, {
      params,
    });
  }

  crearInsignia(payload: GuardarInsigniaPayload): Observable<InsigniaCatalogoItem> {
    return this.http.post<InsigniaCatalogoItem>(`${this.baseUrl}/insignias`, payload);
  }

  actualizarInsignia(
    id: number,
    payload: Partial<GuardarInsigniaPayload>,
  ): Observable<InsigniaCatalogoItem> {
    return this.http.patch<InsigniaCatalogoItem>(`${this.baseUrl}/insignias/${id}`, payload);
  }

  eliminarInsignia(id: number): Observable<MensajeEliminacionCatalogo> {
    return this.http.delete<MensajeEliminacionCatalogo>(`${this.baseUrl}/insignias/${id}`);
  }

  listarRutasCatalogo(): Observable<RutaCatalogoLigera[]> {
    return this.http.get<RutaCatalogoLigera[]>(`${this.baseUrl}/catalogos/rutas`);
  }

  private construirParamsCatalogo(filtros: FiltrosCatalogoConsulta): HttpParams {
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
    return params;
  }
}
