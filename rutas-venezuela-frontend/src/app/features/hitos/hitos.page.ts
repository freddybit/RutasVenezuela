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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';
import { AuthService } from '../../core/services/auth.service';
import {
  CambioOrdenEvento,
  CambioPaginacionEvento,
  ColumnaTabla,
  DataTableComponent,
} from '../../shared/components/data-table/data-table.component';
import {
  FilterBarComponent,
  FiltroChipActivo,
} from '../../shared/components/filter-bar/filter-bar.component';
import { OrdenDireccion } from '../../shared/models/paginacion.model';
import {
  EstadoResumen,
  MunicipioResumen,
  ParroquiaResumen,
} from '../../shared/models/territorio.model';
import { CatalogoTerritorialService } from '../../shared/services/catalogo-territorial.service';
import { ToastService } from '../../shared/services/toast.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { obtenerImagenPatrimonio } from '../../shared/utils/patrimonio-imagen.util';
import { HitoAccionesCellComponent } from './components/hito-acciones-cell.component';
import { HitoEstadoBadgeComponent } from './components/hito-estado-badge.component';
import { HitoEstadoModalComponent } from './components/hito-estado-modal.component';
import { UbicacionAccionesCellComponent } from './components/ubicacion-acciones-cell.component';
import {
  capitalizarCategoria,
  CategoriaHitoConteo,
  ESTADOS_OPERATIVOS_HITO,
  EstadoOperativoHito,
  formatearCoordenada,
  formatearElevacion,
  formatearEstadoOperativo,
  HitoResumen,
  RespuestaCambioEstadoHito,
  UbicacionResumen,
} from './models/hito.model';
import { HitosService } from './services/hitos.service';
import { UbicacionesService } from './services/ubicaciones.service';

type PestanaHitos = 'hitos' | 'ubicaciones';
type VistaHitos = 'tabla' | 'galeria';

