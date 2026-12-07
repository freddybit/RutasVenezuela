import { DatePipe } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  HostListener,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';
import { AuthService } from '../../core/services/auth.service';
import {
  CambioOrdenEvento,
  CambioPaginacionEvento,
  ColumnaTabla,
  DataTableComponent,
} from '../../shared/components/data-table/data-table.component';
import {
  FilterBarComponent,
  FiltroChipActivo,
} from '../../shared/components/filter-bar/filter-bar.component';
import { OrdenDireccion } from '../../shared/models/paginacion.model';
import { ToastService } from '../../shared/services/toast.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { VisitanteResumen } from '../visitantes/models/visitante.model';
import { VisitantesService } from '../visitantes/services/visitantes.service';
import { RecorridoAccionesCellComponent } from './components/recorrido-acciones-cell.component';
import { SelloAccionesCellComponent } from './components/sello-acciones-cell.component';
import {
  HitoSellableItem,
  PasaporteCompleto,
  RecorridoResumenItem,
  SelloBitacoraItem,
} from './models/pasaporte.model';
import { PasaporteService } from './services/pasaporte.service';

type FiltroVitrinaInsignia = 'todas' | 'obtenidas' | 'progreso';

@Component({
  selector: 'app-pasaporte-page',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink, DataTableComponent, FilterBarComponent],
  templateUrl: './pasaporte.page.html',
})
export class PasaportePageComponent implements OnInit {
  private readonly pasaporteService = inject(PasaporteService);
  private readonly visitantesService = inject(VisitantesService);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly toastService = inject(ToastService);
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
  readonly puedeEstamparSello = computed(
    () => this.esVisitante() || this.esAdministrador(),
  );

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

  readonly vistaSellos = signal<'tabla' | 'timbres'>('tabla');

  readonly chipsSellos = computed<readonly FiltroChipActivo[]>(() => {
    const chips: FiltroChipActivo[] = [];
    if (this.filtroValidado() === 'true') {
      chips.push({ id: 'validado', etiqueta: 'Estado', valor: 'Solo válidos' });
    } else if (this.filtroValidado() === 'false') {
      chips.push({ id: 'validado', etiqueta: 'Estado', valor: 'Solo invalidados' });
    }
    if (this.filtroDesde()) {
      chips.push({ id: 'desde', etiqueta: 'Desde', valor: this.filtroDesde() });
    }
    if (this.filtroHasta()) {
      chips.push({ id: 'hasta', etiqueta: 'Hasta', valor: this.filtroHasta() });
    }
    return chips;
  });

  readonly porcentajeProgresoRangos = computed(() => {
    const lista = this.pasaporte()?.rangos ?? [];
    if (lista.length <= 1) {
      return 100;
    }
    const alcanzados = lista.filter((r) => r.alcanzado).length;
    return Math.min(100, Math.round((alcanzados / lista.length) * 100));
  });

  // Modal Estampar Sello ([REQ-20])
  readonly modalSelloAbierto = signal(false);
  readonly hitosSellables = signal<HitoSellableItem[]>([]);
  readonly cargandoHitosSellables = signal(false);
  readonly formSelloHitoId = signal<number | null>(null);
  readonly formSelloFecha = signal('');
  readonly formSelloHora = signal('');
  readonly guardandoSello = signal(false);
  readonly errorModalSello = signal<string | null>(null);

  // Modal Invalidar Sello por auditoría antifraude ([RR-67])
  readonly selloAInvalidar = signal<SelloBitacoraItem | null>(null);
  readonly invalidandoSello = signal(false);

  // Recorridos y cierre de rutas ([REQ-20], [RR-47])
  readonly recorridos = signal<RecorridoResumenItem[]>([]);
  readonly totalRecorridos = signal(0);
  readonly pageRecorridos = signal(1);
  readonly limitRecorridos = signal(10);
  readonly sortByRecorridos = signal('avance');
  readonly orderRecorridos = signal<OrdenDireccion>('DESC');
  readonly busquedaRecorridos = signal('');
  readonly filtroCompletado = signal<'true' | 'false' | ''>('');
  readonly cargandoRecorridos = signal(false);
  readonly errorRecorridos = signal<string | null>(null);
  readonly completandoRutaId = signal<number | null>(null);

