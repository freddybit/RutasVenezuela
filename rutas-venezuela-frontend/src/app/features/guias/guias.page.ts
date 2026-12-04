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
import { RouterLink } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';
import { AuthService } from '../../core/services/auth.service';
import {
  CambioOrdenEvento,
  CambioPaginacionEvento,
  ColumnaTabla,
  DataTableComponent,
} from '../../shared/components/data-table/data-table.component';
import { OrdenDireccion } from '../../shared/models/paginacion.model';
import { EstadoResumen, MunicipioResumen } from '../../shared/models/territorio.model';
import { CatalogoTerritorialService } from '../../shared/services/catalogo-territorial.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { GuiaAccionesCellComponent } from './components/guia-acciones-cell.component';
import {
  ActualizarGuiaPayload,
  GuiaDetalle,
  GuiaResumen,
  RutaFijaActivaItem,
} from './models/guia.model';
import { GuiasService } from './services/guias.service';

@Component({
  selector: 'app-guias-page',
  standalone: true,
  imports: [FormsModule, RouterLink, DataTableComponent],
  templateUrl: './guias.page.html',
})
export class GuiasPageComponent implements OnInit {
  private readonly guiasService = inject(GuiasService);
  private readonly catalogoService = inject(CatalogoTerritorialService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;

  readonly esAdmin = computed(() => this.authService.rolActual() === 'administrador');
  readonly toastExito = signal<string | null>(null);

  // Tabla principal
  readonly guias = signal<GuiaResumen[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limit = signal(10);
  readonly sortBy = signal('rtn');
  readonly order = signal<OrdenDireccion>('ASC');
  readonly busqueda = signal('');
  readonly cargando = signal(false);
  readonly errorTabla = signal<string | null>(null);

  // Catálogos y filtros avanzados
  readonly especialidadesCatalogo = signal<string[]>([]);
  readonly idiomasCatalogo = signal<string[]>([]);
  readonly rutasFijasCatalogo = signal<RutaFijaActivaItem[]>([]);
  readonly estadosCatalogo = signal<EstadoResumen[]>([]);
  readonly municipiosFiltro = signal<MunicipioResumen[]>([]);

  readonly filtroEspecialidad = signal('');
  readonly filtroIdioma = signal('');
  readonly filtroEstadoId = signal<number | null>(null);
  readonly filtroMunicipioId = signal<number | null>(null);
  readonly filtroRutaId = signal<number | null>(null);
  readonly filtroTarifaMin = signal<string>('');
  readonly filtroTarifaMax = signal<string>('');
  readonly filtroAniosMin = signal<string>('');

  readonly tieneFiltrosActivos = computed(
    () =>
      this.filtroEspecialidad() !== '' ||
      this.filtroIdioma() !== '' ||
      this.filtroEstadoId() !== null ||
      this.filtroMunicipioId() !== null ||
      this.filtroRutaId() !== null ||
      this.filtroTarifaMin().trim() !== '' ||
      this.filtroTarifaMax().trim() !== '' ||
      this.filtroAniosMin().trim() !== '',
  );

  readonly columnas: readonly ColumnaTabla<GuiaResumen>[] = [
    {
      id: 'rtn',
      accessorKey: 'rtn',
      header: 'RTN',
      enableSorting: true,
    },
    {
      id: 'acreditacion',
      accessorKey: 'acreditacion',
      header: 'Acreditación',
      enableSorting: true,
    },
    {
      id: 'aniosTrayectoria',
      header: 'Trayectoria',
      enableSorting: true,
      accessorFn: (row) => `${row.aniosTrayectoria} años`,
    },
    {
      id: 'tarifaHoraria',
      header: 'Tarifa / h',
      enableSorting: true,
      accessorFn: (row) => `Bs. ${row.tarifaHoraria.toFixed(2)}`,
    },
    {
      id: 'totalRutas',
      header: 'Rutas',
      enableSorting: true,
      accessorFn: (row) => `${row.totalRutas} ruta${row.totalRutas === 1 ? '' : 's'}`,
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(GuiaAccionesCellComponent, {
          inputs: {
            guia: row.original,
            esAdmin: this.esAdmin(),
          },
          outputs: {
            verDetalle: (g) => this.abrirDetalle(g),
            gestionarRutas: (g) => this.abrirModalRutas(g),
            editar: (g) => this.abrirModalEditar(g),
            eliminar: (g) => this.abrirModalEliminar(g),
          },
        }),
    },
  ];

  // Modal Crear / Editar guía
  readonly modalFormAbierto = signal(false);
  readonly modoEdicion = signal(false);
  readonly guiaEditandoId = signal<number | null>(null);
  readonly cargandoDetalleForm = signal(false);
  readonly guardandoForm = signal(false);
  readonly errorForm = signal<string | null>(null);

  readonly formRtn = signal('');
  readonly formCodigoLicencia = signal('');
  readonly formAcreditacion = signal('');
  readonly formAniosTrayectoria = signal('0');
  readonly formTarifaHoraria = signal('0');
  readonly formContrasena = signal('');
  readonly mostrarContrasena = signal(false);
  readonly formEspecialidades = signal<string[]>([]);
  readonly nuevaEspecialidad = signal('');
  readonly formIdiomas = signal<string[]>([]);
  readonly nuevoIdioma = signal('');
  readonly formMunicipiosIds = signal<number[]>([]);
  readonly todosMunicipios = signal<MunicipioResumen[]>([]);
  readonly filtroEstadoModal = signal<number | null>(null);

  readonly municipiosModalFiltrados = computed(() => {
    const idEst = this.filtroEstadoModal();
    const lista = this.todosMunicipios();
    return idEst ? lista.filter((m) => m.idEstado === idEst) : lista;
  });

  // Modal Detalle
  readonly modalDetalleAbierto = signal(false);
  readonly cargandoDetalle = signal(false);
  readonly errorDetalle = signal<string | null>(null);
  readonly guiaDetalle = signal<GuiaDetalle | null>(null);

  // Modal Rutas (sirve)
  readonly modalRutasAbierto = signal(false);
  readonly guiaRutasActual = signal<GuiaDetalle | null>(null);
  readonly rutasSeleccionadas = signal<number[]>([]);
  readonly busquedaRutaModal = signal('');
  readonly guardandoRutas = signal(false);
  readonly errorRutas = signal<string | null>(null);

  readonly rutasModalFiltradas = computed(() => {
    const det = this.guiaRutasActual();
    if (!det || det.municipios.length === 0) {
      return [];
    }
    const zonasIds = new Set(det.municipios.map((m) => m.id));
    const q = this.busquedaRutaModal().trim().toLowerCase();
    return this.rutasFijasCatalogo()
      .filter((r) => zonasIds.has(r.idMunicipio))
      .filter(
        (r) =>
          !q ||
          r.nombreRecorrido.toLowerCase().includes(q) ||
          r.nombreMunicipio.toLowerCase().includes(q) ||
          r.nombreEstado.toLowerCase().includes(q),
      );
  });

  // Modal Eliminar
  readonly modalEliminarAbierto = signal(false);
  readonly guiaAEliminar = signal<GuiaResumen | null>(null);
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
    this.cargarGuias();
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.modalEliminarAbierto() && !this.eliminando()) {
      this.cerrarModalEliminar();
    } else if (this.modalRutasAbierto() && !this.guardandoRutas()) {
      this.cerrarModalRutas();
    } else if (this.modalFormAbierto() && !this.guardandoForm()) {
      this.cerrarModalForm();
    } else if (this.modalDetalleAbierto()) {
      this.cerrarDetalle();
    }
  }

