export interface ParroquiaCoberturaItem {
  idEstado: number;
  estado: string;
  idMunicipio: number;
  municipio: string;
  idParroquia: number;
  parroquia: string;
  sinHitos: boolean;
  totalHitos: number;
  disponibles: number;
  enRestauracion: number;
  clausurados: number;
  cerrados: number;
}

export interface MunicipioCoberturaResumen {
  idEstado: number;
  estado: string;
  idMunicipio: number;
  municipio: string;
  totalParroquias: number;
  parroquiasSinHitos: number;
  totalHitos: number;
  disponibles: number;
  enRestauracion: number;
  clausurados: number;
  cerrados: number;
  porcentajeCobertura: number;
}

export interface EstadoCoberturaResumen {
  idEstado: number;
  estado: string;
  totalMunicipios: number;
  totalParroquias: number;
  parroquiasSinHitos: number;
  totalHitos: number;
  disponibles: number;
  enRestauracion: number;
  clausurados: number;
  cerrados: number;
  porcentajeCobertura: number;
}

export interface ReporteCoberturaTerritorialRespuesta {
  generadoEn: string;
  filtros: {
    idEstado: number | null;
    idMunicipio: number | null;
    estadoOperativo: string | null;
    soloSinHitos: boolean;
    competencia: 'mia' | 'todas';
  };
  totales: {
    totalEstados: number;
    totalMunicipios: number;
    totalParroquias: number;
    parroquiasSinHitos: number;
    municipiosSinHitos: number;
    porcentajeCoberturaParroquial: number;
    totalHitos: number;
    disponibles: number;
    enRestauracion: number;
    clausurados: number;
    cerrados: number;
  };
  resumenEstados: EstadoCoberturaResumen[];
  resumenMunicipios: MunicipioCoberturaResumen[];
  parroquias: ParroquiaCoberturaItem[];
}

export interface PuntoAnclajeRaResumen {
  idPunto: number;
  recursoTridimensional: string;
  latitud: number;
  longitud: number;
  altitudRespectoSuelo: number;
  azimut: number;
  inclinacion: number;
  rotacion: number;
  radioEfectivo: number;
  escalaVisualizacion: number;
}

export interface HitoCoberturaRaItem {
  idHito: number;
  nombreHito: string;
  idEstado: number;
  estado: string;
  idMunicipio: number;
  municipio: string;
  parroquia: string;
  categorias: string[];
  estadoOperativo: string;
  tieneRa: boolean;
  cantidadPuntosAnclaje: number;
  codigosRecursos3d: string[];
  puntosAnclaje: PuntoAnclajeRaResumen[];
}

export interface MunicipioCoberturaRaResumen {
  idEstado: number;
  estado: string;
  idMunicipio: number;
  municipio: string;
  totalHitos: number;
  hitosConRa: number;
  hitosSinRa: number;
  totalPuntosAnclaje: number;
  porcentajeCoberturaRa: number;
}

export interface ReporteCoberturaRaRespuesta {
  generadoEn: string;
  filtros: {
    idEstado: number | null;
    idMunicipio: number | null;
    categoria: string | null;
    estadoOperativo: string | null;
    soloSinAnclajes: boolean;
    competencia: 'mia' | 'todas';
  };
  totales: {
    totalHitos: number;
    hitosConRa: number;
    hitosSinRa: number;
    hitosDisponiblesSinRa: number;
    totalPuntosAnclaje: number;
    porcentajeCoberturaRa: number;
  };
  resumenMunicipios: MunicipioCoberturaRaResumen[];
  hitos: HitoCoberturaRaItem[];
}

export interface RegistroHistorialMensualItem {
  idRegistro: string;
  fecha: string;
  tipo: 'recorrido' | 'hito' | 'credencial';
  nombreDestino: string;
  ubicacion: string;
  rutaCompletada: boolean | null;
  evaluacionEmitida: boolean;
  codigoResenia: string | null;
  calificacion: number | null;
  codigoCredencial: string | null;
  estadoPase: string | null;
  cantidadBeneficiarios: number | null;
  montoAbonado: number;
}

export interface MesHistorialVisitante {
  claveMes: string;
  etiquetaMes: string;
  rutasCompletadas: number;
  hitosVisitados: number;
  montoAbonado: number;
  registros: RegistroHistorialMensualItem[];
}

export interface CredencialHistorialItem {
  idCredencial: number;
  codigoCredencial: string;
  fechaCredencial: string;
  horaCredencial: string;
  tipoDestino: 'hito' | 'experiencia';
  nombreDestino: string;
  estadoPase: string;
  cantidadBeneficiarios: number;
  montoAbonado: number;
  fechaHoraCanje: string | null;
}

export interface ResenaHistorialItem {
  idEvaluacion: number;
  codigoResenia: string;
  fechaEmision: string;
  tipoDestino: 'hito' | 'ruta';
  nombreDestino: string;
  calificacion: number;
  indiceSeguridad: number;
  estadoResenia: string;
}

export interface IncidenciaHistorialItem {
  idReporte: number;
  numeroReporte: number;
  fechaDeteccion: string;
  tipoAfectado: 'hito' | 'via';
  nombreAfectado: string;
  nivelSeveridad: string;
  estadoOperativo: string;
}

export interface ReporteHistorialVisitanteRespuesta {
  generadoEn: string;
  filtros: {
    idVisitante: number;
    desde: string | null;
    hasta: string | null;
    tipoRegistro: 'todos' | 'recorrido' | 'visita' | 'credencial';
  };
  visitante: {
    id: number;
    cedulaPasaporte: string;
    nombreCompleto: string;
    codigoPasaporte: string;
    estadoCuenta: string;
  };
  totales: {
    rutasCompletadas: number;
    rutasEnCurso: number;
    hitosVisitados: number;
    credencialesEmitidas: number;
    credencialesCanjeadas: number;
    evaluacionesEmitidas: number;
    incidenciasReportadas: number;
    montoTotalAbonado: number;
  };
  meses: MesHistorialVisitante[];
  credenciales: CredencialHistorialItem[];
  resenas: ResenaHistorialItem[];
  incidenciasReportadas: IncidenciaHistorialItem[];
}
