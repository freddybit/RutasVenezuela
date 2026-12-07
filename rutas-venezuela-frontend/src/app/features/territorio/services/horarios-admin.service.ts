import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { DiaSemana, HorarioResumen } from '../../../shared/models/territorio.model';
import { RespuestaEliminacion } from './territorio-admin.service';

export interface GuardarHorarioPayload {
  diaSemana: DiaSemana;
  horaApertura: string;
  horaCierre: string;
}

/** Servicio CRUD administrativo del catálogo maestro de horarios (`[RR-03]`). */
@Injectable({ providedIn: 'root' })
export class HorariosAdminService {
  private readonly http = inject(HttpClient);

  crearHorario(payload: GuardarHorarioPayload): Observable<HorarioResumen> {
    return this.http.post<HorarioResumen>(`${environment.apiUrl}/horarios`, payload);
  }

  actualizarHorario(id: number, payload: Partial<GuardarHorarioPayload>): Observable<HorarioResumen> {
    return this.http.patch<HorarioResumen>(`${environment.apiUrl}/horarios/${id}`, payload);
  }

  eliminarHorario(id: number): Observable<RespuestaEliminacion> {
    return this.http.delete<RespuestaEliminacion>(`${environment.apiUrl}/horarios/${id}`);
  }
}
