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
import { OrdenDireccion } from '../../shared/models/paginacion.model';
import {
  DIAS_SEMANA,
  DiaSemana,
  formatearDiaSemana,
} from '../../shared/models/territorio.model';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { ComercioAccionesCellComponent } from './components/comercio-acciones-cell.component';
import {
  ActualizarComercioPayload,
  ComercioDetalle,
  ComercioResumen,
  HorarioComercioItem,
} from './models/comercio.model';
import { ComerciosService } from './services/comercios.service';

const REGEX_HORA_24 = /^([01]\d|2[0-3]):[0-5]\d$/;

@Component({
  selector: 'app-comercios-page',
  standalone: true,
  imports: [FormsModule, DataTableComponent],
  templateUrl: './comercios.page.html',
})
export class ComerciosPageComponent implements OnInit {
  private readonly comerciosService = inject(ComerciosService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;

  readonly diasSemana = DIAS_SEMANA;
  readonly formatearDia = formatearDiaSemana;
  readonly esAdmin = computed(() => this.authService.rolActual() === 'administrador');
  readonly toastExito = signal<string | null>(null);

  // Tabla principal
  readonly comercios = signal<ComercioResumen[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limit = signal(10);
  readonly sortBy = signal('razonSocial');
  readonly order = signal<OrdenDireccion>('ASC');
  readonly busqueda = signal('');
  readonly cargando = signal(false);
  readonly errorTabla = signal<string | null>(null);

  // Catálogos y filtros
  readonly categoriasCatalogo = signal<string[]>([]);
  readonly filtroCategoria = signal('');
  readonly filtroDia = signal<DiaSemana | ''>('');
  readonly filtroAforoMin = signal('');

  readonly tieneFiltrosActivos = computed(
    () =>
      this.filtroCategoria() !== '' ||
      this.filtroDia() !== '' ||
      this.filtroAforoMin().trim() !== '',
  );

  readonly columnas: readonly ColumnaTabla<ComercioResumen>[] = [
    {
      id: 'razonSocial',
      accessorKey: 'razonSocial',
      header: 'Razón social',
      enableSorting: true,
    },
    {
      id: 'rif',
      accessorKey: 'rif',
      header: 'RIF',
      enableSorting: true,
    },
    {
      id: 'categoriaComercial',
      accessorKey: 'categoriaComercial',
      header: 'Categoría',
      enableSorting: true,
    },
    {
      id: 'aforo',
      header: 'Aforo',
      enableSorting: true,
      accessorFn: (row) => `${row.aforo} pers.`,
    },
    {
      id: 'totalHorarios',
      header: 'Horarios',
      enableSorting: true,
      accessorFn: (row) =>
        row.totalHorarios > 0
          ? `${row.totalHorarios} franja${row.totalHorarios === 1 ? '' : 's'}`
          : 'Sin horarios',
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(ComercioAccionesCellComponent, {
          inputs: {
            comercio: row.original,
            esAdmin: this.esAdmin(),
          },
          outputs: {
            verDetalle: (c) => this.abrirDetalle(c),
            gestionarHorarios: (c) => this.abrirModalHorarios(c),
            editar: (c) => this.abrirModalEditar(c),
            eliminar: (c) => this.abrirModalEliminar(c),
          },
        }),
    },
  ];

  // Modal Detalle
  readonly modalDetalleAbierto = signal(false);
  readonly cargandoDetalle = signal(false);
  readonly errorDetalle = signal<string | null>(null);
  readonly comercioDetalle = signal<ComercioDetalle | null>(null);

  // Modal Crear / Editar
  readonly modalFormAbierto = signal(false);
  readonly modoEdicion = signal(false);
  readonly comercioEditandoId = signal<number | null>(null);
  readonly guardandoForm = signal(false);
  readonly errorForm = signal<string | null>(null);

  readonly formRif = signal('');
  readonly formRazonSocial = signal('');
  readonly formCategoria = signal('');
  readonly formAforo = signal('20');
  readonly formPermisoSanitario = signal('');
  readonly formCuentaBancaria = signal('');
  readonly formContrasena = signal('');
  readonly mostrarContrasena = signal(false);
  readonly formLatitud = signal('10.506200');
  readonly formLongitud = signal('-66.914500');
  readonly formElevacion = signal('925');
  readonly formAltura = signal('0');
  readonly formHorarios = signal<HorarioComercioItem[]>([]);
  readonly nuevoDia = signal<DiaSemana>('lunes');
  readonly nuevaApertura = signal('09:00');
  readonly nuevoCierre = signal('17:00');

  // Modal Gestionar Horarios
  readonly modalHorariosAbierto = signal(false);
  readonly comercioHorariosActual = signal<ComercioResumen | null>(null);
  readonly horariosModal = signal<HorarioComercioItem[]>([]);
  readonly guardandoHorarios = signal(false);
  readonly errorHorarios = signal<string | null>(null);

  // Modal Eliminar
  readonly modalEliminarAbierto = signal(false);
  readonly comercioAEliminar = signal<ComercioResumen | null>(null);
  readonly eliminando = signal(false);
  readonly errorEliminar = signal<string | null>(null);

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorToast !== null) {
        clearTimeout(this.temporizadorToast);
      }
    });
  }

  ngOnInit(): void {
    this.cargarCatalogos();
    this.cargarComercios();
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.modalEliminarAbierto() && !this.eliminando()) {
      this.cerrarModalEliminar();
    } else if (this.modalHorariosAbierto() && !this.guardandoHorarios()) {
      this.cerrarModalHorarios();
    } else if (this.modalFormAbierto() && !this.guardandoForm()) {
      this.cerrarModalForm();
    } else if (this.modalDetalleAbierto()) {
      this.cerrarDetalle();
    }
  }

  cargarCatalogos(): void {
    this.comerciosService.obtenerCatalogos().subscribe({
      next: (cat) => this.categoriasCatalogo.set(cat.categoriasComerciales),
    });
  }

  cargarComercios(): void {
    this.cargando.set(true);
    this.errorTabla.set(null);

    const aforoTrim = this.filtroAforoMin().trim();
    const aforoNum = aforoTrim ? Number(aforoTrim) : null;

    this.comerciosService
      .listarComercios({
        page: this.page(),
        limit: this.limit(),
        sortBy: this.sortBy(),
        order: this.order(),
        q: this.busqueda(),
        categoriaComercial: this.filtroCategoria() || undefined,
        diaSemana: this.filtroDia(),
        aforoMin: aforoNum && !Number.isNaN(aforoNum) ? Math.floor(aforoNum) : null,
      })
      .subscribe({
        next: (res) => {
          this.comercios.set(res.data);
          this.total.set(res.meta.total);
          this.cargando.set(false);
        },
        error: (err) => {
          this.errorTabla.set(extraerMensajeErrorHttp(err));
          this.cargando.set(false);
        },
      });
  }

  alCambiarPaginacion(ev: CambioPaginacionEvento): void {
    this.page.set(ev.page);
    this.limit.set(ev.limit);
    this.cargarComercios();
  }

  alCambiarOrden(ev: CambioOrdenEvento): void {
    this.sortBy.set(ev.sortBy || 'razonSocial');
    this.order.set(ev.order);
    this.page.set(1);
    this.cargarComercios();
  }

  alBuscar(texto: string): void {
    this.busqueda.set(texto);
    this.page.set(1);
    this.cargarComercios();
  }

  alCambiarFiltro(): void {
    this.page.set(1);
    this.cargarComercios();
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.filtroCategoria.set('');
    this.filtroDia.set('');
    this.filtroAforoMin.set('');
    this.page.set(1);
    this.cargarComercios();
  }

  // Detalle
  abrirDetalle(comercio: ComercioResumen): void {
    this.modalDetalleAbierto.set(true);
    this.cargandoDetalle.set(true);
    this.errorDetalle.set(null);
    this.comercioDetalle.set(null);

    this.comerciosService.obtenerComercio(comercio.id).subscribe({
      next: (det) => {
        this.comercioDetalle.set(det);
        this.cargandoDetalle.set(false);
      },
      error: (err) => {
        this.errorDetalle.set(extraerMensajeErrorHttp(err));
        this.cargandoDetalle.set(false);
      },
    });
  }

  cerrarDetalle(): void {
    this.modalDetalleAbierto.set(false);
    this.comercioDetalle.set(null);
  }

  // Crear / Editar
  abrirModalNuevo(): void {
    this.modoEdicion.set(false);
    this.comercioEditandoId.set(null);
    this.formRif.set('');
    this.formRazonSocial.set('');
    this.formCategoria.set('');
    this.formAforo.set('20');
    this.formPermisoSanitario.set('');
    this.formCuentaBancaria.set('');
    this.formContrasena.set('');
    this.mostrarContrasena.set(false);
    this.formLatitud.set('10.506200');
    this.formLongitud.set('-66.914500');
    this.formElevacion.set('925');
    this.formAltura.set('0');
    this.formHorarios.set([]);
    this.errorForm.set(null);
    this.modalFormAbierto.set(true);
  }

  abrirModalEditar(comercio: ComercioResumen): void {
    this.modoEdicion.set(true);
    this.comercioEditandoId.set(comercio.id);
    this.formRif.set(comercio.rif);
    this.formRazonSocial.set(comercio.razonSocial);
    this.formCategoria.set(comercio.categoriaComercial);
    this.formAforo.set(String(comercio.aforo));
    this.formPermisoSanitario.set(comercio.permisoSanitario);
    this.formCuentaBancaria.set(comercio.cuentaBancaria ?? '');
    this.formContrasena.set('');
    this.mostrarContrasena.set(false);
    this.formLatitud.set(String(comercio.ubicacion.latitud));
    this.formLongitud.set(String(comercio.ubicacion.longitud));
    this.formElevacion.set(String(comercio.ubicacion.elevacionSobreNivelMar));
    this.formAltura.set(String(comercio.ubicacion.alturaDentroEstructura));
    this.formHorarios.set(comercio.horarios.map((h) => ({ ...h })));
    this.errorForm.set(null);
    this.modalFormAbierto.set(true);
  }

  cerrarModalForm(): void {
    this.modalFormAbierto.set(false);
    this.errorForm.set(null);
  }

  agregarHorarioEnForm(destino: 'form' | 'modal'): void {
    const dia = this.nuevoDia();
    const ap = this.nuevaApertura().trim();
    const ci = this.nuevoCierre().trim();
    const errorTarget = destino === 'form' ? this.errorForm : this.errorHorarios;

    if (!REGEX_HORA_24.test(ap) || !REGEX_HORA_24.test(ci)) {
      errorTarget.set('Las horas de apertura y cierre deben tener formato HH:mm (24h).');
      return;
    }
    if (ap >= ci) {
      errorTarget.set('RR-03: La hora de apertura debe ser estrictamente menor que la de cierre.');
      return;
    }

    const listaSignal = destino === 'form' ? this.formHorarios : this.horariosModal;
    const existe = listaSignal().some(
      (h) => h.diaSemana === dia && h.horaApertura === ap && h.horaCierre === ci,
    );
    if (!existe) {
      listaSignal.update((l) => [...l, { diaSemana: dia, horaApertura: ap, horaCierre: ci }]);
    }
    errorTarget.set(null);
  }

  quitarHorarioEnForm(idx: number, destino: 'form' | 'modal'): void {
    const listaSignal = destino === 'form' ? this.formHorarios : this.horariosModal;
    listaSignal.update((l) => l.filter((_, i) => i !== idx));
  }

  guardarComercio(): void {
    const razon = this.formRazonSocial().trim();
    const cat = this.formCategoria().trim();
    const aforo = Number(this.formAforo());
    const permiso = this.formPermisoSanitario().trim();
    const cuenta = this.formCuentaBancaria().trim();
    const lat = Number(this.formLatitud());
    const lon = Number(this.formLongitud());
    const elev = Number(this.formElevacion());
    const alt = Number(this.formAltura());

    if (!razon || !cat || !permiso) {
      this.errorForm.set('Razón social, categoría comercial y permiso sanitario son obligatorios.');
      return;
    }
    if (!Number.isInteger(aforo) || aforo < 1) {
      this.errorForm.set('RR-58: El aforo debe ser un entero mayor o igual a 1 persona.');
      return;
    }
    if (
      Number.isNaN(lat) ||
      lat < -90 ||
      lat > 90 ||
      Number.isNaN(lon) ||
      lon < -180 ||
      lon > 180 ||
      Number.isNaN(elev) ||
      Number.isNaN(alt) ||
      alt < 0
    ) {
      this.errorForm.set('RR-02: Verifica las coordenadas 3D (latitud, longitud y altura >= 0).');
      return;
    }

    const horariosLimpos = this.formHorarios().map((h) => ({
      diaSemana: h.diaSemana,
      horaApertura: h.horaApertura,
      horaCierre: h.horaCierre,
    }));

    if (!this.modoEdicion()) {
      const rif = this.formRif().trim().toUpperCase();
      const contrasena = this.formContrasena();
      if (!rif) {
        this.errorForm.set('El RIF del comercio es obligatorio.');
        return;
      }
      if (!cuenta) {
        this.errorForm.set('La cuenta bancaria institucional es obligatoria.');
        return;
      }
      if (!contrasena) {
        this.errorForm.set('La contraseña de acceso es obligatoria.');
        return;
      }

      this.guardandoForm.set(true);
      this.errorForm.set(null);
      this.comerciosService
        .crearComercio({
          rif,
          razonSocial: razon,
          categoriaComercial: cat,
          aforo,
          permisoSanitario: permiso,
          cuentaBancaria: cuenta,
          contrasena,
          ubicacion: {
            latitud: lat,
            longitud: lon,
            elevacionSobreNivelMar: elev,
            alturaDentroEstructura: alt,
          },
          horarios: horariosLimpos,
        })
        .subscribe({
          next: () => {
            this.guardandoForm.set(false);
            this.cerrarModalForm();
            this.mostrarToast('Comercio aliado registrado correctamente.');
            this.cargarCatalogos();
            this.cargarComercios();
          },
          error: (err) => {
            this.errorForm.set(extraerMensajeErrorHttp(err));
            this.guardandoForm.set(false);
          },
        });
      return;
    }

    const id = this.comercioEditandoId();
    if (!id) return;

    const payload: ActualizarComercioPayload = {
      razonSocial: razon,
      categoriaComercial: cat,
      aforo,
      permisoSanitario: permiso,
      ubicacion: {
        latitud: lat,
        longitud: lon,
        elevacionSobreNivelMar: elev,
        alturaDentroEstructura: alt,
      },
      horarios: horariosLimpos,
    };
    if (cuenta) {
      payload.cuentaBancaria = cuenta;
    }
    if (this.formContrasena().length > 0) {
      payload.contrasena = this.formContrasena();
    }

    this.guardandoForm.set(true);
    this.errorForm.set(null);
    this.comerciosService.actualizarComercio(id, payload).subscribe({
      next: () => {
        this.guardandoForm.set(false);
        this.cerrarModalForm();
        this.mostrarToast('Datos del comercio actualizados.');
        this.cargarCatalogos();
        this.cargarComercios();
      },
      error: (err) => {
        this.errorForm.set(extraerMensajeErrorHttp(err));
        this.guardandoForm.set(false);
      },
    });
  }

  // Modal Horarios
  abrirModalHorarios(comercio: ComercioResumen): void {
    this.comercioHorariosActual.set(comercio);
    this.horariosModal.set(comercio.horarios.map((h) => ({ ...h })));
    this.errorHorarios.set(null);
    this.modalHorariosAbierto.set(true);
  }

  cerrarModalHorarios(): void {
    this.modalHorariosAbierto.set(false);
    this.comercioHorariosActual.set(null);
    this.errorHorarios.set(null);
  }

  guardarHorariosModal(): void {
    const comercio = this.comercioHorariosActual();
    if (!comercio) return;
    this.guardandoHorarios.set(true);
    this.errorHorarios.set(null);

    const horarios = this.horariosModal().map((h) => ({
      diaSemana: h.diaSemana,
      horaApertura: h.horaApertura,
      horaCierre: h.horaCierre,
    }));

    this.comerciosService.sincronizarHorarios(comercio.id, horarios).subscribe({
      next: () => {
        this.guardandoHorarios.set(false);
        this.cerrarModalHorarios();
        this.mostrarToast('Horarios comerciales actualizados.');
        this.cargarComercios();
      },
      error: (err) => {
        this.errorHorarios.set(extraerMensajeErrorHttp(err));
        this.guardandoHorarios.set(false);
      },
    });
  }

  // Modal Eliminar
  abrirModalEliminar(comercio: ComercioResumen): void {
    this.comercioAEliminar.set(comercio);
    this.errorEliminar.set(null);
    this.modalEliminarAbierto.set(true);
  }

  cerrarModalEliminar(): void {
    this.modalEliminarAbierto.set(false);
    this.comercioAEliminar.set(null);
    this.errorEliminar.set(null);
  }

  confirmarEliminar(): void {
    const comercio = this.comercioAEliminar();
    if (!comercio) return;
    this.eliminando.set(true);
    this.errorEliminar.set(null);

    this.comerciosService.eliminarComercio(comercio.id).subscribe({
      next: () => {
        this.eliminando.set(false);
        this.cerrarModalEliminar();
        this.mostrarToast(`Comercio ${comercio.rif} eliminado correctamente.`);
        this.cargarComercios();
      },
      error: (err) => {
        this.errorEliminar.set(extraerMensajeErrorHttp(err));
        this.eliminando.set(false);
      },
    });
  }

  private mostrarToast(mensaje: string): void {
    this.toastExito.set(mensaje);
    if (this.temporizadorToast !== null) {
      clearTimeout(this.temporizadorToast);
    }
    this.temporizadorToast = setTimeout(() => {
      this.toastExito.set(null);
    }, 4500);
  }
}
