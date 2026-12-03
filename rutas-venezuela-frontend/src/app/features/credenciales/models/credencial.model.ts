export type EstadoPase = 'emitido' | 'canjeado' | 'cancelado' | 'vencido';
export type TipoDestinoCredencial = 'hito' | 'experiencia';

export const ESTADOS_PASE: readonly EstadoPase[] = [
  'emitido',
  'canjeado',
  'cancelado',
  'vencido',
];

export interface CredencialItem {
  id: number;
  codigoCredencial: string;
  fechaCredencial: string;
  horaCredencial: string;
  montoAbonado: number;
  cantidadBeneficiarios: number;
  estadoPase: EstadoPase;
  idVisitante: number;
  nombreVisitante: string;
  cedulaVisitante: string;
  tipoDestino: TipoDestinoCredencial;
  idHito: number | null;
  nombreHito: string | null;
  idExperienciaTuristica: number | null;
  tituloExperiencia: string | null;
  codigoPromocional: string | null;
  idPerfilValida: number | null;
  validadorNombre: string | null;
  fechaHoraCanje: string | null;
}

export interface HorarioDestinoResumen {
  diaSemana: string;
  horaApertura: string;
  horaCierre: string;
  diaEspecial: boolean;
  fecha: string | null;
}

export interface HitoPagadoCatalogoItem {
  id: number;
  nombre: string;
  parroquia: string;
  municipio: string;
  estado: string;
  estadoOperativo: string;
  horarios: HorarioDestinoResumen[];
}

export interface ExperienciaVigenteCatalogoItem {
  id: number;
  titulo: string;
  descripcion: string | null;
  precioTotal: number;
  cupoMaximoPorGrupo: number;
  porcentajeDescuento: number;
  fechaActivacion: string;
  fechaVencimiento: string;
  codigoPromocional: string | null;
  idRutaTuristica: number;
  nombreRecorrido: string;
  idGuia: number;
  guiaEtiqueta: string;
  idComercio: number;
  comercioRazonSocial: string;
}

export interface CatalogosDestinosCredencial {
  hitosPagados: HitoPagadoCatalogoItem[];
  experienciasVigentes: ExperienciaVigenteCatalogoItem[];
}

export interface PromocionVigenteItem {
  idExperiencia: number;
  titulo: string;
  porcentajeDescuento: number;
  precioTotal: number;
  codigoPromocional: string | null;
  fechaVencimiento: string;
  comercioRazonSocial: string;
}

export interface VerificacionCredencialRespuesta {
  credencial: CredencialItem;
  titular: {
    id: number;
    cedulaPasaporte: string;
    nombres: string;
    apellidos: string;
    especificacionesAccesibilidad: string | null;
  };
  horariosHito: HorarioDestinoResumen[];
  responsableExperiencia: {
    idGuia: number;
    guiaEtiqueta: string;
    idComercio: number;
    comercioRazonSocial: string;
    nombreRecorrido: string;
  } | null;
  puedeCanjear: boolean;
  motivoBloqueo: string | null;
  promocionesVigentes: PromocionVigenteItem[];
}

export interface CrearCredencialPayload {
  idHito?: number | null;
  idExperienciaTuristica?: number | null;
  fechaCredencial: string;
  horaCredencial: string;
  cantidadBeneficiarios: number;
  montoAbonado: number;
  idVisitante?: number;
}
