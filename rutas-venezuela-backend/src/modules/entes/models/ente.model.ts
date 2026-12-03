export const NIVELES_TERRITORIALES = ['nacional', 'estadal', 'municipal'] as const;
export type NivelTerritorial = (typeof NIVELES_TERRITORIALES)[number];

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

export interface ResumenMiEnte {
  totalMunicipios: number;
  totalHitosCompetencia: number;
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
  resumen: ResumenMiEnte;
}

export interface MensajeEliminacionEnte {
  mensaje: string;
  id: number;
}
