export type EstadoOperativoIncidencia = 'preliminar' | 'activo' | 'resuelto';

export type NivelSeveridadIncidencia = 'bajo' | 'medio' | 'crítico';

export type TipoAfectadoIncidencia = 'hito' | 'via';

export type RolGeneradorIncidencia = 'visitante' | 'guia' | 'ente_publico';

export interface HitoCatalogoIncidencia {
  id: number;
  nombreHito: string;
  estadoOperativo: string;
  parroquia: string;
  municipio: string;
  estado: string;
}

export interface ViaCatalogoIncidencia {
  id: number;
  codigoVia: string;
  tipoVia: string;
  estadoVia: string;
  condicionTerreno: string | null;
}

export interface CatalogosIncidencias {
  hitos: HitoCatalogoIncidencia[];
  vias: ViaCatalogoIncidencia[];
}

export interface IncidenciaResumen {
  id: number;
  numeroReporte: number;
  fechaDeteccion: string;
  horaDeteccion: string;
  fechaResolucion: string | null;
  fechaProrroga: string | null;
  estadoOperativo: EstadoOperativoIncidencia;
  nivelSeveridad: NivelSeveridadIncidencia;
  tipoAfectado: TipoAfectadoIncidencia;
  idHito: number | null;
  nombreHito: string | null;
  idInfraestructuraFisica: number | null;
  codigoVia: string | null;
  tipoVia: string | null;
  estaVencido: boolean;
  esAutor: boolean;
  enMiCompetencia: boolean;
}

export interface GeneradorIncidenciaDetalle {
  idPerfil: number;
  rol: RolGeneradorIncidencia | 'desconocido';
  nombre: string;
}

export interface EnteIncidenciaDetalle {
  id: number;
  nombre: string;
}

export interface IncidenciaDetalle extends IncidenciaResumen {
  narrativaEvento: string;
  justificacionProrroga: string | null;
  estadoVia: string | null;
  condicionTerreno: string | null;
  parroquiaHito: string | null;
  municipioHito: string | null;
  estadoHito: string | null;
  generador: GeneradorIncidenciaDetalle;
  enteVerifica: EnteIncidenciaDetalle | null;
  enteCierra: EnteIncidenciaDetalle | null;
}

export interface FiltroIncidencias {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: 'ASC' | 'DESC';
  q?: string;
  estadoOperativo?: EstadoOperativoIncidencia;
  nivelSeveridad?: NivelSeveridadIncidencia;
  tipoAfectado?: TipoAfectadoIncidencia;
  idHito?: number;
  idInfraestructuraFisica?: number;
  desde?: string;
  hasta?: string;
  soloMios?: boolean;
  competencia?: 'mia';
  vencidos?: boolean;
}

export interface CrearIncidenciaPayload {
  idHito?: number;
  idInfraestructuraFisica?: number;
  nivelSeveridad: NivelSeveridadIncidencia;
  narrativaEvento: string;
  fechaDeteccion?: string;
  horaDeteccion?: string;
  fechaResolucion?: string;
}

export interface ActualizarIncidenciaPreliminarPayload {
  narrativaEvento?: string;
  nivelSeveridad?: NivelSeveridadIncidencia;
}

export interface VerificarIncidenciaPayload {
  fechaResolucion: string;
  nivelSeveridad?: NivelSeveridadIncidencia;
}

export interface ProrrogarIncidenciaPayload {
  fechaProrroga: string;
  justificacionProrroga: string;
}