  cargarCatalogos(): void {
    this.guiasService.obtenerCatalogos().subscribe({
      next: (cat) => {
        this.especialidadesCatalogo.set(cat.especialidades);
        this.idiomasCatalogo.set(cat.idiomas);
        this.rutasFijasCatalogo.set(cat.rutasFijasActivas);
      },
    });
    this.catalogoService.listarEstados({ limit: 100 }).subscribe({
      next: (res) => this.estadosCatalogo.set(res.data),
    });
    this.catalogoService.listarTodosMunicipios({ limit: 100 }).subscribe({
      next: (res) => this.todosMunicipios.set(res.data),
    });
  }

  cargarGuias(): void {
    this.cargando.set(true);
    this.errorTabla.set(null);

    const tMin = this.parsearNumeroOpcional(this.filtroTarifaMin());
    const tMax = this.parsearNumeroOpcional(this.filtroTarifaMax());
    const aMin = this.parsearNumeroOpcional(this.filtroAniosMin());

    this.guiasService
      .listarGuias({
        page: this.page(),
        limit: this.limit(),
        sortBy: this.sortBy(),
        order: this.order(),
        q: this.busqueda(),
        especialidad: this.filtroEspecialidad() || undefined,
        idioma: this.filtroIdioma() || undefined,
        idEstado: this.filtroEstadoId(),
        idMunicipio: this.filtroMunicipioId(),
        idRuta: this.filtroRutaId(),
        tarifaMin: tMin,
        tarifaMax: tMax,
        aniosMin: aMin !== null ? Math.floor(aMin) : null,
      })
      .subscribe({
        next: (res) => {
          this.guias.set(res.data);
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
    this.cargarGuias();
  }

  alCambiarOrden(ev: CambioOrdenEvento): void {
    this.sortBy.set(ev.sortBy || 'rtn');
    this.order.set(ev.order);
    this.page.set(1);
    this.cargarGuias();
  }

  alBuscar(texto: string): void {
    this.busqueda.set(texto);
    this.page.set(1);
    this.cargarGuias();
  }

  alCambiarFiltroEstado(valor: string): void {
    const idEstado = valor ? Number(valor) : null;
    this.filtroEstadoId.set(idEstado);
    this.filtroMunicipioId.set(null);
    this.municipiosFiltro.set([]);
    if (idEstado) {
      this.catalogoService.listarMunicipiosPorEstado(idEstado, { limit: 100 }).subscribe({
        next: (res) => this.municipiosFiltro.set(res.data),
      });
    }
    this.page.set(1);
    this.cargarGuias();
  }

  alCambiarFiltroMunicipio(valor: string): void {
    this.filtroMunicipioId.set(valor ? Number(valor) : null);
    this.page.set(1);
    this.cargarGuias();
  }

  alCambiarFiltroSimple(): void {
    this.page.set(1);
    this.cargarGuias();
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.filtroEspecialidad.set('');
    this.filtroIdioma.set('');
    this.filtroEstadoId.set(null);
    this.filtroMunicipioId.set(null);
    this.municipiosFiltro.set([]);
    this.filtroRutaId.set(null);
    this.filtroTarifaMin.set('');
    this.filtroTarifaMax.set('');
    this.filtroAniosMin.set('');
    this.page.set(1);
    this.cargarGuias();
  }

  // Detalle
  abrirDetalle(guia: GuiaResumen): void {
    this.modalDetalleAbierto.set(true);
    this.cargandoDetalle.set(true);
    this.errorDetalle.set(null);
    this.guiaDetalle.set(null);

    this.guiasService.obtenerGuia(guia.id).subscribe({
      next: (det) => {
        this.guiaDetalle.set(det);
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
    this.guiaDetalle.set(null);
  }

  // Crear / Editar
  abrirModalNuevo(): void {
    this.modoEdicion.set(false);
    this.guiaEditandoId.set(null);
    this.formRtn.set('');
    this.formCodigoLicencia.set('');
    this.formAcreditacion.set('');
    this.formAniosTrayectoria.set('0');
    this.formTarifaHoraria.set('0');
    this.formContrasena.set('');
    this.mostrarContrasena.set(false);
    this.formEspecialidades.set([]);
    this.nuevaEspecialidad.set('');
    this.formIdiomas.set(['español']);
    this.nuevoIdioma.set('');
    this.formMunicipiosIds.set([]);
    this.filtroEstadoModal.set(null);
    this.errorForm.set(null);
    this.modalFormAbierto.set(true);
  }

  abrirModalEditar(guia: GuiaResumen): void {
    this.modoEdicion.set(true);
    this.guiaEditandoId.set(guia.id);
    this.formRtn.set(guia.rtn);
    this.formCodigoLicencia.set(guia.codigoLicencia);
    this.formAcreditacion.set(guia.acreditacion);
    this.formAniosTrayectoria.set(String(guia.aniosTrayectoria));
    this.formTarifaHoraria.set(String(guia.tarifaHoraria));
    this.formContrasena.set('');
    this.mostrarContrasena.set(false);
    this.formEspecialidades.set([...guia.especialidades]);
    this.nuevaEspecialidad.set('');
    this.formIdiomas.set([...guia.idiomas]);
    this.nuevoIdioma.set('');
    this.formMunicipiosIds.set(guia.municipios.map((m) => m.id));
    this.filtroEstadoModal.set(null);
    this.errorForm.set(null);
    this.modalFormAbierto.set(true);
  }

  cerrarModalForm(): void {
    this.modalFormAbierto.set(false);
    this.errorForm.set(null);
  }

  agregarEspecialidad(valorRaw?: string): void {
    const val = (valorRaw ?? this.nuevaEspecialidad()).trim().toLowerCase();
    if (!val) return;
    if (!this.formEspecialidades().includes(val)) {
      this.formEspecialidades.update((list) => [...list, val]);
    }
    this.nuevaEspecialidad.set('');
  }

  quitarEspecialidad(esp: string): void {
    this.formEspecialidades.update((list) => list.filter((e) => e !== esp));
  }

  agregarIdioma(valorRaw?: string): void {
    const val = (valorRaw ?? this.nuevoIdioma()).trim().toLowerCase();
    if (!val) return;
    if (!this.formIdiomas().includes(val)) {
      this.formIdiomas.update((list) => [...list, val]);
    }
    this.nuevoIdioma.set('');
  }

  quitarIdioma(idioma: string): void {
    this.formIdiomas.update((list) => list.filter((i) => i !== idioma));
  }

  municipioSeleccionado(idMunicipio: number): boolean {
    return this.formMunicipiosIds().includes(idMunicipio);
  }

  alternarMunicipio(idMunicipio: number): void {
    this.formMunicipiosIds.update((actual) =>
      actual.includes(idMunicipio)
        ? actual.filter((id) => id !== idMunicipio)
        : [...actual, idMunicipio],
    );
  }

  guardarGuia(): void {
    const acreditacion = this.formAcreditacion().trim();
    const anios = Number(this.formAniosTrayectoria());
    const tarifa = Number(this.formTarifaHoraria());

    if (!acreditacion) {
      this.errorForm.set('La acreditación oficial es obligatoria.');
      return;
    }
    if (!Number.isInteger(anios) || anios < 0) {
      this.errorForm.set('RR-56: Los años de trayectoria deben ser un entero mayor o igual a 0.');
      return;
    }
    if (Number.isNaN(tarifa) || tarifa < 0) {
      this.errorForm.set('RR-56: La tarifa horaria debe ser mayor o igual a 0.');
      return;
    }

    if (!this.modoEdicion()) {
      const rtn = this.formRtn().trim();
      const licencia = this.formCodigoLicencia().trim();
      const contrasena = this.formContrasena();
      if (!rtn || !licencia) {
        this.errorForm.set('El RTN y el código de licencia son obligatorios.');
        return;
      }
      if (!contrasena) {
        this.errorForm.set('La contraseña de acceso es obligatoria.');
        return;
      }

      this.guardandoForm.set(true);
      this.errorForm.set(null);
      this.guiasService
        .crearGuia({
          rtn,
          codigoLicencia: licencia,
          acreditacion,
          aniosTrayectoria: anios,
          tarifaHoraria: tarifa,
          contrasena,
          especialidades: this.formEspecialidades(),
          idiomas: this.formIdiomas(),
          municipiosIds: this.formMunicipiosIds(),
        })
        .subscribe({
          next: () => {
            this.guardandoForm.set(false);
            this.cerrarModalForm();
            this.mostrarToast('Guía turístico registrado correctamente.');
            this.cargarCatalogos();
            this.cargarGuias();
          },
          error: (err) => {
            this.errorForm.set(extraerMensajeErrorHttp(err));
            this.guardandoForm.set(false);
          },
        });
      return;
    }

    const id = this.guiaEditandoId();
    if (!id) return;
    const payload: ActualizarGuiaPayload = {
      acreditacion,
      aniosTrayectoria: anios,
      tarifaHoraria: tarifa,
      especialidades: this.formEspecialidades(),
      idiomas: this.formIdiomas(),
      municipiosIds: this.formMunicipiosIds(),
    };
    if (this.formContrasena().length > 0) {
      payload.contrasena = this.formContrasena();
    }

    this.guardandoForm.set(true);
    this.errorForm.set(null);
    this.guiasService.actualizarGuia(id, payload).subscribe({
      next: () => {
        this.guardandoForm.set(false);
        this.cerrarModalForm();
        this.mostrarToast('Datos del guía actualizados.');
        this.cargarCatalogos();
        this.cargarGuias();
      },
      error: (err) => {
        this.errorForm.set(extraerMensajeErrorHttp(err));
        this.guardandoForm.set(false);
      },
    });
  }

  // Rutas asignadas (sirve)
  abrirModalRutas(guia: GuiaResumen): void {
    this.modalRutasAbierto.set(true);
    this.guiaRutasActual.set(null);
    this.rutasSeleccionadas.set([]);
    this.busquedaRutaModal.set('');
    this.errorRutas.set(null);

    this.guiasService.obtenerGuia(guia.id).subscribe({
      next: (det) => {
        this.guiaRutasActual.set(det);
        const fijasEnZona = new Set(
          this.rutasFijasCatalogo()
            .filter((r) => det.municipios.some((m) => m.id === r.idMunicipio))
            .map((r) => r.id),
        );
        this.rutasSeleccionadas.set(
          det.rutasAsignadas.filter((r) => fijasEnZona.has(r.id)).map((r) => r.id),
        );
      },
      error: (err) => {
        this.errorRutas.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  cerrarModalRutas(): void {
    this.modalRutasAbierto.set(false);
    this.guiaRutasActual.set(null);
    this.errorRutas.set(null);
  }

  rutaSeleccionada(idRuta: number): boolean {
    return this.rutasSeleccionadas().includes(idRuta);
  }

  rutaEnZonaGuia(idMunicipioRuta: number): boolean {
    const det = this.guiaRutasActual();
    if (!det) return false;
    return det.municipios.some((m) => m.id === idMunicipioRuta);
  }

  alternarRuta(idRuta: number): void {
    this.rutasSeleccionadas.update((actual) =>
      actual.includes(idRuta) ? actual.filter((id) => id !== idRuta) : [...actual, idRuta],
    );
  }

  guardarRutas(): void {
    const det = this.guiaRutasActual();
    if (!det) return;
    this.guardandoRutas.set(true);
    this.errorRutas.set(null);

    this.guiasService.sincronizarRutasGuia(det.id, this.rutasSeleccionadas()).subscribe({
      next: () => {
        this.guardandoRutas.set(false);
        this.cerrarModalRutas();
        this.mostrarToast('Rutas asignadas al guía actualizadas.');
        this.cargarGuias();
      },
      error: (err) => {
        this.errorRutas.set(extraerMensajeErrorHttp(err));
        this.guardandoRutas.set(false);
      },
    });
  }

  // Eliminar
  abrirModalEliminar(guia: GuiaResumen): void {
    this.guiaAEliminar.set(guia);
    this.errorEliminar.set(null);
    this.modalEliminarAbierto.set(true);
  }

  cerrarModalEliminar(): void {
    this.modalEliminarAbierto.set(false);
    this.guiaAEliminar.set(null);
    this.errorEliminar.set(null);
  }

  confirmarEliminar(): void {
    const guia = this.guiaAEliminar();
    if (!guia) return;
    this.eliminando.set(true);
    this.errorEliminar.set(null);

    this.guiasService.eliminarGuia(guia.id).subscribe({
      next: () => {
        this.eliminando.set(false);
        this.cerrarModalEliminar();
        this.mostrarToast(`Guía ${guia.rtn} eliminado correctamente.`);
        this.cargarGuias();
      },
      error: (err) => {
        this.errorEliminar.set(extraerMensajeErrorHttp(err));
        this.eliminando.set(false);
      },
    });
  }

  private parsearNumeroOpcional(raw: string): number | null {
    const limpio = raw.trim();
    if (!limpio) return null;
    const n = Number(limpio);
    return Number.isNaN(n) ? null : n;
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
