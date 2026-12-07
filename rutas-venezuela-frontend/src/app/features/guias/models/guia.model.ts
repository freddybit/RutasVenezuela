import { OrdenDireccion } from '../../../shared/models/paginacion.model';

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

export interface MiGuiaRespuesta extends GuiaDetalle {
  resumen: {
    totalZonas: number;
    totalRutasAsignadas: number;
    totalExperiencias: number;
    totalCredencialesValidadas: number;
  };
}

export interface CatalogosGuiasRespuesta {
  especialidades: string[];
  idiomas: string[];
  rutasFijasActivas: RutaFijaActivaItem[];
}

export interface ParametrosConsultaGuias {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  q?: string;
  especialidad?: string;
  idioma?: string;
  idEstado?: number | null;
  idMunicipio?: number | null;
  idRuta?: number | null;
  tarifaMin?: number | null;
  tarifaMax?: number | null;
  aniosMin?: number | null;
}

export interface CrearGuiaPayload {
  rtn: string;
  codigoLicencia: string;
  acreditacion: string;
  aniosTrayectoria: number;
  tarifaHoraria: number;
  contrasena: string;
  especialidades?: string[];
  idiomas?: string[];
  municipiosIds?: number[];
  rutasIds?: number[];
}

export interface ActualizarGuiaPayload {
  acreditacion?: string;
  aniosTrayectoria?: number;
  tarifaHoraria?: number;
  contrasena?: string;
  especialidades?: string[];
  idiomas?: string[];
  municipiosIds?: number[];
}
