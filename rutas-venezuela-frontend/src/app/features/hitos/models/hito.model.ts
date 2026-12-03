import { DiaSemana } from '../../../shared/models/territorio.model';

export const ESTADOS_OPERATIVOS_HITO = [
  'disponible',
  'en restauración',
  'clausurado temporalmente',
  'cerrado permanentemente',
] as const;

export type EstadoOperativoHito = (typeof ESTADOS_OPERATIVOS_HITO)[number];

export const CATEGORIAS_SUGERIDAS: readonly string[] = [
  'histórico',
  'religioso',
  'arquitectura',
  'museo',
  'mirador',
  'arte',
  'naturaleza',
  'plaza',
  'monumento',
  'parque',
  'fortaleza',
  'teatro',
  'cultural',
];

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

export interface ConsultarHitosQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: 'ASC' | 'DESC';
  q?: string;
  idEstado?: number | null;
  idMunicipio?: number | null;
  idParroquia?: number | null;
  estadoOperativo?: EstadoOperativoHito | '';
  categoria?: string;
  libreAcceso?: boolean | null;
  competencia?: 'mia';
}

export interface UbicacionHitoPayload {
  latitud: number;
  longitud: number;
  elevacionSobreNivelMar: number;
  alturaDentroEstructura: number;
}

export interface HorarioHitoPayload {
  diaEspecial: boolean;
  diaSemana?: DiaSemana;
  fecha?: string;
  horaApertura: string;
  horaCierre: string;
}

export interface CrearHitoPayload {
  idParroquia: number;
  nombre: string;
  descripcion?: string | null;
  estadoOperativo?: EstadoOperativoHito;
  libreAcceso: boolean;
  categorias: string[];
  ubicacion: UbicacionHitoPayload;
  horarios?: HorarioHitoPayload[];
}

export type ActualizarHitoPayload = Partial<CrearHitoPayload>;

export interface ConsultarUbicacionesQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: 'ASC' | 'DESC';
  q?: string;
  soloSinUso?: boolean;
}

export function formatearEstadoOperativo(estado: EstadoOperativoHito): string {
  switch (estado) {
    case 'disponible':
      return 'Disponible';
    case 'en restauración':
      return 'En restauración';
    case 'clausurado temporalmente':
      return 'Clausurado temporalmente';
    case 'cerrado permanentemente':
      return 'Cerrado permanentemente';
  }
}

export function capitalizarCategoria(categoria: string): string {
  const limpia = categoria.trim();
  if (!limpia) return '';
  return limpia.charAt(0).toUpperCase() + limpia.slice(1);
}

export function leerCoordenada(texto: string): number {
  const decimal = texto.trim();

  if (!/^[+-]?\d+(?:[.,]\d{1,6})?$/.test(decimal)) {
    return NaN;
  }

  return Number(decimal.replace(',', '.'));
}

export function formatearCoordenada(valor: number): string {
  return valor.toFixed(6).replace('.', ',');
}

export function formatearElevacion(valor: number): string {
  return valor.toLocaleString('es-VE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}
