import { Component, computed, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OrdenDireccion } from '../../../shared/models/paginacion.model';
import {
  CronogramaResumen,
  EstadoCronograma,
  formatearFechaCorta,
} from '../models/cronograma.model';
import { EstadoCronogramaBadgeComponent } from './estado-cronograma-badge.component';

@Component({
  selector: 'app-cronograma-lista-panel',
  standalone: true,
  imports: [FormsModule, EstadoCronogramaBadgeComponent],
  templateUrl: './cronograma-lista-panel.component.html',
})
export class CronogramaListaPanelComponent {
  private readonly destroyRef = inject(DestroyRef);
  private temporizadorBusqueda: ReturnType<typeof setTimeout> | null = null;

  readonly cronogramas = input.required<readonly CronogramaResumen[]>();
  readonly total = input<number>(0);
  readonly page = input<number>(1);
  readonly limit = input<number>(10);
  readonly sortBy = input<string>('fechaInicio');
  readonly order = input<OrdenDireccion>('ASC');
  readonly busqueda = input<string>('');
  readonly filtroEstado = input<EstadoCronograma | ''>('');
  readonly filtroDesde = input<string>('');
  readonly filtroHasta = input<string>('');
  readonly cargando = input<boolean>(false);
  readonly error = input<string | null>(null);
  readonly seleccionado = input<number | 'todas'>('todas');
  readonly puedeEscribir = input<boolean>(false);
  readonly admiteActividades = input<boolean>(true);
  readonly tieneFiltros = input<boolean>(false);

  readonly seleccionar = output<number | 'todas'>();
  readonly cambioBusqueda = output<string>();
  readonly cambioEstado = output<EstadoCronograma | ''>();
  readonly cambioDesde = output<string>();
  readonly cambioHasta = output<string>();
  readonly cambioOrden = output<{ sortBy: string; order: OrdenDireccion }>();
  readonly cambioPagina = output<number>();
  readonly limpiarFiltros = output<void>();
  readonly reintentar = output<void>();
  readonly crearCronograma = output<void>();
  readonly editarCronograma = output<CronogramaResumen>();
  readonly eliminarCronograma = output<CronogramaResumen>();

  readonly textoBusqueda = signal('');
  readonly formatearFecha = formatearFechaCorta;

  readonly totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.total() / Math.max(1, this.limit()))),
  );

  readonly valorSelectMovil = computed(() => {
    const sel = this.seleccionado();
    return sel === 'todas' ? 'todas' : String(sel);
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

  alEscribirBusqueda(valor: string): void {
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

  alSeleccionarMovil(valor: string): void {
    if (valor === 'todas') {
      this.seleccionar.emit('todas');
      return;
    }
    const id = Number(valor);
    if (!Number.isNaN(id) && id > 0) {
      this.seleccionar.emit(id);
    }
  }

  alCambiarSortBy(nuevoSortBy: string): void {
    this.cambioOrden.emit({ sortBy: nuevoSortBy, order: this.order() });
  }

  invertirOrden(): void {
    this.cambioOrden.emit({
      sortBy: this.sortBy(),
      order: this.order() === 'ASC' ? 'DESC' : 'ASC',
    });
  }

  etiquetaActividades(total: number): string {
    return `${total} ${total === 1 ? 'actividad' : 'actividades'}`;
  }
}
