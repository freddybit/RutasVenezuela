import { HttpClient } from '@angular/common/http';
import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { obtenerEtiquetaRol, RolUsuario } from '../models/auth.model';
import { AuthService } from '../services/auth.service';

export interface ResultadoBuscadorGlobal {
  readonly tipo: 'modulo' | 'hito' | 'ruta';
  readonly etiqueta: string;
  readonly subtitulo: string;
  readonly ruta: string;
  readonly icono: string;
}

interface RespuestaListaLigera {
  data: { id: number; nombre?: string; nombreRecorrido?: string; municipio?: { nombre: string } | string; estado?: { nombre: string } | string }[];
}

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
        etiqueta: 'Vías',
        ruta: '/vias',
        icono: 'edit_road',
      },
      {
        etiqueta: 'Paradas de transporte',
        ruta: '/paradas',
        icono: 'directions_bus',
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
        etiqueta: 'Vías',
        ruta: '/vias',
        icono: 'edit_road',
      },
      {
        etiqueta: 'Paradas de transporte',
        ruta: '/paradas',
        icono: 'directions_bus',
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
      { etiqueta: 'Vías', ruta: '/vias', icono: 'edit_road' },
      {
        etiqueta: 'Paradas de transporte',
        ruta: '/paradas',
        icono: 'directions_bus',
      },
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
      {
        etiqueta: 'Vías',
        ruta: '/vias',
        icono: 'edit_road',
      },
      {
        etiqueta: 'Paradas de transporte',
        ruta: '/paradas',
        icono: 'directions_bus',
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
        etiqueta: 'Impacto patrimonial',
        ruta: '/reportes/impacto-patrimonial',
        icono: 'bar_chart',
        roles: ['ente_publico'],
      },
      {
        etiqueta: 'Monitoreo de vías',
        ruta: '/reportes/monitoreo-vias',
        icono: 'monitoring',
        roles: ['administrador', 'ente_publico'],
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
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  private readonly inputBuscadorGlobal =
    viewChild<ElementRef<HTMLInputElement>>('inputBuscadorGlobal');
  private temporizadorBusquedaGlobal: ReturnType<typeof setTimeout> | null = null;

  readonly sesion = this.authService.sesion;
  readonly estaAutenticado = this.authService.estaAutenticado;
  readonly menuMovilAbierto = signal(false);

  // Paleta rápida global (`Ctrl K`)
  readonly buscadorGlobalAbierto = signal(false);
  readonly terminoBusquedaGlobal = signal('');
  readonly buscandoGlobal = signal(false);
  readonly resultadosRemotosGlobal = signal<readonly ResultadoBuscadorGlobal[]>([]);
  readonly indiceActivoGlobal = signal(0);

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

  readonly resultadosBuscadorGlobal = computed<readonly ResultadoBuscadorGlobal[]>(() => {
    const termino = this.terminoBusquedaGlobal().trim().toLowerCase();
    const modulos: ResultadoBuscadorGlobal[] = [];
    const rutasVistas = new Set<string>();

    for (const seccion of this.seccionesVisibles()) {
      for (const item of seccion.items) {
        if (item.deshabilitado || rutasVistas.has(`${item.ruta}|${item.etiqueta}`)) {
          continue;
        }
        const coincide =
          !termino ||
          item.etiqueta.toLowerCase().includes(termino) ||
          seccion.titulo.toLowerCase().includes(termino) ||
          item.ruta.toLowerCase().includes(termino);
        if (coincide) {
          rutasVistas.add(`${item.ruta}|${item.etiqueta}`);
          modulos.push({
            tipo: 'modulo',
            etiqueta: item.etiqueta,
            subtitulo: seccion.titulo,
            ruta: item.ruta,
            icono: item.icono,
          });
        }
      }
    }

    return [...modulos.slice(0, termino ? 6 : 8), ...this.resultadosRemotosGlobal()];
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorBusquedaGlobal !== null) {
        clearTimeout(this.temporizadorBusquedaGlobal);
      }
    });
  }

  @HostListener('document:keydown', ['$event'])
  alPresionarTeclaGlobal(evento: KeyboardEvent): void {
    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'k') {
      if (!this.estaAutenticado()) {
        return;
      }
      evento.preventDefault();
      if (this.buscadorGlobalAbierto()) {
        this.cerrarBuscadorGlobal();
      } else {
        this.abrirBuscadorGlobal();
      }
      return;
    }

    if (evento.key === 'Escape') {
      if (this.buscadorGlobalAbierto()) {
        evento.preventDefault();
        this.cerrarBuscadorGlobal();
        return;
      }
      if (this.menuMovilAbierto()) {
        this.menuMovilAbierto.set(false);
      }
    }
  }

  abrirBuscadorGlobal(): void {
    this.buscadorGlobalAbierto.set(true);
    this.indiceActivoGlobal.set(0);
    setTimeout(() => {
      this.inputBuscadorGlobal()?.nativeElement.focus();
    });
  }

  cerrarBuscadorGlobal(): void {
    this.buscadorGlobalAbierto.set(false);
    this.terminoBusquedaGlobal.set('');
    this.resultadosRemotosGlobal.set([]);
    this.buscandoGlobal.set(false);
    this.indiceActivoGlobal.set(0);
    if (this.temporizadorBusquedaGlobal !== null) {
      clearTimeout(this.temporizadorBusquedaGlobal);
      this.temporizadorBusquedaGlobal = null;
    }
  }

  alEscribirBusquedaGlobal(valor: string): void {
    this.terminoBusquedaGlobal.set(valor);
    this.indiceActivoGlobal.set(0);

    if (this.temporizadorBusquedaGlobal !== null) {
      clearTimeout(this.temporizadorBusquedaGlobal);
    }

    const limpio = valor.trim();
    if (limpio.length < 2) {
      this.resultadosRemotosGlobal.set([]);
      this.buscandoGlobal.set(false);
      return;
    }

    this.buscandoGlobal.set(true);
    this.temporizadorBusquedaGlobal = setTimeout(() => {
      forkJoin({
        hitos: this.http
          .get<RespuestaListaLigera>(`${environment.apiUrl}/hitos`, {
            params: { q: limpio, limit: '4', page: '1' },
          })
          .pipe(catchError(() => of({ data: [] }))),
        rutas: this.http
          .get<RespuestaListaLigera>(`${environment.apiUrl}/rutas`, {
            params: { q: limpio, limit: '4', page: '1' },
          })
          .pipe(catchError(() => of({ data: [] }))),
      }).subscribe({
        next: ({ hitos, rutas }) => {
          const lista: ResultadoBuscadorGlobal[] = [
            ...hitos.data.map((h) => ({
              tipo: 'hito' as const,
              etiqueta: h.nombre ?? `Hito #${h.id}`,
              subtitulo:
                typeof h.municipio === 'object' && h.municipio
                  ? `Hito · ${h.municipio.nombre}`
                  : 'Hito patrimonial',
              ruta: `/hitos/${h.id}`,
              icono: 'location_on',
            })),
            ...rutas.data.map((r) => ({
              tipo: 'ruta' as const,
              etiqueta: r.nombreRecorrido ?? `Ruta #${r.id}`,
              subtitulo: typeof r.municipio === 'string' ? `Ruta · ${r.municipio}` : 'Ruta turística',
              ruta: `/rutas/${r.id}`,
              icono: 'route',
            })),
          ];
          this.resultadosRemotosGlobal.set(lista);
          this.buscandoGlobal.set(false);
        },
        error: () => {
          this.resultadosRemotosGlobal.set([]);
          this.buscandoGlobal.set(false);
        },
      });
    }, 250);
  }

  manejarTecladoBuscadorGlobal(evento: KeyboardEvent): void {
    const lista = this.resultadosBuscadorGlobal();
    if (lista.length === 0) {
      return;
    }
    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      this.indiceActivoGlobal.update((idx) => (idx + 1) % lista.length);
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      this.indiceActivoGlobal.update((idx) => (idx - 1 + lista.length) % lista.length);
    } else if (evento.key === 'Enter') {
      evento.preventDefault();
      const elegido = lista[this.indiceActivoGlobal()] ?? lista[0];
      if (elegido) {
        this.seleccionarResultadoGlobal(elegido);
      }
    }
  }

  seleccionarResultadoGlobal(item: ResultadoBuscadorGlobal): void {
    this.cerrarBuscadorGlobal();
    this.cerrarMenuMovil();
    void this.router.navigateByUrl(item.ruta);
  }

  alternarMenuMovil(): void {
    this.menuMovilAbierto.update((abierto) => !abierto);
  }

  cerrarMenuMovil(): void {
    this.menuMovilAbierto.set(false);
  }

  cerrarSesion(): void {
    this.cerrarBuscadorGlobal();
    this.authService.cerrarSesion();
    this.cerrarMenuMovil();
    void this.router.navigate(['/login']);
  }
}
