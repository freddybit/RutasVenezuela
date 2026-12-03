export const NIVELES_DIFICULTAD = ['baja', 'media', 'alta'] as const;
export type NivelDificultad = (typeof NIVELES_DIFICULTAD)[number];

export const ESTADOS_RUTA = ['activa', 'inactiva'] as const;
export type EstadoRuta = (typeof ESTADOS_RUTA)[number];

export const PREFERENCIAS_TRANSPORTE = [
  'a pie',
  'bicicleta',
  'transporte público',
  'vehículo adaptado',
] as const;

export interface RutaResumen {
  id: number;
  idMunicipio: number;
  municipio: string;
  idEstado: number;
  estado: string;
  nombreRecorrido: string;
  duracion: number;
  nivelDificultad: string;
  recorridosRealizados: number;
  preferenciaTransporte: string | null;
  horaInicio: string | null;
  estadoRuta: EstadoRuta;
  esFija: boolean;
  idVisitanteCreador: number | null;
  creadorNombre: string | null;
  categorias: string[];
  totalHitos: number;
  totalParadas: number;
  esFavorita: boolean;
  asignadaAlGuia: boolean;
  hitosSellados: number | null;
  porcentajeAvance: number | null;
}

export interface PasoSecuenciaUnificada {
  tipo: 'hito' | 'parada';
  orden: number;
  horaEstimadaLlegada: string;
  idHito?: number;
  nombreHito?: string;
  estadoOperativoHito?: string;
  parroquia?: string;
  municipio?: string;
  estado?: string;
  categorias?: string[];
  latitud?: number;
  longitud?: number;
  elevacionSobreNivelMar?: number;
  alturaDentroEstructura?: number;
  selladoPorVisitante?: boolean;
  idParada?: number;
  codigoTerminal?: string;
  nombreParada?: string;
  modalidadTransporte?: string;
  estadoDisponibilidadParada?: string;
  frecuenciaPromedioPaso?: number | null;
}

export interface ViaRutaItem {
  id: number;
  codigoVia: string;
  tipoVia: string;
  estadoVia: string;
  condicionTerreno: string | null;
  desnivel: number | null;
  modosPermitidos: string[];
}

export interface GuiaRutaItem {
  id: number;
  rtn: string;
  acreditacion: string;
  aniosTrayectoria: number;
  tarifaHoraria: number;
}

export interface ExperienciaRutaItem {
  id: number;
  titulo: string;
  precioTotal: number;
  porcentajeDescuento: number;
  cupoMaximoPorGrupo: number;
  fechaActivacion: string;
  fechaVencimiento: string;
  codigoPromocional: string | null;
  comercioRazonSocial: string;
  guiaRtn: string;
}

export interface IncidenciaActivaRuta {
  id: number;
  numeroReporte: number;
  nivelSeveridad: string;
  estadoOperativo: string;
  narrativaEvento: string;
  afectadoTipo: 'hito' | 'via';
  afectadoNombre: string;
}

export interface CoberturaRuta {
  totalHitos: number;
  hitosSellados: number;
  porcentajeAvance: number;
  recorridoCompletado: boolean;
  hitosFaltantes: { idHito: number; nombreHito: string; orden: number }[];
}

export interface CalculoEtaRuta {
  horaSalida: string;
  modoTransporte: string;
  duracionBaseMinutos: number;
  recargoParadasMinutos: number;
  recargoViasMinutos: number;
  duracionEstimadaMinutos: number;
  horaEstimadaFin: string;
  alertas: string[];
}

export interface RutaDetalle extends RutaResumen {
  secuencia: PasoSecuenciaUnificada[];
  vias: ViaRutaItem[];
  guias: GuiaRutaItem[];
  experiencias: ExperienciaRutaItem[];
  incidencias: IncidenciaActivaRuta[];
  cobertura: CoberturaRuta | null;
  eta: CalculoEtaRuta;
}

export interface RutaPorHitoItem {
  idRuta: number;
  nombreRecorrido: string;
  ordenHito: number;
  totalHitos: number;
  esFija: boolean;
  nivelDificultad: string;
  duracion: number;
  municipio: string;
  estado: string;
}

export interface CatalogosRutasRespuesta {
  estados: { id: number; nombre: string }[];
  municipios: { id: number; idEstado: number; nombre: string }[];
  categorias: string[];
  hitos: {
    id: number;
    nombre: string;
    idMunicipio: number;
    municipio: string;
    estado: string;
    estadoOperativo: string;
    categorias: string[];
  }[];
  vias: {
    id: number;
    codigoVia: string;
    tipoVia: string;
    estadoVia: string;
    modosPermitidos: string[];
  }[];
}

export interface CrearRutaPayload {
  idMunicipio: number;
  nombreRecorrido: string;
  duracion: number;
  nivelDificultad: string;
  preferenciaTransporte?: string | null;
  horaInicio?: string | null;
  idsHitos: number[];
  idsVias: number[];
}

export type ActualizarRutaPayload = Partial<CrearRutaPayload>;
