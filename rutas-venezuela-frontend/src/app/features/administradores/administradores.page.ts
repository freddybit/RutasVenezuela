import { Component, DestroyRef, computed, inject, OnInit, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { flexRenderComponent } from '@tanstack/angular-table';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import {
  ColumnaTabla,
  DataTableComponent,
} from '../../shared/components/data-table/data-table.component';
import {
  Administrador,
  ConsultaAdministradores,
  FiltrosAdministrador,
} from './models/administrador.model';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { AdministradorAccionesCellComponent } from './components/administrador-acciones-cell.component';
import { AdministradorFormComponent } from './components/administrador-form.component';
import { AdministradoresService } from './services/administradores.service';
import { AdministradorBajaComponent } from './components/administrador-baja.component';

@Component({
  selector: 'app-administradores-page',
  imports: [
    FormsModule,
    DataTableComponent,
    AdministradorFormComponent,
    AdministradorBajaComponent,
  ],
  templateUrl: './administradores.page.html',
})
export class AdministradoresPage implements OnInit {
  private readonly api = inject(AdministradoresService);
  readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private peticionLista?: Subscription;
  readonly dialogo = viewChild.required(AdministradorBajaComponent);
  readonly cuentas = signal<Administrador[]>([]);
  readonly total = signal(0);
  readonly consulta = signal<ConsultaAdministradores>({
    page: 1,
    limit: 10,
    sortBy: 'apellido',
    order: 'ASC',
    q: '',
  });
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly formulario = signal(false);
  readonly idFicha = signal<number | null>(null);
  readonly camposFiltro = [
    { clave: 'cedulaPasaporte', etiqueta: 'Cédula o pasaporte' },
    { clave: 'nombre', etiqueta: 'Nombre' },
    { clave: 'apellido', etiqueta: 'Apellido' },
    { clave: 'correo', etiqueta: 'Correo' },
  ] as const;
  readonly hayFiltros = computed(() =>
    this.camposFiltro.some(({ clave }) => this.consulta()[clave]?.trim()),
  );
  filtros: FiltrosAdministrador = { cedulaPasaporte: '', nombre: '', apellido: '', correo: '' };

  aplicarFiltros(): void {
    this.listar({ ...this.filtros, page: 1 });
  }

  limpiarFiltros(q = ''): void {
    this.filtros = { cedulaPasaporte: '', nombre: '', apellido: '', correo: '' };
    this.listar({ ...this.filtros, page: 1, q });
  }

  readonly columnas: readonly ColumnaTabla<Administrador>[] = [
    { accessorKey: 'cedulaPasaporte', header: 'Cédula o pasaporte', enableSorting: true },
    { accessorKey: 'nombre', header: 'Nombre', enableSorting: true },
    { accessorKey: 'apellido', header: 'Apellido', enableSorting: true },
    { accessorKey: 'correo', header: 'Correo', enableSorting: true },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(AdministradorAccionesCellComponent, {
          inputs: { cuenta: row.original, esPropia: this.auth.sesion()?.id === row.original.id },
          outputs: {
            editar: (cuenta) => this.editar(cuenta.id),
            eliminar: (cuenta) => this.dialogo().abrir(cuenta),
          },
        }),
    },
  ];

  ngOnInit(): void {
    this.listar();
  }

  listar(cambios: Partial<ConsultaAdministradores> = {}): void {
    this.consulta.update((actual) => ({ ...actual, ...cambios }));
    this.peticionLista?.unsubscribe();
    this.cargando.set(true);
    this.error.set('');
    this.peticionLista = this.api
      .listar(this.consulta())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data, meta }) => {
          const ultima = Math.max(1, meta.totalPages);
          if (meta.page > ultima) {
            this.listar({ page: ultima });
            return;
          }
          this.cuentas.set(data);
          this.total.set(meta.total);
          this.cargando.set(false);
        },
        error: (err) => {
          this.error.set(extraerMensajeErrorHttp(err));
          this.cargando.set(false);
        },
      });
  }

  editar(id: number | null): void {
    this.mensaje.set('');
    this.idFicha.set(id);
    this.formulario.set(true);
  }

  volverAlListado(): void {
    this.formulario.set(false);
    this.listar();
  }

  alGuardar(cuenta: Administrador): void {
    const nueva = this.idFicha() === null;
    this.mensaje.set(nueva ? 'Administrador registrado.' : 'Datos del administrador actualizados.');
    const sesion = this.auth.sesion();
    if (sesion?.id === cuenta.id && sesion.rol === 'administrador') {
      this.auth.establecerSesion({ ...sesion, nombre: `${cuenta.nombre} ${cuenta.apellido}` });
    }
    this.formulario.set(false);
    if (nueva) this.limpiarFiltros(cuenta.cedulaPasaporte);
    else this.listar();
  }

  alEliminar(): void {
    this.formulario.set(false);
    this.mensaje.set('Cuenta de administrador eliminada.');
    this.listar();
  }
}
