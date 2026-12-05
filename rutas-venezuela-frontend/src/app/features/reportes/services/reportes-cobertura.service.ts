import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ReporteCoberturaRaRespuesta,
  ReporteCoberturaTerritorialRespuesta,
  ReporteHistorialVisitanteRespuesta,
} from '../models/reporte-cobertura.model';

export interface FiltrosReporteCoberturaTerritorial {
  idEstado?: number | null;
  idMunicipio?: number | null;
  estadoOperativo?: string;
  soloSinHitos?: boolean;
  competencia?: 'mia' | 'todas';
}

export interface FiltrosReporteCoberturaRa {
  idEstado?: number | null;
  idMunicipio?: number | null;
  categoria?: string;
  estadoOperativo?: string;
  soloSinAnclajes?: boolean;
  competencia?: 'mia' | 'todas';
}

export interface FiltrosReporteHistorialVisitante {
  idVisitante?: number | null;
  desde?: string;
  hasta?: string;
  tipoRegistro?: 'todos' | 'recorrido' | 'visita' | 'credencial';
}

@Injectable({ providedIn: 'root' })
export class ReportesCoberturaService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reportes`;

  obtenerReporteCoberturaTerritorial(
    filtros: FiltrosReporteCoberturaTerritorial = {},
  ): Observable<ReporteCoberturaTerritorialRespuesta> {
    let params = new HttpParams();
    if (filtros.idEstado !== undefined && filtros.idEstado !== null) {
      params = params.set('idEstado', filtros.idEstado);
    }
    if (filtros.idMunicipio !== undefined && filtros.idMunicipio !== null) {
      params = params.set('idMunicipio', filtros.idMunicipio);
    }
    if (filtros.estadoOperativo) {
      params = params.set('estadoOperativo', filtros.estadoOperativo);
    }
    if (filtros.soloSinHitos) {
      params = params.set('soloSinHitos', 'true');
    }
    if (filtros.competencia) {
      params = params.set('competencia', filtros.competencia);
    }
    return this.http.get<ReporteCoberturaTerritorialRespuesta>(
      `${this.baseUrl}/cobertura-territorial`,
      { params },
    );
  }

  obtenerReporteCoberturaRa(
    filtros: FiltrosReporteCoberturaRa = {},
  ): Observable<ReporteCoberturaRaRespuesta> {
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
    if (filtros.soloSinAnclajes) {
      params = params.set('soloSinAnclajes', 'true');
    }
    if (filtros.competencia) {
      params = params.set('competencia', filtros.competencia);
    }
    return this.http.get<ReporteCoberturaRaRespuesta>(`${this.baseUrl}/cobertura-ra`, {
      params,
    });
  }

  obtenerReporteHistorialVisitante(
    filtros: FiltrosReporteHistorialVisitante = {},
  ): Observable<ReporteHistorialVisitanteRespuesta> {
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
    if (filtros.tipoRegistro && filtros.tipoRegistro !== 'todos') {
      params = params.set('tipoRegistro', filtros.tipoRegistro);
    }
    return this.http.get<ReporteHistorialVisitanteRespuesta>(
      `${this.baseUrl}/historial-visitante`,
      { params },
    );
  }
}
