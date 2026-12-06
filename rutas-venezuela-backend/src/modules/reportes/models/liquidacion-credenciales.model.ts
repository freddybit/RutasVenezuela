import type { Rol } from '../../../common/enums/rol.enum.js';

interface TotalesLiquidacion {
  credenciales: number;
  beneficiarios: number;
  montoBs: string;
}

interface ServicioLiquidacion {
  tipo: 'hito' | 'experiencia';
  id: number;
  nombre: string;
  experiencia: {
    titulo: string;
    fechaActivacion: string;
    precioTotalBs: string;
    porcentajeDescuento: number;
  } | null;
  credenciales: {
    codigo: string;
    fechaProgramada: string;
    horaProgramada: string;
    beneficiarios: number;
    montoBs: string;
  }[];
}

export interface LiquidacionCredencialesRespuesta {
  codigoReporte: 'REP-09';
  generadoEn: string;
  generador: { rol: Rol; idActor: number };
  filtros: {
    inicio: string | null;
    fin: string | null;
    idHito: number | null;
    idExperiencia: number | null;
  };
  kpis: TotalesLiquidacion & { servicios: number };
  meses: { mes: string; servicios: ServicioLiquidacion[]; subtotal: TotalesLiquidacion }[];
  totalPeriodo: TotalesLiquidacion;
}
