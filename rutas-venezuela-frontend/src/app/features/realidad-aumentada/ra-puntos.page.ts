import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { flexRenderComponent } from '@tanstack/angular-table';
import { EMPTY, expand, reduce } from 'rxjs';
import {
  CambioOrdenEvento,
  CambioPaginacionEvento,
  ColumnaTabla,
  DataTableComponent,
} from '../../shared/components/data-table/data-table.component';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { HitoResumen } from '../hitos/models/hito.model';
import { HitosService } from '../hitos/services/hitos.service';
import { PuntoAccionesComponent } from './components/punto-acciones.component';
import { PuntoFormComponent } from './components/punto-form.component';
import {
  ConsultaPuntos,
  DatosPuntoAnclaje,
  leerDecimalRA,
  PuntoAnclaje,
} from './models/realidad-aumentada.model';
import { RealidadAumentadaService } from './services/realidad-aumentada.service';

const INICIAL = { page: 1, limit: 20, sortBy: 'id', order: 'ASC' } as const;

@Component({
  selector: 'app-ra-puntos',
  imports: [FormsModule, DataTableComponent, PuntoFormComponent, RouterLink],
  templateUrl: './ra-puntos.page.html',
})
export class RaPuntosPageComponent {
  private readonly api = inject(RealidadAumentadaService);
  private readonly catalogo = inject(HitosService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly recarga = signal(0);
  readonly consulta = signal<ConsultaPuntos>({ ...INICIAL });
  readonly filas = signal<PuntoAnclaje[]>([]);
  readonly total = signal(0);
  readonly cargando = signal(true);
  readonly errorTabla = signal<string | null>(null);
  readonly errorAccion = signal<string | null>(null);
  readonly aviso = signal('');
  readonly hitos = signal<HitoResumen[]>([]);
  readonly cargandoHitos = signal(false);
  readonly errorHitos = signal<string | null>(null);
  readonly modo = signal<'lista' | 'crear' | 'editar' | 'eliminar'>('lista');
  readonly seleccionado = signal<PuntoAnclaje | null>(null);
  readonly ocupado = signal(false);
  readonly errorFiltro = signal('');
  idHitoFiltro: number | null = null;
  radioMinTexto = '';
  radioMaxTexto = '';

  readonly columnas: readonly ColumnaTabla<PuntoAnclaje>[] = [
    { accessorKey: 'id', header: 'ID' },
    { accessorKey: 'nombreHito', header: 'Hito' },
    { accessorKey: 'recursoTridimensional', header: 'Recurso digital' },
    { accessorKey: 'latitud', header: 'Latitud' },
    { accessorKey: 'longitud', header: 'Longitud' },
    { accessorKey: 'altitudRespectoSuelo', header: 'Altitud (m)' },
    { accessorKey: 'radioEfectivo', header: 'Radio (m)' },
    { accessorKey: 'escalaVisualizacion', header: 'Escala' },
    { accessorKey: 'azimut', header: 'Azimut (°)' },
    { accessorKey: 'inclinacion', header: 'Inclinación (°)' },
    { accessorKey: 'rotacion', header: 'Rotación (°)' },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(PuntoAccionesComponent, {
          inputs: { punto: row.original },
          outputs: {
            editar: (punto) => this.editar(punto),
            eliminar: (punto) => this.abrir('eliminar', punto),
          },
        }),
    },
  ];

  constructor() {
    this.cargarHitos();
    effect((limpiar) => {
      const consulta = this.consulta();
      this.recarga();
      this.cargando.set(true);
      this.errorTabla.set(null);
      const peticion = this.api.listar(consulta).subscribe({
        next: ({ data, meta }) => {
          if (meta.page > Math.max(1, meta.totalPages)) {
            this.cambiarConsulta({ page: Math.max(1, meta.totalPages) });
            return;
          }
          this.filas.set(data);
          this.total.set(meta.total);
          this.cargando.set(false);
        },
        error: (err: unknown) => {
          this.errorTabla.set(extraerMensajeErrorHttp(err));
          this.cargando.set(false);
        },
      });
      limpiar(() => peticion.unsubscribe());
    });
  }

