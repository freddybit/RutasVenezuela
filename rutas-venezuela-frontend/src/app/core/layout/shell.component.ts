import { Component, computed, HostListener, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { obtenerEtiquetaRol, RolUsuario } from '../models/auth.model';
import { AuthService } from '../services/auth.service';

export interface ItemNavegacion {
  etiqueta: string;
  ruta: string;
  icono: string;
  roles?: readonly RolUsuario[];
  exacto?: boolean;
  deshabilitado?: boolean;
}

export interface SeccionNavegacion {
  titulo: string;
  roles?: readonly RolUsuario[];
  items: readonly ItemNavegacion[];
}

const SECCIONES_NAVEGACION: readonly SeccionNavegacion[] = [
  {
    titulo: 'GENERAL',
    items: [
      { etiqueta: 'Vías', ruta: '/vias', icono: 'edit_road', roles: ['ente_publico', 'visitante', 'guia', 'comercio'] },
      {
        etiqueta: 'Paradas de transporte',
        ruta: '/paradas',
        icono: 'directions_bus',
        roles: ['ente_publico', 'visitante', 'guia', 'comercio'],
      },
      {
        etiqueta: 'Inicio',
        ruta: '/',
        icono: 'home',
        exacto: true,
      },
      { etiqueta: 'Realidad aumentada', ruta: '/ra', icono: 'view_in_ar' },
    ],
  },
  {
    titulo: 'TERRITORIO',
    roles: ['administrador'],
    items: [
      { etiqueta: 'División territorial', ruta: '/territorio', icono: 'map' },
      { etiqueta: 'Catálogo de hitos', ruta: '/hitos', icono: 'location_on' },
    ],
  },
  {
    titulo: 'MOVILIDAD',
    roles: ['administrador'],
    items: [
      { etiqueta: 'Rutas fijas', ruta: '/rutas', icono: 'route' },
      { etiqueta: 'Vías', ruta: '/vias', icono: 'edit_road' },
      {
        etiqueta: 'Paradas de transporte',
        ruta: '/paradas',
        icono: 'directions_bus',
      },
    ],
  },
  {
    titulo: 'INSTITUCIONES',
    roles: ['administrador'],
    items: [
      {
        etiqueta: 'Entes públicos',
        ruta: '/entes',
        icono: 'account_balance',
      },
      {
        etiqueta: 'Guías turísticos',
        ruta: '/guias',
        icono: 'tour',
      },
      {
        etiqueta: 'Comercios aliados',
        ruta: '/comercios',
        icono: 'storefront',
      },
      {
        etiqueta: 'Visitantes y gamificación',
        ruta: '/visitantes',
        icono: 'group',
      },
      {
        etiqueta: 'Pasaportes',
        ruta: '/pasaporte',
        icono: 'badge',
      },
      {
        etiqueta: 'Credenciales digitales',
        ruta: '/credenciales',
        icono: 'qr_code_2',
      },
      {
        etiqueta: 'Validar credencial',
        ruta: '/validar-credencial',
        icono: 'qr_code_scanner',
      },
      {
        etiqueta: 'Reseñas y moderación',
        ruta: '/resenas',
        icono: 'reviews',
      },
      {
        etiqueta: 'Incidencias en ruta',
        ruta: '/incidencias',
        icono: 'report_problem',
      },
    ],
  },
  {
    titulo: 'CULTURA',
    roles: ['administrador'],
    items: [
      {
        etiqueta: 'Cronogramas de actividades',
        ruta: '/hitos/cronogramas',
        icono: 'calendar_month',
      },
    ],
  },
  {
    titulo: 'SUPERVISIÓN',
    roles: ['ente_publico'],
    items: [
      {
        etiqueta: 'Incidencias por validar',
        ruta: '/incidencias',
        icono: 'report_problem',
      },
    ],
  },
  {
    titulo: 'PATRIMONIO',
    roles: ['ente_publico'],
    items: [
      {
        etiqueta: 'Hitos de mi competencia',
        ruta: '/hitos',
        icono: 'account_balance',
      },
      {
        etiqueta: 'Pasaportes',
        ruta: '/pasaporte',
        icono: 'badge',
      },
      {
        etiqueta: 'Rutas turísticas',
        ruta: '/rutas',
        icono: 'route',
      },
      {
        etiqueta: 'Guías turísticos',
        ruta: '/guias',
        icono: 'tour',
      },
      {
        etiqueta: 'Comercios aliados',
        ruta: '/comercios',
        icono: 'storefront',
      },
      {
        etiqueta: 'Reseñas verificadas',
        ruta: '/resenas',
        icono: 'reviews',
      },
      {
        etiqueta: 'Cronogramas de actividades',
        ruta: '/hitos/cronogramas',
        icono: 'calendar_month',
      },
    ],
  },
  {
    titulo: 'EXPLORAR',
    roles: ['visitante'],
    items: [
      { etiqueta: 'Rutas', ruta: '/rutas', icono: 'route' },
      {
        etiqueta: 'Hitos patrimoniales',
        ruta: '/hitos',
        icono: 'location_on',
      },
      {
        etiqueta: 'Agenda cultural',
        ruta: '/agenda',
        icono: 'calendar_month',
      },
      {
        etiqueta: 'Guías turísticos',
        ruta: '/guias',
        icono: 'tour',
      },
      {
        etiqueta: 'Comercios aliados',
        ruta: '/comercios',
        icono: 'storefront',
      },
      {
        etiqueta: 'Incidencias en ruta',
        ruta: '/incidencias',
        icono: 'report_problem',
      },
    ],
  },
  {
    titulo: 'MI CUENTA',
    roles: ['visitante'],
    items: [
      { etiqueta: 'Mi pasaporte', ruta: '/pasaporte', icono: 'badge' },
      {
        etiqueta: 'Mis credenciales',
        ruta: '/credenciales',
        icono: 'qr_code_2',
      },
      { etiqueta: 'Mis reseñas', ruta: '/resenas', icono: 'reviews' },
      {
        etiqueta: 'Perfil y accesibilidad',
        ruta: '/perfil',
        icono: 'accessible',
      },
    ],
  },
  {
    titulo: 'MIS REPORTES',
    roles: ['visitante'],
    items: [
      {
        etiqueta: 'Mi expediente',
        ruta: '/reportes/expediente',
        icono: 'description',
      },
      {
        etiqueta: 'Progreso en rutas',
        ruta: '/reportes/cobertura-rutas',
        icono: 'timeline',
      },
      {
        etiqueta: 'Mi historial',
        ruta: '/reportes/historial-visitante',
        icono: 'history',
      },
    ],
  },
  {
    titulo: 'OPERACIÓN',
    roles: ['guia'],
    items: [
      { etiqueta: 'Itinerarios asignados', ruta: '/rutas', icono: 'route' },
      {
        etiqueta: 'Validar credencial',
        ruta: '/validar-credencial',
        icono: 'qr_code_scanner',
      },
      {
        etiqueta: 'Reseñas verificadas',
        ruta: '/resenas',
        icono: 'reviews',
      },
      {
        etiqueta: 'Agenda cultural',
        ruta: '/agenda',
        icono: 'calendar_month',
      },
      {
        etiqueta: 'Guías turísticos',
        ruta: '/guias',
        icono: 'tour',
      },
      {
        etiqueta: 'Comercios aliados',
        ruta: '/comercios',
        icono: 'storefront',
      },
      {
        etiqueta: 'Incidencias en ruta',
        ruta: '/incidencias',
        icono: 'report_problem',
      },
    ],
  },
  {
    titulo: 'MI COMERCIO',
    roles: ['comercio'],
    items: [
      {
        etiqueta: 'Validar credencial',
        ruta: '/validar-credencial',
        icono: 'qr_code_scanner',
      },
      {
        etiqueta: 'Reseñas verificadas',
        ruta: '/resenas',
        icono: 'reviews',
      },
      {
        etiqueta: 'Guías turísticos',
        ruta: '/guias',
        icono: 'tour',
      },
      {
        etiqueta: 'Comercios aliados',
        ruta: '/comercios',
        icono: 'storefront',
      },
    ],
  },
  {
    titulo: 'EXPERIENCIAS',
    roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio'],
    items: [
      {
        etiqueta: 'Promociones vigentes',
        ruta: '/promociones',
        icono: 'local_offer',
      },
      {
        etiqueta: 'Gestión de experiencias',
        ruta: '/experiencias',
        icono: 'confirmation_number',
        roles: ['administrador'],
      },
      {
        etiqueta: 'Mis experiencias',
        ruta: '/experiencias',
        icono: 'assignment_ind',
        roles: ['comercio', 'guia'],
      },
      {
        etiqueta: 'En mi competencia',
        ruta: '/experiencias',
        icono: 'account_balance',
        roles: ['ente_publico'],
      },
    ],
  },
  {
    titulo: 'REPORTES',
    roles: ['administrador', 'ente_publico', 'guia', 'comercio'],
    items: [
      {
        etiqueta: 'Expediente visitante',
        ruta: '/reportes/expediente',
        icono: 'description',
        roles: ['administrador'],
      },
      {
        etiqueta: 'Cobertura de rutas',
        ruta: '/reportes/cobertura-rutas',
        icono: 'timeline',
        roles: ['administrador', 'ente_publico', 'guia'],
      },
      {
        etiqueta: 'Afluencia turística',
        ruta: '/reportes/afluencia',
        icono: 'groups',
        roles: ['administrador', 'ente_publico'],
      },
      {
        etiqueta: 'Monitoreo de vías',
        ruta: '/reportes/monitoreo-vias',
        icono: 'monitoring',
        roles: ['administrador', 'ente_publico'],
        deshabilitado: true,
      },
      {
        etiqueta: 'Cobertura territorial',
        ruta: '/reportes/cobertura-territorial',
        icono: 'analytics',
        roles: ['administrador', 'ente_publico'],
      },
      {
        etiqueta: 'Cobertura de RA',
        ruta: '/reportes/cobertura-ra',
        icono: 'radar',
        roles: ['administrador', 'ente_publico'],
      },
      {
        etiqueta: 'Historial visitante',
        ruta: '/reportes/historial-visitante',
        icono: 'history',
        roles: ['administrador'],
      },
      {
        etiqueta: 'Liquidación',
        ruta: '/reportes/liquidacion',
        icono: 'receipt_long',
        roles: ['guia', 'comercio'],
        deshabilitado: true,
      },
    ],
  },
  {
    titulo: 'INSTITUCIÓN',
    roles: ['ente_publico'],
    items: [
      {
        etiqueta: 'Datos del ente',
        ruta: '/mi-ente',
        icono: 'account_balance',
      },
    ],
  },
  {
    titulo: 'CUENTA',
    roles: ['guia', 'comercio'],
    items: [
      {
        etiqueta: 'Datos del guía',
        ruta: '/mi-guia',
        icono: 'badge',
        roles: ['guia'],
      },
      {
        etiqueta: 'Datos del comercio',
        ruta: '/mi-comercio',
        icono: 'storefront',
        roles: ['comercio'],
      },
    ],
  },
  {
    titulo: 'SEGURIDAD',
    roles: ['administrador'],
    items: [
      {
        etiqueta: 'Administradores',
        ruta: '/administradores',
        icono: 'admin_panel_settings',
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
  private readonly router = inject(Router);

  readonly sesion = this.authService.sesion;
  readonly estaAutenticado = this.authService.estaAutenticado;
  readonly menuMovilAbierto = signal(false);

  readonly etiquetaRol = computed(() => obtenerEtiquetaRol(this.authService.rolActual()));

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
    return SECCIONES_NAVEGACION.filter(
      (seccion) =>
        !seccion.roles || seccion.roles.length === 0 || (rol !== null && seccion.roles.includes(rol)),
    )
      .map((seccion) => ({
        ...seccion,
        items: seccion.items.filter(
          (item) => !item.roles || item.roles.length === 0 || (rol !== null && item.roles.includes(rol)),
        ),
      }))
      .filter((seccion) => seccion.items.length > 0);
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
    void this.router.navigate(['/login']);
  }
}
