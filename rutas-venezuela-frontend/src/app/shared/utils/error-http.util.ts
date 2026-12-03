import { HttpErrorResponse } from '@angular/common/http';

/** Extrae un mensaje legible en español desde un `HttpErrorResponse` del backend NestJS. */
export function extraerMensajeErrorHttp(
  error: unknown,
  fallback = 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }

  if (error.status === 0) {
    return 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
  }

  if (error.status === 403) {
    return (
      extraerTextoMensaje(error.error) ?? 'No tienes permiso para realizar esta acción.'
    );
  }

  return extraerTextoMensaje(error.error) ?? fallback;
}

function extraerTextoMensaje(cuerpo: unknown): string | null {
  if (!cuerpo || typeof cuerpo !== 'object') {
    return typeof cuerpo === 'string' && cuerpo.trim().length > 0 ? cuerpo.trim() : null;
  }

  const mensaje = (cuerpo as { message?: unknown }).message;
  if (typeof mensaje === 'string' && mensaje.trim().length > 0) {
    return mensaje.trim();
  }
  if (Array.isArray(mensaje)) {
    const textos = mensaje.filter((m): m is string => typeof m === 'string' && m.trim().length > 0);
    if (textos.length > 0) {
      return textos.join(' ');
    }
  }
  return null;
}
