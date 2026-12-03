export type OrdenDireccion = 'ASC' | 'DESC';

export interface MetaPaginacion {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sortBy: string;
  order: OrdenDireccion;
}

export interface RespuestaPaginada<T> {
  data: T[];
  meta: MetaPaginacion;
}

export interface ConsultaPaginada {
  page: number;
  limit: number;
  sortBy: string;
  order: OrdenDireccion;
  q?: string;
}
