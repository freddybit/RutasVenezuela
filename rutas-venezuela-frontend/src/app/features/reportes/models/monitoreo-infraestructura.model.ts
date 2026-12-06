export type SeveridadIncidencia = 'critica' | 'media' | 'baja';
export type EstadoIncidenciaAbierta = 'preliminar' | 'activo';
export type TipoElemento = 'via' | 'hito';

export interface FiltrosMonitoreo {
  inicio: string | null;
  fin: string | null;
  estado: EstadoIncidenciaAbierta | null;
  severidad: SeveridadIncidencia | null;
  idMunicipio: number | null;
}

interface ElementoAfectado {
  tipo: TipoElemento;
  id: number;
  elemento: string;
}

interface IncidenciaAbierta {
  numeroReporte: number;
  estado: EstadoIncidenciaAbierta;
  fechaDeteccion: string;
  fechaEstimadaResolucion: string | null;
  diasActivo: number;
  fechaProrroga: string | null;
}

export interface ReporteMonitoreo {
  codigoReporte: 'REP-07';
  generadoEn: string;
  generador: { rol: 'administrador' | 'ente_publico'; idActor: number };
  filtros: FiltrosMonitoreo;
  kpis: { totalReportes: number; critica: number; media: number; baja: number };
  grupos: {
    severidad: SeveridadIncidencia;
    elementos: (ElementoAfectado & { reportes: IncidenciaAbierta[] })[];
  }[];
  recurrencia: (ElementoAfectado & {
    critica: number;
    media: number;
    baja: number;
    total: number;
  })[];
}
