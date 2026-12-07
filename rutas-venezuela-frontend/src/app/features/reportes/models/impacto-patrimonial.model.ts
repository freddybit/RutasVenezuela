export const FRANJAS_VISITA = [
  '06-08',
  '08-10',
  '10-12',
  '12-14',
  '14-16',
  '16-18',
  '18-20',
  '20-22',
] as const;
export type FranjaVisita = (typeof FRANJAS_VISITA)[number];

export interface FiltrosImpacto {
  inicio: string | null;
  fin: string | null;
  idEstado: number | null;
  idMunicipio: number | null;
  idHito: number | null;
  franja: FranjaVisita | null;
}

export interface ConteoVisitas {
  porFranja: number[];
  total: number;
}

export interface ImpactoPatrimonial {
  codigoReporte: 'REP-08';
  generadoEn: string;
  generador: { idActor: number; rol: 'ente_publico' };
  filtros: FiltrosImpacto;
  franjas: FranjaVisita[];
  kpis: { visitas: number; municipios: number; hitos: number; franjasPico: FranjaVisita[] };
  municipios: {
    idMunicipio: number;
    municipio: string;
    idEstado: number;
    estado: string;
    hitos: (ConteoVisitas & { idHito: number; hito: string; parroquia: string })[];
    subtotal: ConteoVisitas;
  }[];
  totalGeneral: ConteoVisitas;
}
