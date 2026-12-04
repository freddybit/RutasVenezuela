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
import { ActivatedRoute, RouterLink } from '@angular/router';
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
import { ExperienciaAccionesCellComponent } from './components/experiencia-acciones-cell.component';
import {
  ActualizarExperienciaPayload,
  ComercioCatalogoExperiencia,
  EstadoVigencia,
  ExperienciaDetalle,
  ExperienciaResumen,
  GuiaCatalogoExperiencia,
  HitoCatalogoExperiencia,
  RutaCatalogoExperiencia,
} from './models/experiencia.model';
import { ExperienciasService } from './services/experiencias.service';

export type TabVigenciaExperiencia = 'vigentes' | 'todas' | 'programada' | 'vencida';
export type ModoVistaExperiencias = 'promociones' | 'gestion';

@Component({
  selector: 'app-experiencias-page',
  standalone: true,
  imports: [FormsModule, RouterLink, DataTableComponent],
  templateUrl: './experiencias.page.html',
})
export class ExperienciasPageComponent implements OnInit {
  private readonly experienciasService = inject(ExperienciasService);
  private readonly catalogoTerritorial = inject(CatalogoTerritorialService);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;

  readonly modoVista = signal<ModoVistaExperiencias>('gestion');
  readonly sesion = this.authService.sesion;
  readonly rolActual = this.authService.rolActual;
  readonly esAdmin = computed(() => this.rolActual() === 'administrador');
  readonly esEntePublico = computed(() => this.rolActual() === 'ente_publico');
  readonly esComercio = computed(() => this.rolActual() === 'comercio');
  readonly esGuia = computed(() => this.rolActual() === 'guia');
  readonly esVisitante = computed(() => this.rolActual() === 'visitante');
  readonly puedeCrear = computed(() => {
    const rol = this.rolActual();
    return rol === 'administrador' || rol === 'comercio' || rol === 'guia';
  });
  readonly puedeIrAValidarCredencial = computed(() => {
    const rol = this.rolActual();
    return rol === 'guia' || rol === 'comercio' || rol === 'administrador';
  });

  readonly migaPagina = computed(() => {
    if (this.modoVista() === 'promociones') {
      return 'Promociones vigentes';
    }
    if (this.esAdmin()) {
      return 'Gestión de experiencias';
    }
    if (this.esEntePublico()) {
      return 'En mi competencia';
    }
    return 'Mis experiencias';
  });

  readonly tituloPagina = computed(() => {
    if (this.modoVista() === 'promociones') {
      return 'Promociones vigentes';
    }
    if (this.esAdmin()) {
      return 'Gestión de experiencias';
    }
    if (this.esEntePublico()) {
      return 'Experiencias en mi competencia';
    }
    return 'Mis experiencias';
  });

  readonly subtituloPagina = computed(() => {
    if (this.modoVista() === 'promociones') {
      return 'Exploración global de paquetes promocionales vigentes, programados o históricos aplicables a rutas, hitos o códigos de descuento (REQ-29).';
    }
    if (this.esAdmin()) {
      return 'Administración integral de paquetes turísticos promocionales, precios, cupos, vigencia y trazabilidad de hitos (REQ-13 a REQ-15).';
    }
    if (this.esEntePublico()) {
      return 'Auditoría de experiencias promocionales vinculadas a rutas o hitos dentro de los municipios bajo tu competencia territorial.';
    }
    return 'Paquetes turísticos promocionales bajo tu titularidad comercial o conducción como guía que puedes editar, finalizar o eliminar.';
  });

  readonly mostrarBotonCrear = computed(
    () => this.modoVista() === 'gestion' && this.puedeCrear(),
  );
  readonly mostrarTabsVigencia = computed(() => true);
  readonly mostrarBannerCompetencia = computed(
    () => this.modoVista() === 'gestion' && this.esEntePublico(),
  );
  readonly ocultarFiltroComercio = computed(
    () => this.modoVista() === 'gestion' && this.esComercio(),
  );
  readonly ocultarFiltroGuia = computed(
    () => this.modoVista() === 'gestion' && this.esGuia(),
  );

  readonly toastExito = signal<string | null>(null);

