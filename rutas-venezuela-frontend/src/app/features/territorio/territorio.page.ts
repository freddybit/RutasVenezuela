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
  EstadoResumen,
  formatearDiaSemana,
  HorarioResumen,
  MunicipioResumen,
  ParroquiaResumen,
} from '../../shared/models/territorio.model';
import { CatalogoTerritorialService } from '../../shared/services/catalogo-territorial.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { HitosParroquiaPanelComponent } from '../hitos/components/hitos-parroquia-panel.component';
import { HorarioAccionesCellComponent } from './components/horario-acciones-cell.component';
import { HorariosAdminService } from './services/horarios-admin.service';
import { TerritorioAdminService } from './services/territorio-admin.service';

type PestanaActiva = 'territorio' | 'horarios';

interface ModalConfirmacionBaja {
  tipo: 'estado' | 'municipio' | 'parroquia' | 'horario';
  id: number;
  titulo: string;
  descripcion: string;
}

@Component({
  selector: 'app-territorio-page',
  standalone: true,
  imports: [FormsModule, RouterLink, DataTableComponent, HitosParroquiaPanelComponent],
  templateUrl: './territorio.page.html',
})
export class TerritorioPageComponent implements OnInit {
  private readonly catalogoService = inject(CatalogoTerritorialService);
  private readonly territorioAdmin = inject(TerritorioAdminService);
  private readonly horariosAdmin = inject(HorariosAdminService);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorEstados: ReturnType<typeof setTimeout> | null = null;
  private temporizadorMunicipios: ReturnType<typeof setTimeout> | null = null;
  private temporizadorParroquias: ReturnType<typeof setTimeout> | null = null;
  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;

  readonly diasSemana = DIAS_SEMANA;
  readonly pestanaActiva = signal<PestanaActiva>('territorio');
  readonly toastExito = signal<string | null>(null);

  // =========================================================================
  // ESTADO DE COLUMNA 1: ESTADOS
  // =========================================================================
  readonly estados = signal<EstadoResumen[]>([]);
  readonly estadosTotal = signal(0);
  readonly estadosPage = signal(1);
  readonly estadosLimit = 10;
  readonly estadosSortBy = signal<'nombre' | 'totalMunicipios'>('nombre');
  readonly estadosOrder = signal<OrdenDireccion>('ASC');
  readonly estadosBusqueda = signal('');
  readonly estadosCargando = signal(false);
  readonly estadosError = signal<string | null>(null);
  readonly estadoSeleccionado = signal<EstadoResumen | null>(null);

  // =========================================================================
  // ESTADO DE COLUMNA 2: MUNICIPIOS
  // =========================================================================
  readonly municipios = signal<MunicipioResumen[]>([]);
  readonly municipiosTotal = signal(0);
  readonly municipiosPage = signal(1);
  readonly municipiosLimit = 10;
  readonly municipiosSortBy = signal<'nombre' | 'totalParroquias'>('nombre');
  readonly municipiosOrder = signal<OrdenDireccion>('ASC');
  readonly municipiosBusqueda = signal('');
  readonly municipiosCargando = signal(false);
  readonly municipiosError = signal<string | null>(null);
  readonly municipioSeleccionado = signal<MunicipioResumen | null>(null);

  // =========================================================================
  // ESTADO DE COLUMNA 3: PARROQUIAS
  // =========================================================================
  readonly parroquias = signal<ParroquiaResumen[]>([]);
  readonly parroquiasTotal = signal(0);
  readonly parroquiasPage = signal(1);
  readonly parroquiasLimit = 10;
  readonly parroquiasSortBy = signal<'nombre' | 'totalHitos'>('nombre');
  readonly parroquiasOrder = signal<OrdenDireccion>('ASC');
  readonly parroquiasBusqueda = signal('');
  readonly parroquiasCargando = signal(false);
  readonly parroquiasError = signal<string | null>(null);
  readonly parroquiaSeleccionada = signal<ParroquiaResumen | null>(null);

