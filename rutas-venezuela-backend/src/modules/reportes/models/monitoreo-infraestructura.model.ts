import type { Rol } from '../../../common/enums/rol.enum.js';

export type SeveridadMonitoreo = 'critica' | 'media' | 'baja';
export type EstadoMonitoreo = 'activo' | 'preliminar';

export interface ElementoMonitoreo {
  tipo: 'via' | 'hito';
  id: number;
  elemento: string;
}

export interface IncidenciaMonitoreo {
  numeroReporte: number;
  estado: EstadoMonitoreo;
  fechaDeteccion: string;
  fechaEstimadaResolucion: string | null;
  diasActivo: number;
  fechaProrroga: string | null;
}

export interface MonitoreoInfraestructuraRespuesta {
  codigoReporte: 'REP-07';
  generadoEn: string;
  generador: { rol: Rol; idActor: number };
  filtros: {
    inicio: string | null;
    fin: string | null;
    estado: EstadoMonitoreo | null;
    severidad: SeveridadMonitoreo | null;
    idMunicipio: number | null;
  };
  kpis: { totalReportes: number } & Record<SeveridadMonitoreo, number>;
  grupos: {
    severidad: SeveridadMonitoreo;
    elementos: (ElementoMonitoreo & { reportes: IncidenciaMonitoreo[] })[];
  }[];
  recurrencia: (ElementoMonitoreo & { total: number } & Record<SeveridadMonitoreo, number>)[];
}
