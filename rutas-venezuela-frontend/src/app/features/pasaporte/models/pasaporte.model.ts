import { EstadoCuentaVisitante } from '../../visitantes/models/visitante.model';

export type TipoReglaInsignia = 'categoría' | 'ruta';

export interface RangoExploradorItem {
  id: number;
  nombreRango: string;
  sellosMinimos: number;
  alcanzado: boolean;
}

export interface RangoExploradorCatalogoItem {
  id: number;
  nombreRango: string;
  sellosMinimos: number;
  totalPasaportes: number;
}

export interface SiguienteRangoInfo {
  id: number;
  nombreRango: string;
  sellosMinimos: number;
  sellosFaltantes: number;
}

export interface InsigniaConProgreso {
  id: number;
  titulo: string;
  descripcion: string;
  icono: string;
  tipoRegla: TipoReglaInsignia;
  categoriaRequerida: string | null;
  cantidadSellos: number | null;
  idRutaTuristica: number | null;
  nombreRecorrido: string | null;
  progresoActual: number;
  progresoObjetivo: number;
  porcentajeProgreso: number;
  obtenida: boolean;
  fechaObtencion: string | null;
}

export interface HitoSugeridoFaltante {
  idHito: number;
  nombreHito: string;
  parroquia: string;
  municipio: string;
  estado: string;
}

export interface InsigniaMasCercana {
  id: number;
  titulo: string;
  tipoRegla: TipoReglaInsignia;
  categoriaRequerida: string | null;
  idRutaTuristica: number | null;
  nombreRecorrido: string | null;
  progresoActual: number;
  progresoObjetivo: number;
  hitosFaltantes: HitoSugeridoFaltante[];
}

export interface PasaporteCompleto {
  visitante: {
    id: number;
    cedulaPasaporte: string;
    nombres: string;
    apellidos: string;
    estadoCuenta: EstadoCuentaVisitante;
    especificacionesAccesibilidad: string | null;
  };
  pasaporte: {
    id: number;
    codigoPasaporte: string;
    fechaApertura: string;
    estadoPasaporte: EstadoCuentaVisitante;
  };
  rangoActual: {
    id: number;
    nombreRango: string;
    sellosMinimos: number;
  } | null;
  siguienteRango: SiguienteRangoInfo | null;
  rangos: RangoExploradorItem[];
  resumen: {
    sellosValidos: number;
    insigniasObtenidas: number;
    totalInsignias: number;
    rutasCompletadas: number;
    estadosVisitados: number;
  };
  insignias: InsigniaConProgreso[];
  insigniaMasCercana: InsigniaMasCercana | null;
}

export interface SelloBitacoraItem {
  id: number;
  idVisitante: number;
  nombreVisitante: string;
  idHito: number;
  nombreHito: string;
  categorias: string[];
  parroquia: string;
  municipio: string;
  estado: string;
  latitud: number;
  longitud: number;
  elevacionSobreNivelMar: number;
  alturaDentroEstructura: number;
  fechaPaso: string;
  horaPaso: string;
  validado: boolean;
}

export interface InsigniaCatalogoItem {
  id: number;
  tituloInsignia: string;
  descripcion: string;
  icono: string;
  tipoRegla: TipoReglaInsignia;
  categoriaRequerida: string | null;
  cantidadSellos: number | null;
  idRutaTuristica: number | null;
  nombreRecorrido: string | null;
  totalObtenidas: number;
}

export interface RutaCatalogoLigera {
  id: number;
  nombreRecorrido: string;
  estadoRuta: string;
}

export interface GuardarRangoPayload {
  nombreRango: string;
  sellosMinimos: number;
}

export interface GuardarInsigniaPayload {
  tituloInsignia: string;
  descripcion: string;
  icono?: string;
  tipoRegla: TipoReglaInsignia;
  categoriaRequerida?: string | null;
  cantidadSellos?: number | null;
  idRutaTuristica?: number | null;
}

export interface MensajeEliminacionCatalogo {
  mensaje: string;
  id: number;
}

export interface HitoSellableItem {
  id: number;
  nombre: string;
  parroquia: string;
  municipio: string;
  estado: string;
  estadoOperativo: string;
  categorias: string[];
  yaSellado: boolean;
}

export interface CrearSelloPayload {
  idHito: number;
  idVisitante?: number;
  fechaPaso?: string;
  horaPaso?: string;
}

export interface CrearSelloRespuesta {
  sello: SelloBitacoraItem;
  pasaporteActualizado: PasaporteCompleto;
}

export interface InvalidarSelloRespuesta {
  id: number;
  validado: boolean;
  mensaje: string;
}

export interface RecorridoHitoFaltante {
  idHito: number;
  nombreHito: string;
  orden: number;
}

export interface RecorridoResumenItem {
  idRuta: number;
  nombreRecorrido: string;
  municipio: string;
  estado: string;
  nivelDificultad: string;
  esFija: boolean;
  hitosTotales: number;
  hitosSellados: number;
  porcentajeAvance: number;
  completado: boolean;
  fechaCompletado: string | null;
  hitosFaltantes: RecorridoHitoFaltante[];
}

export interface CompletarRecorridoRespuesta {
  recorrido: RecorridoResumenItem;
  pasaporteActualizado: PasaporteCompleto;
}
