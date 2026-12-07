import { OrdenDireccion } from '../../../shared/models/paginacion.model';

export const NIVELES_TERRITORIALES = [
  { valor: 'nacional', etiqueta: 'Nacional' },
  { valor: 'estadal', etiqueta: 'Estadal' },
  { valor: 'municipal', etiqueta: 'Municipal' },
] as const;

export type NivelTerritorial = (typeof NIVELES_TERRITORIALES)[number]['valor'];

export interface CompetenciaMunicipio {
  idCompetencia?: number;
  idMunicipio: number;
  nombreMunicipio: string;
  idEstado: number;
  nombreEstado: string;
  totalHitos: number;
}

export interface EnteResumen {
  id: number;
  idPerfil: number;
  rif: string;
  denominacion: string;
  nivelTerritorial: NivelTerritorial;
  funcionarioEnlace: string;
  decretoAdscripcion: string;
  totalCompetencias: number;
}

export interface EnteDetalle extends EnteResumen {
  competencias: CompetenciaMunicipio[];
}

export interface MiEnteRespuesta {
  id: number;
  idPerfil: number;
  rif: string;
  denominacion: string;
  nivelTerritorial: NivelTerritorial;
  funcionarioEnlace: string;
  decretoAdscripcion: string;
  competencias: CompetenciaMunicipio[];
  resumen: {
    totalMunicipios: number;
    totalHitosCompetencia: number;
  };
}

export interface ParametrosConsultaEntes {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  q?: string;
  nivelTerritorial?: NivelTerritorial | '';
  idEstado?: number | null;
  idMunicipio?: number | null;
}

export interface CrearEntePayload {
  rif: string;
  denominacion: string;
  nivelTerritorial: NivelTerritorial;
  funcionarioEnlace: string;
  decretoAdscripcion: string;
  contrasena: string;
  municipiosIds?: number[];
}

export interface ActualizarEntePayload {
  denominacion?: string;
  nivelTerritorial?: NivelTerritorial;
  funcionarioEnlace?: string;
  decretoAdscripcion?: string;
  contrasena?: string;
  municipiosIds?: number[];
}

export function formatearNivelTerritorial(nivel: NivelTerritorial): string {
  const encontrado = NIVELES_TERRITORIALES.find((n) => n.valor === nivel);
  return encontrado ? encontrado.etiqueta : nivel;
}
