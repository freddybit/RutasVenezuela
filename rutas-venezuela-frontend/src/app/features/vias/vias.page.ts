import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { flexRenderComponent } from '@tanstack/angular-table';
import { Subscription } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DestroyRef } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import {
  DataTableComponent,
  ColumnaTabla,
} from '../../shared/components/data-table/data-table.component';
import { ConsultaPaginada } from '../../shared/models/paginacion.model';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import {
  DatosVia,
  DetalleVia,
  estados,
  FiltrosVia,
  modos,
  RutaFiltro,
  tipos,
  Via,
  ViasService,
} from './vias.service';

@Component({
  selector: 'app-ver-via',
  template:
    '<button type="button" class="text-primary underline" (click)="abrir.emit(id())">Ver ficha</button>',
})
class VerViaComponent {
  readonly id = input.required<number>();
  readonly abrir = output<number>();
}
const filtrosIniciales: FiltrosVia = { tipo: '', estado: '', modo: '', municipio: '', ruta: '' };
const nuevaVia = (): DatosVia => ({
  codigo: '',
  tipo: 'calle',
  estado: 'abierta',
  terreno: null,
  desnivel: null,
  modos: [],
});

@Component({
  selector: 'app-vias-page',
  imports: [FormsModule, DataTableComponent],
  templateUrl: './vias.page.html',
})
export class ViasPage implements OnInit {
  private readonly api = inject(ViasService);
  private readonly destroy = inject(DestroyRef);
  private readonly rol = inject(AuthService).rolActual;
  readonly administrador = computed(() => this.rol() === 'administrador');
  readonly tipos = tipos;
  readonly estados = estados;
  readonly modos = modos;
  readonly tabla = signal<Via[]>([]);
  readonly total = signal(0);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly mensaje = signal('');
  readonly catalogo = signal<RutaFiltro[]>([]);
  readonly errorCatalogo = signal('');
  readonly municipios = computed(() =>
    Array.from(
      new Map(this.catalogo().map((r) => [r.municipio, r.nombreMunicipio])).entries(),
    ).sort((a, b) => a[1].localeCompare(b[1], 'es')),
  );
  consulta: ConsultaPaginada = { page: 1, limit: 10, sortBy: 'codigo', order: 'ASC', q: '' };
  filtros = { ...filtrosIniciales };
  readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  readonly detalle = signal<DetalleVia | null>(null);
  readonly vista = signal<'ficha' | 'formulario' | 'eliminar'>('ficha');
  readonly errorFicha = signal('');
  readonly ocupado = signal(false);
  form = nuevaVia();
  private listado?: Subscription;
  readonly columnas: ColumnaTabla<Via>[] = [
    { accessorKey: 'codigo', header: 'Código' },
    { accessorKey: 'tipo', header: 'Tipo' },
    { accessorKey: 'estado', header: 'Estado' },
    { accessorKey: 'terreno', header: 'Terreno', cell: (c) => c.row.original.terreno ?? '—' },
    {
      accessorKey: 'desnivel',
      header: 'Desnivel (m)',
      cell: (c) => c.row.original.desnivel ?? '—',
    },
    {
      accessorKey: 'modos',
      header: 'Modos',
      enableSorting: false,
      cell: (c) => c.row.original.modos.join(', '),
    },
    {
      id: 'ficha',
      header: 'Detalle',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(VerViaComponent, {
          inputs: { id: row.original.id },
          outputs: { abrir: (id) => this.abrir(id) },
        }),
    },
  ];
  ngOnInit() {
    this.cargarCatalogo();
    this.cargar();
  }
  cargarCatalogo() {
    this.errorCatalogo.set('');
    this.api
      .catalogo()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => this.catalogo.set(r),
        error: (e) => this.errorCatalogo.set(extraerMensajeErrorHttp(e)),
      });
  }
  cargar(cambio: Partial<ConsultaPaginada> = {}) {
    this.consulta = { ...this.consulta, ...cambio };
    this.listado?.unsubscribe();
    this.cargando.set(true);
    this.error.set(null);
    this.listado = this.api
      .listar({ ...this.consulta, ...this.filtros })
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => {
          if (this.consulta.page > Math.max(1, r.meta.totalPages)) {
            this.cargar({ page: Math.max(1, r.meta.totalPages) });
            return;
          }
          this.tabla.set(r.data);
          this.total.set(r.meta.total);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(extraerMensajeErrorHttp(e));
          this.cargando.set(false);
        },
      });
  }
  limpiar() {
    this.filtros = { ...filtrosIniciales };
    this.cargar({ page: 1, q: '' });
  }
  abrir(id?: number) {
    this.errorFicha.set('');
    this.mensaje.set('');
    this.detalle.set(null);
    this.form = nuevaVia();
    this.vista.set(id === undefined ? 'formulario' : 'ficha');
    this.dialogo().nativeElement.showModal();
    if (id === undefined) return;
    this.ocupado.set(true);
    this.api
      .detalle(id)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (v) => {
          this.detalle.set(v);
          this.ocupado.set(false);
        },
        error: (e) => this.fallo(e),
      });
  }
  editar(v: DetalleVia) {
    this.form = {
      codigo: v.codigo,
      tipo: v.tipo,
      estado: v.estado,
      terreno: v.terreno,
      desnivel: v.desnivel,
      modos: [...v.modos],
    };
    this.errorFicha.set('');
    this.vista.set('formulario');
  }
  cambiarModo(m: string, activo: boolean) {
    this.form.modos = activo ? [...this.form.modos, m] : this.form.modos.filter((x) => x !== m);
  }
  guardar() {
    if (!this.form.codigo.trim() || !this.form.modos.length) {
      this.errorFicha.set('Indica el código y al menos un modo.');
      return;
    }
    this.ocupado.set(true);
    this.errorFicha.set('');
    this.api
      .guardar(this.form, this.detalle()?.id)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (v) => this.terminar('Vía ' + v.codigo + ' guardada.'),
        error: (e) => this.fallo(e),
      });
  }
  eliminar(v: DetalleVia) {
    this.ocupado.set(true);
    this.api
      .eliminar(v.id)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({ next: () => this.terminar('Vía eliminada.'), error: (e) => this.fallo(e) });
  }
  private terminar(texto: string) {
    this.ocupado.set(false);
    this.dialogo().nativeElement.close();
    this.mensaje.set(texto);
    this.cargar();
  }
  private fallo(e: unknown) {
    this.ocupado.set(false);
    this.errorFicha.set(extraerMensajeErrorHttp(e));
  }
}