  // =========================================================================
  // ESTADO DE PESTAÑA 2: CATÁLOGO DE HORARIOS
  // =========================================================================
  readonly horarios = signal<HorarioResumen[]>([]);
  readonly horariosTotal = signal(0);
  readonly horariosPage = signal(1);
  readonly horariosLimit = signal(20);
  readonly horariosSortBy = signal('diaSemana');
  readonly horariosOrder = signal<OrdenDireccion>('ASC');
  readonly horariosBusqueda = signal('');
  readonly horariosFiltroDia = signal<DiaSemana | ''>('');
  readonly horariosCargando = signal(false);
  readonly horariosError = signal<string | null>(null);

  // =========================================================================
  // MODALES CRUD Y CONFIRMACIÓN
  // =========================================================================
  readonly modalEstadoAbierto = signal(false);
  readonly estadoEditando = signal<EstadoResumen | null>(null);
  readonly formEstadoNombre = signal('');
  readonly formEstadoMunicipios = signal<string[]>(['']);
  readonly errorModalEstado = signal<string | null>(null);
  readonly guardandoEstado = signal(false);

  readonly modalMunicipioAbierto = signal(false);
  readonly municipioEditando = signal<MunicipioResumen | null>(null);
  readonly formMunicipioNombre = signal('');
  readonly formMunicipioEstadoId = signal<number | null>(null);
  readonly estadosSelect = signal<EstadoResumen[]>([]);
  readonly errorModalMunicipio = signal<string | null>(null);
  readonly guardandoMunicipio = signal(false);

  readonly modalParroquiaAbierto = signal(false);
  readonly parroquiaEditando = signal<ParroquiaResumen | null>(null);
  readonly formParroquiaNombre = signal('');
  readonly formParroquiaMunicipioId = signal<number | null>(null);
  readonly errorModalParroquia = signal<string | null>(null);
  readonly guardandoParroquia = signal(false);

  readonly modalHorarioAbierto = signal(false);
  readonly horarioEditando = signal<HorarioResumen | null>(null);
  readonly formHorarioDia = signal<DiaSemana>('lunes');
  readonly formHorarioApertura = signal('08:00');
  readonly formHorarioCierre = signal('16:00');
  readonly errorModalHorario = signal<string | null>(null);
  readonly guardandoHorario = signal(false);

  readonly modalBaja = signal<ModalConfirmacionBaja | null>(null);
  readonly errorModalBaja = signal<string | null>(null);
  readonly eliminando = signal(false);

