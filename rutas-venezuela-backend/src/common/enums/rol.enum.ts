/** Roles de plataforma permitidos por la API (alineados con los roles de grupo en PostgreSQL). */
export enum Rol {
  ADMINISTRADOR = 'administrador',
  ENTE_PUBLICO = 'ente_publico',
  VISITANTE = 'visitante',
  GUIA = 'guia',
  COMERCIO = 'comercio',
}

export interface UsuarioSesion {
  id: number;
  rol: Rol;
}
