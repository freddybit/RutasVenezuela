import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { ConsultaPaginada, RespuestaPaginada } from '../../shared/models/paginacion.model';

export const modalidades = ['metro', 'autobús', 'embarcadero', 'teleférico'];
export const estados = ['activa', 'en mantenimiento', 'fuera de servicio'];
export const equipamientos = [
  'techo o marquesina',
  'iluminación nocturna',
  'taquilla',
  'vigilancia permanente',
  'estacionamiento de transferencia',
  'resguardo de bicicletas',
];

export interface Parada {
  id: number;
  codigo: string;
  nombre: string;
  modalidad: string;
  estado: string;
  viaId: number;
  via: string;
  tarifa: number | null;
  accesibilidad: string | null;
}
export interface NodoSeguro extends Pick<Parada, 'id' | 'codigo' | 'nombre' | 'modalidad' | 'via'> {
  orden: number;
}
export interface DatosParada {
  codigo: string;
  nombre: string;
  modalidad: string;
  estado: string;
  viaId: number | null;
  tarifa: number | null;
  accesibilidad: string | null;
  frecuencia: number | null;
  capacidad: number | null;
  latitud: number | null;
  longitud: number | null;
  elevacion: number | null;
  altura: number | null;
  horarios: number[];
  equipamiento: string[];
}
export interface DetalleParada extends DatosParada {
  id: number;
  via: string;
  rutas: { nombre: string; orden: number }[];
  hitos: string[];
}
export interface CatalogoParadas {
  vias: { id: number; codigo: string; estado: string }[];
  horarios: { id: number; dia: string; apertura: string; cierre: string }[];
}
export interface FiltrosParadas {
  modalidad: string;
  estado: string;
  viaId: string;
  accesibilidad: string;
  equipamiento: string;
}
@Injectable({ providedIn: 'root' })
export class ParadasService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl + '/paradas';
  listar(consulta: ConsultaPaginada & FiltrosParadas) {
    const params = Object.fromEntries(Object.entries(consulta).filter(([, v]) => v !== ''));
    return this.http.get<RespuestaPaginada<Parada>>(this.base, { params });
  }
  nodosSeguros(idRuta: number) {
    return this.http.get<NodoSeguro[]>(
      environment.apiUrl + '/red-vial/rutas/' + idRuta + '/nodos-seguros',
    );
  }
  catalogo() {
    return this.http.get<CatalogoParadas>(this.base + '/catalogo');
  }
  detalle(id: number) {
    return this.http.get<DetalleParada>(this.base + '/' + id);
  }
  crear(datos: DatosParada) {
    return this.http.post<DetalleParada>(this.base, datos);
  }
  editar(id: number, cambios: Partial<DatosParada>) {
    return this.http.patch<DetalleParada>(this.base + '/' + id, cambios);
  }
  eliminar(id: number) {
    return this.http.delete(this.base + '/' + id);
  }
}
