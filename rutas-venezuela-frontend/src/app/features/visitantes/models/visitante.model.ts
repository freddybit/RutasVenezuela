import { UsuarioSesion } from '../../../core/models/auth.model';

export const GRUPOS_SANGUINEOS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type GrupoSanguineo = (typeof GRUPOS_SANGUINEOS)[number];

export const ESTADOS_CUENTA_VISITANTE = ['activo', 'inactivo'] as const;
export type EstadoCuentaVisitante = (typeof ESTADOS_CUENTA_VISITANTE)[number];

export interface VisitanteResumen {
  id: number;
  idPerfil: number;
  cedulaPasaporte: string;
  nombres: string;
  apellidos: string;
  paisOrigen: string;
  idiomaNativo: string;
  telefonoEmergencia: string;
  grupoSanguineo: GrupoSanguineo;
  especificacionesAccesibilidad: string | null;
  estadoCuenta: EstadoCuentaVisitante;
  codigoPasaporte: string | null;
  estadoPasaporte: EstadoCuentaVisitante | null;
  rangoActual: string | null;
  sellosValidos: number;
}

export interface VisitanteDetalle extends VisitanteResumen {
  fechaAperturaPasaporte: string | null;
  insigniasObtenidas: number;
  rutasCompletadas: number;
}

export interface RegistroVisitanteRespuesta {
  visitante: VisitanteDetalle;
  sesion: UsuarioSesion;
}

export interface CrearVisitantePayload {
  cedulaPasaporte: string;
  nombres: string;
  apellidos: string;
  paisOrigen: string;
  idiomaNativo: string;
  telefonoEmergencia: string;
  grupoSanguineo: GrupoSanguineo;
  especificacionesAccesibilidad?: string;
  contrasena: string;
}

export interface ActualizarMiPerfilPayload {
  paisOrigen?: string;
  idiomaNativo?: string;
  telefonoEmergencia?: string;
  especificacionesAccesibilidad?: string | null;
  nuevaContrasena?: string;
}

export interface ActualizarVisitanteAdminPayload extends ActualizarMiPerfilPayload {
  nombres?: string;
  apellidos?: string;
  grupoSanguineo?: GrupoSanguineo;
}
