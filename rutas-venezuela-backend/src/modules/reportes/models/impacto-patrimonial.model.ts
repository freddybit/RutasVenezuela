import type { Rol } from '../../../common/enums/rol.enum.js';

export const FRANJAS = [
  '06-08',
  '08-10',
  '10-12',
  '12-14',
  '14-16',
  '16-18',
  '18-20',
  '20-22',
] as const;
export type Franja = (typeof FRANJAS)[number];
export interface TotalesVisitas {
  porFranja: number[];
  total: number;
}
export interface MunicipioImpacto {
  idMunicipio: number;
  municipio: string;
  idEstado: number;
  estado: string;
  subtotal: TotalesVisitas;
  hitos: (TotalesVisitas & { idHito: number; hito: string; parroquia: string })[];
}
export interface ImpactoPatrimonialRespuesta {
  codigoReporte: 'REP-08';
  generadoEn: string;
  generador: { rol: Rol; idActor: number };
  filtros: {
    inicio: string | null;
    fin: string | null;
    idEstado: number | null;
    idMunicipio: number | null;
    idHito: number | null;
    franja: Franja | null;
  };
  franjas: typeof FRANJAS;
  kpis: { visitas: number; municipios: number; hitos: number; franjasPico: Franja[] };
  municipios: MunicipioImpacto[];
  totalGeneral: TotalesVisitas;
}
