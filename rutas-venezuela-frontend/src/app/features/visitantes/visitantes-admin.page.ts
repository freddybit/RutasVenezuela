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
import { Router } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';
import {
  CambioOrdenEvento,
  CambioPaginacionEvento,
  ColumnaTabla,
  DataTableComponent,
} from '../../shared/components/data-table/data-table.component';
import { OrdenDireccion } from '../../shared/models/paginacion.model';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import {
  InsigniaCatalogoItem,
  RangoExploradorCatalogoItem,
  RutaCatalogoLigera,
  TipoReglaInsignia,
} from '../pasaporte/models/pasaporte.model';
import { PasaporteService } from '../pasaporte/services/pasaporte.service';
import { CatalogoAccionesCellComponent } from './components/catalogo-acciones-cell.component';
import { VisitanteAccionesCellComponent } from './components/visitante-acciones-cell.component';
import {
  EstadoCuentaVisitante,
  GRUPOS_SANGUINEOS,
  GrupoSanguineo,
  VisitanteResumen,
} from './models/visitante.model';
import { VisitantesService } from './services/visitantes.service';

type PestanaAdmin = 'visitantes' | 'rangos' | 'insignias';

@Component({
  selector: 'app-visitantes-admin-page',
  standalone: true,
  imports: [FormsModule, DataTableComponent],
  templateUrl: './visitantes-admin.page.html',
})
export class VisitantesAdminPageComponent implements OnInit {
  private readonly visitantesService = inject(VisitantesService);
  private readonly pasaporteService = inject(PasaporteService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;

  readonly gruposSanguineos = GRUPOS_SANGUINEOS;
  readonly pestanaActiva = signal<PestanaAdmin>('visitantes');
  readonly toastExito = signal<string | null>(null);

  // =========================================================================
  // PESTAÑA 1: VISITANTES
  // =========================================================================
  readonly visitantes = signal<VisitanteResumen[]>([]);
  readonly totalVisitantes = signal(0);
  readonly pageVis = signal(1);
  readonly limitVis = signal(20);
  readonly sortByVis = signal('apellidos');
  readonly orderVis = signal<OrdenDireccion>('ASC');
  readonly qVis = signal('');
  readonly filtroEstadoVis = signal<EstadoCuentaVisitante | ''>('');
  readonly filtroGrupoVis = signal<GrupoSanguineo | ''>('');
  readonly filtroAccesibilidadVis = signal<'true' | 'false' | ''>('');
  readonly cargandoVis = signal(false);
  readonly errorVis = signal<string | null>(null);

  readonly tieneFiltrosVis = computed(
    () =>
      this.filtroEstadoVis() !== '' ||
      this.filtroGrupoVis() !== '' ||
      this.filtroAccesibilidadVis() !== '',
  );

  readonly columnasVisitantes: readonly ColumnaTabla<VisitanteResumen>[] = [
    {
      id: 'cedulaPasaporte',
      accessorKey: 'cedulaPasaporte',
      header: 'Cédula / Pasaporte',
      enableSorting: true,
    },
    {
      id: 'apellidos',
      accessorFn: (row) => `${row.apellidos}, ${row.nombres}`,
      header: 'Visitante',
      enableSorting: true,
    },
    {
      id: 'paisOrigen',
      accessorFn: (row) => `${row.paisOrigen} (${row.idiomaNativo})`,
      header: 'País / Idioma',
      enableSorting: true,
    },
    {
      id: 'grupoSanguineo',
      accessorKey: 'grupoSanguineo',
      header: 'Grupo',
      enableSorting: false,
    },
    {
      id: 'rango',
      accessorFn: (row) => `${row.codigoPasaporte ?? '—'} · ${row.rangoActual ?? 'Novato'}`,
      header: 'Pasaporte / Rango',
      enableSorting: true,
    },
    {
      id: 'sellosValidos',
      accessorKey: 'sellosValidos',
      header: 'Sellos',
      enableSorting: true,
    },
    {
      id: 'estadoCuenta',
      accessorKey: 'estadoCuenta',
      header: 'Estado',
      enableSorting: true,
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(VisitanteAccionesCellComponent, {
          inputs: { visitante: row.original },
          outputs: {
            verPasaporte: (v) => void this.router.navigate(['/pasaporte'], { queryParams: { visitante: v.id } }),
            editar: (v) => this.abrirModalEditarVisitante(v),
            alternarEstado: (v) => this.solicitarCambioEstado(v),
          },
        }),
    },
  ];

  // Modal Crear/Editar Visitante
  readonly modalVisAbierto = signal(false);
  readonly editandoVisId = signal<number | null>(null);
  readonly formVisCedula = signal('');
  readonly formVisNombres = signal('');
  readonly formVisApellidos = signal('');
  readonly formVisPais = signal('Venezuela');
  readonly formVisIdioma = signal('Español');
  readonly formVisTelefono = signal('');
  readonly formVisGrupo = signal<GrupoSanguineo>('O+');
  readonly formVisAccesibilidad = signal('');
  readonly formVisContrasena = signal('');
  readonly guardandoVis = signal(false);
  readonly errorModalVis = signal<string | null>(null);

  // Modal Confirmar Estado
  readonly visitanteCambioEstado = signal<VisitanteResumen | null>(null);
  readonly cambiandoEstadoVis = signal(false);

  // =========================================================================
  // PESTAÑA 2: RANGOS DE EXPLORADOR
  // =========================================================================
  readonly rangos = signal<RangoExploradorCatalogoItem[]>([]);
  readonly totalRangos = signal(0);
  readonly pageRangos = signal(1);
  readonly limitRangos = signal(20);
  readonly sortByRangos = signal('sellosMinimos');
  readonly orderRangos = signal<OrdenDireccion>('ASC');
  readonly qRangos = signal('');
  readonly cargandoRangos = signal(false);
  readonly errorRangos = signal<string | null>(null);

  readonly columnasRangos: readonly ColumnaTabla<RangoExploradorCatalogoItem>[] = [
    {
      id: 'nombreRango',
      accessorKey: 'nombreRango',
      header: 'Nombre del rango',
      enableSorting: true,
    },
    {
      id: 'sellosMinimos',
      accessorKey: 'sellosMinimos',
      header: 'Sellos mínimos',
      enableSorting: true,
    },
    {
      id: 'totalPasaportes',
      accessorKey: 'totalPasaportes',
      header: 'Pasaportes en este rango',
      enableSorting: true,
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(CatalogoAccionesCellComponent, {
          inputs: {
            deshabilitarEliminar: row.original.sellosMinimos === 0 || row.original.totalPasaportes > 0,
            motivoDeshabilitado:
              row.original.sellosMinimos === 0
                ? 'Rango inicial obligatorio ([RR-62])'
                : row.original.totalPasaportes > 0
                  ? 'En uso por pasaportes activos'
                  : '',
          },
          outputs: {
            editar: () => this.abrirModalEditarRango(row.original),
            eliminar: () => this.rangoAEliminar.set(row.original),
          },
        }),
    },
  ];

  readonly modalRangoAbierto = signal(false);
  readonly editandoRangoId = signal<number | null>(null);
  readonly formRangoNombre = signal('');
  readonly formRangoSellos = signal(0);
  readonly guardandoRango = signal(false);
  readonly errorModalRango = signal<string | null>(null);
  readonly rangoAEliminar = signal<RangoExploradorCatalogoItem | null>(null);
  readonly eliminandoRango = signal(false);

  // =========================================================================
  // PESTAÑA 3: INSIGNIAS TURÍSTICAS
  // =========================================================================
  readonly insignias = signal<InsigniaCatalogoItem[]>([]);
  readonly totalInsignias = signal(0);
  readonly pageInsignias = signal(1);
  readonly limitInsignias = signal(20);
  readonly sortByInsignias = signal('titulo');
  readonly orderInsignias = signal<OrdenDireccion>('ASC');
  readonly qInsignias = signal('');
  readonly filtroTipoInsignia = signal<TipoReglaInsignia | ''>('');
  readonly cargandoInsignias = signal(false);
  readonly errorInsignias = signal<string | null>(null);
  readonly rutasCatalogo = signal<RutaCatalogoLigera[]>([]);

  readonly columnasInsignias: readonly ColumnaTabla<InsigniaCatalogoItem>[] = [
    {
      id: 'titulo',
      accessorKey: 'tituloInsignia',
      header: 'Título',
      enableSorting: true,
    },
    {
      id: 'tipoRegla',
      accessorKey: 'tipoRegla',
      header: 'Regla',
      enableSorting: true,
    },
    {
      id: 'condicion',
      accessorFn: (row) =>
        row.tipoRegla === 'categoría'
          ? `${row.cantidadSellos ?? 1} sellos en "${row.categoriaRequerida ?? ''}"`
          : `Completar ruta: ${row.nombreRecorrido ?? '#' + row.idRutaTuristica}`,
      header: 'Condición',
      enableSorting: false,
    },
    {
      id: 'totalObtenidas',
      accessorKey: 'totalObtenidas',
      header: 'Logros otorgados',
      enableSorting: true,
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(CatalogoAccionesCellComponent, {
          inputs: {
            deshabilitarEliminar: row.original.totalObtenidas > 0,
            motivoDeshabilitado:
              row.original.totalObtenidas > 0 ? 'Ya fue otorgada a visitantes' : '',
          },
          outputs: {
            editar: () => this.abrirModalEditarInsignia(row.original),
            eliminar: () => this.insigniaAEliminar.set(row.original),
          },
        }),
    },
  ];

  readonly modalInsigniaAbierto = signal(false);
  readonly editandoInsigniaId = signal<number | null>(null);
  readonly formInsTitulo = signal('');
  readonly formInsDescripcion = signal('');
  readonly formInsIcono = signal('workspace_premium');
  readonly formInsTipoRegla = signal<TipoReglaInsignia>('categoría');
  readonly formInsCategoria = signal('');
  readonly formInsCantidad = signal(1);
  readonly formInsIdRuta = signal<number | null>(null);
  readonly guardandoInsignia = signal(false);
  readonly errorModalInsignia = signal<string | null>(null);
  readonly insigniaAEliminar = signal<InsigniaCatalogoItem | null>(null);
  readonly eliminandoInsignia = signal(false);

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.modalVisAbierto()) {
      this.modalVisAbierto.set(false);
    } else if (this.visitanteCambioEstado()) {
      this.visitanteCambioEstado.set(null);
    } else if (this.modalRangoAbierto()) {
      this.modalRangoAbierto.set(false);
    } else if (this.rangoAEliminar()) {
      this.rangoAEliminar.set(null);
    } else if (this.modalInsigniaAbierto()) {
      this.modalInsigniaAbierto.set(false);
    } else if (this.insigniaAEliminar()) {
      this.insigniaAEliminar.set(null);
    }
  }

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorToast !== null) {
        clearTimeout(this.temporizadorToast);
      }
    });
    this.cargarVisitantes();
  }

  cambiarPestana(pestana: PestanaAdmin): void {
    this.pestanaActiva.set(pestana);
    if (pestana === 'visitantes' && this.visitantes().length === 0) {
      this.cargarVisitantes();
    } else if (pestana === 'rangos' && this.rangos().length === 0) {
      this.cargarRangos();
    } else if (pestana === 'insignias') {
      if (this.insignias().length === 0) {
        this.cargarInsignias();
      }
      if (this.rutasCatalogo().length === 0) {
        this.pasaporteService.listarRutasCatalogo().subscribe({
          next: (rutas) => this.rutasCatalogo.set(rutas),
        });
      }
    }
  }

  // --- Acciones Visitantes ---
  cargarVisitantes(): void {
    this.cargandoVis.set(true);
    this.errorVis.set(null);
    this.visitantesService
      .listarVisitantes({
        page: this.pageVis(),
        limit: this.limitVis(),
        sortBy: this.sortByVis(),
        order: this.orderVis(),
        q: this.qVis(),
        estadoCuenta: this.filtroEstadoVis(),
        grupoSanguineo: this.filtroGrupoVis(),
        conAccesibilidad: this.filtroAccesibilidadVis(),
      })
      .subscribe({
        next: (res) => {
          this.visitantes.set(res.data);
          this.totalVisitantes.set(res.meta.total);
          this.cargandoVis.set(false);
        },
        error: (err) => {
          this.cargandoVis.set(false);
          this.errorVis.set(extraerMensajeErrorHttp(err, 'No se pudo cargar el listado de visitantes.'));
        },
      });
  }

  alCambiarPaginacionVis(ev: CambioPaginacionEvento): void {
    this.pageVis.set(ev.page);
    this.limitVis.set(ev.limit);
    this.cargarVisitantes();
  }

  alCambiarOrdenVis(ev: CambioOrdenEvento): void {
    this.sortByVis.set(ev.sortBy || 'apellidos');
    this.orderVis.set(ev.order);
    this.pageVis.set(1);
    this.cargarVisitantes();
  }

  alBuscarVis(q: string): void {
    this.qVis.set(q);
    this.pageVis.set(1);
    this.cargarVisitantes();
  }

  limpiarFiltrosVis(): void {
    this.qVis.set('');
    this.filtroEstadoVis.set('');
    this.filtroGrupoVis.set('');
    this.filtroAccesibilidadVis.set('');
    this.pageVis.set(1);
    this.cargarVisitantes();
  }

  abrirModalNuevoVisitante(): void {
    this.editandoVisId.set(null);
    this.formVisCedula.set('');
    this.formVisNombres.set('');
    this.formVisApellidos.set('');
    this.formVisPais.set('Venezuela');
    this.formVisIdioma.set('Español');
    this.formVisTelefono.set('');
    this.formVisGrupo.set('O+');
    this.formVisAccesibilidad.set('');
    this.formVisContrasena.set('');
    this.errorModalVis.set(null);
    this.modalVisAbierto.set(true);
  }

  abrirModalEditarVisitante(v: VisitanteResumen): void {
    this.editandoVisId.set(v.id);
    this.formVisCedula.set(v.cedulaPasaporte);
    this.formVisNombres.set(v.nombres);
    this.formVisApellidos.set(v.apellidos);
    this.formVisPais.set(v.paisOrigen);
    this.formVisIdioma.set(v.idiomaNativo);
    this.formVisTelefono.set(v.telefonoEmergencia);
    this.formVisGrupo.set(v.grupoSanguineo);
    this.formVisAccesibilidad.set(v.especificacionesAccesibilidad ?? '');
    this.formVisContrasena.set('');
    this.errorModalVis.set(null);
    this.modalVisAbierto.set(true);
  }

  guardarVisitante(): void {
    this.errorModalVis.set(null);
    const editId = this.editandoVisId();
    const cedula = this.formVisCedula().trim();
    const nombres = this.formVisNombres().trim();
    const apellidos = this.formVisApellidos().trim();
    const pais = this.formVisPais().trim();
    const idioma = this.formVisIdioma().trim();
    const telefono = this.formVisTelefono().trim();
    const pass = this.formVisContrasena();

    if ((!editId && !cedula) || !nombres || !apellidos || !pais || !idioma || !telefono) {
      this.errorModalVis.set('Completa todos los campos obligatorios del visitante.');
      return;
    }
    if (!editId && pass.length < 4) {
      this.errorModalVis.set('La contraseña inicial debe tener al menos 4 caracteres.');
      return;
    }
    if (editId && pass.length > 0 && pass.length < 4) {
      this.errorModalVis.set('La nueva contraseña debe tener al menos 4 caracteres.');
      return;
    }

    this.guardandoVis.set(true);
    if (!editId) {
      this.visitantesService
        .crearVisitante({
          cedulaPasaporte: cedula,
          nombres,
          apellidos,
          paisOrigen: pais,
          idiomaNativo: idioma,
          telefonoEmergencia: telefono,
          grupoSanguineo: this.formVisGrupo(),
          especificacionesAccesibilidad: this.formVisAccesibilidad().trim() || undefined,
          contrasena: pass,
        })
        .subscribe({
          next: (creado) => {
            this.guardandoVis.set(false);
            this.modalVisAbierto.set(false);
            this.cargarVisitantes();
            this.mostrarToast(
              `Visitante registrado con pasaporte ${creado.codigoPasaporte ?? ''} ([RR-62]).`,
            );
          },
          error: (err) => {
            this.guardandoVis.set(false);
            this.errorModalVis.set(extraerMensajeErrorHttp(err, 'No se pudo crear el visitante.'));
          },
        });
      return;
    }

    this.visitantesService
      .actualizarVisitante(editId, {
        nombres,
        apellidos,
        paisOrigen: pais,
        idiomaNativo: idioma,
        telefonoEmergencia: telefono,
        grupoSanguineo: this.formVisGrupo(),
        especificacionesAccesibilidad: this.formVisAccesibilidad().trim() || null,
        nuevaContrasena: pass.length > 0 ? pass : undefined,
      })
      .subscribe({
        next: () => {
          this.guardandoVis.set(false);
          this.modalVisAbierto.set(false);
          this.cargarVisitantes();
          this.mostrarToast('Ficha del visitante actualizada correctamente.');
        },
        error: (err) => {
          this.guardandoVis.set(false);
          this.errorModalVis.set(extraerMensajeErrorHttp(err, 'No se pudo actualizar el visitante.'));
        },
      });
  }

  solicitarCambioEstado(v: VisitanteResumen): void {
    this.visitanteCambioEstado.set(v);
  }

  confirmarCambioEstado(): void {
    const v = this.visitanteCambioEstado();
    if (!v) {
      return;
    }
    const nuevoEstado: EstadoCuentaVisitante = v.estadoCuenta === 'activo' ? 'inactivo' : 'activo';
    this.cambiandoEstadoVis.set(true);

    this.visitantesService.cambiarEstado(v.id, nuevoEstado).subscribe({
      next: () => {
        this.cambiandoEstadoVis.set(false);
        this.visitanteCambioEstado.set(null);
        this.cargarVisitantes();
        this.mostrarToast(
          `Cuenta y pasaporte sincronizados en estado "${nuevoEstado}" ([RR-63]).`,
        );
      },
      error: (err) => {
        this.cambiandoEstadoVis.set(false);
        this.visitanteCambioEstado.set(null);
        this.errorVis.set(extraerMensajeErrorHttp(err, 'No se pudo cambiar el estado de la cuenta.'));
      },
    });
  }

  // --- Acciones Rangos ---
  cargarRangos(): void {
    this.cargandoRangos.set(true);
    this.errorRangos.set(null);
    this.pasaporteService
      .listarRangos({
        page: this.pageRangos(),
        limit: this.limitRangos(),
        sortBy: this.sortByRangos(),
        order: this.orderRangos(),
        q: this.qRangos(),
      })
      .subscribe({
        next: (res) => {
          this.rangos.set(res.data);
          this.totalRangos.set(res.meta.total);
          this.cargandoRangos.set(false);
        },
        error: (err) => {
          this.cargandoRangos.set(false);
          this.errorRangos.set(extraerMensajeErrorHttp(err, 'No se pudieron cargar los rangos.'));
        },
      });
  }

  abrirModalNuevoRango(): void {
    this.editandoRangoId.set(null);
    this.formRangoNombre.set('');
    this.formRangoSellos.set(1);
    this.errorModalRango.set(null);
    this.modalRangoAbierto.set(true);
  }

  abrirModalEditarRango(r: RangoExploradorCatalogoItem): void {
    this.editandoRangoId.set(r.id);
    this.formRangoNombre.set(r.nombreRango);
    this.formRangoSellos.set(r.sellosMinimos);
    this.errorModalRango.set(null);
    this.modalRangoAbierto.set(true);
  }

  guardarRango(): void {
    this.errorModalRango.set(null);
    const nombre = this.formRangoNombre().trim();
    const sellos = Number(this.formRangoSellos());
    if (!nombre || Number.isNaN(sellos) || sellos < 0) {
      this.errorModalRango.set('Indica un nombre válido y sellos mínimos >= 0.');
      return;
    }

    this.guardandoRango.set(true);
    const editId = this.editandoRangoId();
    const peticion$ = editId
      ? this.pasaporteService.actualizarRango(editId, { nombreRango: nombre, sellosMinimos: sellos })
      : this.pasaporteService.crearRango({ nombreRango: nombre, sellosMinimos: sellos });

    peticion$.subscribe({
      next: () => {
        this.guardandoRango.set(false);
        this.modalRangoAbierto.set(false);
        this.cargarRangos();
        this.mostrarToast(editId ? 'Rango actualizado.' : 'Rango creado correctamente.');
      },
      error: (err) => {
        this.guardandoRango.set(false);
        this.errorModalRango.set(extraerMensajeErrorHttp(err, 'No se pudo guardar el rango.'));
      },
    });
  }

  confirmarEliminarRango(): void {
    const rango = this.rangoAEliminar();
    if (!rango) {
      return;
    }
    this.eliminandoRango.set(true);
    this.pasaporteService.eliminarRango(rango.id).subscribe({
      next: (res) => {
        this.eliminandoRango.set(false);
        this.rangoAEliminar.set(null);
        this.cargarRangos();
        this.mostrarToast(res.mensaje);
      },
      error: (err) => {
        this.eliminandoRango.set(false);
        this.rangoAEliminar.set(null);
        this.errorRangos.set(extraerMensajeErrorHttp(err, 'No se pudo eliminar el rango.'));
      },
    });
  }

  // --- Acciones Insignias ---
  cargarInsignias(): void {
    this.cargandoInsignias.set(true);
    this.errorInsignias.set(null);
    this.pasaporteService
      .listarInsignias({
        page: this.pageInsignias(),
        limit: this.limitInsignias(),
        sortBy: this.sortByInsignias(),
        order: this.orderInsignias(),
        q: this.qInsignias(),
        tipoRegla: this.filtroTipoInsignia(),
      })
      .subscribe({
        next: (res) => {
          this.insignias.set(res.data);
          this.totalInsignias.set(res.meta.total);
          this.cargandoInsignias.set(false);
        },
        error: (err) => {
          this.cargandoInsignias.set(false);
          this.errorInsignias.set(
            extraerMensajeErrorHttp(err, 'No se pudo cargar el catálogo de insignias.'),
          );
        },
      });
  }

  abrirModalNuevaInsignia(): void {
    this.editandoInsigniaId.set(null);
    this.formInsTitulo.set('');
    this.formInsDescripcion.set('');
    this.formInsIcono.set('workspace_premium');
    this.formInsTipoRegla.set('categoría');
    this.formInsCategoria.set('');
    this.formInsCantidad.set(1);
    this.formInsIdRuta.set(this.rutasCatalogo()[0]?.id ?? null);
    this.errorModalInsignia.set(null);
    this.modalInsigniaAbierto.set(true);
  }

  abrirModalEditarInsignia(ins: InsigniaCatalogoItem): void {
    this.editandoInsigniaId.set(ins.id);
    this.formInsTitulo.set(ins.tituloInsignia);
    this.formInsDescripcion.set(ins.descripcion);
    this.formInsIcono.set(ins.icono);
    this.formInsTipoRegla.set(ins.tipoRegla);
    this.formInsCategoria.set(ins.categoriaRequerida ?? '');
    this.formInsCantidad.set(ins.cantidadSellos ?? 1);
    this.formInsIdRuta.set(ins.idRutaTuristica ?? this.rutasCatalogo()[0]?.id ?? null);
    this.errorModalInsignia.set(null);
    this.modalInsigniaAbierto.set(true);
  }

  guardarInsignia(): void {
    this.errorModalInsignia.set(null);
    const titulo = this.formInsTitulo().trim();
    const descripcion = this.formInsDescripcion().trim();
    const tipoRegla = this.formInsTipoRegla();

    if (!titulo || !descripcion) {
      this.errorModalInsignia.set('El título y la descripción son obligatorios.');
      return;
    }

    if (tipoRegla === 'categoría' && (!this.formInsCategoria().trim() || this.formInsCantidad() < 1)) {
      this.errorModalInsignia.set('Indica la categoría requerida y una cantidad >= 1 ([RR-66]).');
      return;
    }
    if (tipoRegla === 'ruta' && !this.formInsIdRuta()) {
      this.errorModalInsignia.set('Selecciona la ruta turística requerida ([RR-66]).');
      return;
    }

    const payload =
      tipoRegla === 'categoría'
        ? {
            tituloInsignia: titulo,
            descripcion,
            icono: this.formInsIcono().trim() || 'workspace_premium',
            tipoRegla,
            categoriaRequerida: this.formInsCategoria().trim().toLowerCase(),
            cantidadSellos: Number(this.formInsCantidad()),
            idRutaTuristica: null,
          }
        : {
            tituloInsignia: titulo,
            descripcion,
            icono: this.formInsIcono().trim() || 'route',
            tipoRegla,
            categoriaRequerida: null,
            cantidadSellos: null,
            idRutaTuristica: Number(this.formInsIdRuta()),
          };

    this.guardandoInsignia.set(true);
    const editId = this.editandoInsigniaId();
    const peticion$ = editId
      ? this.pasaporteService.actualizarInsignia(editId, payload)
      : this.pasaporteService.crearInsignia(payload);

    peticion$.subscribe({
      next: () => {
        this.guardandoInsignia.set(false);
        this.modalInsigniaAbierto.set(false);
        this.cargarInsignias();
        this.mostrarToast(editId ? 'Insignia actualizada.' : 'Insignia creada correctamente.');
      },
      error: (err) => {
        this.guardandoInsignia.set(false);
        this.errorModalInsignia.set(
          extraerMensajeErrorHttp(err, 'No se pudo guardar la insignia.'),
        );
      },
    });
  }

  confirmarEliminarInsignia(): void {
    const ins = this.insigniaAEliminar();
    if (!ins) {
      return;
    }
    this.eliminandoInsignia.set(true);
    this.pasaporteService.eliminarInsignia(ins.id).subscribe({
      next: (res) => {
        this.eliminandoInsignia.set(false);
        this.insigniaAEliminar.set(null);
        this.cargarInsignias();
        this.mostrarToast(res.mensaje);
      },
      error: (err) => {
        this.eliminandoInsignia.set(false);
        this.insigniaAEliminar.set(null);
        this.errorInsignias.set(extraerMensajeErrorHttp(err, 'No se pudo eliminar la insignia.'));
      },
    });
  }

  private mostrarToast(mensaje: string): void {
    this.toastExito.set(mensaje);
    if (this.temporizadorToast !== null) {
      clearTimeout(this.temporizadorToast);
    }
    this.temporizadorToast = setTimeout(() => this.toastExito.set(null), 4000);
  }
}
