import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, finalize, map, Observable, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { esRolUsuarioValido, LoginRequest, UsuarioSesion } from '../models/auth.model';

const CLAVE_SESION = 'rv_sesion';

/**
 * Servicio de sesión de usuario para demo (D-21, D-22).
 * Mantiene `{ id, idPerfil, rol, nombre, subtitulo }` en `sessionStorage` sin JWT ni cifrado.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly _sesion = signal<UsuarioSesion | null>(this.leerSesionGuardada());

  readonly sesion = this._sesion.asReadonly();
  readonly estaAutenticado = computed(() => this._sesion() !== null);
  readonly rolActual = computed(() => this._sesion()?.rol ?? null);
  readonly nombreUsuario = computed(() => this._sesion()?.nombre ?? '');

  login(credenciales: LoginRequest): Observable<UsuarioSesion> {
    return this.http
      .post<UsuarioSesion>(`${environment.apiUrl}/auth/login`, credenciales)
      .pipe(tap((usuario) => this.establecerSesion(usuario)));
  }

  verificarSesion(): Observable<UsuarioSesion> {
    return this.http
      .get<UsuarioSesion>(`${environment.apiUrl}/auth/me`)
      .pipe(tap((usuario) => this.establecerSesion(usuario)));
  }

  logout(): Observable<void> {
    return this.http.post(`${environment.apiUrl}/auth/logout`, {}).pipe(
      catchError(() => of(null)),
      finalize(() => this.cerrarSesion()),
      map(() => undefined),
    );
  }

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
      this.limpiarStorage();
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
      typeof candidato['id'] === 'number' &&
      Number.isInteger(candidato['id']) &&
      candidato['id'] > 0;
    const idPerfilValido =
      typeof candidato['idPerfil'] === 'number' &&
      Number.isInteger(candidato['idPerfil']) &&
      candidato['idPerfil'] > 0;
    const rolValido =
      typeof candidato['rol'] === 'string' && esRolUsuarioValido(candidato['rol']);
    const nombreValido =
      typeof candidato['nombre'] === 'string' && candidato['nombre'].trim().length > 0;
    const subtituloValido =
      candidato['subtitulo'] === undefined || typeof candidato['subtitulo'] === 'string';

    return idValido && idPerfilValido && rolValido && nombreValido && subtituloValido;
  }
}
