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
import { obtenerImagenPatrimonio } from '../../shared/utils/patrimonio-imagen.util';
import { ResenaAccionesCellComponent } from './components/resena-acciones-cell.component';
import {
  DestinosElegiblesResena,
  EstadoResena,
  ResenaItem,
  TipoDestinoResena,
} from './models/resena.model';
import { ResenasService } from './services/resenas.service';

@Component({
  selector: 'app-resenas-page',
  standalone: true,
  imports: [FormsModule, DataTableComponent, FilterBarComponent],
  templateUrl: './resenas.page.html',
})
export class ResenasPageComponent implements OnInit {
  private readonly resenasService = inject(ResenasService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;

  readonly rolActual = this.authService.rolActual;
  readonly usuarioId = computed(() => this.authService.sesion()?.id ?? null);
  readonly esVisitante = computed(() => this.rolActual() === 'visitante');
  readonly esAdministrador = computed(() => this.rolActual() === 'administrador');
  readonly puedeVerEstadoModeracion = computed(
    () =>
      this.rolActual() === 'administrador' ||
      this.rolActual() === 'ente_publico',
  );

  readonly toastExito = signal<string | null>(null);

  // Estado de tabla paginada en servidor
  readonly resenas = signal<ResenaItem[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limit = signal(20);
  readonly sortBy = signal('fechaEmision');
  readonly order = signal<OrdenDireccion>('DESC');
  readonly q = signal('');
  readonly filtroTipoDestino = signal<TipoDestinoResena | ''>('');
  readonly filtroCalificacionMin = signal<number | null>(null);
  readonly filtroEstado = signal<EstadoResena | ''>('');
  readonly soloMias = signal(false);
  readonly cargando = signal(false);
  readonly errorTabla = signal<string | null>(null);

  readonly tieneFiltrosActivos = computed(
    () =>
      this.filtroTipoDestino() !== '' ||
      this.filtroCalificacionMin() !== null ||
      this.filtroEstado() !== '' ||
      this.soloMias(),
  );

  readonly chipsFiltros = computed<readonly FiltroChipActivo[]>(() => {
    const chips: FiltroChipActivo[] = [];
    if (this.filtroTipoDestino()) {
      chips.push({
        id: 'tipoDestino',
        etiqueta: 'Destino',
        valor: this.filtroTipoDestino() === 'hito' ? 'Hitos' : 'Rutas',
      });
    }
    if (this.filtroCalificacionMin() !== null) {
      chips.push({
        id: 'calificacion',
        etiqueta: 'Calificación',
        valor: `${this.filtroCalificacionMin()}+ ★`,
      });
    }
    if (this.filtroEstado()) {
      chips.push({ id: 'estado', etiqueta: 'Moderación', valor: this.filtroEstado() });
    }
    if (this.soloMias()) {
      chips.push({ id: 'soloMias', etiqueta: 'Vista', valor: 'Solo mis reseñas' });
    }
    return chips;
  });

  // Modal Crear / Editar Reseña ([REQ-21], [RR-51])
  readonly modalAbierto = signal(false);
  readonly editandoResena = signal<ResenaItem | null>(null);
  readonly elegibles = signal<DestinosElegiblesResena>({ hitos: [], rutas: [] });
  readonly cargandoElegibles = signal(false);
  readonly formTipoDestino = signal<TipoDestinoResena>('hito');
  readonly formIdDestino = signal<number | null>(null);
  readonly formCalificacion = signal(5);
  readonly formIndiceSeguridad = signal(5);
  readonly formOpinion = signal('');
  readonly guardandoModal = signal(false);
  readonly errorModal = signal<string | null>(null);

  // Modal Moderación lógica (administrador)
  readonly resenaAModerar = signal<ResenaItem | null>(null);
  readonly moderando = signal(false);

  readonly destinosElegiblesActuales = computed(() =>
    this.formTipoDestino() === 'hito' ? this.elegibles().hitos : this.elegibles().rutas,
  );

  readonly destinoElegibleSeleccionado = computed(() => {
    const id = this.formIdDestino();
    if (!id) {
      return null;
    }
    return this.destinosElegiblesActuales().find((d) => d.id === id) ?? null;
  });

  readonly imagenDestinoElegible = computed(() => {
    const sel = this.destinoElegibleSeleccionado();
    return obtenerImagenPatrimonio({
      nombre: sel?.nombre,
      tipo: this.formTipoDestino(),
    });
  });

  readonly columnas = computed<readonly ColumnaTabla<ResenaItem>[]>(() => {
    const cols: ColumnaTabla<ResenaItem>[] = [
      {
        id: 'codigo',
        accessorKey: 'codigoResenia',
        header: 'Código',
        enableSorting: true,
      },
      {
        id: 'destino',
        accessorFn: (row) =>
          row.tipoDestino === 'hito'
            ? `${row.nombreHito ?? 'Hito'} (Hito)`
            : `${row.nombreRecorrido ?? 'Ruta'} (Ruta)`,
        header: 'Destino evaluado',
        enableSorting: false,
      },
      {
        id: 'visitante',
        accessorKey: 'nombreVisitante',
        header: 'Visitante',
        enableSorting: false,
      },
      {
        id: 'calificacion',
        accessorFn: (row) => `${row.calificacion}/5 ★`,
        header: 'Calificación',
        enableSorting: true,
      },
      {
        id: 'indiceSeguridad',
        accessorFn: (row) => `${row.indiceSeguridad}/5`,
        header: 'Seguridad',
        enableSorting: true,
      },
      {
        id: 'opinion',
        accessorFn: (row) =>
          row.opinion.length > 75 ? `${row.opinion.slice(0, 72)}…` : row.opinion,
        header: 'Opinión',
        enableSorting: false,
      },
      {
        id: 'fechaEmision',
        accessorFn: (row) => this.formatearFechaCorta(row.fechaEmision),
        header: 'Fecha',
        enableSorting: true,
      },
    ];

    if (this.puedeVerEstadoModeracion()) {
      cols.push({
        id: 'estado',
        accessorKey: 'estadoResenia',
        header: 'Estado',
        enableSorting: true,
      });
    }

    cols.push({
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(ResenaAccionesCellComponent, {
          inputs: {
            resena: row.original,
            puedeEditar:
              this.esVisitante() && row.original.idVisitante === this.usuarioId(),
            puedeModerar: this.esAdministrador(),
          },
          outputs: {
            editar: (r) => this.abrirModalEditar(r),
            moderar: (r) => this.resenaAModerar.set(r),
          },
        }),
    });

    return cols;
  });

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.modalAbierto()) {
      this.modalAbierto.set(false);
    } else if (this.resenaAModerar()) {
      this.resenaAModerar.set(null);
    }
  }

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorToast !== null) {
        clearTimeout(this.temporizadorToast);
      }
    });

    this.cargarResenas();
  }

  cargarResenas(): void {
    this.cargando.set(true);
    this.errorTabla.set(null);

    this.resenasService
      .listarResenas({
        page: this.page(),
        limit: this.limit(),
        sortBy: this.sortBy(),
        order: this.order(),
        q: this.q(),
        tipoDestino: this.filtroTipoDestino(),
        calificacionMin: this.filtroCalificacionMin(),
        estado: this.puedeVerEstadoModeracion() ? this.filtroEstado() : '',
        mias: this.soloMias(),
      })
      .subscribe({
        next: (res) => {
          this.resenas.set(res.data);
          this.total.set(res.meta.total);
          this.cargando.set(false);
        },
        error: (err) => {
          this.cargando.set(false);
          this.errorTabla.set(
            extraerMensajeErrorHttp(err, 'No se pudo cargar el listado de reseñas.'),
          );
        },
      });
  }

  alCambiarPaginacion(ev: CambioPaginacionEvento): void {
    this.page.set(ev.page);
    this.limit.set(ev.limit);
    this.cargarResenas();
  }

  alCambiarOrden(ev: CambioOrdenEvento): void {
    this.sortBy.set(ev.sortBy || 'fechaEmision');
    this.order.set(ev.order);
    this.page.set(1);
    this.cargarResenas();
  }

  alBuscar(q: string): void {
    this.q.set(q);
    this.page.set(1);
    this.cargarResenas();
  }

  alCambiarSoloMias(activo: boolean): void {
    this.soloMias.set(activo);
    if (!activo && !this.puedeVerEstadoModeracion()) {
      this.filtroEstado.set('');
    }
    this.page.set(1);
    this.cargarResenas();
  }

  removerChipFiltro(id: string): void {
    switch (id) {
      case 'tipoDestino':
        this.filtroTipoDestino.set('');
        break;
      case 'calificacion':
        this.filtroCalificacionMin.set(null);
        break;
      case 'estado':
        this.filtroEstado.set('');
        break;
      case 'soloMias':
        this.soloMias.set(false);
        if (!this.puedeVerEstadoModeracion()) {
          this.filtroEstado.set('');
        }
        break;
    }
    this.page.set(1);
    this.cargarResenas();
  }

  limpiarFiltros(): void {
    this.q.set('');
    this.filtroTipoDestino.set('');
    this.filtroCalificacionMin.set(null);
    this.filtroEstado.set('');
    this.soloMias.set(false);
    this.page.set(1);
    this.cargarResenas();
  }

  abrirModalNueva(): void {
    this.editandoResena.set(null);
    this.formCalificacion.set(5);
    this.formIndiceSeguridad.set(5);
    this.formOpinion.set('');
    this.formIdDestino.set(null);
    this.errorModal.set(null);
    this.modalAbierto.set(true);
    this.cargandoElegibles.set(true);

    this.resenasService.obtenerElegibles().subscribe({
      next: (res) => {
        this.cargandoElegibles.set(false);
        this.elegibles.set(res);
        const tipoInicial: TipoDestinoResena = res.hitos.length > 0 ? 'hito' : 'ruta';
        this.formTipoDestino.set(tipoInicial);
        const primero =
          tipoInicial === 'hito' ? (res.hitos[0]?.id ?? null) : (res.rutas[0]?.id ?? null);
        this.formIdDestino.set(primero);
      },
      error: (err) => {
        this.cargandoElegibles.set(false);
        this.errorModal.set(
          extraerMensajeErrorHttp(err, 'No se pudieron consultar tus destinos elegibles.'),
        );
      },
    });
  }

  alCambiarTipoDestinoModal(tipo: TipoDestinoResena): void {
    this.formTipoDestino.set(tipo);
    const lista = tipo === 'hito' ? this.elegibles().hitos : this.elegibles().rutas;
    this.formIdDestino.set(lista[0]?.id ?? null);
  }

  abrirModalEditar(resena: ResenaItem): void {
    this.editandoResena.set(resena);
    this.formTipoDestino.set(resena.tipoDestino);
    this.formIdDestino.set(resena.idHito ?? resena.idRutaTuristica);
    this.formCalificacion.set(resena.calificacion);
    this.formIndiceSeguridad.set(resena.indiceSeguridad);
    this.formOpinion.set(resena.opinion);
    this.errorModal.set(null);
    this.modalAbierto.set(true);
  }

  guardarResena(): void {
    this.errorModal.set(null);
    const cal = Number(this.formCalificacion());
    const seg = Number(this.formIndiceSeguridad());
    const opinion = this.formOpinion().trim();

    if (cal < 1 || cal > 5 || seg < 1 || seg > 5) {
      this.errorModal.set('La calificación y el índice de seguridad deben estar entre 1 y 5.');
      return;
    }
    if (opinion.length < 5) {
      this.errorModal.set('Escribe una opinión de al menos 5 caracteres.');
      return;
    }

    const editando = this.editandoResena();
    if (!editando && !this.formIdDestino()) {
      this.errorModal.set(
        '[RR-51] Selecciona un hito sellado o una ruta completada para evaluar.',
      );
      return;
    }

    this.guardandoModal.set(true);

    const peticion$ = editando
      ? this.resenasService.actualizarResena(editando.id, {
          calificacion: cal,
          indiceSeguridad: seg,
          opinion,
        })
      : this.resenasService.crearResena({
          idHito: this.formTipoDestino() === 'hito' ? this.formIdDestino() : null,
          idRutaTuristica: this.formTipoDestino() === 'ruta' ? this.formIdDestino() : null,
          calificacion: cal,
          indiceSeguridad: seg,
          opinion,
        });

    peticion$.subscribe({
      next: (guardada) => {
        this.guardandoModal.set(false);
        this.modalAbierto.set(false);
        this.cargarResenas();
        this.mostrarToast(
          editando
            ? `Reseña ${guardada.codigoResenia} actualizada.`
            : `Reseña verificada ${guardada.codigoResenia} publicada con éxito.`,
        );
      },
      error: (err) => {
        this.guardandoModal.set(false);
        this.errorModal.set(extraerMensajeErrorHttp(err, 'No se pudo guardar la reseña.'));
      },
    });
  }

  confirmarModeracion(): void {
    const resena = this.resenaAModerar();
    if (!resena || this.moderando()) {
      return;
    }

    const nuevoEstado: EstadoResena =
      resena.estadoResenia === 'visible' ? 'oculta por moderación' : 'visible';
    this.moderando.set(true);

    this.resenasService.moderarResena(resena.id, nuevoEstado).subscribe({
      next: (actualizada) => {
        this.moderando.set(false);
        this.resenaAModerar.set(null);
        this.cargarResenas();
        this.mostrarToast(
          `Reseña ${actualizada.codigoResenia} marcada como "${actualizada.estadoResenia}".`,
        );
      },
      error: (err) => {
        this.moderando.set(false);
        this.resenaAModerar.set(null);
        this.errorTabla.set(extraerMensajeErrorHttp(err, 'No se pudo moderar la reseña.'));
      },
    });
  }

  private formatearFechaCorta(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
      return iso.slice(0, 10);
    }
    const dia = String(d.getUTCDate()).padStart(2, '0');
    const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
    const anio = d.getUTCFullYear();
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
