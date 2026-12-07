export interface FiltrosLiquidacion {
  inicio: string | null;
  fin: string | null;
  idHito: number | null;
  idExperiencia: number | null;
}

export interface TotalesLiquidacion {
  credenciales: number;
  beneficiarios: number;
  montoBs: string;
}

export interface ServicioCanjeado {
  tipo: 'hito' | 'experiencia';
  id: number;
  nombre: string;
}

export interface CredencialLiquidada {
  codigo: string;
  fechaProgramada: string;
  horaProgramada: string;
  beneficiarios: number;
  montoBs: string;
}

export interface ServicioLiquidado extends ServicioCanjeado {
  experiencia: {
    titulo: string;
    fechaActivacion: string;
    precioTotalBs: string;
    porcentajeDescuento: number;
  } | null;
  credenciales: CredencialLiquidada[];
}

export interface ReporteLiquidacion {
  codigoReporte: 'REP-09';
  generadoEn: string;
  generador: { rol: 'guia' | 'comercio'; idActor: number };
  filtros: FiltrosLiquidacion;
  kpis: TotalesLiquidacion & { servicios: number };
  meses: { mes: string; servicios: ServicioLiquidado[]; subtotal: TotalesLiquidacion }[];
  totalPeriodo: TotalesLiquidacion;
}
