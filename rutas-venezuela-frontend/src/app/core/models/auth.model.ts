export type RolUsuario =
  | 'administrador'
  | 'ente_publico'
  | 'visitante'
  | 'guia'
  | 'comercio'
  | (string & {});

export interface UsuarioSesion {
  id: number | string;
  rol: RolUsuario;
  nombre: string;
}
