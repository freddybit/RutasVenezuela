import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  EstadoCreado,
  EstadoResumen,
  MunicipioResumen,
  ParroquiaResumen,
} from '../../../shared/models/territorio.model';

export interface CrearEstadoPayload {
  nombre: string;
  municipiosIniciales: string[];
}

export interface CrearMunicipioPayload {
  idEstado: number;
  nombre: string;
}

export interface ActualizarMunicipioPayload {
  idEstado?: number;
  nombre?: string;
}

export interface CrearParroquiaPayload {
  idMunicipio: number;
  nombre: string;
}

export interface ActualizarParroquiaPayload {
  idMunicipio?: number;
  nombre?: string;
}

export interface RespuestaEliminacion {
  mensaje: string;
  id: number;
}

/** Servicio CRUD administrativo de Estados, Municipios y Parroquias (`[REQ-01]`, `[VA-03]`). */
@Injectable({ providedIn: 'root' })
export class TerritorioAdminService {
  private readonly http = inject(HttpClient);

  crearEstado(payload: CrearEstadoPayload): Observable<EstadoCreado> {
    return this.http.post<EstadoCreado>(`${environment.apiUrl}/estados`, payload);
  }

  actualizarEstado(id: number, nombre: string): Observable<EstadoResumen> {
    return this.http.patch<EstadoResumen>(`${environment.apiUrl}/estados/${id}`, { nombre });
  }

  eliminarEstado(id: number): Observable<RespuestaEliminacion> {
    return this.http.delete<RespuestaEliminacion>(`${environment.apiUrl}/estados/${id}`);
  }

  crearMunicipio(payload: CrearMunicipioPayload): Observable<MunicipioResumen> {
    return this.http.post<MunicipioResumen>(`${environment.apiUrl}/municipios`, payload);
  }

  actualizarMunicipio(id: number, payload: ActualizarMunicipioPayload): Observable<MunicipioResumen> {
    return this.http.patch<MunicipioResumen>(`${environment.apiUrl}/municipios/${id}`, payload);
  }

  eliminarMunicipio(id: number): Observable<RespuestaEliminacion> {
    return this.http.delete<RespuestaEliminacion>(`${environment.apiUrl}/municipios/${id}`);
  }

  obtenerParroquia(id: number): Observable<ParroquiaResumen> {
    return this.http.get<ParroquiaResumen>(`${environment.apiUrl}/parroquias/${id}`);
  }

  crearParroquia(payload: CrearParroquiaPayload): Observable<ParroquiaResumen> {
    return this.http.post<ParroquiaResumen>(`${environment.apiUrl}/parroquias`, payload);
  }

  actualizarParroquia(id: number, payload: ActualizarParroquiaPayload): Observable<ParroquiaResumen> {
    return this.http.patch<ParroquiaResumen>(`${environment.apiUrl}/parroquias/${id}`, payload);
  }

  eliminarParroquia(id: number): Observable<RespuestaEliminacion> {
    return this.http.delete<RespuestaEliminacion>(`${environment.apiUrl}/parroquias/${id}`);
  }
}
