import {
  Component,
  computed,
  effect,
  HostListener,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';
import {
  CambioOrdenEvento,
  CambioPaginacionEvento,
  ColumnaTabla,
  DataTableComponent,
} from '../../../shared/components/data-table/data-table.component';
import { OrdenDireccion } from '../../../shared/models/paginacion.model';
import { ParroquiaResumen } from '../../../shared/models/territorio.model';
import { extraerMensajeErrorHttp } from '../../../shared/utils/error-http.util';
import {
  capitalizarCategoria,
  formatearElevacion,
  HitoResumen,
  RespuestaCambioEstadoHito,
} from '../models/hito.model';
import { HitosService } from '../services/hitos.service';
import { HitoAccionesCellComponent } from './hito-acciones-cell.component';
import { HitoEstadoBadgeComponent } from './hito-estado-badge.component';
import { HitoEstadoModalComponent } from './hito-estado-modal.component';

/**
 * Panel inferior integrado en `/territorio` (`[M-05]`, `feature/03-hitos-patrimoniales`).
 * Reemplaza el slot reservado debajo de los 4 KPIs de la parroquia seleccionada.
 */
@Component({
  selector: 'app-hitos-parroquia-panel',
  standalone: true,
  imports: [RouterLink, DataTableComponent, HitoEstadoModalComponent],
  template: `
    <div class="space-y-3">
      @if (mensajeAccion(); as msg) {
        <div
          role="status"
          aria-live="polite"
          class="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-md bg-success-bg border border-success/30 text-success text-xs font-medium"
        >
          <span>{{ msg }}</span>
          <button
            type="button"
            aria-label="Cerrar aviso"
            class="p-1 rounded hover:bg-success/10"
            (click)="mensajeAccion.set(null)"
          >
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>
          </button>
        </div>
      }

      @if (!cargando() && !error() && total() === 0 && busqueda().trim() === '') {
        <div class="rounded-md border border-border bg-bg/40 p-6 text-center space-y-3">
          <p class="text-sm text-text-muted">
            Esta parroquia aún no tiene hitos patrimoniales registrados.
          </p>
          <a
            [routerLink]="['/hitos/nuevo']"
            [queryParams]="{
              idEstado: parroquia().idEstado,
              idMunicipio: parroquia().idMunicipio,
              idParroquia: parroquia().id,
              retorno: 'territorio'
            }"
            class="inline-flex items-center gap-1.5 min-h-11 md:min-h-9 px-3.5 rounded-md bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors"
          >
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
            <span>Registrar hito aquí</span>
          </a>
        </div>
      } @else {
        <app-data-table
          [tituloTabla]="'Hitos de la parroquia ' + parroquia().nombre"
          [datos]="hitos()"
          [columnas]="columnas"
          [total]="total()"
          [page]="page()"
          [limit]="limit()"
          [sortBy]="sortBy()"
          [order]="order()"
          [busqueda]="busqueda()"
          placeholderBusqueda="Buscar hito en esta parroquia…"
          [cargando]="cargando()"
          [error]="error()"
          [tamanosPagina]="[10, 20, 50]"
          mensajeVacio="Esta parroquia aún no tiene hitos patrimoniales registrados."
          mensajeSinResultados="Ningún hito coincide con tu búsqueda en esta parroquia."
          (cambioPaginacion)="alCambiarPaginacion($event)"
          (cambioOrden)="alCambiarOrden($event)"
          (cambioBusqueda)="alBuscar($event)"
          (limpiarFiltros)="limpiarBusqueda()"
          (reintentar)="cargarHitos()"
        />
      }
    </div>

    <app-hito-estado-modal
      [hito]="hitoParaEstado()"
      (cerrar)="hitoParaEstado.set(null)"
      (guardado)="alGuardarEstado($event)"
    />

    @if (hitoParaCerrar(); as hito) {
      <div class="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-baja-hito-panel"
          class="w-full max-w-[480px] rounded-lg bg-surface border border-border shadow-modal p-6 space-y-4"
        >
          <h3 id="titulo-baja-hito-panel" class="text-lg font-semibold text-text">
            ¿Cerrar permanentemente «{{ hito.nombre }}»?
          </h3>
          <p class="text-sm text-text-muted">
            Se aplicará un borrado lógico cambiando su estado operativo a
            <strong>Cerrado permanentemente</strong>. El registro se conservará en la base de
            datos para mantener la validez histórica de sellos, credenciales y reseñas.
          </p>

          @if (errorCierre(); as err) {
            <div
              role="alert"
              class="p-3 rounded-md bg-danger-bg border border-danger/30 text-danger text-sm"
            >
              {{ err }}
            </div>
          }

          <div class="flex justify-end gap-2 pt-2">
            <button
              type="button"
              [disabled]="cerrandoHito()"
              class="min-h-11 md:min-h-9 px-4 rounded-md border border-border-strong bg-surface text-sm font-medium text-text hover:bg-bg"
              (click)="hitoParaCerrar.set(null)"
            >
              Conservar estado
            </button>
            <button
              type="button"
              [disabled]="cerrandoHito()"
              [attr.aria-busy]="cerrandoHito()"
              class="min-h-11 md:min-h-9 px-4 rounded-md bg-danger text-white text-sm font-medium hover:opacity-90 disabled:opacity-50"
              (click)="confirmarCierre()"
            >
              {{ cerrandoHito() ? 'Cerrando…' : 'Cerrar permanentemente' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class HitosParroquiaPanelComponent {
  private readonly hitosService = inject(HitosService);
  private readonly router = inject(Router);

  readonly parroquia = input.required<ParroquiaResumen>();
  readonly hitosModificados = output<void>();

  readonly hitos = signal<HitoResumen[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limit = signal(10);
  readonly sortBy = signal('nombre');
  readonly order = signal<OrdenDireccion>('ASC');
  readonly busqueda = signal('');
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly mensajeAccion = signal<string | null>(null);

  readonly hitoParaEstado = signal<HitoResumen | null>(null);
  readonly hitoParaCerrar = signal<HitoResumen | null>(null);
  readonly cerrandoHito = signal(false);
  readonly errorCierre = signal<string | null>(null);

  readonly idParroquiaActual = computed(() => this.parroquia().id);

  readonly columnas: readonly ColumnaTabla<HitoResumen>[] = [
    {
      id: 'nombre',
      accessorKey: 'nombre',
      header: 'Hito',
      enableSorting: true,
    },
    {
      id: 'categorias',
      accessorFn: (row) => row.categorias.map(capitalizarCategoria).join(' · '),
      header: 'Categorías',
      enableSorting: false,
    },
    {
      id: 'estadoOperativo',
      header: 'Estado operativo',
      enableSorting: true,
      cell: ({ row }) =>
        flexRenderComponent(HitoEstadoBadgeComponent, {
          inputs: { estado: row.original.estadoOperativo },
        }),
    },
    {
      id: 'libreAcceso',
      accessorFn: (row) => (row.libreAcceso ? 'Libre acceso' : 'Con horario'),
      header: 'Acceso',
      enableSorting: false,
    },
    {
      id: 'elevacion',
      accessorFn: (row) => `${formatearElevacion(row.ubicacion.elevacionSobreNivelMar)} m`,
      header: 'Elevación (m s. n. m.)',
      enableSorting: true,
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(HitoAccionesCellComponent, {
          inputs: {
            hito: row.original,
            puedeEditar: true,
            puedeCambiarEstado: true,
            puedeCerrar: true,
          },
          outputs: {
            ver: (hito) => void this.router.navigate(['/hitos', hito.id]),
            cronogramas: (hito) => void this.router.navigate(['/hitos', hito.id, 'cronogramas']),
            editar: (hito) => void this.router.navigate(['/hitos', hito.id, 'editar']),
            cambiarEstado: (hito) => this.hitoParaEstado.set(hito),
            cerrar: (hito) => {
              this.errorCierre.set(null);
              this.hitoParaCerrar.set(hito);
            },
          },
        }),
    },
  ];

  constructor() {
    effect(() => {
      this.idParroquiaActual();
      this.page.set(1);
      this.busqueda.set('');
      this.cargarHitos();
    });
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.hitoParaCerrar() && !this.cerrandoHito()) {
      this.hitoParaCerrar.set(null);
    }
  }

  cargarHitos(): void {
    const idParroquia = this.idParroquiaActual();
    this.cargando.set(true);
    this.error.set(null);

    this.hitosService
      .listar({
        idParroquia,
        page: this.page(),
        limit: this.limit(),
        sortBy: this.sortBy(),
        order: this.order(),
        q: this.busqueda(),
      })
      .subscribe({
        next: (res) => {
          this.hitos.set(res.data);
          this.total.set(res.meta.total);
          this.cargando.set(false);
        },
        error: (err) => {
          this.error.set(extraerMensajeErrorHttp(err));
          this.cargando.set(false);
        },
      });
  }

  alCambiarPaginacion(ev: CambioPaginacionEvento): void {
    this.page.set(ev.page);
    this.limit.set(ev.limit);
    this.cargarHitos();
  }

  alCambiarOrden(ev: CambioOrdenEvento): void {
    this.sortBy.set(ev.sortBy || 'nombre');
    this.order.set(ev.order);
    this.page.set(1);
    this.cargarHitos();
  }

  alBuscar(texto: string): void {
    this.busqueda.set(texto);
    this.page.set(1);
    this.cargarHitos();
  }

  limpiarBusqueda(): void {
    this.busqueda.set('');
    this.page.set(1);
    this.cargarHitos();
  }

  alGuardarEstado(res: RespuestaCambioEstadoHito): void {
    this.hitoParaEstado.set(null);
    const sufijo =
      res.actividadesCanceladas > 0
        ? ` (${res.actividadesCanceladas} actividades activas canceladas por RR-12).`
        : '.';
    this.mensajeAccion.set(`Estado actualizado para «${res.hito.nombre}»${sufijo}`);
    this.cargarHitos();
    this.hitosModificados.emit();
  }

  confirmarCierre(): void {
    const hito = this.hitoParaCerrar();
    if (!hito || this.cerrandoHito()) return;

    this.cerrandoHito.set(true);
    this.errorCierre.set(null);

    this.hitosService.cerrarPermanentemente(hito.id).subscribe({
      next: (res) => {
        this.cerrandoHito.set(false);
        this.hitoParaCerrar.set(null);
        const sufijo =
          res.actividadesCanceladas > 0
            ? ` Se cancelaron ${res.actividadesCanceladas} actividades activas (RR-12).`
            : '';
        this.mensajeAccion.set(`«${hito.nombre}» cerrado permanentemente.${sufijo}`);
        this.cargarHitos();
        this.hitosModificados.emit();
      },
      error: (err) => {
        this.cerrandoHito.set(false);
        this.errorCierre.set(extraerMensajeErrorHttp(err));
      },
    });
  }
}
