import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { ConsultaPaginada, RespuestaPaginada } from '../../shared/models/paginacion.model';

export const tipos = ['calle', 'avenida', 'bulevar', 'sendero', 'escalinata', 'puente'];
export const estados = ['abierta', 'cierre parcial', 'cierre total'];
export const modos = ['a pie', 'bicicleta', 'transporte público', 'vehículo adaptado'];
export interface DatosVia {
  codigo: string;
  tipo: string;
  estado: string;
  terreno: string | null;
  desnivel: number | null;
  modos: string[];
}
export interface Via extends DatosVia {
  id: number;
}
export interface DetalleVia extends Via {
  rutas: { nombre: string; municipio: string }[];
}
export interface RutaFiltro {
  id: number;
  nombre: string;
  municipio: number;
  nombreMunicipio: string;
}
export interface FiltrosVia {
  tipo: string;
  estado: string;
  modo: string;
  municipio: string;
  ruta: string;
}

@Injectable({ providedIn: 'root' })
export class ViasService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl + '/vias';
  listar(q: ConsultaPaginada & FiltrosVia) {
    const params = Object.fromEntries(Object.entries(q).filter(([, v]) => v !== ''));
    return this.http.get<RespuestaPaginada<Via>>(this.base, { params });
  }
  catalogo() {
    return this.http.get<RutaFiltro[]>(this.base + '/catalogo');
  }
  detalle(id: number) {
    return this.http.get<DetalleVia>(this.base + '/' + id);
  }
  guardar(datos: DatosVia, id?: number) {
    return id === undefined
      ? this.http.post<DetalleVia>(this.base, datos)
      : this.http.patch<DetalleVia>(this.base + '/' + id, datos);
  }
  eliminar(id: number) {
    return this.http.delete(this.base + '/' + id);
  }
}
