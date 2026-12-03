import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import {
  CambioOrdenEvento,
  CambioPaginacionEvento,
  ColumnaTabla,
  DataTableComponent,
} from '../../shared/components/data-table/data-table.component';
import { OrdenDireccion } from '../../shared/models/paginacion.model';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { VisitanteResumen } from '../visitantes/models/visitante.model';
import { VisitantesService } from '../visitantes/services/visitantes.service';
import { PasaporteCompleto, SelloBitacoraItem } from './models/pasaporte.model';
import { PasaporteService } from './services/pasaporte.service';

type FiltroVitrinaInsignia = 'todas' | 'obtenidas' | 'progreso';

@Component({
  selector: 'app-pasaporte-page',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink, DataTableComponent],
  templateUrl: './pasaporte.page.html',
})
export class PasaportePageComponent implements OnInit {
  private readonly pasaporteService = inject(PasaporteService);
  private readonly visitantesService = inject(VisitantesService);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;

  readonly rolActual = this.authService.rolActual;
  readonly esVisitante = computed(() => this.rolActual() === 'visitante');
  readonly esAdministrador = computed(() => this.rolActual() === 'administrador');
  readonly puedeSeleccionarVisitante = computed(
    () => this.rolActual() === 'administrador' || this.rolActual() === 'ente_publico',
  );

  readonly bienvenida = signal(this.route.snapshot.queryParamMap.get('bienvenida') === '1');
  readonly toastExito = signal<string | null>(null);

  // Selector de visitante para admin / ente público
  readonly visitantesCatalogo = signal<VisitanteResumen[]>([]);
  readonly visitanteSeleccionadoId = signal<number | null>(null);

  // Estado del pasaporte
  readonly pasaporte = signal<PasaporteCompleto | null>(null);
  readonly cargandoPasaporte = signal(false);
  readonly errorPasaporte = signal<string | null>(null);
  readonly recalculando = signal(false);

  readonly filtroVitrina = signal<FiltroVitrinaInsignia>('todas');

  readonly insigniasFiltradas = computed(() => {
    const lista = this.pasaporte()?.insignias ?? [];
    const filtro = this.filtroVitrina();
    if (filtro === 'obtenidas') {
      return lista.filter((i) => i.obtenida);
    }
    if (filtro === 'progreso') {
      return lista.filter((i) => !i.obtenida);
    }
    return lista;
  });

  readonly inicialesVisitante = computed(() => {
    const v = this.pasaporte()?.visitante;
    if (!v) {
      return 'RV';
    }
    const p1 = v.nombres.trim().charAt(0).toUpperCase();
    const p2 = v.apellidos.trim().charAt(0).toUpperCase();
    return `${p1}${p2}` || 'RV';
  });

  // Bitácora de sellos (DataTable en servidor)
  readonly sellos = signal<SelloBitacoraItem[]>([]);
  readonly totalSellos = signal(0);
  readonly pageSellos = signal(1);
  readonly limitSellos = signal(10);
  readonly sortBySellos = signal('fechaPaso');
  readonly orderSellos = signal<OrdenDireccion>('DESC');
  readonly busquedaSellos = signal('');
  readonly filtroValidado = signal<'true' | 'false' | ''>('');
  readonly filtroDesde = signal('');
  readonly filtroHasta = signal('');
  readonly cargandoSellos = signal(false);
  readonly errorSellos = signal<string | null>(null);

  readonly tieneFiltrosSellos = computed(
    () =>
      this.filtroValidado() !== '' ||
      this.filtroDesde() !== '' ||
      this.filtroHasta() !== '',
  );

