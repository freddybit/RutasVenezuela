import type { Rol } from '../../../common/enums/rol.enum.js';

/** Representa la sesión del actor autenticado retornada por la API. */
export interface UsuarioAutenticado {
  id: number;
  idPerfil: number;
  rol: Rol;
  nombre: string;
  subtitulo: string;
}

/** Respuesta estándar del cierre de sesión. */
export interface MensajeLogout {
  mensaje: string;
}
