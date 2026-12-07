import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NodosSegurosComponent } from './nodos-seguros.component';
import { FormsModule } from '@angular/forms';
import { flexRenderComponent } from '@tanstack/angular-table';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import {
  DataTableComponent,
  ColumnaTabla,
} from '../../shared/components/data-table/data-table.component';
import { ConsultaPaginada } from '../../shared/models/paginacion.model';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import {
  CatalogoParadas,
  DatosParada,
  DetalleParada,
  equipamientos,
  estados,
  FiltrosParadas,
  modalidades,
  Parada,
  ParadasService,
} from './paradas.service';

@Component({
  selector: 'app-ver-parada',
  template:
    '<button type="button" class="text-primary underline" (click)="abrir.emit(id())">Ver ficha</button>',
})
class VerParadaComponent {
  readonly id = input.required<number>();
  readonly abrir = output<number>();
}

const filtrosIniciales: FiltrosParadas = {
  modalidad: '',
  estado: '',
  viaId: '',
  equipamiento: '',
  accesibilidad: '',
};
function formulario(parada?: DetalleParada): DatosParada {
  return {
    codigo: parada?.codigo ?? '',
    nombre: parada?.nombre ?? '',
    modalidad: parada?.modalidad ?? 'autobús',
    estado: parada?.estado ?? 'activa',
    viaId: parada?.viaId ?? null,
    accesibilidad: parada?.accesibilidad ?? null,
    tarifa: parada?.tarifa ?? null,
    frecuencia: parada?.frecuencia ?? null,
    capacidad: parada?.capacidad ?? null,
    latitud: parada?.latitud ?? null,
    longitud: parada?.longitud ?? null,
    elevacion: parada?.elevacion ?? null,
    altura: parada?.altura ?? null,
    horarios: [...(parada?.horarios ?? [])],
    equipamiento: [...(parada?.equipamiento ?? [])],
  };
}
@Component({
  selector: 'app-paradas-page',
  imports: [FormsModule, DataTableComponent, NodosSegurosComponent],
  templateUrl: './paradas.page.html',
})
export class ParadasPage implements OnInit {
  private readonly api = inject(ParadasService);
  private readonly destroy = inject(DestroyRef);
  private readonly rol = inject(AuthService).rolActual;
  readonly administrador = computed(() => this.rol() === 'administrador');
  readonly modalidades = modalidades;
  readonly estados = estados;
  readonly equipamientos = equipamientos;
  readonly tabla = signal<Parada[]>([]);
  readonly total = signal(0);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly mensaje = signal('');
  readonly catalogo = signal<CatalogoParadas>({ vias: [], horarios: [] });
  readonly errorCatalogo = signal('');
  consulta: ConsultaPaginada = { page: 1, limit: 10, sortBy: 'codigo', order: 'ASC', q: '' };
  filtros = { ...filtrosIniciales };
  private readonly consultaSegura = viewChild.required(NodosSegurosComponent);
  readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  readonly detalle = signal<DetalleParada | null>(null);
  readonly vista = signal<'ficha' | 'formulario' | 'eliminar'>('ficha');
  readonly errorFicha = signal('');
  readonly ocupado = signal(false);
  form = formulario();
  private listado?: Subscription;
  readonly columnas: ColumnaTabla<Parada>[] = [
    { accessorKey: 'codigo', header: 'Código' },
    { accessorKey: 'nombre', header: 'Parada' },
    { accessorKey: 'modalidad', header: 'Modalidad' },
    { accessorKey: 'estado', header: 'Estado' },
    { accessorKey: 'via', header: 'Vía' },
    {
      accessorKey: 'accesibilidad',
      header: 'Accesibilidad',
      cell: (c) => c.row.original.accesibilidad ?? '—',
    },
    { accessorKey: 'tarifa', header: 'Tarifa (Bs.)', cell: (c) => c.row.original.tarifa ?? '—' },
    {
      id: 'ficha',
      header: 'Detalle',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(VerParadaComponent, {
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
          const ultima = Math.max(1, r.meta.totalPages);
          if (this.consulta.page > ultima) {
            this.cargar({ page: ultima });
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
    this.cargar({ q: '', page: 1 });
  }
  abrir(id?: number) {
    this.errorFicha.set('');
    this.mensaje.set('');
    this.detalle.set(null);
    this.form = formulario();
    this.vista.set(id === undefined ? 'formulario' : 'ficha');
    this.dialogo().nativeElement.showModal();
    if (id === undefined) return;
    this.ocupado.set(true);
    this.api
      .detalle(id)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => {
          this.detalle.set(r);
          this.ocupado.set(false);
        },
        error: (e) => this.fallo(e),
      });
  }
  editar(p: DetalleParada) {
    this.form = formulario(p);
    this.errorFicha.set('');
    this.vista.set('formulario');
  }
  cambiarEquipo(tipo: string, activo: boolean) {
    this.form.equipamiento = activo
      ? [...this.form.equipamiento, tipo]
      : this.form.equipamiento.filter((e) => e !== tipo);
  }
  cambiarHorario(id: number, activo: boolean) {
    this.form.horarios = activo
      ? [...this.form.horarios, id]
      : this.form.horarios.filter((h) => h !== id);
  }
  nombreHorario(id: number) {
    const h = this.catalogo().horarios.find((h) => h.id === id);
    return h
      ? h.dia + ' · ' + h.apertura.slice(0, 5) + ' – ' + h.cierre.slice(0, 5)
      : 'Horario ' + id;
  }
  guardar() {
    const datos = {
      ...this.form,
      codigo: this.form.codigo.trim(),
      nombre: this.form.nombre.trim(),
      accesibilidad: this.form.accesibilidad?.trim() || null,
    };
    if (!datos.codigo || !datos.nombre || !datos.viaId || !datos.horarios.length) {
      this.errorFicha.set('Completa el código, el nombre, la vía y al menos un horario.');
      return;
    }
    const via = this.catalogo().vias.find((v) => v.id === datos.viaId);
    const original = this.detalle();
    if (
      via?.estado === 'cierre total' &&
      (datos.estado === 'activa' || datos.viaId !== original?.viaId)
    ) {
      this.errorFicha.set('Selecciona una vía habilitada para asignar o activar esta parada.');
      return;
    }
    this.ocupado.set(true);
    this.errorFicha.set('');
    const cambios = original
      ? Object.fromEntries(
          Object.entries(datos).filter(([k, v]) => {
            const previo = original[k as keyof DatosParada];
            return Array.isArray(v) && Array.isArray(previo)
              ? v.length !== previo.length || !v.every((x) => (previo as unknown[]).includes(x))
              : v !== previo;
          }),
        )
      : datos;
    const resultado = original ? this.api.editar(original.id, cambios) : this.api.crear(datos);
    resultado
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => this.terminar('Parada ' + r.codigo + ' guardada.'),
        error: (e) => this.fallo(e),
      });
  }
  eliminar(p: DetalleParada) {
    this.ocupado.set(true);
    this.errorFicha.set('');
    this.api
      .eliminar(p.id)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({ next: () => this.terminar('Parada eliminada.'), error: (e) => this.fallo(e) });
  }
  private terminar(texto: string) {
    this.ocupado.set(false);
    this.dialogo().nativeElement.close();
    this.mensaje.set(texto);
    this.consultaSegura().actualizar();
    this.cargar();
  }
  private fallo(e: unknown) {
    this.ocupado.set(false);
    this.errorFicha.set(extraerMensajeErrorHttp(e));
  }
}