  cargarHitos(): void {
    this.cargandoHitos.set(true);
    this.errorHitos.set(null);
    const cargar = (page: number) =>
      this.catalogo.listar({ page, limit: 100, sortBy: 'nombre', order: 'ASC' });
    cargar(1)
      .pipe(
        expand(({ meta }) => (meta.page < meta.totalPages ? cargar(meta.page + 1) : EMPTY)),
        reduce((acum, { data }) => acum.concat(data), [] as HitoResumen[]),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (hitos) => {
          this.hitos.set(hitos);
          this.cargandoHitos.set(false);
        },
        error: (err: unknown) => {
          this.errorHitos.set(extraerMensajeErrorHttp(err));
          this.cargandoHitos.set(false);
        },
      });
  }

  aplicarFiltros(): void {
    const min = this.radioMinTexto.trim() ? leerDecimalRA(this.radioMinTexto, 2) : undefined;
    const max = this.radioMaxTexto.trim() ? leerDecimalRA(this.radioMaxTexto, 2) : undefined;
    if (
      [min, max].some((n) => n !== undefined && (!Number.isFinite(n) || n < 0 || n > 999999.99)) ||
      (min !== undefined && max !== undefined && min > max)
    ) {
      this.errorFiltro.set(
        'Indica radios entre 0 y 999999,99 m, con hasta dos decimales y el mínimo menor o igual al máximo.',
      );
      return;
    }
    this.errorFiltro.set('');
    this.cambiarConsulta({
      page: 1,
      idHito: this.idHitoFiltro ?? undefined,
      radioMin: min,
      radioMax: max,
    });
  }

  limpiarFiltros(): void {
    this.idHitoFiltro = null;
    this.radioMinTexto = this.radioMaxTexto = '';
    this.errorFiltro.set('');
    this.cambiarConsulta({
      page: 1,
      idHito: undefined,
      radioMin: undefined,
      radioMax: undefined,
      recurso: undefined,
    });
  }

  cambiarConsulta(cambios: Partial<ConsultaPuntos>): void {
    this.consulta.update((actual) => ({ ...actual, ...cambios }));
  }

  cambiarOrden(evento: CambioOrdenEvento): void {
    this.cambiarConsulta({ page: 1, sortBy: evento.sortBy || 'id', order: evento.order });
  }

  paginar(evento: CambioPaginacionEvento): void {
    this.cambiarConsulta(evento);
  }

  recargar(): void {
    this.recarga.update((n) => n + 1);
  }

  abrir(modo: 'crear' | 'editar' | 'eliminar', punto: PuntoAnclaje | null = null): void {
    if (this.ocupado()) return;
    this.seleccionado.set(punto);
    this.modo.set(modo);
    this.errorAccion.set(null);
    this.aviso.set('');
  }

  editar(punto: PuntoAnclaje): void {
    if (this.ocupado()) return;
    this.errorAccion.set(null);
    this.aviso.set('');
    this.ocupado.set(true);
    this.api
      .obtener(punto.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detalle) => {
          this.ocupado.set(false);
          this.abrir('editar', detalle);
        },
        error: (err: unknown) => this.falloAccion(err),
      });
  }

  volver(): void {
    this.errorAccion.set(null);
    this.seleccionado.set(null);
    this.modo.set('lista');
  }

  guardar(datos: DatosPuntoAnclaje): void {
    if (this.ocupado()) return;
    const punto = this.seleccionado();
    const cambios = punto
      ? Object.fromEntries(
          Object.entries(datos).filter(
            ([clave, valor]) => punto[clave as keyof DatosPuntoAnclaje] !== valor,
          ),
        )
      : datos;
    if (!Object.keys(cambios).length) {
      this.completar('El punto conserva los datos actuales.');
      return;
    }
    const peticion = punto ? this.api.actualizar(punto.id, cambios) : this.api.crear(datos);
    this.ocupado.set(true);
    this.errorAccion.set(null);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.completar(punto ? 'Cambios guardados.' : 'Punto de anclaje creado.'),
      error: (err: unknown) => this.falloAccion(err),
    });
  }

  eliminar(): void {
    const punto = this.seleccionado();
    if (!punto || this.ocupado()) return;
    this.ocupado.set(true);
    this.errorAccion.set(null);
    this.api
      .eliminar(punto.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.completar('Punto de anclaje eliminado.'),
        error: (err: unknown) => this.falloAccion(err),
      });
  }

  private falloAccion(err: unknown): void {
    this.ocupado.set(false);
    this.errorAccion.set(extraerMensajeErrorHttp(err));
  }

  private completar(mensaje: string): void {
    this.ocupado.set(false);
    this.volver();
    this.aviso.set(mensaje);
    this.recargar();
  }
}
