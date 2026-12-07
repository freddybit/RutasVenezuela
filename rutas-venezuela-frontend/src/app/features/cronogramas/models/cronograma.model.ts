import { MetaPaginacion, OrdenDireccion } from '../../../shared/models/paginacion.model';
import { EstadoOperativoHito, TerritorioRef } from '../../hitos/models/hito.model';

export const ESTADOS_CRONOGRAMA = ['Activo', 'Finalizado'] as const;
export type EstadoCronograma = (typeof ESTADOS_CRONOGRAMA)[number];

export const ESTADOS_ACTIVIDAD = ['Activa', 'Cancelada', 'Finalizada'] as const;
export type EstadoActividad = (typeof ESTADOS_ACTIVIDAD)[number];

export interface HitoContextoCronograma {
  id: number;
  nombre: string;
  estadoOperativo: EstadoOperativoHito;
  libreAcceso: boolean;
  admiteActividades: boolean;
  categorias: string[];
  parroquia: TerritorioRef;
  municipio: TerritorioRef;
  estado: TerritorioRef;
  enMiCompetencia: boolean;
}

export interface ConteoActividades {
  total: number;
  activas: number;
  canceladas: number;
  finalizadas: number;
}

export interface CronogramaResumen {
  id: number;
  idHito: number;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  estado: EstadoCronograma;
  conteoActividades: ConteoActividades;
}

export interface ActividadSimple {
  id: number;
  idCronograma: number;
  nombre: string;
  fecha: string;
  tipo: string;
  horaInicio: string;
  horaFin: string;
  cupoMaximo: number | null;
  costoEntrada: number | null;
  estado: EstadoActividad;
}

export interface CronogramaDetalle extends CronogramaResumen {
  hito: HitoContextoCronograma;
  actividades: ActividadSimple[];
}

export interface CronogramaRefActividad {
  id: number;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  estado: EstadoCronograma;
}

export interface ActividadResumen extends ActividadSimple {
  cronograma: CronogramaRefActividad;
}

export interface ActividadDetalle extends ActividadResumen {
  hito: HitoContextoCronograma;
  esUnicaEnCronograma: boolean;
}

export interface RespuestaCronogramasHito {
  hito: HitoContextoCronograma;
  data: CronogramaResumen[];
  meta: MetaPaginacion;
}

export interface FiltrosActividadesAplicados {
  idCronograma: number | null;
  q: string | null;
  desde: string | null;
  hasta: string | null;
  tipo: string | null;
  estado: EstadoActividad | null;
}

export interface RespuestaActividadesHito {
  hito: HitoContextoCronograma;
  filtros: FiltrosActividadesAplicados;
  data: ActividadResumen[];
  meta: MetaPaginacion;
}

export interface TipoActividadConteo {
  tipo: string;
  totalActividades: number;
}

export interface ConsultarCronogramasQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  q?: string;
  estado?: EstadoCronograma | '';
  desde?: string;
  hasta?: string;
}

export interface ConsultarActividadesQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  idCronograma?: number | null;
  q?: string;
  desde?: string;
  hasta?: string;
  tipo?: string;
  estado?: EstadoActividad | '';
}

export interface CrearActividadPayload {
  nombre: string;
  tipo: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  cupoMaximo?: number | null;
  costoEntrada?: number | null;
}

export type ActualizarActividadPayload = Partial<CrearActividadPayload>;

export interface CrearCronogramaPayload {
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  actividades: CrearActividadPayload[];
}

export interface ActualizarCronogramaPayload {
  nombre?: string;
  fechaInicio?: string;
  fechaFin?: string;
}

export interface MensajeEliminacionCronograma {
  mensaje: string;
  id: number;
  actividadesEliminadas: number;
}

export interface MensajeEliminacionActividad {
  mensaje: string;
  id: number;
  idCronograma: number;
}

export interface ResultadoFinalizacionVencidos {
  cronogramasFinalizados: number;
  ejecutadoEn: string;
}

/** Convierte `YYYY-MM-DD` a `DD/MM/AAAA`. */
export function formatearFechaCorta(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) {
    return iso;
  }
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** Formatea `costoEntrada` según `[M-08]` (`Libre`, `Bs. 120,00` en es-VE, o `—`). */
export function formatearCostoEntrada(costo: number | null): string {
  if (costo === null || costo === undefined) {
    return '—';
  }
  if (costo === 0) {
    return 'Libre';
  }
  return `Bs. ${costo.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function capitalizarTipoActividad(tipo: string): string {
  const limpio = tipo.trim();
  if (!limpio) return '';
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

function pluralizar(cantidad: number, singular: string, plural: string): string {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}

export function formatearResumenActividades(conteo: ConteoActividades): string {
  return [
    pluralizar(conteo.total, 'actividad', 'actividades'),
    pluralizar(conteo.activas, 'activa', 'activas'),
    pluralizar(conteo.canceladas, 'cancelada', 'canceladas'),
    pluralizar(conteo.finalizadas, 'finalizada', 'finalizadas'),
  ].join(' · ');
}
