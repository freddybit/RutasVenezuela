import { OrdenDireccion } from './paginacion.model';

export const DIAS_SEMANA = [
  { valor: 'lunes', etiqueta: 'Lunes' },
  { valor: 'martes', etiqueta: 'Martes' },
  { valor: 'miércoles', etiqueta: 'Miércoles' },
  { valor: 'jueves', etiqueta: 'Jueves' },
  { valor: 'viernes', etiqueta: 'Viernes' },
  { valor: 'sábado', etiqueta: 'Sábado' },
  { valor: 'domingo', etiqueta: 'Domingo' },
] as const;

export type DiaSemana = (typeof DIAS_SEMANA)[number]['valor'];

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

export interface ParametrosConsultaTerritorio {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  q?: string;
}

export interface ParametrosConsultaHorarios extends ParametrosConsultaTerritorio {
  diaSemana?: DiaSemana | '';
}

export function formatearDiaSemana(dia: DiaSemana): string {
  const encontrado = DIAS_SEMANA.find((d) => d.valor === dia);
  return encontrado ? encontrado.etiqueta : dia;
}