  readonly columnasSellos: readonly ColumnaTabla<SelloBitacoraItem>[] = [
    {
      id: 'hito',
      accessorKey: 'nombreHito',
      header: 'Hito patrimonial',
      enableSorting: true,
    },
    {
      id: 'estado',
      accessorFn: (row) => `${row.parroquia}, ${row.municipio} (${row.estado})`,
      header: 'Ubicación',
      enableSorting: true,
    },
    {
      id: 'categorias',
      accessorFn: (row) => (row.categorias.length > 0 ? row.categorias.join(' · ') : '—'),
      header: 'Categorías',
      enableSorting: false,
    },
    {
      id: 'coordenadas',
      accessorFn: (row) =>
        `${row.latitud.toFixed(4)}, ${row.longitud.toFixed(4)} · ${row.elevacionSobreNivelMar.toFixed(0)} m`,
      header: 'Coordenadas 3D',
      enableSorting: false,
    },
    {
      id: 'fechaPaso',
      accessorFn: (row) => `${this.formatearFechaCorta(row.fechaPaso)} ${row.horaPaso}`,
      header: 'Fecha y hora',
      enableSorting: true,
    },
    {
      id: 'validado',
      accessorFn: (row) => (row.validado ? 'Válido' : 'Invalidado'),
      header: 'Estado del sello',
      enableSorting: true,
    },
  ];

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorToast !== null) {
        clearTimeout(this.temporizadorToast);
      }
    });

    if (this.esVisitante()) {
      this.cargarMiPasaporte();
      this.cargarSellos();
      return;
    }

    if (this.puedeSeleccionarVisitante()) {
      this.cargarVisitantesYSeleccionarInicial();
    }
  }

  cargarMiPasaporte(): void {
    this.cargandoPasaporte.set(true);
    this.errorPasaporte.set(null);
    this.pasaporteService.obtenerMiPasaporte().subscribe({
      next: (data) => {
        this.pasaporte.set(data);
        this.cargandoPasaporte.set(false);
      },
      error: (err) => {
        this.cargandoPasaporte.set(false);
        this.errorPasaporte.set(
          extraerMensajeErrorHttp(err, 'No se pudo cargar tu pasaporte turístico.'),
        );
      },
    });
  }

  cargarPasaporteDeVisitante(idVisitante: number): void {
    this.cargandoPasaporte.set(true);
    this.errorPasaporte.set(null);
    this.pasaporteService.obtenerPasaporteVisitante(idVisitante).subscribe({
      next: (data) => {
        this.pasaporte.set(data);
        this.cargandoPasaporte.set(false);
      },
      error: (err) => {
        this.cargandoPasaporte.set(false);
        this.errorPasaporte.set(
          extraerMensajeErrorHttp(err, 'No se pudo cargar el pasaporte seleccionado.'),
        );
      },
    });
  }

  alCambiarVisitanteSeleccionado(valor: string): void {
    const id = Number(valor);
    if (!Number.isInteger(id) || id < 1) {
      return;
    }
    this.visitanteSeleccionadoId.set(id);
    this.pageSellos.set(1);
    this.cargarPasaporteDeVisitante(id);
    this.cargarSellos();
  }

  recalcularActual(): void {
    const id = this.visitanteSeleccionadoId();
    if (!id || this.recalculando()) {
      return;
    }
    this.recalculando.set(true);
    this.pasaporteService.recalcularPasaporte(id).subscribe({
      next: (data) => {
        this.pasaporte.set(data);
        this.recalculando.set(false);
        this.mostrarToast('Pasaporte recalculado según sellos y recorridos vigentes.');
      },
      error: (err) => {
        this.recalculando.set(false);
        this.errorPasaporte.set(
          extraerMensajeErrorHttp(err, 'No se pudo recalcular el pasaporte.'),
        );
      },
    });
  }

  cargarSellos(): void {
    if (!this.esVisitante() && this.visitanteSeleccionadoId() === null) {
      return;
    }
    this.cargandoSellos.set(true);
    this.errorSellos.set(null);

    this.pasaporteService
      .listarSellos({
        page: this.pageSellos(),
        limit: this.limitSellos(),
        sortBy: this.sortBySellos(),
        order: this.orderSellos(),
        q: this.busquedaSellos(),
        idVisitante: this.esVisitante() ? undefined : (this.visitanteSeleccionadoId() ?? undefined),
        validado: this.filtroValidado(),
        desde: this.filtroDesde() || undefined,
        hasta: this.filtroHasta() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.sellos.set(res.data);
          this.totalSellos.set(res.meta.total);
          this.cargandoSellos.set(false);
        },
        error: (err) => {
          this.cargandoSellos.set(false);
          this.errorSellos.set(
            extraerMensajeErrorHttp(err, 'No se pudo cargar la bitácora de sellos.'),
          );
        },
      });
  }

  alCambiarPaginacionSellos(evento: CambioPaginacionEvento): void {
    this.pageSellos.set(evento.page);
    this.limitSellos.set(evento.limit);
    this.cargarSellos();
  }

  alCambiarOrdenSellos(evento: CambioOrdenEvento): void {
    this.sortBySellos.set(evento.sortBy || 'fechaPaso');
    this.orderSellos.set(evento.order);
    this.pageSellos.set(1);
    this.cargarSellos();
  }

  alBuscarSellos(q: string): void {
    this.busquedaSellos.set(q);
    this.pageSellos.set(1);
    this.cargarSellos();
  }

  aplicarFiltroSellos(): void {
    this.pageSellos.set(1);
    this.cargarSellos();
  }

  limpiarFiltrosSellos(): void {
    this.busquedaSellos.set('');
    this.filtroValidado.set('');
    this.filtroDesde.set('');
    this.filtroHasta.set('');
    this.pageSellos.set(1);
    this.cargarSellos();
  }

  obtenerIconoInsignia(icono: string): string {
    const limpio = icono.trim();
    if (!limpio || limpio.includes('/') || limpio.includes('.')) {
      return 'workspace_premium';
    }
    return limpio;
  }

  private cargarVisitantesYSeleccionarInicial(): void {
    const queryVisitante = Number(this.route.snapshot.queryParamMap.get('visitante'));
    this.cargandoPasaporte.set(true);

    this.visitantesService
      .listarVisitantes({ limit: 100, sortBy: 'apellidos', order: 'ASC' })
      .subscribe({
        next: (res) => {
          this.visitantesCatalogo.set(res.data);
          const elegido =
            Number.isInteger(queryVisitante) && queryVisitante > 0
              ? queryVisitante
              : (res.data[0]?.id ?? null);

          if (elegido !== null) {
            this.visitanteSeleccionadoId.set(elegido);
            this.cargarPasaporteDeVisitante(elegido);
            this.cargarSellos();
          } else {
            this.cargandoPasaporte.set(false);
          }
        },
        error: (err) => {
          this.cargandoPasaporte.set(false);
          this.errorPasaporte.set(
            extraerMensajeErrorHttp(err, 'No se pudo cargar la lista de visitantes.'),
          );
        },
      });
  }

  private formatearFechaCorta(iso: string): string {
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime())) {
      return iso.slice(0, 10);
    }
    const dia = String(fecha.getUTCDate()).padStart(2, '0');
    const mes = String(fecha.getUTCMonth() + 1).padStart(2, '0');
    const anio = fecha.getUTCFullYear();
    return `${dia}/${mes}/${anio}`;
  }

  private mostrarToast(mensaje: string): void {
    this.toastExito.set(mensaje);
    if (this.temporizadorToast !== null) {
      clearTimeout(this.temporizadorToast);
    }
    this.temporizadorToast = setTimeout(() => this.toastExito.set(null), 4000);
  }
}
