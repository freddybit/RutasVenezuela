import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { RespuestaPaginada } from '../../../shared/models/paginacion.model';
import {
  ConsultaPuntos,
  DatosPuntoAnclaje,
  OrigenProximidad,
  PuntoAnclaje,
  PuntoCercano,
} from '../models/realidad-aumentada.model';

@Injectable({ providedIn: 'root' })
export class RealidadAumentadaService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/ra`;
  private readonly puntosUrl = `${this.baseUrl}/puntos`;

  listar(query: ConsultaPuntos = {}): Observable<RespuestaPaginada<PuntoAnclaje>> {
    let params = new HttpParams();
    for (const [campo, valor] of Object.entries(query)) {
      if (valor != null && valor !== '') params = params.set(campo, String(valor));
    }
    return this.http.get<RespuestaPaginada<PuntoAnclaje>>(this.puntosUrl, { params });
  }

  obtener(id: number): Observable<PuntoAnclaje> {
    return this.http.get<PuntoAnclaje>(`${this.puntosUrl}/${id}`);
  }

  crear(datos: DatosPuntoAnclaje): Observable<PuntoAnclaje> {
    return this.http.post<PuntoAnclaje>(this.puntosUrl, datos);
  }

  actualizar(id: number, datos: Partial<DatosPuntoAnclaje>): Observable<PuntoAnclaje> {
    return this.http.patch<PuntoAnclaje>(`${this.puntosUrl}/${id}`, datos);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.puntosUrl}/${id}`);
  }

  consultarProximidad(origen: OrigenProximidad): Observable<PuntoCercano[]> {
    return this.http.get<PuntoCercano[]>(`${this.baseUrl}/proximidad`, { params: { ...origen } });
  }
}
