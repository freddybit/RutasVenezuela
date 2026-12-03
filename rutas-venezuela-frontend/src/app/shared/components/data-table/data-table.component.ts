import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  ColumnDef,
  columnFilteringFeature,
  FlexRender,
  globalFilteringFeature,
  Header,
  injectTable,
  PaginationState,
  RowData,
  rowPaginationFeature,
  rowSortingFeature,
  SortingState,
  tableFeatures,
} from '@tanstack/angular-table';
import { OrdenDireccion } from '../../models/paginacion.model';

export const TABLA_FEATURES = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
});

export type TablaFeatures = typeof TABLA_FEATURES;
export type ColumnaTabla<TData extends RowData> = ColumnDef<TablaFeatures, TData>;

export interface CambioPaginacionEvento {
  page: number;
  limit: number;
}

export interface CambioOrdenEvento {
  sortBy: string;
  order: OrdenDireccion;
}

type ItemPagina = number | '...';

@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [FlexRender],
  templateUrl: './data-table.component.html',
})
export class DataTableComponent<TData extends RowData> {
  private readonly destroyRef = inject(DestroyRef);
  private temporizadorBusqueda: ReturnType<typeof setTimeout> | null = null;

  readonly datos = input.required<readonly TData[]>();
  readonly columnas = input.required<readonly ColumnaTabla<TData>[]>();
  readonly tituloTabla = input<string>('Tabla de registros');
  readonly total = input<number>(0);
  readonly page = input<number>(1);
  readonly limit = input<number>(20);
  readonly sortBy = input<string>('');
  readonly order = input<OrdenDireccion>('ASC');
  readonly busqueda = input<string>('');
  readonly mostrarBuscador = input<boolean>(true);
  readonly placeholderBusqueda = input<string>('Buscar…');
  readonly cargando = input<boolean>(false);
  readonly error = input<string | null>(null);
  readonly tieneFiltrosActivos = input<boolean>(false);
  readonly tamanosPagina = input<readonly number[]>([10, 20, 50]);
  readonly mensajeVacio = input<string>('No hay registros disponibles.');
  readonly mensajeSinResultados = input<string>(
    'Ningún resultado coincide con los filtros actuales.',
  );

  readonly cambioPaginacion = output<CambioPaginacionEvento>();
  readonly cambioOrden = output<CambioOrdenEvento>();
  readonly cambioBusqueda = output<string>();
  readonly limpiarFiltros = output<void>();
  readonly reintentar = output<void>();

  readonly textoBusqueda = signal('');
  readonly filasEsqueleto = [1, 2, 3, 4, 5] as const;

  private readonly datosEstables = computed(() => this.datos() as TData[]);
  private readonly columnasEstables = computed(() => this.columnas() as ColumnaTabla<TData>[]);

  private readonly paginationState = computed<PaginationState>(() => ({
    pageIndex: Math.max(0, this.page() - 1),
    pageSize: this.limit(),
  }));

  private readonly sortingState = computed<SortingState>(() =>
    this.sortBy() ? [{ id: this.sortBy(), desc: this.order() === 'DESC' }] : [],
  );

  readonly table = injectTable(() => ({
    features: TABLA_FEATURES,
    data: this.datosEstables(),
    columns: this.columnasEstables(),
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    rowCount: this.total(),
    state: {
      pagination: this.paginationState(),
      sorting: this.sortingState(),
      globalFilter: this.busqueda(),
    },
    onPaginationChange: (updater) => {
      const actual = this.paginationState();
      const siguiente = typeof updater === 'function' ? updater(actual) : updater;
      this.cambioPaginacion.emit({
        page: siguiente.pageIndex + 1,
        limit: siguiente.pageSize,
      });
    },
    onSortingChange: (updater) => {
      const actual = this.sortingState();
      const siguiente = typeof updater === 'function' ? updater(actual) : updater;
      const primera = siguiente[0];
      this.cambioOrden.emit({
        sortBy: primera ? primera.id : '',
        order: primera?.desc ? 'DESC' : 'ASC',
      });
    },
    onGlobalFilterChange: (updater) => {
      const actual = this.busqueda();
      const siguiente = typeof updater === 'function' ? updater(actual) : updater;
      this.cambioBusqueda.emit(typeof siguiente === 'string' ? siguiente : '');
    },
  }));

