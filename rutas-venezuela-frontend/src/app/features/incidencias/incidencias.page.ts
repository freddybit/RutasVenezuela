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
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { IncidenciaAccionesCellComponent } from './components/incidencia-acciones-cell.component';
import { IncidenciaBadgeCellComponent } from './components/incidencia-badge-cell.component';
import {
  EstadoOperativoIncidencia,
  FiltroIncidencias,
  HitoCatalogoIncidencia,
  IncidenciaDetalle,
  IncidenciaResumen,
  NivelSeveridadIncidencia,
  TipoAfectadoIncidencia,
  ViaCatalogoIncidencia,
} from './models/incidencia.model';
import { IncidenciasService } from './services/incidencias.service';

export type TabEstadoIncidencia = 'todas' | EstadoOperativoIncidencia;

@Component({
  selector: 'app-incidencias-page',
  standalone: true,
  imports: [FormsModule, RouterLink, DataTableComponent],
  templateUrl: './incidencias.page.html',
})
export class IncidenciasPageComponent implements OnInit {
  private readonly incidenciasService = inject(IncidenciasService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;

  readonly rolActual = this.authService.rolActual;
  readonly esEntePublico = computed(() => this.rolActual() === 'ente_publico');
  readonly puedeCrear = computed(() => {
    const rol = this.rolActual();
    return rol === 'visitante' || rol === 'guia' || rol === 'ente_publico';
  });

  readonly subtituloPagina = computed(() => {
    if (this.esEntePublico()) {
      return 'Supervisa reportes ciudadanos, valida incidencias en tu jurisdicción, registra prórrogas justificadas y formaliza cierres (REQ-18, REQ-19).';
    }
    if (this.puedeCrear()) {
      return 'Notifica obstáculos en hitos o tramos viales, edita tus reportes preliminares y haz seguimiento hasta su resolución.';
    }
    return 'Consulta en tiempo real los reportes de incidencias sobre hitos patrimoniales y tramos de vías turísticas.';
  });

  readonly toastExito = signal<string | null>(null);

  // Tabla principal (paginada y ordenable en servidor)
  readonly incidencias = signal<IncidenciaResumen[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limit = signal(10);
  readonly sortBy = signal('fechaDeteccion');
  readonly order = signal<OrdenDireccion>('DESC');
  readonly busqueda = signal('');
  readonly cargando = signal(false);
  readonly errorTabla = signal<string | null>(null);

  // Catálogos y filtros
  readonly hitosCatalogo = signal<HitoCatalogoIncidencia[]>([]);
  readonly viasCatalogo = signal<ViaCatalogoIncidencia[]>([]);
  readonly tabEstado = signal<TabEstadoIncidencia>('todas');
  readonly filtroSeveridad = signal<'' | NivelSeveridadIncidencia>('');
  readonly filtroTipoAfectado = signal<'' | TipoAfectadoIncidencia>('');
  readonly filtroHitoId = signal<number | null>(null);
  readonly filtroViaId = signal<number | null>(null);
  readonly filtroDesde = signal('');
  readonly filtroHasta = signal('');
  readonly filtroSoloMios = signal(false);
  readonly filtroCompetenciaMia = signal(false);
  readonly filtroSoloVencidas = signal(false);

  readonly hoyIso = this.obtenerFechaHoyIso();

  readonly tieneFiltrosActivos = computed(() => {
    return (
      this.tabEstado() !== 'todas' ||
      this.filtroSeveridad() !== '' ||
      this.filtroTipoAfectado() !== '' ||
      this.filtroHitoId() !== null ||
      this.filtroViaId() !== null ||
      this.filtroDesde() !== '' ||
      this.filtroHasta() !== '' ||
      this.filtroSoloMios() ||
      this.filtroCompetenciaMia() ||
      this.filtroSoloVencidas()
    );
  });

  readonly columnas: readonly ColumnaTabla<IncidenciaResumen>[] = [
    {
      id: 'numeroReporte',
      header: 'N.º',
      enableSorting: true,
      accessorFn: (row) => `#${String(row.numeroReporte).padStart(4, '0')}`,
    },
    {
      id: 'afectado',
      header: 'Afectado',
      enableSorting: false,
      accessorFn: (row) => this.formatearAfectadoCorto(row),
    },
    {
      id: 'nivelSeveridad',
      header: 'Severidad',
      enableSorting: true,
      cell: ({ row }) =>
        flexRenderComponent(IncidenciaBadgeCellComponent, {
          inputs: {
            tipo: 'severidad',
            severidad: row.original.nivelSeveridad,
          },
        }),
    },
    {
      id: 'estadoOperativo',
      header: 'Estado',
      enableSorting: true,
      cell: ({ row }) =>
        flexRenderComponent(IncidenciaBadgeCellComponent, {
          inputs: {
            tipo: 'estado',
            estado: row.original.estadoOperativo,
            estaVencido: row.original.estaVencido,
          },
        }),
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(IncidenciaAccionesCellComponent, {
          inputs: {
            incidencia: row.original,
            esEntePublico: this.esEntePublico(),
          },
          outputs: {
            verDetalle: (inc) => this.abrirDetalle(inc),
            editar: (inc) => this.abrirModalEditar(inc),
            verificar: (inc) => this.abrirModalVerificar(inc),
            prorrogar: (inc) => this.abrirModalProrrogar(inc),
            cerrar: (inc) => this.abrirModalCerrar(inc),
          },
        }),
    },
  ];

  // Modal Detalle
  readonly modalDetalleAbierto = signal(false);
  readonly cargandoDetalle = signal(false);
  readonly errorDetalle = signal<string | null>(null);
  readonly incidenciaDetalle = signal<IncidenciaDetalle | null>(null);

  // Modal Crear reporte
  readonly modalCrearAbierto = signal(false);
  readonly guardandoCrear = signal(false);
  readonly errorCrear = signal<string | null>(null);
  readonly formTipoAfectado = signal<TipoAfectadoIncidencia>('hito');
  readonly formHitoId = signal<number | null>(null);
  readonly formViaId = signal<number | null>(null);
  readonly formSeveridad = signal<NivelSeveridadIncidencia>('medio');
  readonly formFechaDeteccion = signal(this.obtenerFechaHoyIso());
  readonly formHoraDeteccion = signal(this.obtenerHoraActual());
  readonly formFechaResolucion = signal('');
  readonly formNarrativa = signal('');

  // Modal Editar reporte preliminar
  readonly modalEditarAbierto = signal(false);
  readonly cargandoEditar = signal(false);
  readonly guardandoEditar = signal(false);
  readonly errorEditar = signal<string | null>(null);
  readonly editandoId = signal<number | null>(null);
  readonly editandoNumero = signal<number | null>(null);
  readonly editSeveridad = signal<NivelSeveridadIncidencia>('medio');
  readonly editNarrativa = signal('');

  // Modal Verificar
  readonly modalVerificarAbierto = signal(false);
  readonly verificandoTarget = signal<IncidenciaResumen | null>(null);
  readonly guardandoVerificar = signal(false);
  readonly errorVerificar = signal<string | null>(null);
  readonly verificarFechaResolucion = signal('');
  readonly verificarSeveridad = signal<NivelSeveridadIncidencia>('medio');

  // Modal Prorrogar
  readonly modalProrrogarAbierto = signal(false);
  readonly prorrogandoTarget = signal<IncidenciaResumen | null>(null);
  readonly guardandoProrrogar = signal(false);
  readonly errorProrrogar = signal<string | null>(null);
  readonly prorrogaFecha = signal('');
  readonly prorrogaJustificacion = signal('');

  // Modal Cerrar
  readonly modalCerrarAbierto = signal(false);
  readonly cerrandoTarget = signal<IncidenciaResumen | null>(null);
  readonly guardandoCerrar = signal(false);
  readonly errorCerrar = signal<string | null>(null);

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorToast !== null) {
        clearTimeout(this.temporizadorToast);
      }
    });
  }

  ngOnInit(): void {
    this.cargarCatalogos();
    this.cargarIncidencias();
  }

  @HostListener('document:keydown.escape')
  manejarEscape(): void {
    if (this.modalCerrarAbierto()) {
      this.cerrarModalCerrar();
      return;
    }
    if (this.modalProrrogarAbierto()) {
      this.cerrarModalProrrogar();
      return;
    }
    if (this.modalVerificarAbierto()) {
      this.cerrarModalVerificar();
      return;
    }
    if (this.modalEditarAbierto()) {
      this.cerrarModalEditar();
      return;
    }
    if (this.modalCrearAbierto()) {
      this.cerrarModalCrear();
      return;
    }
    if (this.modalDetalleAbierto()) {
      this.cerrarModalDetalle();
    }
  }

  cargarCatalogos(): void {
    this.incidenciasService.obtenerCatalogos().subscribe({
      next: (cat) => {
        this.hitosCatalogo.set(cat.hitos);
        this.viasCatalogo.set(cat.vias);
      },
      error: () => {
        // Los selectores quedan vacíos sin bloquear el listado principal.
      },
    });
  }

  cargarIncidencias(): void {
    this.cargando.set(true);
    this.errorTabla.set(null);

    const estadoTab = this.tabEstado();
    const filtros: FiltroIncidencias = {
      page: this.page(),
      limit: this.limit(),
      sortBy: this.sortBy(),
      order: this.order(),
      q: this.busqueda().trim() || undefined,
      estadoOperativo: estadoTab === 'todas' ? undefined : estadoTab,
      nivelSeveridad: this.filtroSeveridad() || undefined,
      tipoAfectado: this.filtroTipoAfectado() || undefined,
      idHito: this.filtroHitoId() ?? undefined,
      idInfraestructuraFisica: this.filtroViaId() ?? undefined,
      desde: this.filtroDesde() || undefined,
      hasta: this.filtroHasta() || undefined,
      soloMios: this.filtroSoloMios() || undefined,
      competencia: this.esEntePublico() && this.filtroCompetenciaMia() ? 'mia' : undefined,
      vencidos: this.filtroSoloVencidas() || undefined,
    };

    this.incidenciasService.listar(filtros).subscribe({
      next: (resp) => {
        this.incidencias.set(resp.data);
        this.total.set(resp.meta.total);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        this.errorTabla.set(
          extraerMensajeErrorHttp(err, 'No se pudieron cargar las incidencias en ruta.'),
        );
        this.cargando.set(false);
      },
    });
  }

  cambiarTabEstado(tab: TabEstadoIncidencia): void {
    this.tabEstado.set(tab);
    this.page.set(1);
    this.cargarIncidencias();
  }

  alCambiarTipoFiltro(valor: string): void {
    const tipo = valor === 'hito' || valor === 'via' ? valor : '';
    this.filtroTipoAfectado.set(tipo);
    if (tipo === 'hito') {
      this.filtroViaId.set(null);
    } else if (tipo === 'via') {
      this.filtroHitoId.set(null);
    }
    this.page.set(1);
    this.cargarIncidencias();
  }

  aplicarFiltroDesdeControles(): void {
    this.page.set(1);
    this.cargarIncidencias();
  }

  limpiarFiltros(): void {
    this.tabEstado.set('todas');
    this.filtroSeveridad.set('');
    this.filtroTipoAfectado.set('');
    this.filtroHitoId.set(null);
    this.filtroViaId.set(null);
    this.filtroDesde.set('');
    this.filtroHasta.set('');
    this.filtroSoloMios.set(false);
    this.filtroCompetenciaMia.set(false);
    this.filtroSoloVencidas.set(false);
    this.page.set(1);
    this.cargarIncidencias();
  }

  alCambiarPaginacion(evento: CambioPaginacionEvento): void {
    this.page.set(evento.page);
    this.limit.set(evento.limit);
    this.cargarIncidencias();
  }

  alCambiarOrden(evento: CambioOrdenEvento): void {
    this.sortBy.set(evento.sortBy);
    this.order.set(evento.order);
    this.page.set(1);
    this.cargarIncidencias();
  }

  alBuscar(termino: string): void {
    this.busqueda.set(termino);
    this.page.set(1);
    this.cargarIncidencias();
  }

  // -------------------- Detalle --------------------

  abrirDetalle(incidencia: IncidenciaResumen): void {
    this.modalDetalleAbierto.set(true);
    this.cargandoDetalle.set(true);
    this.errorDetalle.set(null);
    this.incidenciaDetalle.set(null);

    this.incidenciasService.obtenerPorId(incidencia.id).subscribe({
      next: (detalle) => {
        this.incidenciaDetalle.set(detalle);
        this.cargandoDetalle.set(false);
      },
      error: (err: unknown) => {
        this.errorDetalle.set(
          extraerMensajeErrorHttp(err, 'No se pudo cargar el detalle de la incidencia.'),
        );
        this.cargandoDetalle.set(false);
      },
    });
  }

  cerrarModalDetalle(): void {
    this.modalDetalleAbierto.set(false);
    this.incidenciaDetalle.set(null);
    this.errorDetalle.set(null);
  }

  // -------------------- Crear --------------------

  abrirModalCrear(): void {
    this.errorCrear.set(null);
    this.formTipoAfectado.set('hito');
    this.formHitoId.set(null);
    this.formViaId.set(null);
    this.formSeveridad.set('medio');
    this.formFechaDeteccion.set(this.obtenerFechaHoyIso());
    this.formHoraDeteccion.set(this.obtenerHoraActual());
    this.formFechaResolucion.set('');
    this.formNarrativa.set('');
    this.modalCrearAbierto.set(true);
  }

  cerrarModalCrear(): void {
    if (this.guardandoCrear()) return;
    this.modalCrearAbierto.set(false);
    this.errorCrear.set(null);
  }

  alCambiarTipoAfectadoForm(tipo: TipoAfectadoIncidencia): void {
    this.formTipoAfectado.set(tipo);
    if (tipo === 'hito') {
      this.formViaId.set(null);
    } else {
      this.formHitoId.set(null);
    }
  }

  guardarNuevaIncidencia(): void {
    this.errorCrear.set(null);

    const tipo = this.formTipoAfectado();
    const idHito = tipo === 'hito' ? this.formHitoId() : null;
    const idVia = tipo === 'via' ? this.formViaId() : null;

    if (tipo === 'hito' && !idHito) {
      this.errorCrear.set('Selecciona el hito patrimonial afectado.');
      return;
    }
    if (tipo === 'via' && !idVia) {
      this.errorCrear.set('Selecciona el tramo de vía afectado.');
      return;
    }

    const narrativa = this.formNarrativa().trim();
    if (narrativa.length < 10) {
      this.errorCrear.set('Describe el incidente con al menos 10 caracteres.');
      return;
    }

    if (this.esEntePublico() && !this.formFechaResolucion()) {
      this.errorCrear.set(
        'Como ente público debes indicar la fecha límite de resolución para activar el reporte.',
      );
      return;
    }

    this.guardandoCrear.set(true);

    this.incidenciasService
      .crear({
        idHito: idHito ?? undefined,
        idInfraestructuraFisica: idVia ?? undefined,
        nivelSeveridad: this.formSeveridad(),
        narrativaEvento: narrativa,
        fechaDeteccion: this.formFechaDeteccion() || undefined,
        horaDeteccion: this.formHoraDeteccion() || undefined,
        fechaResolucion: this.esEntePublico() ? this.formFechaResolucion() : undefined,
      })
      .subscribe({
        next: (creado) => {
          this.guardandoCrear.set(false);
          this.modalCrearAbierto.set(false);
          this.mostrarToast(
            `Reporte #${String(creado.numeroReporte).padStart(4, '0')} registrado correctamente.`,
          );
          this.cargarIncidencias();
        },
        error: (err: unknown) => {
          this.guardandoCrear.set(false);
          this.errorCrear.set(
            extraerMensajeErrorHttp(err, 'No se pudo registrar el reporte de incidencia.'),
          );
        },
      });
  }

  // -------------------- Editar preliminar --------------------

  abrirModalEditar(incidencia: IncidenciaResumen): void {
    this.editandoId.set(incidencia.id);
    this.editandoNumero.set(incidencia.numeroReporte);
    this.editSeveridad.set(incidencia.nivelSeveridad);
    this.editNarrativa.set('');
    this.errorEditar.set(null);
    this.cargandoEditar.set(true);
    this.modalEditarAbierto.set(true);
    this.modalDetalleAbierto.set(false);

    this.incidenciasService.obtenerPorId(incidencia.id).subscribe({
      next: (det) => {
        this.editSeveridad.set(det.nivelSeveridad);
        this.editNarrativa.set(det.narrativaEvento);
        this.cargandoEditar.set(false);
      },
      error: (err: unknown) => {
        this.errorEditar.set(
          extraerMensajeErrorHttp(err, 'No se pudo cargar la narrativa del reporte preliminar.'),
        );
        this.cargandoEditar.set(false);
      },
    });
  }

  cerrarModalEditar(): void {
    if (this.guardandoEditar()) return;
    this.modalEditarAbierto.set(false);
    this.errorEditar.set(null);
  }

  guardarEdicionPreliminar(): void {
    const id = this.editandoId();
    if (!id) return;

    const narrativa = this.editNarrativa().trim();
    if (narrativa.length < 10) {
      this.errorEditar.set('La narrativa debe tener al menos 10 caracteres.');
      return;
    }

    this.errorEditar.set(null);
    this.guardandoEditar.set(true);

    this.incidenciasService
      .actualizarPreliminar(id, {
        nivelSeveridad: this.editSeveridad(),
        narrativaEvento: narrativa,
      })
      .subscribe({
        next: (actualizado) => {
          this.guardandoEditar.set(false);
          this.modalEditarAbierto.set(false);
          this.mostrarToast(
            `Reporte preliminar #${String(actualizado.numeroReporte).padStart(4, '0')} actualizado.`,
          );
          this.cargarIncidencias();
        },
        error: (err: unknown) => {
          this.guardandoEditar.set(false);
          this.errorEditar.set(
            extraerMensajeErrorHttp(err, 'No se pudo actualizar el reporte preliminar.'),
          );
        },
      });
  }

  // -------------------- Verificar --------------------

  abrirModalVerificar(incidencia: IncidenciaResumen): void {
    this.verificandoTarget.set(incidencia);
    this.verificarFechaResolucion.set('');
    this.verificarSeveridad.set(incidencia.nivelSeveridad);
    this.errorVerificar.set(null);
    this.modalDetalleAbierto.set(false);
    this.modalVerificarAbierto.set(true);
  }

  cerrarModalVerificar(): void {
    if (this.guardandoVerificar()) return;
    this.modalVerificarAbierto.set(false);
    this.verificandoTarget.set(null);
    this.errorVerificar.set(null);
  }

  confirmarVerificacion(): void {
    const target = this.verificandoTarget();
    if (!target) return;

    if (!this.verificarFechaResolucion()) {
      this.errorVerificar.set('Indica la fecha límite estimada de resolución.');
      return;
    }

    this.errorVerificar.set(null);
    this.guardandoVerificar.set(true);

    this.incidenciasService
      .verificar(target.id, {
        fechaResolucion: this.verificarFechaResolucion(),
        nivelSeveridad: this.verificarSeveridad(),
      })
      .subscribe({
        next: (verificado) => {
          this.guardandoVerificar.set(false);
          this.modalVerificarAbierto.set(false);
          this.verificandoTarget.set(null);
          this.mostrarToast(
            `Reporte #${String(verificado.numeroReporte).padStart(4, '0')} verificado y activado.`,
          );
          this.cargarIncidencias();
        },
        error: (err: unknown) => {
          this.guardandoVerificar.set(false);
          this.errorVerificar.set(
            extraerMensajeErrorHttp(err, 'No se pudo verificar el reporte.'),
          );
        },
      });
  }

  // -------------------- Prorrogar --------------------

  abrirModalProrrogar(incidencia: IncidenciaResumen): void {
    this.prorrogandoTarget.set(incidencia);
    this.prorrogaFecha.set('');
    this.prorrogaJustificacion.set('');
    this.errorProrrogar.set(null);
    this.modalDetalleAbierto.set(false);
    this.modalProrrogarAbierto.set(true);
  }

  cerrarModalProrrogar(): void {
    if (this.guardandoProrrogar()) return;
    this.modalProrrogarAbierto.set(false);
    this.prorrogandoTarget.set(null);
    this.errorProrrogar.set(null);
  }

  confirmarProrroga(): void {
    const target = this.prorrogandoTarget();
    if (!target) return;

    if (!this.prorrogaFecha()) {
      this.errorProrrogar.set('Indica la nueva fecha de prórroga.');
      return;
    }

    const justificacion = this.prorrogaJustificacion().trim();
    if (justificacion.length < 5) {
      this.errorProrrogar.set('Ingresa una justificación de al menos 5 caracteres [RR-41].');
      return;
    }

    this.errorProrrogar.set(null);
    this.guardandoProrrogar.set(true);

    this.incidenciasService
      .prorrogar(target.id, {
        fechaProrroga: this.prorrogaFecha(),
        justificacionProrroga: justificacion,
      })
      .subscribe({
        next: (prorrogado) => {
          this.guardandoProrrogar.set(false);
          this.modalProrrogarAbierto.set(false);
          this.prorrogandoTarget.set(null);
          this.mostrarToast(
            `Prórroga registrada para reporte #${String(prorrogado.numeroReporte).padStart(4, '0')}.`,
          );
          this.cargarIncidencias();
        },
        error: (err: unknown) => {
          this.guardandoProrrogar.set(false);
          this.errorProrrogar.set(
            extraerMensajeErrorHttp(err, 'No se pudo registrar la prórroga.'),
          );
        },
      });
  }

  // -------------------- Cerrar --------------------

  abrirModalCerrar(incidencia: IncidenciaResumen): void {
    this.cerrandoTarget.set(incidencia);
    this.errorCerrar.set(null);
    this.modalDetalleAbierto.set(false);
    this.modalCerrarAbierto.set(true);
  }

  cerrarModalCerrar(): void {
    if (this.guardandoCerrar()) return;
    this.modalCerrarAbierto.set(false);
    this.cerrandoTarget.set(null);
    this.errorCerrar.set(null);
  }

  confirmarCierre(): void {
    const target = this.cerrandoTarget();
    if (!target) return;

    this.errorCerrar.set(null);
    this.guardandoCerrar.set(true);

    this.incidenciasService.cerrar(target.id).subscribe({
      next: (cerrado) => {
        this.guardandoCerrar.set(false);
        this.modalCerrarAbierto.set(false);
        this.cerrandoTarget.set(null);
        this.mostrarToast(
          `Incidencia #${String(cerrado.numeroReporte).padStart(4, '0')} marcada como resuelta.`,
        );
        this.cargarIncidencias();
      },
      error: (err: unknown) => {
        this.guardandoCerrar.set(false);
        this.errorCerrar.set(
          extraerMensajeErrorHttp(err, 'No se pudo cerrar la incidencia.'),
        );
      },
    });
  }

  // -------------------- Utilidades de formato --------------------

  formatearAfectadoCorto(incidencia: IncidenciaResumen): string {
    if (incidencia.tipoAfectado === 'hito') {
      return incidencia.nombreHito ?? 'Hito patrimonial';
    }
    if (incidencia.codigoVia) {
      return incidencia.tipoVia
        ? `${incidencia.codigoVia} (${incidencia.tipoVia})`
        : incidencia.codigoVia;
    }
    return 'Tramo de vía';
  }

  formatearFechaSolo(fechaHora: string | null): string {
    if (!fechaHora) return 'Sin definir';
    return fechaHora.slice(0, 10);
  }

  etiquetaRolGenerador(rol: string): string {
    if (rol === 'visitante') return 'Visitante';
    if (rol === 'guia') return 'Guía turístico';
    if (rol === 'ente_publico') return 'Ente público';
    return 'Perfil registrado';
  }

  etiquetaSeveridad(sev: NivelSeveridadIncidencia): string {
    if (sev === 'crítico') return 'Crítico';
    if (sev === 'medio') return 'Medio';
    return 'Bajo';
  }

  etiquetaEstado(est: EstadoOperativoIncidencia, vencido = false): string {
    if (est === 'preliminar') return 'Preliminar';
    if (est === 'resuelto') return 'Resuelto';
    return vencido ? 'Activo · Vencido' : 'Activo';
  }

  private mostrarToast(mensaje: string): void {
    this.toastExito.set(mensaje);
    if (this.temporizadorToast !== null) {
      clearTimeout(this.temporizadorToast);
    }
    this.temporizadorToast = setTimeout(() => {
      this.toastExito.set(null);
      this.temporizadorToast = null;
    }, 5000);
  }

  private obtenerFechaHoyIso(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
  }

  private obtenerHoraActual(): string {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
}
