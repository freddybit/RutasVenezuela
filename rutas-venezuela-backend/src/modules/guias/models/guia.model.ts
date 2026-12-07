export interface MunicipioGuiaItem {
  id: number;
  nombre: string;
  idEstado: number;
  nombreEstado: string;
}

export interface RutaAsignadaGuiaItem {
  id: number;
  nombreRecorrido: string;
  idMunicipio: number;
  nombreMunicipio: string;
  idEstado: number;
  nombreEstado: string;
  duracion: number;
  nivelDificultad: string;
  estadoRuta: string;
  coincideConZona: boolean;
}

export interface RutaFijaActivaItem {
  id: number;
  nombreRecorrido: string;
  idMunicipio: number;
  nombreMunicipio: string;
  idEstado: number;
  nombreEstado: string;
  duracion: number;
  nivelDificultad: string;
}

export interface ConteosGuia {
  totalExperiencias: number;
  totalCredencialesValidadas: number;
  totalReportes: number;
}

export interface GuiaResumen {
  id: number;
  idPerfil: number;
  rtn: string;
  codigoLicencia: string;
  acreditacion: string;
  aniosTrayectoria: number;
  tarifaHoraria: number;
  especialidades: string[];
  idiomas: string[];
  municipios: MunicipioGuiaItem[];
  totalRutas: number;
}

export interface GuiaDetalle extends GuiaResumen {
  rutasAsignadas: RutaAsignadaGuiaItem[];
  conteos: ConteosGuia;
}

export interface MiGuiaResumen {
  totalZonas: number;
  totalRutasAsignadas: number;
  totalExperiencias: number;
  totalCredencialesValidadas: number;
}

export interface MiGuiaRespuesta extends GuiaDetalle {
  resumen: MiGuiaResumen;
}

export interface CatalogosGuiasRespuesta {
  especialidades: string[];
  idiomas: string[];
  rutasFijasActivas: RutaFijaActivaItem[];
}

export interface MensajeEliminacionGuia {
  mensaje: string;
  id: number;
}

export interface MensajeDesadscripcionRuta {
  mensaje: string;
  idGuia: number;
  idRuta: number;
}