  // Tabla principal (paginada y ordenable en servidor)
  readonly experiencias = signal<ExperienciaResumen[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limit = signal(10);
  readonly sortBy = signal('fechaActivacion');
  readonly order = signal<OrdenDireccion>('DESC');
  readonly busqueda = signal('');
  readonly cargando = signal(false);
  readonly errorTabla = signal<string | null>(null);

  // Catálogos y filtros avanzados
  readonly rutasCatalogo = signal<RutaCatalogoExperiencia[]>([]);
  readonly guiasCatalogo = signal<GuiaCatalogoExperiencia[]>([]);
  readonly comerciosCatalogo = signal<ComercioCatalogoExperiencia[]>([]);
  readonly hitosCatalogo = signal<HitoCatalogoExperiencia[]>([]);
  readonly estadosCatalogo = signal<EstadoResumen[]>([]);
  readonly municipiosFiltro = signal<MunicipioResumen[]>([]);

  readonly tabVigencia = signal<TabVigenciaExperiencia>('todas');
  readonly filtroRutaId = signal<number | null>(null);
  readonly filtroHitoId = signal<number | null>(null);
  readonly filtroComercioId = signal<number | null>(null);
  readonly filtroGuiaId = signal<number | null>(null);
  readonly filtroEstadoId = signal<number | null>(null);
  readonly filtroMunicipioId = signal<number | null>(null);
  readonly filtroCodigoPromocional = signal('');
  readonly filtroConDescuento = signal(false);
  readonly filtroPrecioMin = signal('');
  readonly filtroPrecioMax = signal('');
  readonly filtroCupoMin = signal('');

  readonly tieneFiltrosActivos = computed(() => {
    const tabBase: TabVigenciaExperiencia =
      this.modoVista() === 'promociones' ? 'vigentes' : 'todas';
    return (
      this.tabVigencia() !== tabBase ||
      this.filtroRutaId() !== null ||
      this.filtroHitoId() !== null ||
      this.filtroComercioId() !== null ||
      this.filtroGuiaId() !== null ||
      this.filtroEstadoId() !== null ||
      this.filtroMunicipioId() !== null ||
      this.filtroCodigoPromocional().trim() !== '' ||
      this.filtroConDescuento() ||
      this.filtroPrecioMin().trim() !== '' ||
      this.filtroPrecioMax().trim() !== '' ||
      this.filtroCupoMin().trim() !== ''
    );
  });

  readonly columnas: readonly ColumnaTabla<ExperienciaResumen>[] = [
    {
      id: 'titulo',
      accessorKey: 'titulo',
      header: 'Experiencia',
      enableSorting: true,
    },
    {
      id: 'ruta',
      header: 'Ruta',
      enableSorting: false,
      accessorFn: (row) => row.nombreRecorrido,
    },
    {
      id: 'precioTotal',
      header: 'Precio',
      enableSorting: true,
      accessorFn: (row) => `Bs. ${row.precioTotal.toFixed(2)}`,
    },
    {
      id: 'fechaVencimiento',
      header: 'Vigencia',
      enableSorting: true,
      accessorFn: (row) => this.etiquetaVigencia(row.estadoVigencia),
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(ExperienciaAccionesCellComponent, {
          inputs: {
            experiencia: row.original,
            puedeGestionar:
              this.modoVista() === 'gestion' && this.puedeGestionarExperiencia(row.original),
          },
          outputs: {
            verDetalle: (exp) => this.abrirDetalle(exp),
            editar: (exp) => this.abrirModalEditar(exp),
            finalizar: (exp) => this.abrirModalFinalizar(exp),
            eliminar: (exp) => this.abrirModalEliminar(exp),
          },
        }),
    },
  ];

  // Modal Detalle
  readonly modalDetalleAbierto = signal(false);
  readonly cargandoDetalle = signal(false);
  readonly errorDetalle = signal<string | null>(null);
  readonly experienciaDetalle = signal<ExperienciaDetalle | null>(null);
  readonly codigoCopiado = signal(false);

  // Modal Crear / Editar
  readonly modalFormAbierto = signal(false);
  readonly modoEdicion = signal(false);
  readonly experienciaEditandoId = signal<number | null>(null);
  readonly experienciaEditando = signal<ExperienciaDetalle | null>(null);
  readonly cargandoDetalleForm = signal(false);
  readonly guardandoForm = signal(false);
  readonly errorForm = signal<string | null>(null);

  readonly formTitulo = signal('');
  readonly formDescripcion = signal('');
  readonly formFechaActivacion = signal('');
  readonly formFechaVencimiento = signal('');
  readonly formPrecioTotal = signal('0');
  readonly formPorcentajeDescuento = signal('0');
  readonly formCupoMaximo = signal('10');
  readonly formCodigoPromocional = signal('');
  readonly formRutaId = signal<number | null>(null);
  readonly formGuiaId = signal<number | null>(null);
  readonly formComercioId = signal<number | null>(null);
  readonly formHitosIds = signal<number[]>([]);

  readonly rutasDisponiblesFormulario = computed(() => {
    const rutas = this.rutasCatalogo();
    const rol = this.rolActual();
    const usuarioId = this.sesion()?.id ?? 0;

    if (rol === 'guia') {
      return rutas.filter((r) => r.guiasIds.includes(usuarioId));
    }
    return rutas;
  });

  readonly rutaSeleccionadaFormulario = computed(() => {
    const idRuta = this.formRutaId();
    if (!idRuta) {
      return null;
    }
    return this.rutasCatalogo().find((r) => r.id === idRuta) ?? null;
  });

  readonly guiasDisponiblesFormulario = computed(() => {
    const ruta = this.rutaSeleccionadaFormulario();
    const todos = this.guiasCatalogo();
    if (!ruta) {
      return [];
    }
    const permitidos = new Set(ruta.guiasIds);
    return todos.filter((g) => permitidos.has(g.id));
  });

  readonly hitosDisponiblesFormulario = computed(() => {
    const ruta = this.rutaSeleccionadaFormulario();
    if (!ruta) {
      return [];
    }
    return ruta.hitos;
  });

  // Modal Finalizar vigencia
  readonly modalFinalizarAbierto = signal(false);
  readonly experienciaAFinalizar = signal<ExperienciaResumen | null>(null);
  readonly finalizando = signal(false);
  readonly errorFinalizar = signal<string | null>(null);

  // Modal Eliminar
  readonly modalEliminarAbierto = signal(false);
  readonly experienciaAEliminar = signal<ExperienciaResumen | null>(null);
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
    const modo =
      (this.route.snapshot.data['modoVista'] as ModoVistaExperiencias | undefined) ?? 'gestion';
    this.modoVista.set(modo);
    this.aplicarEstadoInicialModo(modo);
    this.cargarCatalogos();
    this.cargarExperiencias();
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.modalEliminarAbierto() && !this.eliminando()) {
      this.cerrarModalEliminar();
    } else if (this.modalFinalizarAbierto() && !this.finalizando()) {
      this.cerrarModalFinalizar();
    } else if (this.modalFormAbierto() && !this.guardandoForm()) {
      this.cerrarModalForm();
    } else if (this.modalDetalleAbierto()) {
      this.cerrarDetalle();
    }
  }

  cargarCatalogos(): void {
    this.experienciasService.obtenerCatalogos().subscribe({
      next: (cat) => {
        this.rutasCatalogo.set(cat.rutas);
        this.guiasCatalogo.set(cat.guias);
        this.comerciosCatalogo.set(cat.comercios);
        this.hitosCatalogo.set(cat.hitos);
      },
    });
    this.catalogoTerritorial.listarEstados({ limit: 100 }).subscribe({
      next: (res) => this.estadosCatalogo.set(res.data),
    });
  }

  cargarExperiencias(): void {
    this.cargando.set(true);
    this.errorTabla.set(null);

    const filtrosBase = {
      page: this.page(),
      limit: this.limit(),
      sortBy: this.sortBy(),
      order: this.order(),
      q: this.busqueda() || undefined,
      idRuta: this.filtroRutaId(),
      idHito: this.filtroHitoId(),
      idComercio: this.filtroComercioId(),
      idGuia: this.filtroGuiaId(),
      idEstado: this.filtroEstadoId(),
      idMunicipio: this.filtroMunicipioId(),
      codigoPromocional: this.filtroCodigoPromocional().trim() || undefined,
      soloMias: this.modoVista() === 'gestion' && (this.esComercio() || this.esGuia()),
      competencia: this.modoVista() === 'gestion' && this.esEntePublico() ? ('mia' as const) : undefined,
      conDescuento: this.filtroConDescuento() ? ('true' as const) : ('' as const),
      precioMin: this.parsearNumeroOpcional(this.filtroPrecioMin()),
      precioMax: this.parsearNumeroOpcional(this.filtroPrecioMax()),
      cupoMin: this.parsearNumeroOpcional(this.filtroCupoMin()),
    };

    const tab = this.tabVigencia();
    const peticion$ =
      tab === 'vigentes'
        ? this.experienciasService.listarVigentes(filtrosBase)
        : this.experienciasService.listarExperiencias({
            ...filtrosBase,
            vigencia: tab === 'todas' ? undefined : tab,
          });

    peticion$.subscribe({
      next: (res) => {
        this.experiencias.set(res.data);
        this.total.set(res.meta.total);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        this.errorTabla.set(
          extraerMensajeErrorHttp(err, 'No se pudo cargar el catálogo de experiencias.'),
        );
        this.cargando.set(false);
      },
    });
  }

  cambiarTabVigencia(tab: TabVigenciaExperiencia): void {
    if (this.tabVigencia() === tab) {
      return;
    }
    this.tabVigencia.set(tab);
    this.page.set(1);
    if (tab === 'vigentes') {
      this.sortBy.set('fechaVencimiento');
      this.order.set('ASC');
    } else {
      this.sortBy.set('fechaActivacion');
      this.order.set('DESC');
    }
    this.cargarExperiencias();
  }

  alCambiarPaginacion(ev: CambioPaginacionEvento): void {
    this.page.set(ev.page);
    this.limit.set(ev.limit);
    this.cargarExperiencias();
  }

  alCambiarOrden(ev: CambioOrdenEvento): void {
    this.sortBy.set(ev.sortBy);
    this.order.set(ev.order);
    this.page.set(1);
    this.cargarExperiencias();
  }

  alBuscar(texto: string): void {
    this.busqueda.set(texto);
    this.page.set(1);
    this.cargarExperiencias();
  }

  alCambiarFiltroEstado(valor: string): void {
    const idEst = valor ? Number(valor) : null;
    this.filtroEstadoId.set(idEst);
    this.filtroMunicipioId.set(null);
    this.municipiosFiltro.set([]);
    if (idEst) {
      this.catalogoTerritorial.listarMunicipiosPorEstado(idEst, { limit: 100 }).subscribe({
        next: (res) => this.municipiosFiltro.set(res.data),
      });
    }
    this.page.set(1);
    this.cargarExperiencias();
  }

  alCambiarFiltroSimple(): void {
    this.page.set(1);
    this.cargarExperiencias();
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.filtroRutaId.set(null);
    this.filtroHitoId.set(null);
    this.filtroComercioId.set(null);
    this.filtroGuiaId.set(null);
    this.filtroEstadoId.set(null);
    this.filtroMunicipioId.set(null);
    this.municipiosFiltro.set([]);
    this.filtroCodigoPromocional.set('');
    this.filtroConDescuento.set(false);
    this.filtroPrecioMin.set('');
    this.filtroPrecioMax.set('');
    this.filtroCupoMin.set('');
    this.aplicarEstadoInicialModo(this.modoVista());
    this.page.set(1);
    this.cargarExperiencias();
  }

  private aplicarEstadoInicialModo(modo: ModoVistaExperiencias): void {
    if (modo === 'promociones') {
      this.tabVigencia.set('vigentes');
      this.sortBy.set('fechaVencimiento');
      this.order.set('ASC');
    } else {
      this.tabVigencia.set('todas');
      this.sortBy.set('fechaActivacion');
      this.order.set('DESC');
    }
  }

  puedeGestionarExperiencia(exp: ExperienciaResumen): boolean {
    const rol = this.rolActual();
    const idUsuario = this.sesion()?.id;
    if (rol === 'administrador') {
      return true;
    }
    if (rol === 'comercio' && idUsuario !== undefined) {
      return exp.idComercio === idUsuario;
    }
    if (rol === 'guia' && idUsuario !== undefined) {
      return exp.idGuia === idUsuario;
    }
    return false;
  }

  // =========================================================================
  // DETALLE
  // =========================================================================

  abrirDetalle(exp: ExperienciaResumen): void {
    this.modalDetalleAbierto.set(true);
    this.cargandoDetalle.set(true);
    this.errorDetalle.set(null);
    this.experienciaDetalle.set(null);
    this.codigoCopiado.set(false);

    this.experienciasService.obtenerDetalle(exp.id).subscribe({
      next: (det) => {
        this.experienciaDetalle.set(det);
        this.cargandoDetalle.set(false);
      },
      error: (err: unknown) => {
        this.errorDetalle.set(
          extraerMensajeErrorHttp(err, 'No se pudo cargar el detalle de la experiencia.'),
        );
        this.cargandoDetalle.set(false);
      },
    });
  }

  cerrarDetalle(): void {
    this.modalDetalleAbierto.set(false);
  }

  copiarCodigo(codigo: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(codigo);
    }
    this.codigoCopiado.set(true);
  }

  // =========================================================================
  // CREAR / EDITAR
  // =========================================================================

  abrirModalNuevo(): void {
    this.modoEdicion.set(false);
    this.experienciaEditandoId.set(null);
    this.experienciaEditando.set(null);
    this.errorForm.set(null);
    this.cargandoDetalleForm.set(false);

    const hoy = new Date().toISOString().slice(0, 10);
    this.formTitulo.set('');
    this.formDescripcion.set('');
    this.formFechaActivacion.set(hoy);
    this.formFechaVencimiento.set('');
    this.formPrecioTotal.set('0');
    this.formPorcentajeDescuento.set('0');
    this.formCupoMaximo.set('10');
    this.formCodigoPromocional.set('');
    this.formRutaId.set(null);
    this.formHitosIds.set([]);

    const sesion = this.sesion();
    this.formGuiaId.set(this.esGuia() && sesion ? sesion.id : null);
    this.formComercioId.set(this.esComercio() && sesion ? sesion.id : null);

    this.modalFormAbierto.set(true);
  }

  abrirModalEditar(exp: ExperienciaResumen): void {
    this.modoEdicion.set(true);
    this.experienciaEditandoId.set(exp.id);
    this.experienciaEditando.set(null);
    this.errorForm.set(null);
    this.cargandoDetalleForm.set(true);
    this.modalFormAbierto.set(true);

    this.experienciasService.obtenerDetalle(exp.id).subscribe({
      next: (det) => {
        this.experienciaEditando.set(det);
        this.formTitulo.set(det.titulo);
        this.formDescripcion.set(det.descripcion ?? '');
        this.formFechaActivacion.set(det.fechaActivacion.slice(0, 10));
        this.formFechaVencimiento.set(det.fechaVencimiento.slice(0, 10));
        this.formPrecioTotal.set(String(det.precioTotal));
        this.formPorcentajeDescuento.set(String(det.porcentajeDescuento));
        this.formCupoMaximo.set(String(det.cupoMaximoPorGrupo));
        this.formCodigoPromocional.set(det.codigoPromocional ?? '');
        this.formRutaId.set(det.idRutaTuristica);
        this.formGuiaId.set(det.idGuia);
        this.formComercioId.set(det.idComercio);
        this.formHitosIds.set(det.hitos.map((h) => h.id));
        this.cargandoDetalleForm.set(false);
      },
      error: (err: unknown) => {
        this.errorForm.set(
          extraerMensajeErrorHttp(err, 'No se pudo cargar la experiencia para edición.'),
        );
        this.cargandoDetalleForm.set(false);
      },
    });
  }

  cerrarModalForm(): void {
    if (this.guardandoForm()) {
      return;
    }
    this.modalFormAbierto.set(false);
  }

  alCambiarRutaFormulario(valor: string): void {
    const idRuta = valor ? Number(valor) : null;
    this.formRutaId.set(idRuta);
    this.formHitosIds.set([]);
    if (!this.esGuia()) {
      const ruta = this.rutasCatalogo().find((r) => r.id === idRuta);
      const guiaActual = this.formGuiaId();
      if (!ruta || (guiaActual !== null && !ruta.guiasIds.includes(guiaActual))) {
        this.formGuiaId.set(null);
      }
    }
  }

  alternarHitoFormulario(idHito: number): void {
    this.formHitosIds.update((lista) =>
      lista.includes(idHito) ? lista.filter((id) => id !== idHito) : [...lista, idHito],
    );
  }

  guardarExperiencia(): void {
    this.errorForm.set(null);
    const titulo = this.formTitulo().trim();
    const fechaActivacion = this.formFechaActivacion().trim();
    const fechaVencimiento = this.formFechaVencimiento().trim();
    const precioTotal = Number(this.formPrecioTotal());
    const porcentajeDescuento = Number(this.formPorcentajeDescuento());
    const cupoMaximoPorGrupo = Number(this.formCupoMaximo());
    const idRutaTuristica = this.formRutaId();
    const idGuia = this.formGuiaId();
    const idComercio = this.formComercioId();
    const hitosIds = this.formHitosIds();

    if (!titulo || !fechaActivacion || !fechaVencimiento) {
      this.errorForm.set('Título, fecha de activación y fecha de vencimiento son obligatorios.');
      return;
    }
    if (fechaVencimiento <= fechaActivacion) {
      this.errorForm.set(
        'RR-29: La fecha de vencimiento debe ser posterior a la fecha de activación.',
      );
      return;
    }
    if (Number.isNaN(precioTotal) || precioTotal < 0) {
      this.errorForm.set('El precio total no puede ser negativo.');
      return;
    }
    if (Number.isNaN(porcentajeDescuento) || porcentajeDescuento < 0 || porcentajeDescuento > 100) {
      this.errorForm.set('RR-29: El porcentaje de descuento debe estar entre 0 y 100%.');
      return;
    }
    if (!Number.isInteger(cupoMaximoPorGrupo) || cupoMaximoPorGrupo < 1) {
      this.errorForm.set('RR-29: El cupo máximo por grupo debe ser al menos 1 persona.');
      return;
    }
    if (!idRutaTuristica || !idGuia || !idComercio) {
      this.errorForm.set('Debes seleccionar la ruta turística, el guía encargado y el comercio aliado.');
      return;
    }
    if (hitosIds.length === 0) {
      this.errorForm.set('RR-28: Toda experiencia debe incluir al menos un hito de la ruta.');
      return;
    }

    this.guardandoForm.set(true);

    if (this.modoEdicion() && this.experienciaEditandoId() !== null) {
      const payload: ActualizarExperienciaPayload = {
        titulo,
        fechaActivacion,
        fechaVencimiento,
        descripcion: this.formDescripcion().trim() || null,
        precioTotal,
        cupoMaximoPorGrupo,
        porcentajeDescuento,
        codigoPromocional: this.formCodigoPromocional().trim().toUpperCase() || null,
        idRutaTuristica,
        hitosIds,
      };
      if (!this.esGuia()) {
        payload.idGuia = idGuia;
      }
      if (!this.esComercio()) {
        payload.idComercio = idComercio;
      }

      this.experienciasService.actualizarExperiencia(this.experienciaEditandoId()!, payload).subscribe({
        next: () => {
          this.guardandoForm.set(false);
          this.modalFormAbierto.set(false);
          this.mostrarToast('Experiencia promocional actualizada correctamente.');
          this.cargarExperiencias();
        },
        error: (err: unknown) => {
          this.guardandoForm.set(false);
          this.errorForm.set(
            extraerMensajeErrorHttp(err, 'No se pudo actualizar la experiencia promocional.'),
          );
        },
      });
      return;
    }

    this.experienciasService
      .crearExperiencia({
        titulo,
        fechaActivacion,
        fechaVencimiento,
        descripcion: this.formDescripcion().trim() || null,
        precioTotal,
        cupoMaximoPorGrupo,
        porcentajeDescuento,
        codigoPromocional: this.formCodigoPromocional().trim().toUpperCase() || null,
        idRutaTuristica,
        idGuia: this.esGuia() ? undefined : idGuia,
        idComercio: this.esComercio() ? undefined : idComercio,
        hitosIds,
      })
      .subscribe({
        next: () => {
          this.guardandoForm.set(false);
          this.modalFormAbierto.set(false);
          this.mostrarToast('Experiencia promocional registrada correctamente.');
          this.page.set(1);
          this.cargarExperiencias();
        },
        error: (err: unknown) => {
          this.guardandoForm.set(false);
          this.errorForm.set(
            extraerMensajeErrorHttp(err, 'No se pudo registrar la experiencia promocional.'),
          );
        },
      });
  }

  // =========================================================================
  // FINALIZAR VIGENCIA Y ELIMINAR
  // =========================================================================

  abrirModalFinalizar(exp: ExperienciaResumen): void {
    this.experienciaAFinalizar.set(exp);
    this.errorFinalizar.set(null);
    this.modalFinalizarAbierto.set(true);
  }

  cerrarModalFinalizar(): void {
    if (this.finalizando()) {
      return;
    }
    this.modalFinalizarAbierto.set(false);
  }

  confirmarFinalizar(): void {
    const exp = this.experienciaAFinalizar();
    if (!exp) {
      return;
    }
    this.finalizando.set(true);
    this.errorFinalizar.set(null);

    this.experienciasService.finalizarExperiencia(exp.id).subscribe({
      next: () => {
        this.finalizando.set(false);
        this.modalFinalizarAbierto.set(false);
        this.mostrarToast(`Vigencia finalizada para "${exp.titulo}".`);
        this.cargarExperiencias();
      },
      error: (err: unknown) => {
        this.finalizando.set(false);
        this.errorFinalizar.set(
          extraerMensajeErrorHttp(err, 'No se pudo finalizar la vigencia de la experiencia.'),
        );
      },
    });
  }

  abrirModalEliminar(exp: ExperienciaResumen): void {
    this.experienciaAEliminar.set(exp);
    this.errorEliminar.set(null);
    this.modalEliminarAbierto.set(true);
  }

  cerrarModalEliminar(): void {
    if (this.eliminando()) {
      return;
    }
    this.modalEliminarAbierto.set(false);
  }

  confirmarEliminar(): void {
    const exp = this.experienciaAEliminar();
    if (!exp) {
      return;
    }
    this.eliminando.set(true);
    this.errorEliminar.set(null);

    this.experienciasService.eliminarExperiencia(exp.id).subscribe({
      next: () => {
        this.eliminando.set(false);
        this.modalEliminarAbierto.set(false);
        this.mostrarToast(`Experiencia "${exp.titulo}" eliminada correctamente.`);
        this.cargarExperiencias();
      },
      error: (err: unknown) => {
        this.eliminando.set(false);
        this.errorEliminar.set(
          extraerMensajeErrorHttp(err, 'No se pudo eliminar la experiencia promocional.'),
        );
      },
    });
  }

  pasarDeEliminarAFinalizar(): void {
    const exp = this.experienciaAEliminar();
    this.modalEliminarAbierto.set(false);
    if (exp) {
      this.abrirModalFinalizar(exp);
    }
  }

  // =========================================================================
  // FORMATO Y UTILIDADES
  // =========================================================================

  etiquetaVigencia(estado: EstadoVigencia): string {
    switch (estado) {
      case 'vigente':
        return 'Vigente';
      case 'programada':
        return 'Programada';
      case 'vencida':
        return 'Vencida';
    }
  }

  claseBadgeVigencia(estado: EstadoVigencia): string {
    switch (estado) {
      case 'vigente':
        return 'bg-success-bg text-success';
      case 'programada':
        return 'bg-warning-bg text-warning';
      case 'vencida':
        return 'bg-bg text-text-muted border border-border';
    }
  }

  formatearFechaCorta(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
      return iso.slice(0, 10);
    }
    const dia = String(d.getUTCDate()).padStart(2, '0');
    const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
    const anio = d.getUTCFullYear();
    return `${dia}/${mes}/${anio}`;
  }

  private parsearNumeroOpcional(raw: string): number | null {
    const limpio = raw.trim();
    if (!limpio) {
      return null;
    }
    const n = Number(limpio);
    return Number.isNaN(n) ? null : n;
  }

  private mostrarToast(mensaje: string): void {
    this.toastExito.set(mensaje);
    if (this.temporizadorToast !== null) {
      clearTimeout(this.temporizadorToast);
    }
    this.temporizadorToast = setTimeout(() => this.toastExito.set(null), 5000);
  }
}
