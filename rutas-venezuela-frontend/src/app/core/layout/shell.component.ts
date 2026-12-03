import { Component, computed, HostListener, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../services/auth.service';

export interface ItemNavegacion {
  etiqueta: string;
  ruta: string;
  icono: string;
  roles?: readonly string[];
  exacto?: boolean;
}

export interface SeccionNavegacion {
  titulo: string;
  items: readonly ItemNavegacion[];
}

const SECCIONES_BASE: readonly SeccionNavegacion[] = [
  {
    titulo: 'GENERAL',
    items: [
      {
        etiqueta: 'Inicio',
        ruta: '/',
        icono: 'home',
        exacto: true,
      },
    ],
  },
];

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './shell.component.html',
})
export class ShellComponent {
  private readonly authService = inject(AuthService);

  readonly sesion = this.authService.sesion;
  readonly estaAutenticado = this.authService.estaAutenticado;
  readonly menuMovilAbierto = signal(false);

  readonly inicialesUsuario = computed(() => {
    const nombre = this.authService.nombreUsuario().trim();
    if (!nombre) {
      return 'RV';
    }
    const partes = nombre.split(/\s+/);
    return partes
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('');
  });

  readonly seccionesVisibles = computed(() => {
    const rol = this.authService.rolActual();
    return SECCIONES_BASE.map((seccion) => ({
      ...seccion,
      items: seccion.items.filter(
        (item) => !item.roles || item.roles.length === 0 || (rol !== null && item.roles.includes(rol)),
      ),
    })).filter((seccion) => seccion.items.length > 0);
  });

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.menuMovilAbierto()) {
      this.menuMovilAbierto.set(false);
    }
  }

  alternarMenuMovil(): void {
    this.menuMovilAbierto.update((abierto) => !abierto);
  }

  cerrarMenuMovil(): void {
    this.menuMovilAbierto.set(false);
  }

  cerrarSesion(): void {
    this.authService.cerrarSesion();
    this.cerrarMenuMovil();
  }
}