@Component({
  selector: 'app-hitos-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    DataTableComponent,
    FilterBarComponent,
    HitoEstadoModalComponent,
    HitoEstadoBadgeComponent,
  ],
  templateUrl: './hitos.page.html',
})
export class HitosPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly hitosService = inject(HitosService);
  private readonly ubicacionesService = inject(UbicacionesService);
  private readonly catalogoService = inject(CatalogoTerritorialService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;

  readonly rolActual = this.authService.rolActual;
  readonly esAdministrador = computed(() => this.rolActual() === 'administrador');
  readonly esEntePublico = computed(() => this.rolActual() === 'ente_publico');
  readonly vistaHitos = signal<VistaHitos>('tabla');
  readonly totalPaginasHitos = computed(() =>
    Math.max(1, Math.ceil(this.total() / Math.max(1, this.limit()))),
  );

  readonly estadosHito = ESTADOS_OPERATIVOS_HITO;
  readonly formatearEstado = formatearEstadoOperativo;
  readonly capitalizarCategoria = capitalizarCategoria;

  readonly pestanaActiva = signal<PestanaHitos>('hitos');
  readonly toastExito = signal<string | null>(null);

  // =========================================================================
  // PESTAÑA 1: CATÁLOGO DE HITOS
  // =========================================================================
  readonly hitos = signal<HitoResumen[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limit = signal(20);
  readonly sortBy = signal('nombre');
  readonly order = signal<OrdenDireccion>('ASC');
  readonly busqueda = signal('');
  readonly filtroEstadoId = signal<number | null>(null);
  readonly filtroMunicipioId = signal<number | null>(null);
  readonly filtroParroquiaId = signal<number | null>(null);
  readonly filtroCategoria = signal('');
  readonly filtroEstadoOperativo = signal<EstadoOperativoHito | ''>('');
  readonly filtroAcceso = signal<'' | 'true' | 'false'>('');
  readonly soloMiCompetencia = signal(true);
  readonly cargando = signal(false);
  readonly errorTabla = signal<string | null>(null);

  readonly estadosCatalogo = signal<EstadoResumen[]>([]);
  readonly municipiosFiltro = signal<MunicipioResumen[]>([]);
  readonly parroquiasFiltro = signal<ParroquiaResumen[]>([]);
  readonly categoriasCatalogo = signal<CategoriaHitoConteo[]>([]);

  readonly hitoParaEstado = signal<HitoResumen | null>(null);
  readonly hitoParaCerrar = signal<HitoResumen | null>(null);
  readonly cerrandoHito = signal(false);
  readonly errorCierreHito = signal<string | null>(null);

  readonly tieneFiltrosActivos = computed(
    () =>
      this.filtroEstadoId() !== null ||
      this.filtroMunicipioId() !== null ||
      this.filtroParroquiaId() !== null ||
      this.filtroCategoria() !== '' ||
      this.filtroEstadoOperativo() !== '' ||
      this.filtroAcceso() !== '' ||
      (this.esEntePublico() && !this.soloMiCompetencia()),
  );

  readonly chipsFiltrosHitos = computed<readonly FiltroChipActivo[]>(() => {
    const chips: FiltroChipActivo[] = [];
    if (this.filtroEstadoId() !== null) {
      const est = this.estadosCatalogo().find((e) => e.id === this.filtroEstadoId());
      chips.push({ id: 'estado', etiqueta: 'Estado', valor: est?.nombre ?? `#${this.filtroEstadoId()}` });
    }
    if (this.filtroMunicipioId() !== null) {
      const mun = this.municipiosFiltro().find((m) => m.id === this.filtroMunicipioId());
      chips.push({
        id: 'municipio',
        etiqueta: 'Municipio',
        valor: mun?.nombre ?? `#${this.filtroMunicipioId()}`,
      });
    }
    if (this.filtroParroquiaId() !== null) {
      const par = this.parroquiasFiltro().find((p) => p.id === this.filtroParroquiaId());
      chips.push({
        id: 'parroquia',
        etiqueta: 'Parroquia',
        valor: par?.nombre ?? `#${this.filtroParroquiaId()}`,
      });
    }
    if (this.filtroCategoria()) {
      chips.push({
        id: 'categoria',
        etiqueta: 'Categoría',
        valor: capitalizarCategoria(this.filtroCategoria()),
      });
    }
    if (this.filtroEstadoOperativo()) {
      chips.push({
        id: 'estadoOperativo',
        etiqueta: 'Estado operativo',
        valor: formatearEstadoOperativo(this.filtroEstadoOperativo() as EstadoOperativoHito),
      });
    }
    if (this.filtroAcceso() === 'true') {
      chips.push({ id: 'acceso', etiqueta: 'Acceso', valor: 'Libre acceso' });
    } else if (this.filtroAcceso() === 'false') {
      chips.push({ id: 'acceso', etiqueta: 'Acceso', valor: 'Con horario' });
    }
    if (this.esEntePublico() && !this.soloMiCompetencia()) {
      chips.push({ id: 'competencia', etiqueta: 'Alcance', valor: 'Todo el catálogo' });
    }
    return chips;
  });

  readonly migasSeccion = computed(() => {
    if (this.esAdministrador()) {
      return this.pestanaActiva() === 'ubicaciones'
        ? ['Territorio', 'Ubicaciones 3D']
        : ['Territorio', 'Catálogo de hitos'];
    }
    if (this.esEntePublico()) {
      return ['Patrimonio', 'Hitos de mi competencia'];
    }
    return ['Explorar', 'Hitos patrimoniales'];
  });

  readonly tituloPagina = computed(() => {
    if (this.esAdministrador()) return 'Catálogo de hitos patrimoniales';
    return 'Hitos patrimoniales';
  });

  readonly subtituloPagina = computed(() => {
    if (this.esAdministrador()) {
      return 'Monumentos, plazas, museos y sitios de interés con georreferenciación 3D y horarios oficiales.';
    }
    if (this.esEntePublico()) {
      return 'Consulta de hitos y gestión del estado operativo en los municipios bajo tu competencia.';
    }
    return 'Explora el catálogo patrimonial por estado, municipio, categoría y horario de atención.';
  });

  readonly columnasHitos: readonly ColumnaTabla<HitoResumen>[] = [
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
      id: 'parroquia',
      accessorFn: (row) => row.parroquia.nombre,
      header: 'Parroquia',
      enableSorting: true,
    },
    {
      id: 'municipio',
      accessorFn: (row) => row.municipio.nombre,
      header: 'Municipio',
      enableSorting: true,
    },
    {
      id: 'estado',
      accessorFn: (row) => row.estado.nombre,
      header: 'Estado',
      enableSorting: true,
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
            puedeEditar: this.esAdministrador(),
            puedeCambiarEstado:
              this.esAdministrador() || (this.esEntePublico() && row.original.enMiCompetencia),
            puedeCerrar: this.esAdministrador(),
          },
          outputs: {
            ver: (hito) => void this.router.navigate(['/hitos', hito.id]),
            cronogramas: (hito) => void this.router.navigate(['/hitos', hito.id, 'cronogramas']),
            editar: (hito) => void this.router.navigate(['/hitos', hito.id, 'editar']),
            cambiarEstado: (hito) => this.hitoParaEstado.set(hito),
            cerrar: (hito) => {
              this.errorCierreHito.set(null);
              this.hitoParaCerrar.set(hito);
            },
          },
        }),
    },
  ];

  // =========================================================================
  // PESTAÑA 2: UBICACIONES 3D (EXCLUSIVA ADMINISTRADOR, [REQ-03])
  // =========================================================================
  readonly ubicaciones = signal<UbicacionResumen[]>([]);
  readonly ubicacionesTotal = signal(0);
  readonly ubicacionesPage = signal(1);
  readonly ubicacionesLimit = signal(20);
  readonly ubicacionesSortBy = signal('id');
  readonly ubicacionesOrder = signal<OrdenDireccion>('ASC');
  readonly ubicacionesBusqueda = signal('');
  readonly ubicacionesSoloSinUso = signal(false);
  readonly ubicacionesCargando = signal(false);
  readonly ubicacionesError = signal<string | null>(null);

  readonly ubicacionEditando = signal<UbicacionResumen | null>(null);
  readonly formUbicLatitud = signal('');
  readonly formUbicLongitud = signal('');
  readonly formUbicElevacion = signal('');
  readonly formUbicAltura = signal('');
  readonly errorModalUbicacion = signal<string | null>(null);
  readonly guardandoUbicacion = signal(false);

  readonly ubicacionParaEliminar = signal<UbicacionResumen | null>(null);
  readonly eliminandoUbicacion = signal(false);
  readonly errorEliminacionUbicacion = signal<string | null>(null);

  readonly columnasUbicaciones: readonly ColumnaTabla<UbicacionResumen>[] = [
    {
      id: 'id',
      accessorFn: (row) => `#${row.id}`,
      header: 'ID',
      enableSorting: true,
    },
    {
      id: 'latitud',
      accessorFn: (row) => formatearCoordenada(row.latitud),
      header: 'Latitud',
      enableSorting: true,
    },
    {
      id: 'longitud',
      accessorFn: (row) => formatearCoordenada(row.longitud),
      header: 'Longitud',
      enableSorting: true,
    },
    {
      id: 'elevacion',
      accessorFn: (row) => `${row.elevacionSobreNivelMar.toFixed(2)} m`,
      header: 'Elevación s. n. m.',
      enableSorting: true,
    },
    {
      id: 'altura',
      accessorFn: (row) => `${row.alturaDentroEstructura.toFixed(2)} m`,
      header: 'Altura interna',
      enableSorting: true,
    },
    {
      id: 'usos',
      accessorFn: (row) => this.formatearUsosUbicacion(row),
      header: 'Usos',
      enableSorting: false,
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(UbicacionAccionesCellComponent, {
          inputs: { ubicacion: row.original },
          outputs: {
            recalibrar: (ubicacion) => this.abrirModalRecalibrar(ubicacion),
            eliminar: (ubicacion) => {
              if (ubicacion.usos.total > 0) return;
              this.errorEliminacionUbicacion.set(null);
              this.ubicacionParaEliminar.set(ubicacion);
            },
          },
        }),
    },
  ];

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorToast) clearTimeout(this.temporizadorToast);
    });
  }

  ngOnInit(): void {
    this.leerQueryParamsIniciales();
    this.cargarCatalogosFiltro();

    if (this.pestanaActiva() === 'ubicaciones' && this.esAdministrador()) {
      this.cargarUbicaciones();
    } else {
      this.cargarHitos();
    }
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.cerrandoHito() || this.guardandoUbicacion() || this.eliminandoUbicacion()) {
      return;
    }
    this.hitoParaCerrar.set(null);
    this.ubicacionEditando.set(null);
    this.ubicacionParaEliminar.set(null);
  }

  cambiarPestana(pestana: PestanaHitos): void {
    if (!this.esAdministrador() && pestana === 'ubicaciones') return;
    this.pestanaActiva.set(pestana);
    this.sincronizarUrl();

    if (pestana === 'ubicaciones') {
      if (this.ubicaciones().length === 0 && !this.ubicacionesCargando()) {
        this.cargarUbicaciones();
      }
    } else if (this.hitos().length === 0 && !this.cargando()) {
      this.cargarHitos();
    }
  }

  // =========================================================================
  // CATÁLOGO DE HITOS
  // =========================================================================

  cargarHitos(): void {
    this.cargando.set(true);
    this.errorTabla.set(null);

    const libreAcceso =
      this.filtroAcceso() === '' ? undefined : this.filtroAcceso() === 'true';

    this.hitosService
      .listar({
        page: this.page(),
        limit: this.limit(),
        sortBy: this.sortBy(),
        order: this.order(),
        q: this.busqueda(),
        idEstado: this.filtroEstadoId(),
        idMunicipio: this.filtroMunicipioId(),
        idParroquia: this.filtroParroquiaId(),
        estadoOperativo: this.filtroEstadoOperativo(),
        categoria: this.filtroCategoria(),
        libreAcceso,
        competencia: this.esEntePublico() && this.soloMiCompetencia() ? 'mia' : undefined,
      })
      .subscribe({
        next: (res) => {
          this.hitos.set(res.data);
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
    this.sincronizarUrl();
    this.cargarHitos();
  }

  imagenParaHito(hito: HitoResumen) {
    return obtenerImagenPatrimonio({
      categorias: hito.categorias,
      nombre: hito.nombre,
      tipo: 'hito',
    });
  }

  alCambiarOrden(ev: CambioOrdenEvento): void {
    this.sortBy.set(ev.sortBy || 'nombre');
    this.order.set(ev.order);
    this.page.set(1);
    this.sincronizarUrl();
    this.cargarHitos();
  }

  alBuscar(texto: string): void {
    this.busqueda.set(texto);
    this.page.set(1);
    this.sincronizarUrl();
    this.cargarHitos();
  }

  alCambiarEstadoTerritorial(valor: string): void {
    const idEstado = valor ? Number(valor) : null;
    this.filtroEstadoId.set(idEstado);
    this.filtroMunicipioId.set(null);
    this.filtroParroquiaId.set(null);
    this.municipiosFiltro.set([]);
    this.parroquiasFiltro.set([]);

    if (idEstado) {
      this.catalogoService.listarMunicipiosPorEstado(idEstado, { limit: 100 }).subscribe({
        next: (res) => this.municipiosFiltro.set(res.data),
      });
    }

    this.page.set(1);
    this.sincronizarUrl();
    this.cargarHitos();
  }

  alCambiarMunicipioFiltro(valor: string): void {
    const idMunicipio = valor ? Number(valor) : null;
    this.filtroMunicipioId.set(idMunicipio);
    this.filtroParroquiaId.set(null);
    this.parroquiasFiltro.set([]);

    if (idMunicipio) {
      this.catalogoService.listarParroquiasPorMunicipio(idMunicipio, { limit: 100 }).subscribe({
        next: (res) => this.parroquiasFiltro.set(res.data),
      });
    }

    this.page.set(1);
    this.sincronizarUrl();
    this.cargarHitos();
  }

  alCambiarParroquiaFiltro(valor: string): void {
    this.filtroParroquiaId.set(valor ? Number(valor) : null);
    this.page.set(1);
    this.sincronizarUrl();
    this.cargarHitos();
  }

  alCambiarCategoriaFiltro(valor: string): void {
    this.filtroCategoria.set(valor);
    this.page.set(1);
    this.sincronizarUrl();
    this.cargarHitos();
  }

  alCambiarEstadoOperativoFiltro(valor: string): void {
    this.filtroEstadoOperativo.set(valor as EstadoOperativoHito | '');
    this.page.set(1);
    this.sincronizarUrl();
    this.cargarHitos();
  }

  alCambiarAccesoFiltro(valor: string): void {
    this.filtroAcceso.set(valor as '' | 'true' | 'false');
    this.page.set(1);
    this.sincronizarUrl();
    this.cargarHitos();
  }

  alCambiarSoloMiCompetencia(valor: boolean): void {
    this.soloMiCompetencia.set(valor);
    this.page.set(1);
    this.sincronizarUrl();
    this.cargarHitos();
  }

  removerChipFiltroHito(id: string): void {
    switch (id) {
      case 'estado':
        this.alCambiarEstadoTerritorial('');
        return;
      case 'municipio':
        this.alCambiarMunicipioFiltro('');
        return;
      case 'parroquia':
        this.alCambiarParroquiaFiltro('');
        return;
      case 'categoria':
        this.alCambiarCategoriaFiltro('');
        return;
      case 'estadoOperativo':
        this.alCambiarEstadoOperativoFiltro('');
        return;
      case 'acceso':
        this.alCambiarAccesoFiltro('');
        return;
      case 'competencia':
        this.alCambiarSoloMiCompetencia(true);
        return;
    }
  }

  limpiarFiltrosHitos(): void {
    this.busqueda.set('');
    this.filtroEstadoId.set(null);
    this.filtroMunicipioId.set(null);
    this.filtroParroquiaId.set(null);
    this.municipiosFiltro.set([]);
    this.parroquiasFiltro.set([]);
    this.filtroCategoria.set('');
    this.filtroEstadoOperativo.set('');
    this.filtroAcceso.set('');
    if (this.esEntePublico()) {
      this.soloMiCompetencia.set(true);
    }
    this.page.set(1);
    this.sincronizarUrl();
    this.cargarHitos();
  }

  alGuardarEstadoHito(res: RespuestaCambioEstadoHito): void {
    this.hitoParaEstado.set(null);
    const sufijo =
      res.actividadesCanceladas > 0
        ? ` Se cancelaron ${res.actividadesCanceladas} actividades activas (RR-12).`
        : '';
    this.mostrarToast(`Estado operativo de «${res.hito.nombre}» actualizado.${sufijo}`);
    this.cargarHitos();
  }

  confirmarCierreHito(): void {
    const hito = this.hitoParaCerrar();
    if (!hito || this.cerrandoHito()) return;

    this.cerrandoHito.set(true);
    this.errorCierreHito.set(null);

    this.hitosService.cerrarPermanentemente(hito.id).subscribe({
      next: (res) => {
        this.cerrandoHito.set(false);
        this.hitoParaCerrar.set(null);
        const sufijo =
          res.actividadesCanceladas > 0
            ? ` Se cancelaron ${res.actividadesCanceladas} actividades activas (RR-12).`
            : '';
        this.mostrarToast(`«${hito.nombre}» cerrado permanentemente.${sufijo}`);
        this.cargarHitos();
      },
      error: (err) => {
        this.cerrandoHito.set(false);
        this.errorCierreHito.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  // =========================================================================
  // UBICACIONES 3D
  // =========================================================================

  cargarUbicaciones(): void {
    this.ubicacionesCargando.set(true);
    this.ubicacionesError.set(null);

    this.ubicacionesService
      .listar({
        page: this.ubicacionesPage(),
        limit: this.ubicacionesLimit(),
        sortBy: this.ubicacionesSortBy(),
        order: this.ubicacionesOrder(),
        q: this.ubicacionesBusqueda(),
        soloSinUso: this.ubicacionesSoloSinUso(),
      })
      .subscribe({
        next: (res) => {
          this.ubicaciones.set(res.data);
          this.ubicacionesTotal.set(res.meta.total);
          this.ubicacionesCargando.set(false);
        },
        error: (err) => {
          this.ubicacionesError.set(extraerMensajeErrorHttp(err));
          this.ubicacionesCargando.set(false);
        },
      });
  }

  alCambiarPaginacionUbicaciones(ev: CambioPaginacionEvento): void {
    this.ubicacionesPage.set(ev.page);
    this.ubicacionesLimit.set(ev.limit);
    this.cargarUbicaciones();
  }

  alCambiarOrdenUbicaciones(ev: CambioOrdenEvento): void {
    this.ubicacionesSortBy.set(ev.sortBy || 'id');
    this.ubicacionesOrder.set(ev.order);
    this.ubicacionesPage.set(1);
    this.cargarUbicaciones();
  }

  alBuscarUbicaciones(texto: string): void {
    this.ubicacionesBusqueda.set(texto);
    this.ubicacionesPage.set(1);
    this.cargarUbicaciones();
  }

  alCambiarSoloSinUso(valor: boolean): void {
    this.ubicacionesSoloSinUso.set(valor);
    this.ubicacionesPage.set(1);
    this.cargarUbicaciones();
  }

  limpiarFiltrosUbicaciones(): void {
    this.ubicacionesBusqueda.set('');
    this.ubicacionesSoloSinUso.set(false);
    this.ubicacionesPage.set(1);
    this.cargarUbicaciones();
  }

  abrirModalRecalibrar(ubicacion: UbicacionResumen): void {
    this.ubicacionEditando.set(ubicacion);
    this.formUbicLatitud.set(String(ubicacion.latitud));
    this.formUbicLongitud.set(String(ubicacion.longitud));
    this.formUbicElevacion.set(String(ubicacion.elevacionSobreNivelMar));
    this.formUbicAltura.set(String(ubicacion.alturaDentroEstructura));
    this.errorModalUbicacion.set(null);
  }

  guardarRecalibracion(): void {
    const ubicacion = this.ubicacionEditando();
    if (!ubicacion || this.guardandoUbicacion()) return;

    const latitud = Number(this.formUbicLatitud());
    const longitud = Number(this.formUbicLongitud());
    const elevacionSobreNivelMar = Number(this.formUbicElevacion());
    const alturaDentroEstructura = Number(this.formUbicAltura());

    if (
      Number.isNaN(latitud) ||
      Number.isNaN(longitud) ||
      Number.isNaN(elevacionSobreNivelMar) ||
      Number.isNaN(alturaDentroEstructura)
    ) {
      this.errorModalUbicacion.set('Completa los cuatro valores numéricos de la ubicación 3D.');
      return;
    }

    if (latitud < -90 || latitud > 90) {
      this.errorModalUbicacion.set('RR-02: La latitud debe estar entre -90 y 90 grados.');
      return;
    }
    if (longitud < -180 || longitud > 180) {
      this.errorModalUbicacion.set('RR-02: La longitud debe estar entre -180 y 180 grados.');
      return;
    }
    if (alturaDentroEstructura < 0) {
      this.errorModalUbicacion.set(
        'RR-02: La altura dentro de la estructura no puede ser negativa.',
      );
      return;
    }

    this.guardandoUbicacion.set(true);
    this.errorModalUbicacion.set(null);

    this.ubicacionesService
      .actualizar(ubicacion.id, {
        latitud,
        longitud,
        elevacionSobreNivelMar,
        alturaDentroEstructura,
      })
      .subscribe({
        next: () => {
          this.guardandoUbicacion.set(false);
          this.ubicacionEditando.set(null);
          this.mostrarToast(`Ubicación #${ubicacion.id} recalibrada correctamente.`);
          this.cargarUbicaciones();
        },
        error: (err) => {
          this.guardandoUbicacion.set(false);
          this.errorModalUbicacion.set(extraerMensajeErrorHttp(err));
        },
      });
  }

  confirmarEliminacionUbicacion(): void {
    const ubicacion = this.ubicacionParaEliminar();
    if (!ubicacion || this.eliminandoUbicacion()) return;

    this.eliminandoUbicacion.set(true);
    this.errorEliminacionUbicacion.set(null);

    this.ubicacionesService.eliminar(ubicacion.id).subscribe({
      next: () => {
        this.eliminandoUbicacion.set(false);
        this.ubicacionParaEliminar.set(null);
        this.mostrarToast(`Ubicación #${ubicacion.id} eliminada físicamente.`);
        this.cargarUbicaciones();
      },
      error: (err) => {
        this.eliminandoUbicacion.set(false);
        this.errorEliminacionUbicacion.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  private cargarCatalogosFiltro(): void {
    this.catalogoService.listarEstados({ limit: 100 }).subscribe({
      next: (res) => this.estadosCatalogo.set(res.data),
    });

    this.hitosService.listarCategorias().subscribe({
      next: (res) => this.categoriasCatalogo.set(res.data),
    });

    const idEst = this.filtroEstadoId();
    if (idEst) {
      this.catalogoService.listarMunicipiosPorEstado(idEst, { limit: 100 }).subscribe({
        next: (res) => this.municipiosFiltro.set(res.data),
      });
    }
    const idMun = this.filtroMunicipioId();
    if (idMun) {
      this.catalogoService.listarParroquiasPorMunicipio(idMun, { limit: 100 }).subscribe({
        next: (res) => this.parroquiasFiltro.set(res.data),
      });
    }
  }

  private leerQueryParamsIniciales(): void {
    const qp = this.route.snapshot.queryParamMap;
    const pestana = qp.get('tab');
    if (pestana === 'ubicaciones' && this.esAdministrador()) {
      this.pestanaActiva.set('ubicaciones');
    }

    const q = qp.get('q');
    if (q) this.busqueda.set(q);

    const idEstado = Number(qp.get('idEstado'));
    if (!Number.isNaN(idEstado) && idEstado > 0) this.filtroEstadoId.set(idEstado);

    const idMunicipio = Number(qp.get('idMunicipio'));
    if (!Number.isNaN(idMunicipio) && idMunicipio > 0) this.filtroMunicipioId.set(idMunicipio);

    const idParroquia = Number(qp.get('idParroquia'));
    if (!Number.isNaN(idParroquia) && idParroquia > 0) this.filtroParroquiaId.set(idParroquia);

    const cat = qp.get('categoria');
    if (cat) this.filtroCategoria.set(cat);

    const estOp = qp.get('estadoOperativo');
    if (estOp && ESTADOS_OPERATIVOS_HITO.includes(estOp as EstadoOperativoHito)) {
      this.filtroEstadoOperativo.set(estOp as EstadoOperativoHito);
    }

    const acc = qp.get('libreAcceso');
    if (acc === 'true' || acc === 'false') {
      this.filtroAcceso.set(acc);
    }

    const comp = qp.get('competencia');
    if (this.esEntePublico()) {
      this.soloMiCompetencia.set(comp !== 'todas');
    }
  }

  private sincronizarUrl(): void {
    const queryParams: Record<string, string | null> = {
      tab: this.pestanaActiva() === 'ubicaciones' ? 'ubicaciones' : null,
      q: this.busqueda() || null,
      idEstado: this.filtroEstadoId() ? String(this.filtroEstadoId()) : null,
      idMunicipio: this.filtroMunicipioId() ? String(this.filtroMunicipioId()) : null,
      idParroquia: this.filtroParroquiaId() ? String(this.filtroParroquiaId()) : null,
      categoria: this.filtroCategoria() || null,
      estadoOperativo: this.filtroEstadoOperativo() || null,
      libreAcceso: this.filtroAcceso() || null,
      competencia: this.esEntePublico() && !this.soloMiCompetencia() ? 'todas' : null,
    };

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true,
    });
  }

  private formatearUsosUbicacion(u: UbicacionResumen): string {
    if (u.usos.total === 0) return 'Sin uso';
    return `${u.usos.total} usos (${u.usos.hitos} hitos · ${u.usos.comercios} comercios · ${u.usos.paradas} paradas)`;
  }

  private mostrarToast(mensaje: string): void {
    this.toastExito.set(mensaje);
    this.toastService.exito(mensaje);
    if (this.temporizadorToast) clearTimeout(this.temporizadorToast);
    this.temporizadorToast = setTimeout(() => this.toastExito.set(null), 5000);
  }
}
