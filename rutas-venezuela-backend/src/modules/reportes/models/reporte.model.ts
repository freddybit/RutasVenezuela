export interface MedallaExpedienteItem {
  id: number;
  titulo: string;
  tipoRegla: 'categoría' | 'ruta';
  categoriaRequerida: string | null;
  nombreRecorrido: string | null;
  fechaObtencion: string;
}

export interface SelloExpediente3DItem {
  idPaso: number;
  fechaPaso: string;
  horaPaso: string;
  idHito: number;
  hito: string;
  parroquia: string;
  municipio: string;
  estado: string;
  categorias: string[];
  latitud: number;
  longitud: number;
  elevacionSobreNivelMar: number;
  alturaDentroEstructura: number;
  validado: boolean;
}

export interface ReporteExpedienteRespuesta {
  generadoEn: string;
  filtros: {
    idVisitante: number;
    desde: string | null;
    hasta: string | null;
    soloValidos: boolean;
  };
  expediente: {
    id: number;
    cedulaPasaporte: string;
    nombres: string;
    apellidos: string;
    paisOrigen: string;
    idiomaNativo: string;
    telefonoEmergencia: string;
    grupoSanguineo: string;
    especificacionesAccesibilidad: string | null;
    estadoCuenta: string;
  };
  pasaporte: {
    codigoPasaporte: string;
    fechaApertura: string;
    estadoPasaporte: string;
    rangoActual: string;
    totalSellosValidos: number;
    totalMedallasObtenidas: number;
    totalRutasCompletadas: number;
    totalEstadosVisitados: number;
  };
  medallasObtenidas: MedallaExpedienteItem[];
  sellos3D: SelloExpediente3DItem[];
}

export interface PasoSecuenciaCobertura {
  orden: number;
  tipo: 'hito' | 'parada';
  nombre: string;
  sellado: boolean;
}

export interface CoberturaRutaItem {
  idRuta: number;
  nombreRecorrido: string;
  municipio: string;
  estado: string;
  esFija: boolean;
  nivelDificultad: string;
  duracion: number;
  recorridosRealizados: number;
  categorias: string[];
  secuencia: PasoSecuenciaCobertura[];
  totalHitos: number;
  hitosVisitados: number;
  porcentajeAvance: number;
  completado: boolean;
  fechaCompletado: string | null;
}

export interface ReporteCoberturaRutasRespuesta {
  generadoEn: string;
  filtros: {
    idEstado: number | null;
    idMunicipio: number | null;
    categoria: string | null;
    dificultad: string | null;
    tipo: 'fija' | 'dinamica' | null;
    idVisitante: number | null;
  };
  visitanteEvaluado: {
    id: number;
    nombreCompleto: string;
    cedulaPasaporte: string;
  } | null;
  totales: {
    totalRutas: number;
    rutasCompletadas: number;
    promedioCobertura: number;
    totalRecorridosRealizados: number;
  };
  rutas: CoberturaRutaItem[];
}

export interface HitoCoubicadoResumen {
  idHito: number;
  nombreHito: string;
  alturaDentroEstructura: number;
}

export interface HitoAfluencia3DItem {
  idHito: number;
  nombreHito: string;
  parroquia: string;
  municipio: string;
  estado: string;
  categorias: string[];
  estadoOperativo: string;
  libreAcceso: boolean;
  latitud: number;
  longitud: number;
  elevacionSobreNivelMar: number;
  alturaDentroEstructura: number;
  hitosMismaCoordenadaHorizontal: HitoCoubicadoResumen[];
  totalSellosPresenciales: number;
}

export interface ReporteAfluenciaHitosRespuesta {
  generadoEn: string;
  filtros: {
    idEstado: number | null;
    idMunicipio: number | null;
    categoria: string | null;
    estadoOperativo: string | null;
    soloMismaCoordenada: boolean;
    competencia: 'mia' | 'todas';
  };
  totales: {
    totalHitos: number;
    disponibles: number;
    enRestauracion: number;
    clausurados: number;
    cerrados: number;
    hitosConCoubicacion: number;
    totalSellosPresenciales: number;
  };
  hitos: HitoAfluencia3DItem[];
}