  readonly estadosTotalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.estadosTotal() / this.estadosLimit)),
  );
  readonly municipiosTotalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.municipiosTotal() / this.municipiosLimit)),
  );
  readonly parroquiasTotalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.parroquiasTotal() / this.parroquiasLimit)),
  );

  readonly tieneFiltrosHorarios = computed(() => this.horariosFiltroDia() !== '');

  readonly columnasHorarios: readonly ColumnaTabla<HorarioResumen>[] = [
    {
      id: 'diaSemana',
      accessorFn: (row) => formatearDiaSemana(row.diaSemana),
      header: 'Día',
      enableSorting: true,
    },
    {
      id: 'horaApertura',
      accessorKey: 'horaApertura',
      header: 'Apertura',
      enableSorting: true,
    },
    {
      id: 'horaCierre',
      accessorKey: 'horaCierre',
      header: 'Cierre',
      enableSorting: true,
    },
    {
      id: 'usos',
      accessorFn: (row) => this.formatearUsosHorario(row),
      header: 'Usos',
      enableSorting: false,
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(HorarioAccionesCellComponent, {
          inputs: { horario: row.original },
          outputs: {
            editar: (horario) => this.abrirModalEditarHorario(horario),
            eliminar: (horario) => this.solicitarEliminarHorario(horario),
          },
        }),
    },
  ];

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorEstados) clearTimeout(this.temporizadorEstados);
      if (this.temporizadorMunicipios) clearTimeout(this.temporizadorMunicipios);
      if (this.temporizadorParroquias) clearTimeout(this.temporizadorParroquias);
      if (this.temporizadorToast) clearTimeout(this.temporizadorToast);
    });
  }

  ngOnInit(): void {
    this.cargarEstados();
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (
      this.guardandoEstado() ||
      this.guardandoMunicipio() ||
      this.guardandoParroquia() ||
      this.guardandoHorario() ||
      this.eliminando()
    ) {
      return;
    }
    this.cerrarTodosLosModales();
  }

  cambiarPestana(pestana: PestanaActiva): void {
    this.pestanaActiva.set(pestana);
    if (pestana === 'horarios' && this.horarios().length === 0 && !this.horariosCargando()) {
      this.cargarHorarios();
    }
  }

  // =========================================================================
  // NAVEGACIÓN JERÁRQUICA Y CARGA DE DATOS
  // =========================================================================

  cargarEstados(): void {
    this.estadosCargando.set(true);
    this.estadosError.set(null);

    this.catalogoService
      .listarEstados({
        page: this.estadosPage(),
        limit: this.estadosLimit,
        sortBy: this.estadosSortBy(),
        order: this.estadosOrder(),
        q: this.estadosBusqueda(),
      })
      .subscribe({
        next: (res) => {
          this.estados.set(res.data);
          this.estadosTotal.set(res.meta.total);
          this.estadosCargando.set(false);
        },
        error: (err) => {
          this.estadosError.set(extraerMensajeErrorHttp(err));
          this.estadosCargando.set(false);
        },
      });
  }

  seleccionarEstado(estado: EstadoResumen): void {
    this.estadoSeleccionado.set(estado);
    this.municipioSeleccionado.set(null);
    this.parroquiaSeleccionada.set(null);
    this.parroquias.set([]);
    this.parroquiasTotal.set(0);
    this.municipiosPage.set(1);
    this.municipiosBusqueda.set('');
    this.cargarMunicipios();
  }

  volverARaizVenezuela(): void {
    this.estadoSeleccionado.set(null);
    this.municipioSeleccionado.set(null);
    this.parroquiaSeleccionada.set(null);
    this.municipios.set([]);
    this.municipiosTotal.set(0);
    this.parroquias.set([]);
    this.parroquiasTotal.set(0);
  }

  cargarMunicipios(): void {
    const estado = this.estadoSeleccionado();
    if (!estado) {
      this.municipios.set([]);
      this.municipiosTotal.set(0);
      return;
    }

    this.municipiosCargando.set(true);
    this.municipiosError.set(null);

    this.catalogoService
      .listarMunicipiosPorEstado(estado.id, {
        page: this.municipiosPage(),
        limit: this.municipiosLimit,
        sortBy: this.municipiosSortBy(),
        order: this.municipiosOrder(),
        q: this.municipiosBusqueda(),
      })
      .subscribe({
        next: (res) => {
          this.municipios.set(res.data);
          this.municipiosTotal.set(res.meta.total);
          this.municipiosCargando.set(false);
        },
        error: (err) => {
          this.municipiosError.set(extraerMensajeErrorHttp(err));
          this.municipiosCargando.set(false);
        },
      });
  }

  seleccionarMunicipio(municipio: MunicipioResumen): void {
    this.municipioSeleccionado.set(municipio);
    this.parroquiaSeleccionada.set(null);
    this.parroquiasPage.set(1);
    this.parroquiasBusqueda.set('');
    this.cargarParroquias();
  }

  cargarParroquias(): void {
    const municipio = this.municipioSeleccionado();
    if (!municipio) {
      this.parroquias.set([]);
      this.parroquiasTotal.set(0);
      return;
    }

    this.parroquiasCargando.set(true);
    this.parroquiasError.set(null);

    this.catalogoService
      .listarParroquiasPorMunicipio(municipio.id, {
        page: this.parroquiasPage(),
        limit: this.parroquiasLimit,
        sortBy: this.parroquiasSortBy(),
        order: this.parroquiasOrder(),
        q: this.parroquiasBusqueda(),
      })
      .subscribe({
        next: (res) => {
          this.parroquias.set(res.data);
          this.parroquiasTotal.set(res.meta.total);
          this.parroquiasCargando.set(false);
        },
        error: (err) => {
          this.parroquiasError.set(extraerMensajeErrorHttp(err));
          this.parroquiasCargando.set(false);
        },
      });
  }

  seleccionarParroquia(parroquia: ParroquiaResumen): void {
    this.parroquiaSeleccionada.set(parroquia);
  }

  recargarParroquiaSeleccionada(): void {
    const actual = this.parroquiaSeleccionada();
    if (!actual) return;

    this.territorioAdmin.obtenerParroquia(actual.id).subscribe({
      next: (actualizada) => {
        this.parroquiaSeleccionada.set(actualizada);
        this.parroquias.update((lista) =>
          lista.map((p) => (p.id === actualizada.id ? actualizada : p)),
        );
      },
    });
  }

  // Búsquedas, ordenamiento y paginado de columnas
  alBuscarEstados(valor: string): void {
    this.estadosBusqueda.set(valor);
    if (this.temporizadorEstados) clearTimeout(this.temporizadorEstados);
    this.temporizadorEstados = setTimeout(() => {
      this.estadosPage.set(1);
      this.cargarEstados();
    }, 300);
  }

  alCambiarOrdenEstados(sortBy: 'nombre' | 'totalMunicipios'): void {
    this.estadosSortBy.set(sortBy);
    this.estadosPage.set(1);
    this.cargarEstados();
  }

  invertirOrdenEstados(): void {
    this.estadosOrder.update((o) => (o === 'ASC' ? 'DESC' : 'ASC'));
    this.estadosPage.set(1);
    this.cargarEstados();
  }

  cambiarPaginaEstados(pagina: number): void {
    if (pagina < 1 || pagina > this.estadosTotalPaginas()) return;
    this.estadosPage.set(pagina);
    this.cargarEstados();
  }

  alBuscarMunicipios(valor: string): void {
    this.municipiosBusqueda.set(valor);
    if (this.temporizadorMunicipios) clearTimeout(this.temporizadorMunicipios);
    this.temporizadorMunicipios = setTimeout(() => {
      this.municipiosPage.set(1);
      this.cargarMunicipios();
    }, 300);
  }

  alCambiarOrdenMunicipios(sortBy: 'nombre' | 'totalParroquias'): void {
    this.municipiosSortBy.set(sortBy);
    this.municipiosPage.set(1);
    this.cargarMunicipios();
  }

  invertirOrdenMunicipios(): void {
    this.municipiosOrder.update((o) => (o === 'ASC' ? 'DESC' : 'ASC'));
    this.municipiosPage.set(1);
    this.cargarMunicipios();
  }

  cambiarPaginaMunicipios(pagina: number): void {
    if (pagina < 1 || pagina > this.municipiosTotalPaginas()) return;
    this.municipiosPage.set(pagina);
    this.cargarMunicipios();
  }

  alBuscarParroquias(valor: string): void {
    this.parroquiasBusqueda.set(valor);
    if (this.temporizadorParroquias) clearTimeout(this.temporizadorParroquias);
    this.temporizadorParroquias = setTimeout(() => {
      this.parroquiasPage.set(1);
      this.cargarParroquias();
    }, 300);
  }

  alCambiarOrdenParroquias(sortBy: 'nombre' | 'totalHitos'): void {
    this.parroquiasSortBy.set(sortBy);
    this.parroquiasPage.set(1);
    this.cargarParroquias();
  }

  invertirOrdenParroquias(): void {
    this.parroquiasOrder.update((o) => (o === 'ASC' ? 'DESC' : 'ASC'));
    this.parroquiasPage.set(1);
    this.cargarParroquias();
  }

  cambiarPaginaParroquias(pagina: number): void {
    if (pagina < 1 || pagina > this.parroquiasTotalPaginas()) return;
    this.parroquiasPage.set(pagina);
    this.cargarParroquias();
  }

  // =========================================================================
  // CRUD ESTADO
  // =========================================================================

  abrirModalNuevoEstado(): void {
    this.estadoEditando.set(null);
    this.formEstadoNombre.set('');
    this.formEstadoMunicipios.set(['']);
    this.errorModalEstado.set(null);
    this.modalEstadoAbierto.set(true);
  }

  abrirModalEditarEstado(estado: EstadoResumen): void {
    this.estadoEditando.set(estado);
    this.formEstadoNombre.set(estado.nombre);
    this.formEstadoMunicipios.set([]);
    this.errorModalEstado.set(null);
    this.modalEstadoAbierto.set(true);
  }

  agregarCampoMunicipioInicial(): void {
    this.formEstadoMunicipios.update((lista) => [...lista, '']);
  }

  actualizarMunicipioInicial(indice: number, valor: string): void {
    this.formEstadoMunicipios.update((lista) =>
      lista.map((item, idx) => (idx === indice ? valor : item)),
    );
  }

  quitarMunicipioInicial(indice: number): void {
    if (this.formEstadoMunicipios().length <= 1) return;
    this.formEstadoMunicipios.update((lista) => lista.filter((_, idx) => idx !== indice));
  }

  guardarEstado(): void {
    const nombre = this.formEstadoNombre().trim();
    if (!nombre) {
      this.errorModalEstado.set('Escribe el nombre del estado.');
      return;
    }

    const editando = this.estadoEditando();
    if (!editando) {
      const municipios = this.formEstadoMunicipios().map((m) => m.trim());
      if (municipios.length === 0 || municipios.some((m) => m.length === 0)) {
        this.errorModalEstado.set(
          'RR-01: Indica al menos un municipio inicial válido y no dejes campos vacíos.',
        );
        return;
      }

      const vistos = new Set<string>();
      for (const m of municipios) {
        if (vistos.has(m.toLowerCase())) {
          this.errorModalEstado.set(`El municipio inicial "${m}" está repetido.`);
          return;
        }
        vistos.add(m.toLowerCase());
      }

      this.guardandoEstado.set(true);
      this.errorModalEstado.set(null);
      this.territorioAdmin.crearEstado({ nombre, municipiosIniciales: municipios }).subscribe({
        next: (creado) => {
          this.guardandoEstado.set(false);
          this.modalEstadoAbierto.set(false);
          this.mostrarToast(`Estado «${creado.nombre}» registrado.`);
          this.cargarEstados();
          this.seleccionarEstado(creado);
        },
        error: (err) => {
          this.guardandoEstado.set(false);
          this.errorModalEstado.set(extraerMensajeErrorHttp(err));
        },
      });
      return;
    }

    this.guardandoEstado.set(true);
    this.errorModalEstado.set(null);
    this.territorioAdmin.actualizarEstado(editando.id, nombre).subscribe({
      next: (actualizado) => {
        this.guardandoEstado.set(false);
        this.modalEstadoAbierto.set(false);
        if (this.estadoSeleccionado()?.id === actualizado.id) {
          this.estadoSeleccionado.set(actualizado);
        }
        this.mostrarToast(`Estado «${actualizado.nombre}» actualizado.`);
        this.cargarEstados();
      },
      error: (err) => {
        this.guardandoEstado.set(false);
        this.errorModalEstado.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  // =========================================================================
  // CRUD MUNICIPIO
  // =========================================================================

  abrirModalNuevoMunicipio(): void {
    const estado = this.estadoSeleccionado();
    if (!estado) return;

    this.municipioEditando.set(null);
    this.formMunicipioNombre.set('');
    this.formMunicipioEstadoId.set(estado.id);
    this.errorModalMunicipio.set(null);
    this.modalMunicipioAbierto.set(true);
  }

  abrirModalEditarMunicipio(municipio: MunicipioResumen): void {
    this.municipioEditando.set(municipio);
    this.formMunicipioNombre.set(municipio.nombre);
    this.formMunicipioEstadoId.set(municipio.idEstado);
    this.errorModalMunicipio.set(null);
    this.modalMunicipioAbierto.set(true);

    this.catalogoService.listarEstados({ limit: 100 }).subscribe({
      next: (res) => this.estadosSelect.set(res.data),
      error: () => this.estadosSelect.set(this.estados()),
    });
  }

  guardarMunicipio(): void {
    const nombre = this.formMunicipioNombre().trim();
    const idEstado = this.formMunicipioEstadoId();

    if (!nombre) {
      this.errorModalMunicipio.set('Escribe el nombre del municipio.');
      return;
    }
    if (!idEstado) {
      this.errorModalMunicipio.set('Selecciona el estado al que pertenece.');
      return;
    }

    const editando = this.municipioEditando();
    this.guardandoMunicipio.set(true);
    this.errorModalMunicipio.set(null);

    if (!editando) {
      this.territorioAdmin.crearMunicipio({ idEstado, nombre }).subscribe({
        next: (creado) => {
          this.guardandoMunicipio.set(false);
          this.modalMunicipioAbierto.set(false);
          this.mostrarToast(`Municipio «${creado.nombre}» registrado.`);
          this.cargarEstados();
          this.cargarMunicipios();
        },
        error: (err) => {
          this.guardandoMunicipio.set(false);
          this.errorModalMunicipio.set(extraerMensajeErrorHttp(err));
        },
      });
      return;
    }

    this.territorioAdmin.actualizarMunicipio(editando.id, { idEstado, nombre }).subscribe({
      next: (actualizado) => {
        this.guardandoMunicipio.set(false);
        this.modalMunicipioAbierto.set(false);
        if (this.municipioSeleccionado()?.id === actualizado.id) {
          this.municipioSeleccionado.set(
            actualizado.idEstado === this.estadoSeleccionado()?.id ? actualizado : null,
          );
        }
        this.mostrarToast(`Municipio «${actualizado.nombre}» actualizado.`);
        this.cargarEstados();
        this.cargarMunicipios();
      },
      error: (err) => {
        this.guardandoMunicipio.set(false);
        this.errorModalMunicipio.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  // =========================================================================
  // CRUD PARROQUIA
  // =========================================================================

  abrirModalNuevaParroquia(): void {
    const municipio = this.municipioSeleccionado();
    if (!municipio) return;

    this.parroquiaEditando.set(null);
    this.formParroquiaNombre.set('');
    this.formParroquiaMunicipioId.set(municipio.id);
    this.errorModalParroquia.set(null);
    this.modalParroquiaAbierto.set(true);
  }

  abrirModalEditarParroquia(parroquia: ParroquiaResumen): void {
    this.parroquiaEditando.set(parroquia);
    this.formParroquiaNombre.set(parroquia.nombre);
    this.formParroquiaMunicipioId.set(parroquia.idMunicipio);
    this.errorModalParroquia.set(null);
    this.modalParroquiaAbierto.set(true);
  }

  guardarParroquia(): void {
    const nombre = this.formParroquiaNombre().trim();
    const idMunicipio = this.formParroquiaMunicipioId();

    if (!nombre) {
      this.errorModalParroquia.set('Escribe el nombre de la parroquia.');
      return;
    }
    if (!idMunicipio) {
      this.errorModalParroquia.set('Selecciona el municipio.');
      return;
    }

    const editando = this.parroquiaEditando();
    this.guardandoParroquia.set(true);
    this.errorModalParroquia.set(null);

    if (!editando) {
      this.territorioAdmin.crearParroquia({ idMunicipio, nombre }).subscribe({
        next: (creada) => {
          this.guardandoParroquia.set(false);
          this.modalParroquiaAbierto.set(false);
          this.mostrarToast(`Parroquia «${creada.nombre}» registrada.`);
          this.cargarMunicipios();
          this.cargarParroquias();
          this.parroquiaSeleccionada.set(creada);
        },
        error: (err) => {
          this.guardandoParroquia.set(false);
          this.errorModalParroquia.set(extraerMensajeErrorHttp(err));
        },
      });
      return;
    }

    this.territorioAdmin.actualizarParroquia(editando.id, { nombre }).subscribe({
      next: (actualizada) => {
        this.guardandoParroquia.set(false);
        this.modalParroquiaAbierto.set(false);
        if (this.parroquiaSeleccionada()?.id === actualizada.id) {
          this.parroquiaSeleccionada.set(actualizada);
        }
        this.mostrarToast(`Parroquia «${actualizada.nombre}» actualizada.`);
        this.cargarParroquias();
      },
      error: (err) => {
        this.guardandoParroquia.set(false);
        this.errorModalParroquia.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  // =========================================================================
  // CRUD HORARIOS (TABLA TANSTACK)
  // =========================================================================

  cargarHorarios(): void {
    this.horariosCargando.set(true);
    this.horariosError.set(null);

    this.catalogoService
      .listarHorarios({
        page: this.horariosPage(),
        limit: this.horariosLimit(),
        sortBy: this.horariosSortBy() || 'diaSemana',
        order: this.horariosOrder(),
        q: this.horariosBusqueda(),
        diaSemana: this.horariosFiltroDia(),
      })
      .subscribe({
        next: (res) => {
          this.horarios.set(res.data);
          this.horariosTotal.set(res.meta.total);
          this.horariosCargando.set(false);
        },
        error: (err) => {
          this.horariosError.set(extraerMensajeErrorHttp(err));
          this.horariosCargando.set(false);
        },
      });
  }

  alCambiarPaginacionHorarios(evento: CambioPaginacionEvento): void {
    this.horariosPage.set(evento.page);
    this.horariosLimit.set(evento.limit);
    this.cargarHorarios();
  }

  alCambiarOrdenHorarios(evento: CambioOrdenEvento): void {
    this.horariosSortBy.set(evento.sortBy || 'diaSemana');
    this.horariosOrder.set(evento.order);
    this.horariosPage.set(1);
    this.cargarHorarios();
  }

  alBuscarHorarios(valor: string): void {
    this.horariosBusqueda.set(valor);
    this.horariosPage.set(1);
    this.cargarHorarios();
  }

  alFiltrarDiaHorarios(dia: string): void {
    this.horariosFiltroDia.set((dia as DiaSemana | '') ?? '');
    this.horariosPage.set(1);
    this.cargarHorarios();
  }

  limpiarFiltrosHorarios(): void {
    this.horariosFiltroDia.set('');
    this.horariosBusqueda.set('');
    this.horariosPage.set(1);
    this.cargarHorarios();
  }

  abrirModalNuevoHorario(): void {
    this.horarioEditando.set(null);
    this.formHorarioDia.set('lunes');
    this.formHorarioApertura.set('08:00');
    this.formHorarioCierre.set('16:00');
    this.errorModalHorario.set(null);
    this.modalHorarioAbierto.set(true);
  }

  abrirModalEditarHorario(horario: HorarioResumen): void {
    this.horarioEditando.set(horario);
    this.formHorarioDia.set(horario.diaSemana);
    this.formHorarioApertura.set(horario.horaApertura);
    this.formHorarioCierre.set(horario.horaCierre);
    this.errorModalHorario.set(null);
    this.modalHorarioAbierto.set(true);
  }

  guardarHorario(): void {
    const diaSemana = this.formHorarioDia();
    const horaApertura = this.formHorarioApertura();
    const horaCierre = this.formHorarioCierre();

    if (!horaApertura || !horaCierre) {
      this.errorModalHorario.set('Indica la hora de apertura y la hora de cierre.');
      return;
    }
    if (horaApertura >= horaCierre) {
      this.errorModalHorario.set(
        'RR-03: La hora de apertura debe ser estrictamente anterior a la hora de cierre.',
      );
      return;
    }

    const editando = this.horarioEditando();
    this.guardandoHorario.set(true);
    this.errorModalHorario.set(null);

    if (!editando) {
      this.horariosAdmin.crearHorario({ diaSemana, horaApertura, horaCierre }).subscribe({
        next: () => {
          this.guardandoHorario.set(false);
          this.modalHorarioAbierto.set(false);
          this.mostrarToast('Horario registrado correctamente.');
          this.cargarHorarios();
        },
        error: (err) => {
          this.guardandoHorario.set(false);
          this.errorModalHorario.set(extraerMensajeErrorHttp(err));
        },
      });
      return;
    }

    this.horariosAdmin
      .actualizarHorario(editando.id, { diaSemana, horaApertura, horaCierre })
      .subscribe({
        next: () => {
          this.guardandoHorario.set(false);
          this.modalHorarioAbierto.set(false);
          this.mostrarToast('Horario actualizado correctamente.');
          this.cargarHorarios();
        },
        error: (err) => {
          this.guardandoHorario.set(false);
          this.errorModalHorario.set(extraerMensajeErrorHttp(err));
        },
      });
  }

  // =========================================================================
  // CONFIRMACIÓN DE BAJAS
  // =========================================================================

  solicitarEliminarEstado(estado: EstadoResumen): void {
    this.errorModalBaja.set(null);
    this.modalBaja.set({
      tipo: 'estado',
      id: estado.id,
      titulo: `¿Eliminar el estado «${estado.nombre}»?`,
      descripcion:
        'Se eliminarán el estado, sus municipios y sus parroquias vacías si no tienen hitos, rutas, competencias ni guías asociados. Esta acción no se puede deshacer.',
    });
  }

  solicitarEliminarMunicipio(municipio: MunicipioResumen): void {
    this.errorModalBaja.set(null);
    this.modalBaja.set({
      tipo: 'municipio',
      id: municipio.id,
      titulo: `¿Eliminar el municipio «${municipio.nombre}»?`,
      descripcion:
        'Solo puede eliminarse si no es el único municipio del estado (RR-01) y no posee parroquias, competencias, guías ni rutas asociadas.',
    });
  }

  solicitarEliminarParroquia(parroquia: ParroquiaResumen): void {
    this.errorModalBaja.set(null);
    this.modalBaja.set({
      tipo: 'parroquia',
      id: parroquia.id,
      titulo: `¿Eliminar la parroquia «${parroquia.nombre}»?`,
      descripcion:
        'Solo puede eliminarse si no tiene hitos patrimoniales registrados. Esta acción no se puede deshacer.',
    });
  }

  solicitarEliminarHorario(horario: HorarioResumen): void {
    if (horario.usos.total > 0) return;
    this.errorModalBaja.set(null);
    this.modalBaja.set({
      tipo: 'horario',
      id: horario.id,
      titulo: `¿Eliminar el horario ${formatearDiaSemana(horario.diaSemana)} (${horario.horaApertura}–${horario.horaCierre})?`,
      descripcion: 'Esta acción no se puede deshacer.',
    });
  }

  confirmarEliminacion(): void {
    const baja = this.modalBaja();
    if (!baja) return;

    this.eliminando.set(true);
    this.errorModalBaja.set(null);

    const manejarError = (err: unknown) => {
      this.eliminando.set(false);
      this.errorModalBaja.set(extraerMensajeErrorHttp(err));
    };

    switch (baja.tipo) {
      case 'estado':
        this.territorioAdmin.eliminarEstado(baja.id).subscribe({
          next: () => {
            this.eliminando.set(false);
            this.modalBaja.set(null);
            if (this.estadoSeleccionado()?.id === baja.id) {
              this.volverARaizVenezuela();
            }
            this.mostrarToast('Estado eliminado correctamente.');
            this.cargarEstados();
          },
          error: manejarError,
        });
        break;
      case 'municipio':
        this.territorioAdmin.eliminarMunicipio(baja.id).subscribe({
          next: () => {
            this.eliminando.set(false);
            this.modalBaja.set(null);
            if (this.municipioSeleccionado()?.id === baja.id) {
              this.municipioSeleccionado.set(null);
              this.parroquiaSeleccionada.set(null);
              this.parroquias.set([]);
              this.parroquiasTotal.set(0);
            }
            this.mostrarToast('Municipio eliminado correctamente.');
            this.cargarEstados();
            this.cargarMunicipios();
          },
          error: manejarError,
        });
        break;
      case 'parroquia':
        this.territorioAdmin.eliminarParroquia(baja.id).subscribe({
          next: () => {
            this.eliminando.set(false);
            this.modalBaja.set(null);
            if (this.parroquiaSeleccionada()?.id === baja.id) {
              this.parroquiaSeleccionada.set(null);
            }
            this.mostrarToast('Parroquia eliminada correctamente.');
            this.cargarMunicipios();
            this.cargarParroquias();
          },
          error: manejarError,
        });
        break;
      case 'horario':
        this.horariosAdmin.eliminarHorario(baja.id).subscribe({
          next: () => {
            this.eliminando.set(false);
            this.modalBaja.set(null);
            this.mostrarToast('Horario eliminado correctamente.');
            this.cargarHorarios();
          },
          error: manejarError,
        });
        break;
    }
  }

  cerrarTodosLosModales(): void {
    this.modalEstadoAbierto.set(false);
    this.modalMunicipioAbierto.set(false);
    this.modalParroquiaAbierto.set(false);
    this.modalHorarioAbierto.set(false);
    this.modalBaja.set(null);
  }

  formatearRango(total: number, page: number, limit: number): string {
    if (total === 0) return '0 de 0';
    const desde = (page - 1) * limit + 1;
    const hasta = Math.min(total, page * limit);
    return `Mostrando ${desde}–${hasta} de ${total}`;
  }

  private formatearUsosHorario(h: HorarioResumen): string {
    if (h.usos.total === 0) return 'Sin usos';
    return `${h.usos.total} usos (${h.usos.hitos} hitos · ${h.usos.comercios} comercios · ${h.usos.paradas} paradas)`;
  }

  private mostrarToast(mensaje: string): void {
    this.toastExito.set(mensaje);
    if (this.temporizadorToast) clearTimeout(this.temporizadorToast);
    this.temporizadorToast = setTimeout(() => this.toastExito.set(null), 4500);
  }
}
