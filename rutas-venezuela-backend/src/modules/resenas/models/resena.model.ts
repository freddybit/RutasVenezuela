export type TipoDestinoResena = 'hito' | 'ruta';
export type EstadoResena = 'visible' | 'oculta por moderación';

export interface ResenaItem {
  id: number;
  codigoResenia: string;
  calificacion: number;
  indiceSeguridad: number;
  fechaEmision: string;
  opinion: string;
  verificacion: boolean;
  estadoResenia: EstadoResena;
  idVisitante: number;
  nombreVisitante: string;
  tipoDestino: TipoDestinoResena;
  idHito: number | null;
  nombreHito: string | null;
  idRutaTuristica: number | null;
  nombreRecorrido: string | null;
  ubicacionDestino: string;
}

export interface DestinoElegibleResena {
  id: number;
  nombre: string;
  ubicacion: string;
}

export interface DestinosElegiblesResena {
  hitos: DestinoElegibleResena[];
  rutas: DestinoElegibleResena[];
}
