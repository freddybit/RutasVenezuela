export type RolUsuario =
  | 'administrador'
  | 'ente_publico'
  | 'visitante'
  | 'guia'
  | 'comercio';

export const ROLES_USUARIO: readonly RolUsuario[] = [
  'visitante',
  'guia',
  'comercio',
  'ente_publico',
  'administrador',
];

export const ETIQUETAS_ROL: Record<RolUsuario, string> = {
  visitante: 'Visitante',
  guia: 'Guía turístico',
  comercio: 'Comercio aliado',
  ente_publico: 'Ente público',
  administrador: 'Administrador',
};

export function esRolUsuarioValido(valor: string): valor is RolUsuario {
  return (ROLES_USUARIO as readonly string[]).includes(valor);
}

export function obtenerEtiquetaRol(rol: string | null | undefined): string {
  if (!rol) {
    return '';
  }
  return esRolUsuarioValido(rol) ? ETIQUETAS_ROL[rol] : rol;
}

export interface UsuarioSesion {
  id: number;
  idPerfil: number;
  rol: RolUsuario;
  nombre: string;
  subtitulo?: string;
}

export interface LoginRequest {
  rol: RolUsuario;
  identificador: string;
  codigoLicencia?: string;
  contrasena: string;
}
