import type { DiaSemana } from '../../territorio/models/territorio.model.js';

/** Estados operativos válidos para un hito patrimonial (`[RR-04]` en `sql/create.sql`). */
export const ESTADOS_OPERATIVOS_HITO = [
  'disponible',
  'en restauración',
  'clausurado temporalmente',
  'cerrado permanentemente',
] as const;

export type EstadoOperativoHito = (typeof ESTADOS_OPERATIVOS_HITO)[number];

export interface UsosUbicacion {
  hitos: number;
  comercios: number;
  paradas: number;
  total: number;
}

export interface UbicacionBasica {
  id: number;
  latitud: number;
  longitud: number;
  elevacionSobreNivelMar: number;
  alturaDentroEstructura: number;
}

export interface UbicacionResumen extends UbicacionBasica {
  usos: UsosUbicacion;
}

export interface ResultadoObtenerOCrearUbicacion {
  ubicacion: UbicacionResumen;
  creada: boolean;
}

export interface TerritorioRef {
  id: number;
  nombre: string;
}

export interface HorarioHitoDetalle {
  idCuentaCon: number;
  idHorario: number;
  diaSemana: DiaSemana;
  horaApertura: string;
  horaCierre: string;
  diaEspecial: boolean;
  fecha: string | null;
}

export interface HitoCoordenadaItem {
  id: number;
  nombre: string;
  estadoOperativo: EstadoOperativoHito;
  parroquia: string;
  elevacionSobreNivelMar: number;
  alturaDentroEstructura: number;
}

export interface ResumenOperativoHito {
  actividadesActivas: number;
  totalCronogramas: number;
  totalRutas: number;
  totalPuntosRa: number;
}

export interface HitoResumen {
  id: number;
  nombre: string;
  descripcion: string | null;
  estadoOperativo: EstadoOperativoHito;
  libreAcceso: boolean;
  admiteActividades: boolean;
  categorias: string[];
  parroquia: TerritorioRef;
  municipio: TerritorioRef;
  estado: TerritorioRef;
  ubicacion: UbicacionBasica;
  enMiCompetencia: boolean;
}

export interface HitoDetalle extends HitoResumen {
  horarios: HorarioHitoDetalle[];
  hitosMismaCoordenada: HitoCoordenadaItem[];
  resumenOperativo: ResumenOperativoHito;
}

export interface CategoriaHitoConteo {
  categoria: string;
  totalHitos: number;
}

export interface VerificacionNombreHito {
  disponible: boolean;
  hitoExistente: { id: number; nombre: string } | null;
}

export interface RespuestaMismaCoordenada {
  data: HitoCoordenadaItem[];
  total: number;
}

export interface RespuestaCambioEstadoHito {
  hito: HitoDetalle;
  actividadesCanceladas: number;
}

export interface MensajeEliminacionHito {
  mensaje: string;
  id: number;
  estadoOperativo: 'cerrado permanentemente';
  actividadesCanceladas: number;
}

export interface MensajeEliminacionUbicacion {
  mensaje: string;
  id: number;
}
