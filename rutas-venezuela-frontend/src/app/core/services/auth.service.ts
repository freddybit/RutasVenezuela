import { computed, Injectable, signal } from '@angular/core';
import { UsuarioSesion } from '../models/auth.model';

const CLAVE_SESION = 'rv_sesion';

/**
 * Servicio de sesión de usuario para demo (D-21).
 * Mantiene `{ id, rol, nombre }` en `sessionStorage` sin JWT ni cifrado.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _sesion = signal<UsuarioSesion | null>(this.leerSesionGuardada());

  readonly sesion = this._sesion.asReadonly();
  readonly estaAutenticado = computed(() => this._sesion() !== null);
  readonly rolActual = computed(() => this._sesion()?.rol ?? null);
  readonly nombreUsuario = computed(() => this._sesion()?.nombre ?? '');

  establecerSesion(usuario: UsuarioSesion): void {
    this._sesion.set(usuario);
    this.guardarEnStorage(usuario);
  }

  cerrarSesion(): void {
    this._sesion.set(null);
    this.limpiarStorage();
  }

  tieneAlgunRol(rolesPermitidos: readonly string[]): boolean {
    const rol = this.rolActual();
    if (!rol) {
      return false;
    }
    return rolesPermitidos.includes(rol);
  }

  private leerSesionGuardada(): UsuarioSesion | null {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return null;
    }

    try {
      const crudo = window.sessionStorage.getItem(CLAVE_SESION);
      if (!crudo) {
        return null;
      }
      const parsed: unknown = JSON.parse(crudo);
      if (this.esUsuarioSesionValido(parsed)) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  private guardarEnStorage(usuario: UsuarioSesion): void {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return;
    }
    window.sessionStorage.setItem(CLAVE_SESION, JSON.stringify(usuario));
  }

  private limpiarStorage(): void {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return;
    }
    window.sessionStorage.removeItem(CLAVE_SESION);
  }

  private esUsuarioSesionValido(valor: unknown): valor is UsuarioSesion {
    if (typeof valor !== 'object' || valor === null) {
      return false;
    }
    const candidato = valor as Record<string, unknown>;
    const idValido =
      typeof candidato['id'] === 'number' ||
      (typeof candidato['id'] === 'string' && candidato['id'].length > 0);
    return (
      idValido &&
      typeof candidato['rol'] === 'string' &&
      candidato['rol'].length > 0 &&
      typeof candidato['nombre'] === 'string'
    );
  }
}
