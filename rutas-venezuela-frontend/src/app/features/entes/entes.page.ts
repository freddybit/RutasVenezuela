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
import { EnteAccionesCellComponent } from './components/ente-acciones-cell.component';
import { EnteNivelBadgeComponent } from './components/ente-nivel-badge.component';
import {
  ActualizarEntePayload,
  EnteDetalle,
  EnteResumen,
  NIVELES_TERRITORIALES,
  NivelTerritorial,
} from './models/ente.model';
import { EntesService } from './services/entes.service';

const REGEX_RIF = /^[GJVECP]-\d{7,9}-\d$/i;

@Component({
  selector: 'app-entes-page',
  standalone: true,
  imports: [FormsModule, DataTableComponent],
  templateUrl: './entes.page.html',
})
export class EntesPageComponent implements OnInit {
  private readonly entesService = inject(EntesService);
  private readonly catalogoService = inject(CatalogoTerritorialService);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;

  readonly niveles = NIVELES_TERRITORIALES;
  readonly toastExito = signal<string | null>(null);

  // =========================================================================
  // TABLA PRINCIPAL DE ENTES
  // =========================================================================
  readonly entes = signal<EnteResumen[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limit = signal(20);
  readonly sortBy = signal('denominacion');
  readonly order = signal<OrdenDireccion>('ASC');
  readonly busqueda = signal('');
  readonly filtroNivel = signal<NivelTerritorial | ''>('');
  readonly filtroEstadoId = signal<number | null>(null);
  readonly filtroMunicipioId = signal<number | null>(null);
  readonly cargando = signal(false);
  readonly errorTabla = signal<string | null>(null);

  readonly estadosCatalogo = signal<EstadoResumen[]>([]);
  readonly municipiosFiltro = signal<MunicipioResumen[]>([]);

  readonly tieneFiltrosActivos = computed(
    () =>
      this.filtroNivel() !== '' ||
      this.filtroEstadoId() !== null ||
      this.filtroMunicipioId() !== null,
  );

  readonly columnas: readonly ColumnaTabla<EnteResumen>[] = [
    {
      id: 'rif',
      accessorKey: 'rif',
      header: 'RIF',
      enableSorting: true,
    },
    {
      id: 'denominacion',
      accessorKey: 'denominacion',
      header: 'Denominación',
      enableSorting: true,
    },
    {
      id: 'nivelTerritorial',
      header: 'Nivel territorial',
      enableSorting: true,
      cell: ({ row }) =>
        flexRenderComponent(EnteNivelBadgeComponent, {
          inputs: { nivel: row.original.nivelTerritorial },
        }),
    },
    {
      id: 'funcionarioEnlace',
      accessorKey: 'funcionarioEnlace',
      header: 'Funcionario enlace',
      enableSorting: true,
    },
    {
      id: 'decretoAdscripcion',
      accessorKey: 'decretoAdscripcion',
      header: 'Decreto de adscripción',
      enableSorting: false,
    },
    {
      id: 'totalCompetencias',
      accessorFn: (row) =>
        `${row.totalCompetencias} ${row.totalCompetencias === 1 ? 'municipio' : 'municipios'}`,
      header: 'Competencias',
      enableSorting: true,
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(EnteAccionesCellComponent, {
          inputs: { ente: row.original },
          outputs: {
            competencias: (ente) => this.abrirModalCompetencias(ente),
            editar: (ente) => this.abrirModalEditar(ente),
            eliminar: (ente) => this.solicitarEliminar(ente),
          },
        }),
    },
  ];

  // =========================================================================
  // MODAL CREAR / EDITAR ENTE
  // =========================================================================
  readonly modalFormularioAbierto = signal(false);
  readonly enteEditando = signal<EnteDetalle | null>(null);
  readonly formRif = signal('');
  readonly formDenominacion = signal('');
  readonly formNivel = signal<NivelTerritorial>('municipal');
  readonly formFuncionario = signal('');
  readonly formDecreto = signal('');
  readonly formContrasena = signal('');
  readonly mostrarContrasena = signal(false);
  readonly formMunicipiosIds = signal<number[]>([]);
  readonly formEtiquetasMunicipios = signal<Record<number, string>>({});
  readonly modalEstadoFiltroId = signal<number | null>(null);
  readonly modalMunicipiosOpciones = signal<MunicipioResumen[]>([]);
  readonly modalBusquedaMunicipio = signal('');
  readonly errorModalFormulario = signal<string | null>(null);
  readonly guardandoEnte = signal(false);

  // =========================================================================
  // MODAL GESTIONAR COMPETENCIAS
  // =========================================================================
  readonly modalCompetenciasAbierto = signal(false);
  readonly enteCompetencias = signal<EnteDetalle | null>(null);
  readonly compMunicipiosIds = signal<number[]>([]);
  readonly compEtiquetasMunicipios = signal<Record<number, string>>({});
  readonly compEstadoFiltroId = signal<number | null>(null);
  readonly compMunicipiosOpciones = signal<MunicipioResumen[]>([]);
  readonly compBusquedaMunicipio = signal('');
  readonly errorModalCompetencias = signal<string | null>(null);
  readonly guardandoCompetencias = signal(false);

  // =========================================================================
  // MODAL ELIMINAR ENTE
  // =========================================================================
  readonly enteEliminando = signal<EnteResumen | null>(null);
  readonly errorModalEliminar = signal<string | null>(null);
  readonly eliminando = signal(false);

  readonly municipiosModalFiltrados = computed(() => {
    const termino = this.modalBusquedaMunicipio().trim().toLowerCase();
    const lista = this.modalMunicipiosOpciones();
    if (!termino) return lista;
    return lista.filter(
      (m) =>
        m.nombre.toLowerCase().includes(termino) ||
        m.nombreEstado.toLowerCase().includes(termino),
    );
  });

  readonly municipiosCompFiltrados = computed(() => {
    const termino = this.compBusquedaMunicipio().trim().toLowerCase();
    const lista = this.compMunicipiosOpciones();
    if (!termino) return lista;
    return lista.filter(
      (m) =>
        m.nombre.toLowerCase().includes(termino) ||
        m.nombreEstado.toLowerCase().includes(termino),
    );
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorToast) clearTimeout(this.temporizadorToast);
    });
  }

  ngOnInit(): void {
    this.cargarEstadosCatalogo();
    this.cargarEntes();
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.guardandoEnte() || this.guardandoCompetencias() || this.eliminando()) return;
    this.modalFormularioAbierto.set(false);
    this.modalCompetenciasAbierto.set(false);
    this.enteEliminando.set(null);
  }

  cargarEstadosCatalogo(): void {
    this.catalogoService.listarEstados({ limit: 100 }).subscribe({
      next: (res) => this.estadosCatalogo.set(res.data),
      error: () => this.estadosCatalogo.set([]),
    });
  }

  cargarEntes(): void {
    this.cargando.set(true);
    this.errorTabla.set(null);

    this.entesService
      .listarEntes({
        page: this.page(),
        limit: this.limit(),
        sortBy: this.sortBy() || 'denominacion',
        order: this.order(),
        q: this.busqueda(),
        nivelTerritorial: this.filtroNivel(),
        idEstado: this.filtroEstadoId(),
        idMunicipio: this.filtroMunicipioId(),
      })
      .subscribe({
        next: (res) => {
          this.entes.set(res.data);
          this.total.set(res.meta.total);
          this.cargando.set(false);
        },
        error: (err) => {
          this.errorTabla.set(extraerMensajeErrorHttp(err));
          this.cargando.set(false);
        },
      });
  }

  alCambiarPaginacion(evento: CambioPaginacionEvento): void {
    this.page.set(evento.page);
    this.limit.set(evento.limit);
    this.cargarEntes();
  }

  alCambiarOrden(evento: CambioOrdenEvento): void {
    this.sortBy.set(evento.sortBy || 'denominacion');
    this.order.set(evento.order);
    this.page.set(1);
    this.cargarEntes();
  }

  alBuscar(valor: string): void {
    this.busqueda.set(valor);
    this.page.set(1);
    this.cargarEntes();
  }

  alCambiarFiltroNivel(nivel: string): void {
    this.filtroNivel.set((nivel as NivelTerritorial | '') ?? '');
    this.page.set(1);
    this.cargarEntes();
  }

  alCambiarFiltroEstado(idRaw: string): void {
    const idEstado = idRaw ? Number(idRaw) : null;
    this.filtroEstadoId.set(idEstado);
    this.filtroMunicipioId.set(null);
    this.municipiosFiltro.set([]);
    this.page.set(1);

    if (idEstado) {
      this.catalogoService.listarMunicipiosPorEstado(idEstado, { limit: 100 }).subscribe({
        next: (res) => this.municipiosFiltro.set(res.data),
      });
    }
    this.cargarEntes();
  }

  alCambiarFiltroMunicipio(idRaw: string): void {
    this.filtroMunicipioId.set(idRaw ? Number(idRaw) : null);
    this.page.set(1);
    this.cargarEntes();
  }

  limpiarFiltros(): void {
    this.filtroNivel.set('');
    this.filtroEstadoId.set(null);
    this.filtroMunicipioId.set(null);
    this.municipiosFiltro.set([]);
    this.busqueda.set('');
    this.page.set(1);
    this.cargarEntes();
  }

  // =========================================================================
  // CREAR / EDITAR ENTE
  // =========================================================================

  abrirModalNuevo(): void {
    this.enteEditando.set(null);
    this.formRif.set('');
    this.formDenominacion.set('');
    this.formNivel.set('municipal');
    this.formFuncionario.set('');
    this.formDecreto.set('');
    this.formContrasena.set('');
    this.mostrarContrasena.set(false);
    this.formMunicipiosIds.set([]);
    this.formEtiquetasMunicipios.set({});
    this.modalEstadoFiltroId.set(null);
    this.modalBusquedaMunicipio.set('');
    this.errorModalFormulario.set(null);
    this.modalFormularioAbierto.set(true);
    this.cargarMunicipiosSelectorFormulario(null);
  }

  abrirModalEditar(ente: EnteResumen): void {
    this.errorModalFormulario.set(null);
    this.mostrarContrasena.set(false);
    this.modalEstadoFiltroId.set(null);
    this.modalBusquedaMunicipio.set('');

    this.entesService.obtenerEnte(ente.id).subscribe({
      next: (detalle) => {
        this.enteEditando.set(detalle);
        this.formRif.set(detalle.rif);
        this.formDenominacion.set(detalle.denominacion);
        this.formNivel.set(detalle.nivelTerritorial);
        this.formFuncionario.set(detalle.funcionarioEnlace);
        this.formDecreto.set(detalle.decretoAdscripcion);
        this.formContrasena.set('');
        this.formMunicipiosIds.set(detalle.competencias.map((c) => c.idMunicipio));

        const mapa: Record<number, string> = {};
        for (const comp of detalle.competencias) {
          mapa[comp.idMunicipio] = `${comp.nombreMunicipio} (${comp.nombreEstado})`;
        }
        this.formEtiquetasMunicipios.set(mapa);
        this.modalFormularioAbierto.set(true);
        this.cargarMunicipiosSelectorFormulario(null);
      },
      error: (err) => {
        this.errorTabla.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  cargarMunicipiosSelectorFormulario(idEstado: number | null): void {
    this.modalEstadoFiltroId.set(idEstado);
    const peticion = idEstado
      ? this.catalogoService.listarMunicipiosPorEstado(idEstado, { limit: 100 })
      : this.catalogoService.listarTodosMunicipios({ limit: 100 });

    peticion.subscribe({
      next: (res) => {
        this.modalMunicipiosOpciones.set(res.data);
        const mapa = { ...this.formEtiquetasMunicipios() };
        for (const m of res.data) {
          mapa[m.id] = `${m.nombre} (${m.nombreEstado})`;
        }
        this.formEtiquetasMunicipios.set(mapa);
      },
    });
  }

  alternarMunicipioFormulario(mun: MunicipioResumen): void {
    const actual = this.formMunicipiosIds();
    const mapa = { ...this.formEtiquetasMunicipios() };
    mapa[mun.id] = `${mun.nombre} (${mun.nombreEstado})`;
    this.formEtiquetasMunicipios.set(mapa);

    if (actual.includes(mun.id)) {
      this.formMunicipiosIds.set(actual.filter((id) => id !== mun.id));
    } else {
      this.formMunicipiosIds.set([...actual, mun.id]);
    }
  }

  guardarEnte(): void {
    const rif = this.formRif().trim().toUpperCase();
    const denominacion = this.formDenominacion().trim();
    const nivelTerritorial = this.formNivel();
    const funcionarioEnlace = this.formFuncionario().trim();
    const decretoAdscripcion = this.formDecreto().trim();
    const contrasena = this.formContrasena();
    const editando = this.enteEditando();

    if (!editando && (!rif || !REGEX_RIF.test(rif))) {
      this.errorModalFormulario.set(
        'Indica un RIF institucional válido (ej. G-20004111-3).',
      );
      return;
    }
    if (!denominacion) {
      this.errorModalFormulario.set('Escribe la denominación oficial del ente.');
      return;
    }
    if (!funcionarioEnlace) {
      this.errorModalFormulario.set('Indica el funcionario designado como enlace.');
      return;
    }
    if (!decretoAdscripcion) {
      this.errorModalFormulario.set('Indica el decreto oficial de adscripción patrimonial.');
      return;
    }
    if (!editando && contrasena.length === 0) {
      this.errorModalFormulario.set('Indica la contraseña inicial de acceso.');
      return;
    }

    this.guardandoEnte.set(true);
    this.errorModalFormulario.set(null);

    if (!editando) {
      this.entesService
        .crearEnte({
          rif,
          denominacion,
          nivelTerritorial,
          funcionarioEnlace,
          decretoAdscripcion,
          contrasena,
          municipiosIds: this.formMunicipiosIds(),
        })
        .subscribe({
          next: (creado) => {
            this.guardandoEnte.set(false);
            this.modalFormularioAbierto.set(false);
            this.mostrarToast(`Ente público «${creado.denominacion}» registrado.`);
            this.cargarEntes();
          },
          error: (err) => {
            this.guardandoEnte.set(false);
            this.errorModalFormulario.set(extraerMensajeErrorHttp(err));
          },
        });
      return;
    }

    const payload: ActualizarEntePayload = {
      denominacion,
      nivelTerritorial,
      funcionarioEnlace,
      decretoAdscripcion,
      municipiosIds: this.formMunicipiosIds(),
    };
    if (contrasena.length > 0) {
      payload.contrasena = contrasena;
    }

    this.entesService.actualizarEnte(editando.id, payload).subscribe({
      next: (actualizado) => {
        this.guardandoEnte.set(false);
        this.modalFormularioAbierto.set(false);
        this.mostrarToast(`Ente público «${actualizado.denominacion}» actualizado.`);
        this.cargarEntes();
      },
      error: (err) => {
        this.guardandoEnte.set(false);
        this.errorModalFormulario.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  // =========================================================================
  // MODAL GESTIONAR COMPETENCIAS
  // =========================================================================

  abrirModalCompetencias(ente: EnteResumen): void {
    this.errorModalCompetencias.set(null);
    this.compEstadoFiltroId.set(null);
    this.compBusquedaMunicipio.set('');

    this.entesService.obtenerEnte(ente.id).subscribe({
      next: (detalle) => {
        this.enteCompetencias.set(detalle);
        this.compMunicipiosIds.set(detalle.competencias.map((c) => c.idMunicipio));
        const mapa: Record<number, string> = {};
        for (const comp of detalle.competencias) {
          mapa[comp.idMunicipio] = `${comp.nombreMunicipio} (${comp.nombreEstado})`;
        }
        this.compEtiquetasMunicipios.set(mapa);
        this.modalCompetenciasAbierto.set(true);
        this.cargarMunicipiosSelectorCompetencias(null);
      },
      error: (err) => {
        this.errorTabla.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  cargarMunicipiosSelectorCompetencias(idEstado: number | null): void {
    this.compEstadoFiltroId.set(idEstado);
    const peticion = idEstado
      ? this.catalogoService.listarMunicipiosPorEstado(idEstado, { limit: 100 })
      : this.catalogoService.listarTodosMunicipios({ limit: 100 });

    peticion.subscribe({
      next: (res) => {
        this.compMunicipiosOpciones.set(res.data);
        const mapa = { ...this.compEtiquetasMunicipios() };
        for (const m of res.data) {
          mapa[m.id] = `${m.nombre} (${m.nombreEstado})`;
        }
        this.compEtiquetasMunicipios.set(mapa);
      },
    });
  }

  alternarMunicipioCompetencia(mun: MunicipioResumen): void {
    const actual = this.compMunicipiosIds();
    const mapa = { ...this.compEtiquetasMunicipios() };
    mapa[mun.id] = `${mun.nombre} (${mun.nombreEstado})`;
    this.compEtiquetasMunicipios.set(mapa);

    if (actual.includes(mun.id)) {
      this.compMunicipiosIds.set(actual.filter((id) => id !== mun.id));
    } else {
      this.compMunicipiosIds.set([...actual, mun.id]);
    }
  }

  quitarChipCompetencia(idMunicipio: number): void {
    this.compMunicipiosIds.update((lista) => lista.filter((id) => id !== idMunicipio));
  }

  guardarCompetencias(): void {
    const ente = this.enteCompetencias();
    if (!ente) return;

    this.guardandoCompetencias.set(true);
    this.errorModalCompetencias.set(null);

    this.entesService.sincronizarCompetencias(ente.id, this.compMunicipiosIds()).subscribe({
      next: () => {
        this.guardandoCompetencias.set(false);
        this.modalCompetenciasAbierto.set(false);
        this.mostrarToast('Competencias municipales actualizadas.');
        this.cargarEntes();
      },
      error: (err) => {
        this.guardandoCompetencias.set(false);
        this.errorModalCompetencias.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  // =========================================================================
  // BAJA DE ENTE PÚBLICO
  // =========================================================================

  solicitarEliminar(ente: EnteResumen): void {
    this.errorModalEliminar.set(null);
    this.enteEliminando.set(ente);
  }

  confirmarEliminacion(): void {
    const ente = this.enteEliminando();
    if (!ente) return;

    this.eliminando.set(true);
    this.errorModalEliminar.set(null);

    this.entesService.eliminarEnte(ente.id).subscribe({
      next: () => {
        this.eliminando.set(false);
        this.enteEliminando.set(null);
        this.mostrarToast(`Ente «${ente.denominacion}» eliminado.`);
        this.cargarEntes();
      },
      error: (err) => {
        this.eliminando.set(false);
        this.errorModalEliminar.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  private mostrarToast(mensaje: string): void {
    this.toastExito.set(mensaje);
    if (this.temporizadorToast) clearTimeout(this.temporizadorToast);
    this.temporizadorToast = setTimeout(() => this.toastExito.set(null), 4500);
  }
}