  readonly hayFiltroOBusqueda = computed(
    () => this.tieneFiltrosActivos() || this.busqueda().trim().length > 0,
  );

  readonly totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.total() / Math.max(1, this.limit()))),
  );

  readonly desdeRegistro = computed(() => {
    if (this.total() === 0) {
      return 0;
    }
    return (this.page() - 1) * this.limit() + 1;
  });

  readonly hastaRegistro = computed(() =>
    Math.min(this.total(), this.page() * this.limit()),
  );

  readonly paginasVisibles = computed<readonly ItemPagina[]>(() => {
    const totalPags = this.totalPaginas();
    const actual = Math.min(Math.max(1, this.page()), totalPags);

    if (totalPags <= 5) {
      return Array.from({ length: totalPags }, (_, idx) => idx + 1);
    }

    const items: ItemPagina[] = [1];
    const inicio = Math.max(2, actual - 1);
    const fin = Math.min(totalPags - 1, actual + 1);

    if (inicio > 2) {
      items.push('...');
    }
    for (let p = inicio; p <= fin; p++) {
      items.push(p);
    }
    if (fin < totalPags - 1) {
      items.push('...');
    }
    items.push(totalPags);
    return items;
  });

  constructor() {
    effect(() => {
      this.textoBusqueda.set(this.busqueda());
    });

    this.destroyRef.onDestroy(() => {
      if (this.temporizadorBusqueda !== null) {
        clearTimeout(this.temporizadorBusqueda);
      }
    });
  }

  alEscribirBusqueda(evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.textoBusqueda.set(valor);

    if (this.temporizadorBusqueda !== null) {
      clearTimeout(this.temporizadorBusqueda);
    }

    this.temporizadorBusqueda = setTimeout(() => {
      this.cambioBusqueda.emit(valor.trim());
    }, 300);
  }

  limpiarBusqueda(): void {
    if (this.temporizadorBusqueda !== null) {
      clearTimeout(this.temporizadorBusqueda);
    }
    this.textoBusqueda.set('');
    this.cambioBusqueda.emit('');
  }

  alCambiarLimite(evento: Event): void {
    const nuevoLimite = Number((evento.target as HTMLSelectElement).value);
    if (!Number.isNaN(nuevoLimite) && nuevoLimite > 0) {
      this.cambioPaginacion.emit({ page: 1, limit: nuevoLimite });
    }
  }

  irAPagina(pagina: number): void {
    if (this.cargando() || pagina < 1 || pagina > this.totalPaginas() || pagina === this.page()) {
      return;
    }
    this.cambioPaginacion.emit({ page: pagina, limit: this.limit() });
  }

  obtenerAriaSort(header: Header<TablaFeatures, TData, unknown>): 'ascending' | 'descending' | 'none' | null {
    if (!header.column.getCanSort()) {
      return null;
    }
    const estado = header.column.getIsSorted();
    if (estado === 'asc') {
      return 'ascending';
    }
    if (estado === 'desc') {
      return 'descending';
    }
    return 'none';
  }

  obtenerIconoOrden(header: Header<TablaFeatures, TData, unknown>): string {
    const estado = header.column.getIsSorted();
    if (estado === 'asc') {
      return 'arrow_upward';
    }
    if (estado === 'desc') {
      return 'arrow_downward';
    }
    return 'unfold_more';
  }

  obtenerEtiquetaColumna(headerTexto: unknown, fallbackId: string): string {
    return typeof headerTexto === 'string' && headerTexto.length > 0 ? headerTexto : fallbackId;
  }
}