  readonly columnasSellos = computed<readonly ColumnaTabla<SelloBitacoraItem>[]>(() => {
    const base: ColumnaTabla<SelloBitacoraItem>[] = [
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

    if (this.puedeSeleccionarVisitante()) {
      base.push({
        id: 'acciones',
        header: 'Auditoría',
        enableSorting: false,
        cell: ({ row }) =>
          flexRenderComponent(SelloAccionesCellComponent, {
            inputs: {
              sello: row.original,
              puedeInvalidar: this.puedeSeleccionarVisitante(),
            },
            outputs: {
              invalidar: (s) => this.selloAInvalidar.set(s),
            },
          }),
      });
    }

    return base;
  });

  readonly columnasRecorridos: readonly ColumnaTabla<RecorridoResumenItem>[] = [
    {
      id: 'ruta',
      accessorKey: 'nombreRecorrido',
      header: 'Ruta turística',
      enableSorting: true,
    },
    {
      id: 'ubicacion',
      accessorFn: (row) => `${row.municipio}, ${row.estado}`,
      header: 'Ubicación',
      enableSorting: false,
    },
    {
      id: 'avance',
      accessorFn: (row) =>
        `${row.hitosSellados}/${row.hitosTotales} hitos (${row.porcentajeAvance}%)`,
      header: 'Avance de sellos',
      enableSorting: true,
    },
    {
      id: 'completado',
      accessorFn: (row) => (row.completado ? 'Completado' : 'En progreso'),
      header: 'Estado',
      enableSorting: true,
    },
    {
      id: 'fechaCompletado',
      accessorFn: (row) =>
        row.fechaCompletado ? this.formatearFechaCorta(row.fechaCompletado) : '—',
      header: 'Fecha de cierre',
      enableSorting: true,
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(RecorridoAccionesCellComponent, {
          inputs: {
            recorrido: row.original,
            esVisitante: this.esVisitante(),
            procesandoId: this.completandoRutaId(),
          },
          outputs: {
            completar: (rec) => this.completarRecorrido(rec),
          },
        }),
    },
  ];

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.modalSelloAbierto()) {
      this.modalSelloAbierto.set(false);
    } else if (this.selloAInvalidar()) {
      this.selloAInvalidar.set(null);
    }
  }

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorToast !== null) {
        clearTimeout(this.temporizadorToast);
      }
    });

    if (this.esVisitante()) {
      this.cargarMiPasaporte();
      this.cargarSellos();
      this.cargarRecorridos();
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
    this.pageRecorridos.set(1);
    this.cargarPasaporteDeVisitante(id);
    this.cargarSellos();
    this.cargarRecorridos();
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
    if (this.filtroDesde() && this.filtroHasta() && this.filtroHasta() < this.filtroDesde()) {
      this.filtroHasta.set(this.filtroDesde());
    }
    this.pageSellos.set(1);
    this.cargarSellos();
  }

  removerChipSello(id: string): void {
    switch (id) {
      case 'validado':
        this.filtroValidado.set('');
        break;
      case 'desde':
        this.filtroDesde.set('');
        break;
      case 'hasta':
        this.filtroHasta.set('');
        break;
    }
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

  abrirModalEstamparSello(): void {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, '0');
    const dd = String(hoy.getDate()).padStart(2, '0');
    const hh = String(hoy.getHours()).padStart(2, '0');
    const min = String(hoy.getMinutes()).padStart(2, '0');

    this.formSelloFecha.set(`${yyyy}-${mm}-${dd}`);
    this.formSelloHora.set(`${hh}:${min}`);
    this.formSelloHitoId.set(null);
    this.errorModalSello.set(null);
    this.modalSelloAbierto.set(true);
    this.cargandoHitosSellables.set(true);

    const idVis = this.esVisitante() ? undefined : (this.visitanteSeleccionadoId() ?? undefined);
    this.pasaporteService.listarHitosSellables(idVis).subscribe({
      next: (lista) => {
        this.hitosSellables.set(lista);
        const primeroDisponible = lista.find((h) => !h.yaSellado)?.id ?? null;
        this.formSelloHitoId.set(primeroDisponible);
        this.cargandoHitosSellables.set(false);
      },
      error: (err) => {
        this.cargandoHitosSellables.set(false);
        this.errorModalSello.set(
          extraerMensajeErrorHttp(err, 'No se pudo cargar la lista de hitos sellables.'),
        );
      },
    });
  }

  guardarSello(): void {
    const idHito = Number(this.formSelloHitoId());
    if (!idHito) {
      this.errorModalSello.set('Selecciona un hito patrimonial disponible para estampar.');
      return;
    }

    const idVisitante = this.esVisitante()
      ? undefined
      : (this.visitanteSeleccionadoId() ?? undefined);

    if (!this.esVisitante() && !idVisitante) {
      this.errorModalSello.set('Selecciona primero un visitante en la barra superior.');
      return;
    }

    this.guardandoSello.set(true);
    this.errorModalSello.set(null);

    this.pasaporteService
      .registrarSello({
        idHito,
        idVisitante,
        fechaPaso: this.formSelloFecha().trim() || undefined,
        horaPaso: this.formSelloHora().trim() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.guardandoSello.set(false);
          this.modalSelloAbierto.set(false);
          this.pasaporte.set(res.pasaporteActualizado);
          this.cargarSellos();
          this.cargarRecorridos();
          this.mostrarToast(
            `Sello estampado en "${res.sello.nombreHito}" y pasaporte actualizado.`,
          );
        },
        error: (err) => {
          this.guardandoSello.set(false);
          this.errorModalSello.set(
            extraerMensajeErrorHttp(err, 'No se pudo estampar el sello presencial.'),
          );
        },
      });
  }

  confirmarInvalidarSello(): void {
    const sello = this.selloAInvalidar();
    if (!sello || this.invalidandoSello()) {
      return;
    }
    this.invalidandoSello.set(true);

    this.pasaporteService.invalidarSello(sello.id).subscribe({
      next: (res) => {
        this.invalidandoSello.set(false);
        this.selloAInvalidar.set(null);
        this.mostrarToast(res.mensaje);
        if (this.visitanteSeleccionadoId()) {
          this.cargarPasaporteDeVisitante(this.visitanteSeleccionadoId()!);
        }
        this.cargarSellos();
        this.cargarRecorridos();
      },
      error: (err) => {
        this.invalidandoSello.set(false);
        this.selloAInvalidar.set(null);
        this.errorSellos.set(
          extraerMensajeErrorHttp(err, 'No se pudo invalidar el sello seleccionado.'),
        );
      },
    });
  }

  cargarRecorridos(): void {
    if (!this.esVisitante() && this.visitanteSeleccionadoId() === null) {
      return;
    }
    this.cargandoRecorridos.set(true);
    this.errorRecorridos.set(null);

    this.pasaporteService
      .listarRecorridos({
        page: this.pageRecorridos(),
        limit: this.limitRecorridos(),
        sortBy: this.sortByRecorridos(),
        order: this.orderRecorridos(),
        q: this.busquedaRecorridos(),
        idVisitante: this.esVisitante() ? undefined : (this.visitanteSeleccionadoId() ?? undefined),
        completado: this.filtroCompletado(),
      })
      .subscribe({
        next: (res) => {
          this.recorridos.set(res.data);
          this.totalRecorridos.set(res.meta.total);
          this.cargandoRecorridos.set(false);
        },
        error: (err) => {
          this.cargandoRecorridos.set(false);
          this.errorRecorridos.set(
            extraerMensajeErrorHttp(err, 'No se pudo cargar el progreso de recorridos.'),
          );
        },
      });
  }

  alCambiarPaginacionRecorridos(evento: CambioPaginacionEvento): void {
    this.pageRecorridos.set(evento.page);
    this.limitRecorridos.set(evento.limit);
    this.cargarRecorridos();
  }

  alCambiarOrdenRecorridos(evento: CambioOrdenEvento): void {
    this.sortByRecorridos.set(evento.sortBy || 'avance');
    this.orderRecorridos.set(evento.order);
    this.pageRecorridos.set(1);
    this.cargarRecorridos();
  }

  alBuscarRecorridos(q: string): void {
    this.busquedaRecorridos.set(q);
    this.pageRecorridos.set(1);
    this.cargarRecorridos();
  }

  limpiarFiltrosRecorridos(): void {
    this.busquedaRecorridos.set('');
    this.filtroCompletado.set('');
    this.pageRecorridos.set(1);
    this.cargarRecorridos();
  }

  completarRecorrido(recorrido: RecorridoResumenItem): void {
    if (!this.esVisitante() || this.completandoRutaId() !== null) {
      return;
    }
    this.completandoRutaId.set(recorrido.idRuta);
    this.errorRecorridos.set(null);

    this.pasaporteService.completarRecorrido(recorrido.idRuta).subscribe({
      next: (res) => {
        this.completandoRutaId.set(null);
        this.pasaporte.set(res.pasaporteActualizado);
        this.cargarRecorridos();
        this.mostrarToast(
          `Recorrido "${res.recorrido.nombreRecorrido}" completado ([RR-47] y [RR-18]).`,
        );
      },
      error: (err) => {
        this.completandoRutaId.set(null);
        this.errorRecorridos.set(
          extraerMensajeErrorHttp(
            err,
            'No se pudo completar el recorrido (verifica que todos sus hitos tengan sello válido).',
          ),
        );
      },
    });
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
            this.cargarRecorridos();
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
    this.toastService.exito(mensaje);
    if (this.temporizadorToast !== null) {
      clearTimeout(this.temporizadorToast);
    }
    this.temporizadorToast = setTimeout(() => this.toastExito.set(null), 4000);
  }
}
