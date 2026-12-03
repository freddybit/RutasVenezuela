import type { MetaPaginacion } from '../../../common/dto/paginacion.dto.js';
import type { EstadoOperativoHito, TerritorioRef } from '../../hitos/models/hito.model.js';

/** Estados válidos de un cronograma cultural (`[RR-09]` en `sql/create.sql`). */
export const ESTADOS_CRONOGRAMA = ['Activo', 'Finalizado'] as const;
export type EstadoCronograma = (typeof ESTADOS_CRONOGRAMA)[number];

/** Estados válidos de una actividad cultural (`[RR-10]` en `sql/create.sql`). */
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
