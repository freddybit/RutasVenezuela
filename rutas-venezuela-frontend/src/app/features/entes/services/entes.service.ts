import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { RespuestaPaginada } from '../../../shared/models/paginacion.model';
import { RespuestaEliminacion } from '../../territorio/services/territorio-admin.service';
import {
  ActualizarEntePayload,
  CrearEntePayload,
  EnteDetalle,
  EnteResumen,
  MiEnteRespuesta,
  ParametrosConsultaEntes,
} from '../models/ente.model';

/** Servicio HTTP para entes públicos patrimoniales, competencias y vista `/mi-ente`. */
@Injectable({ providedIn: 'root' })
export class EntesService {
  private readonly http = inject(HttpClient);

  obtenerMiEnte(): Observable<MiEnteRespuesta> {
    return this.http.get<MiEnteRespuesta>(`${environment.apiUrl}/entes/mi-ente`);
  }

  listarEntes(filtros: ParametrosConsultaEntes = {}): Observable<RespuestaPaginada<EnteResumen>> {
    let params = new HttpParams();
    if (filtros.page !== undefined) params = params.set('page', String(filtros.page));
    if (filtros.limit !== undefined) params = params.set('limit', String(filtros.limit));
    if (filtros.sortBy) params = params.set('sortBy', filtros.sortBy);
    if (filtros.order) params = params.set('order', filtros.order);
    if (filtros.q && filtros.q.trim().length > 0) params = params.set('q', filtros.q.trim());
    if (filtros.nivelTerritorial) {
      params = params.set('nivelTerritorial', filtros.nivelTerritorial);
    }
    if (filtros.idEstado) params = params.set('idEstado', String(filtros.idEstado));
    if (filtros.idMunicipio) params = params.set('idMunicipio', String(filtros.idMunicipio));

    return this.http.get<RespuestaPaginada<EnteResumen>>(`${environment.apiUrl}/entes`, {
      params,
    });
  }

  obtenerEnte(id: number): Observable<EnteDetalle> {
    return this.http.get<EnteDetalle>(`${environment.apiUrl}/entes/${id}`);
  }

  crearEnte(payload: CrearEntePayload): Observable<EnteDetalle> {
    return this.http.post<EnteDetalle>(`${environment.apiUrl}/entes`, payload);
  }

  actualizarEnte(id: number, payload: ActualizarEntePayload): Observable<EnteDetalle> {
    return this.http.patch<EnteDetalle>(`${environment.apiUrl}/entes/${id}`, payload);
  }

  eliminarEnte(id: number): Observable<RespuestaEliminacion> {
    return this.http.delete<RespuestaEliminacion>(`${environment.apiUrl}/entes/${id}`);
  }

  sincronizarCompetencias(idEnte: number, municipiosIds: number[]): Observable<EnteDetalle> {
    return this.http.put<EnteDetalle>(`${environment.apiUrl}/entes/${idEnte}/competencias`, {
      municipiosIds,
    });
  }
}
