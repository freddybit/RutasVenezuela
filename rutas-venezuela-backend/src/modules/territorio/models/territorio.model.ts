/** Días válidos de la semana según el check constraint `[RR-03]` en `sql/create.sql`. */
export const DIAS_SEMANA_VALIDOS = [
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
  'domingo',
] as const;

export type DiaSemana = (typeof DIAS_SEMANA_VALIDOS)[number];

export interface EstadoResumen {
  id: number;
  nombre: string;
  totalMunicipios: number;
  totalParroquias: number;
  totalHitos: number;
}

export interface MunicipioBasico {
  id: number;
  idEstado: number;
  nombre: string;
}

export interface EstadoCreado extends EstadoResumen {
  municipiosCreados: MunicipioBasico[];
}

export interface MunicipioResumen {
  id: number;
  idEstado: number;
  nombreEstado: string;
  nombre: string;
  totalParroquias: number;
  totalHitos: number;
  ocurrenciasNombre: number;
}

export interface ResumenHitosParroquia {
  total: number;
  disponibles: number;
  enRestauracion: number;
  clausurados: number;
  cerrados: number;
}

export interface ParroquiaResumen {
  id: number;
  idMunicipio: number;
  nombreMunicipio: string;
  idEstado: number;
  nombreEstado: string;
  nombre: string;
  totalHitos: number;
  resumenHitos: ResumenHitosParroquia;
  ocurrenciasNombre: number;
}

export interface UsosHorario {
  hitos: number;
  comercios: number;
  paradas: number;
  total: number;
}

export interface HorarioResumen {
  id: number;
  diaSemana: DiaSemana;
  horaApertura: string;
  horaCierre: string;
  usos: UsosHorario;
}

export interface ResultadoObtenerOCrearHorario {
  horario: HorarioResumen;
  creado: boolean;
}

export interface MensajeEliminacion {
  mensaje: string;
  id: number;
}
