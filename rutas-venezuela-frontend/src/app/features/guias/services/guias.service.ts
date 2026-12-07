import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { RespuestaPaginada } from '../../../shared/models/paginacion.model';
import { RespuestaEliminacion } from '../../territorio/services/territorio-admin.service';
import {
  ActualizarGuiaPayload,
  CatalogosGuiasRespuesta,
  CrearGuiaPayload,
  GuiaDetalle,
  GuiaResumen,
  MiGuiaRespuesta,
  ParametrosConsultaGuias,
} from '../models/guia.model';

/** Servicio HTTP para guías turísticos, zonas `trabaja`, adscripción `sirve` y `/mi-guia`. */
@Injectable({ providedIn: 'root' })
export class GuiasService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/guias`;

  obtenerCatalogos(): Observable<CatalogosGuiasRespuesta> {
    return this.http.get<CatalogosGuiasRespuesta>(`${this.baseUrl}/catalogos`);
  }

  listarGuias(filtros: ParametrosConsultaGuias = {}): Observable<RespuestaPaginada<GuiaResumen>> {
    let params = new HttpParams();
    if (filtros.page !== undefined) params = params.set('page', String(filtros.page));
    if (filtros.limit !== undefined) params = params.set('limit', String(filtros.limit));
    if (filtros.sortBy) params = params.set('sortBy', filtros.sortBy);
    if (filtros.order) params = params.set('order', filtros.order);
    if (filtros.q?.trim()) params = params.set('q', filtros.q.trim());
    if (filtros.especialidad) params = params.set('especialidad', filtros.especialidad);
    if (filtros.idioma) params = params.set('idioma', filtros.idioma);
    if (filtros.idEstado) params = params.set('idEstado', String(filtros.idEstado));
    if (filtros.idMunicipio) params = params.set('idMunicipio', String(filtros.idMunicipio));
    if (filtros.idRuta) params = params.set('idRuta', String(filtros.idRuta));
    if (filtros.tarifaMin !== undefined && filtros.tarifaMin !== null) {
      params = params.set('tarifaMin', String(filtros.tarifaMin));
    }
    if (filtros.tarifaMax !== undefined && filtros.tarifaMax !== null) {
      params = params.set('tarifaMax', String(filtros.tarifaMax));
    }
    if (filtros.aniosMin !== undefined && filtros.aniosMin !== null) {
      params = params.set('aniosMin', String(filtros.aniosMin));
    }
    return this.http.get<RespuestaPaginada<GuiaResumen>>(this.baseUrl, { params });
  }

  obtenerGuia(id: number): Observable<GuiaDetalle> {
    return this.http.get<GuiaDetalle>(`${this.baseUrl}/${id}`);
  }

  crearGuia(payload: CrearGuiaPayload): Observable<GuiaDetalle> {
    return this.http.post<GuiaDetalle>(this.baseUrl, payload);
  }

  actualizarGuia(id: number, payload: ActualizarGuiaPayload): Observable<GuiaDetalle> {
    return this.http.patch<GuiaDetalle>(`${this.baseUrl}/${id}`, payload);
  }

  eliminarGuia(id: number): Observable<RespuestaEliminacion> {
    return this.http.delete<RespuestaEliminacion>(`${this.baseUrl}/${id}`);
  }

  sincronizarRutasGuia(idGuia: number, rutasIds: number[]): Observable<GuiaDetalle> {
    return this.http.put<GuiaDetalle>(`${this.baseUrl}/${idGuia}/rutas`, { rutasIds });
  }

  obtenerMiPerfil(): Observable<MiGuiaRespuesta> {
    return this.http.get<MiGuiaRespuesta>(`${this.baseUrl}/mi-perfil`);
  }

  actualizarMiPerfil(payload: ActualizarGuiaPayload): Observable<MiGuiaRespuesta> {
    return this.http.patch<MiGuiaRespuesta>(`${this.baseUrl}/mi-perfil`, payload);
  }

  agregarMiRuta(idRuta: number): Observable<GuiaDetalle> {
    return this.http.post<GuiaDetalle>(`${this.baseUrl}/mi-perfil/rutas`, { idRuta });
  }

  eliminarMiRuta(idRuta: number): Observable<{ mensaje: string; idGuia: number; idRuta: number }> {
    return this.http.delete<{ mensaje: string; idGuia: number; idRuta: number }>(
      `${this.baseUrl}/mi-perfil/rutas/${idRuta}`,
    );
  }
}
