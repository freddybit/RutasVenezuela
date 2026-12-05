import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { RespuestaPaginada } from '../../../shared/models/paginacion.model';

import {
  Administrador,
  DatosEdicion,
  ConsultaAdministradores,
} from '../models/administrador.model';

@Injectable({ providedIn: 'root' })
export class AdministradoresService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/administradores`;

  listar({ page, limit, sortBy, order, q = '', ...filtros }: ConsultaAdministradores) {
    return this.http.get<RespuestaPaginada<Administrador>>(this.url, {
      params: { page, limit, sortBy, order, q: q.trim(), ...filtros },
    });
  }

  obtener(id: number) {
    return this.http.get<Administrador>(`${this.url}/${id}`);
  }

  registrar(datos: DatosEdicion & { cedulaPasaporte: string; contrasena: string }) {
    return this.http.post<Administrador>(this.url, datos);
  }

  actualizar(id: number, datos: DatosEdicion) {
    return this.http.patch<Administrador>(`${this.url}/${id}`, datos);
  }

  eliminar(id: number) {
    return this.http.delete<{ mensaje: string }>(`${this.url}/${id}`);
  }
}
