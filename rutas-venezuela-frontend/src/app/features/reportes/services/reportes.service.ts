import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ReporteAfluenciaHitosRespuesta,
  ReporteCoberturaRutasRespuesta,
  ReporteExpedienteRespuesta,
} from '../models/reporte.model';

export interface FiltrosReporteExpediente {
  idVisitante?: number | null;
  desde?: string;
  hasta?: string;
  soloValidos?: boolean;
}

export interface FiltrosReporteCobertura {
  idEstado?: number | null;
  idMunicipio?: number | null;
  categoria?: string;
  dificultad?: string;
  tipo?: 'fija' | 'dinamica' | '';
  idVisitante?: number | null;
}

export interface FiltrosReporteAfluencia {
  idEstado?: number | null;
  idMunicipio?: number | null;
  categoria?: string;
  estadoOperativo?: string;
  soloMismaCoordenada?: boolean;
  competencia?: 'mia' | 'todas';
}

@Injectable({ providedIn: 'root' })
export class ReportesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reportes`;

  obtenerReporteExpediente(
    filtros: FiltrosReporteExpediente = {},
  ): Observable<ReporteExpedienteRespuesta> {
    let params = new HttpParams();
    if (filtros.idVisitante !== undefined && filtros.idVisitante !== null) {
      params = params.set('idVisitante', filtros.idVisitante);
    }
    if (filtros.desde) {
      params = params.set('desde', filtros.desde);
    }
    if (filtros.hasta) {
      params = params.set('hasta', filtros.hasta);
    }
    if (filtros.soloValidos !== undefined) {
      params = params.set('soloValidos', filtros.soloValidos ? 'true' : 'false');
    }
    return this.http.get<ReporteExpedienteRespuesta>(`${this.baseUrl}/expediente-visitante`, {
      params,
    });
  }

  obtenerReporteCoberturaRutas(
    filtros: FiltrosReporteCobertura = {},
  ): Observable<ReporteCoberturaRutasRespuesta> {
    let params = new HttpParams();
    if (filtros.idEstado !== undefined && filtros.idEstado !== null) {
      params = params.set('idEstado', filtros.idEstado);
    }
    if (filtros.idMunicipio !== undefined && filtros.idMunicipio !== null) {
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
    if (filtros.idVisitante !== undefined && filtros.idVisitante !== null) {
      params = params.set('idVisitante', filtros.idVisitante);
    }
    return this.http.get<ReporteCoberturaRutasRespuesta>(`${this.baseUrl}/cobertura-rutas`, {
      params,
    });
  }

  obtenerReporteAfluenciaHitos(
    filtros: FiltrosReporteAfluencia = {},
  ): Observable<ReporteAfluenciaHitosRespuesta> {
    let params = new HttpParams();
    if (filtros.idEstado !== undefined && filtros.idEstado !== null) {
      params = params.set('idEstado', filtros.idEstado);
    }
    if (filtros.idMunicipio !== undefined && filtros.idMunicipio !== null) {
      params = params.set('idMunicipio', filtros.idMunicipio);
    }
    if (filtros.categoria) {
      params = params.set('categoria', filtros.categoria);
    }
    if (filtros.estadoOperativo) {
      params = params.set('estadoOperativo', filtros.estadoOperativo);
    }
    if (filtros.soloMismaCoordenada) {
      params = params.set('soloMismaCoordenada', 'true');
    }
    if (filtros.competencia) {
      params = params.set('competencia', filtros.competencia);
    }
    return this.http.get<ReporteAfluenciaHitosRespuesta>(`${this.baseUrl}/afluencia-hitos`, {
      params,
    });
  }
}
