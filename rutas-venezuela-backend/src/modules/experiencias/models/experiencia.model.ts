export type EstadoVigencia = 'programada' | 'vigente' | 'vencida';

export interface ExperienciaResumen {
  id: number;
  titulo: string;
  descripcion: string | null;
  fechaActivacion: string;
  fechaVencimiento: string;
  estadoVigencia: EstadoVigencia;
  precioTotal: number;
  cupoMaximoPorGrupo: number;
  porcentajeDescuento: number;
  codigoPromocional: string | null;
  idRutaTuristica: number;
  nombreRecorrido: string;
  idMunicipio: number;
  nombreMunicipio: string;
  nombreEstado: string;
  idGuia: number;
  guiaRtn: string;
  guiaAcreditacion: string;
  idComercio: number;
  comercioRazonSocial: string;
  totalHitos: number;
  totalCredenciales: number;
  hitosResumen: {
    id: number;
    nombre: string;
  }[];
}

export interface HitoIncluidoDetalle {
  id: number;
  nombre: string;
  estadoOperativo: string;
  parroquia: string;
  municipio: string;
  estado: string;
  perteneceARuta: boolean;
  ordenEnRuta: number | null;
}

export interface ExperienciaDetalle extends ExperienciaResumen {
  ruta: {
    id: number;
    nombreRecorrido: string;
    estadoRuta: string;
    duracion: number;
    nivelDificultad: string;
    idMunicipio: number;
    nombreMunicipio: string;
    nombreEstado: string;
  };
  guia: {
    id: number;
    rtn: string;
    codigoLicencia: string;
    acreditacion: string;
    tarifaHoraria: number;
    adscritoEnSirve: boolean;
  };
  comercio: {
    id: number;
    rif: string;
    razonSocial: string;
    categoriaComercial: string;
    aforo: number;
  };
  hitos: HitoIncluidoDetalle[];
  conteos: {
    totalCredenciales: number;
    credencialesEmitidas: number;
    credencialesCanjeadas: number;
    maxBeneficiariosCredencial: number;
  };
}

export interface RutaCatalogoExperiencia {
  id: number;
  nombreRecorrido: string;
  idMunicipio: number;
  nombreMunicipio: string;
  idEstado: number;
  nombreEstado: string;
  duracion: number;
  nivelDificultad: string;
  guiasIds: number[];
  hitos: {
    id: number;
    nombre: string;
    orden: number;
    estadoOperativo: string;
    parroquia: string;
  }[];
}

export interface GuiaCatalogoExperiencia {
  id: number;
  rtn: string;
  codigoLicencia: string;
  acreditacion: string;
  municipiosIds: number[];
  rutasIds: number[];
}

export interface ComercioCatalogoExperiencia {
  id: number;
  rif: string;
  razonSocial: string;
  categoriaComercial: string;
}

export interface HitoCatalogoExperiencia {
  id: number;
  nombre: string;
  parroquia: string;
  municipio: string;
  estado: string;
  estadoOperativo: string;
}

export interface CatalogosExperienciasRespuesta {
  rutas: RutaCatalogoExperiencia[];
  guias: GuiaCatalogoExperiencia[];
  comercios: ComercioCatalogoExperiencia[];
  hitos: HitoCatalogoExperiencia[];
}

export interface MensajeEliminacionExperiencia {
  mensaje: string;
  id: number;
}
