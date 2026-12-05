import { OrdenDireccion } from '../../../shared/models/paginacion.model';
import { leerCoordenada } from '../../hitos/models/hito.model';

export interface DatosPuntoAnclaje {
  idHito: number;
  latitud: number;
  longitud: number;
  altitudRespectoSuelo: number;
  azimut: number;
  inclinacion: number;
  rotacion: number;
  radioEfectivo: number;
  escalaVisualizacion: number;
  recursoTridimensional: string;
}

export interface PuntoAnclaje extends DatosPuntoAnclaje {
  id: number;
  nombreHito: string;
}

export interface ConsultaPuntos {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  idHito?: number;
  recurso?: string;
  radioMin?: number;
  radioMax?: number;
}

export interface OrigenProximidad {
  latitud: number;
  longitud: number;
  elevacion: number;
}

export interface PuntoCercano extends PuntoAnclaje {
  distanciaMetros: number;
}

/** Conserva el criterio de entrada de hitos y verifica la escala antes de convertir a número. */
export function leerDecimalRA(texto: string, decimales: number): number {
  const limpio = texto.trim();
  const fraccion = limpio.split(/[.,]/)[1];
  if (fraccion && fraccion.length > decimales) return NaN;

  const valor = leerCoordenada(limpio);
  return Number.isFinite(valor) ? valor : NaN;
}
