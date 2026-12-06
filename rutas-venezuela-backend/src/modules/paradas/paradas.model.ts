export interface ParadaResumen {
  id: number;
  codigo: string;
  nombre: string;
  modalidad: string;
  estado: string;
  tarifa: number | null;
  accesibilidad: string | null;
  viaId: number;
  via: string;
}
export interface ParadaDetalle extends ParadaResumen {
  frecuencia: number | null;
  capacidad: number | null;
  latitud: number;
  longitud: number;
  elevacion: number;
  altura: number;
  equipamiento: string[];
  horarios: number[];
  rutas: { nombre: string; orden: number }[];
  hitos: string[];
}
export interface CatalogoParadas {
  vias: { id: number; codigo: string; estado: string }[];
  horarios: { id: number; dia: string; apertura: string; cierre: string }[];
}
