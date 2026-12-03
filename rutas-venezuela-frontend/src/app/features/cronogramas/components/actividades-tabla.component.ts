import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { flexRenderComponent } from '@tanstack/angular-table';
import {
  CambioOrdenEvento,
  CambioPaginacionEvento,
  ColumnaTabla,
  DataTableComponent,
} from '../../../shared/components/data-table/data-table.component';
import { OrdenDireccion } from '../../../shared/models/paginacion.model';
import {
  ActividadResumen,
  capitalizarTipoActividad,
  ESTADOS_ACTIVIDAD,
  EstadoActividad,
  formatearCostoEntrada,
  formatearFechaCorta,
  TipoActividadConteo,
} from '../models/cronograma.model';
import { ActividadAccionesCellComponent } from './actividad-acciones-cell.component';
import { ActividadNombreCellComponent } from './actividad-nombre-cell.component';
import { EstadoActividadBadgeComponent } from './estado-actividad-badge.component';

@Component({
  selector: 'app-actividades-tabla',
  standalone: true,
  imports: [FormsModule, DataTableComponent],
  templateUrl: './actividades-tabla.component.html',
})
export class ActividadesTablaComponent {
  readonly actividades = input.required<readonly ActividadResumen[]>();
  readonly total = input<number>(0);
  readonly page = input<number>(1);
  readonly limit = input<number>(20);
  readonly sortBy = input<string>('fecha');
  readonly order = input<OrdenDireccion>('ASC');
  readonly busqueda = input<string>('');
  readonly filtroDesde = input<string>('');
  readonly filtroHasta = input<string>('');
  readonly filtroTipo = input<string>('');
  readonly filtroEstado = input<EstadoActividad | ''>('');
  readonly tiposDisponibles = input<readonly TipoActividadConteo[]>([]);
  readonly cargando = input<boolean>(false);
  readonly error = input<string | null>(null);
  readonly modoTodas = input<boolean>(false);
  readonly puedeEscribir = input<boolean>(false);
  readonly conteosPorCronograma = input<ReadonlyMap<number, number>>(new Map());

  readonly cambioPaginacion = output<CambioPaginacionEvento>();
  readonly cambioOrden = output<CambioOrdenEvento>();
  readonly cambioBusqueda = output<string>();
  readonly cambioDesde = output<string>();
  readonly cambioHasta = output<string>();
  readonly cambioTipo = output<string>();
  readonly cambioEstado = output<EstadoActividad | ''>();
  readonly limpiarFiltros = output<void>();
  readonly reintentar = output<void>();

  readonly verDetalle = output<ActividadResumen>();
  readonly editar = output<ActividadResumen>();
  readonly cancelar = output<ActividadResumen>();
  readonly eliminar = output<ActividadResumen>();

  readonly estadosActividad = ESTADOS_ACTIVIDAD;
  readonly capitalizarTipo = capitalizarTipoActividad;

  readonly tituloSeccion = computed(() =>
    this.modoTodas() ? 'Actividades del hito' : 'Actividades del cronograma',
  );

  readonly errorRangoFechas = computed(() => {
    const d = this.filtroDesde();
    const h = this.filtroHasta();
    return d && h && d > h ? 'La fecha final no puede ser anterior a la inicial.' : null;
  });

  readonly tieneFiltrosActivos = computed(
    () =>
      this.filtroDesde() !== '' ||
      this.filtroHasta() !== '' ||
      this.filtroTipo() !== '' ||
      this.filtroEstado() !== '',
  );

  readonly mensajeVacio = computed(() =>
    this.modoTodas()
      ? 'Este hito aún no tiene actividades programadas.'
      : 'Este cronograma aún no tiene actividades.',
  );

  readonly columnas = computed<readonly ColumnaTabla<ActividadResumen>[]>(() => {
    const base: ColumnaTabla<ActividadResumen>[] = [
      {
        id: 'nombre',
        header: 'Actividad',
        enableSorting: true,
        cell: ({ row }) =>
          flexRenderComponent(ActividadNombreCellComponent, {
            inputs: { actividad: row.original },
            outputs: {
              verDetalle: (act) => this.verDetalle.emit(act),
            },
          }),
      },
      {
        id: 'fecha',
        accessorFn: (row) => formatearFechaCorta(row.fecha),
        header: 'Fecha',
        enableSorting: true,
      },
      {
        id: 'horaInicio',
        accessorFn: (row) => `${row.horaInicio}–${row.horaFin}`,
        header: 'Horario',
        enableSorting: true,
      },
      {
        id: 'tipo',
        accessorFn: (row) => capitalizarTipoActividad(row.tipo),
        header: 'Tipo',
        enableSorting: true,
      },
      {
        id: 'cupo',
        accessorFn: (row) =>
          row.cupoMaximo !== null ? String(row.cupoMaximo) : '—',
        header: 'Cupo máximo',
        enableSorting: true,
      },
      {
        id: 'costo',
        accessorFn: (row) => formatearCostoEntrada(row.costoEntrada),
        header: 'Costo de entrada',
        enableSorting: true,
      },
      {
        id: 'estado',
        header: 'Estado',
        enableSorting: true,
        cell: ({ row }) =>
          flexRenderComponent(EstadoActividadBadgeComponent, {
            inputs: { estado: row.original.estado },
          }),
      },
    ];

    if (this.modoTodas()) {
      base.push({
        id: 'cronograma',
        accessorFn: (row) => `${row.cronograma.nombre} (${row.cronograma.estado})`,
        header: 'Cronograma',
        enableSorting: true,
      });
    }

    if (this.puedeEscribir()) {
      const mapaConteos = this.conteosPorCronograma();
      base.push({
        id: 'acciones',
        header: 'Acciones',
        enableSorting: false,
        cell: ({ row }) => {
          const totalCron = mapaConteos.get(row.original.idCronograma);
          const esUnica = totalCron !== undefined && totalCron <= 1;
          return flexRenderComponent(ActividadAccionesCellComponent, {
            inputs: {
              actividad: row.original,
              esUnica,
            },
            outputs: {
              editar: (act) => this.editar.emit(act),
              cancelar: (act) => this.cancelar.emit(act),
              eliminar: (act) => this.eliminar.emit(act),
            },
          });
        },
      });
    }

    return base;
  });
}
