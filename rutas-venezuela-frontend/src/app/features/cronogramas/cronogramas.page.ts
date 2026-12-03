import {
  Component,
  computed,
  DestroyRef,
  HostListener,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import {
  CambioOrdenEvento,
  CambioPaginacionEvento,
} from '../../shared/components/data-table/data-table.component';
import { OrdenDireccion } from '../../shared/models/paginacion.model';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { HitoEstadoBadgeComponent } from '../hitos/components/hito-estado-badge.component';
import { capitalizarCategoria } from '../hitos/models/hito.model';
import { ActividadDetalleModalComponent } from './components/actividad-detalle-modal.component';
import { ActividadFormModalComponent } from './components/actividad-form-modal.component';
import { ActividadesTablaComponent } from './components/actividades-tabla.component';
import { CalendarioActividadesComponent } from './components/calendario-actividades.component';
import { CronogramaFormModalComponent } from './components/cronograma-form-modal.component';
import { CronogramaListaPanelComponent } from './components/cronograma-lista-panel.component';
import {
  ActividadDetalle,
  ActividadResumen,
  CronogramaResumen,
  EstadoActividad,
  EstadoCronograma,
  HitoContextoCronograma,
  TipoActividadConteo,
} from './models/cronograma.model';
import { CronogramasService } from './services/cronogramas.service';

@Component({
  selector: 'app-cronogramas-page',
  standalone: true,
  imports: [
    RouterLink,
    HitoEstadoBadgeComponent,
    CronogramaListaPanelComponent,
    CalendarioActividadesComponent,
    ActividadesTablaComponent,
    CronogramaFormModalComponent,
    ActividadFormModalComponent,
    ActividadDetalleModalComponent,
  ],
  templateUrl: './cronogramas.page.html',
})
export class CronogramasPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly cronogramasService = inject(CronogramasService);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;
  private seleccionInicialAplicada = false;

  readonly rolActual = this.authService.rolActual;
  readonly esAdministrador = computed(() => this.rolActual() === 'administrador');
  readonly esEntePublico = computed(() => this.rolActual() === 'ente_publico');

  readonly idHito = signal<number>(0);
  readonly hito = signal<HitoContextoCronograma | null>(null);
  readonly errorHito = signal<string | null>(null);
  readonly toastExito = signal<string | null>(null);
  readonly errorAccion = signal<string | null>(null);

  readonly puedeEscribir = computed(() => {
    const rol = this.rolActual();
    const h = this.hito();
    if (!h) return false;
    return rol === 'administrador' || (rol === 'ente_publico' && h.enMiCompetencia);
  });

  readonly rutaLocalizador = computed(() =>
    this.esAdministrador() || this.esEntePublico() ? '/hitos/cronogramas' : '/agenda',
  );

  readonly migas = computed(() => {
    const nombreHito = this.hito()?.nombre ?? 'Hito';
    if (this.esAdministrador() || this.esEntePublico()) {
      return ['Patrimonio', 'Cronogramas de actividades', nombreHito, 'Cronogramas'];
    }
    return ['Agenda cultural', nombreHito, 'Cronogramas'];
  });

  readonly lineaContextoHito = computed(() => {
    const h = this.hito();
    if (!h) return '';
    const cats = h.categorias.map(capitalizarCategoria).join(', ');
    const acceso = h.libreAcceso ? 'Libre acceso' : 'Con horario';
    return [
      `${h.parroquia.nombre} · ${h.municipio.nombre} · ${h.estado.nombre}`,
      cats,
      acceso,
    ]
      .filter((p) => p.length > 0)
      .join(' · ');
  });

  // Panel izquierdo: Cronogramas
  readonly cronogramas = signal<CronogramaResumen[]>([]);
  readonly totalCronogramas = signal(0);
  readonly cronPage = signal(1);
  readonly cronLimit = signal(10);
  readonly cronSortBy = signal('fechaInicio');
  readonly cronOrder = signal<OrdenDireccion>('ASC');
  readonly cronBusqueda = signal('');
  readonly cronEstado = signal<EstadoCronograma | ''>('');
  readonly cronDesde = signal('');
  readonly cronHasta = signal('');
  readonly cargandoCronogramas = signal(false);
  readonly errorCronogramas = signal<string | null>(null);
  readonly cronogramaSeleccionadoId = signal<number | 'todas'>('todas');

  readonly tieneFiltrosCronograma = computed(
    () =>
      this.cronBusqueda() !== '' ||
      this.cronEstado() !== '' ||
      this.cronDesde() !== '' ||
      this.cronHasta() !== '',
  );

  readonly cronogramaSeleccionado = computed(() => {
    const sel = this.cronogramaSeleccionadoId();
    if (sel === 'todas') return null;
    return this.cronogramas().find((c) => c.id === sel) ?? null;
  });

  readonly conteosPorCronograma = computed(() => {
    const mapa = new Map<number, number>();
    for (const c of this.cronogramas()) {
      mapa.set(c.id, c.conteoActividades.total);
    }
    return mapa;
  });

  // Panel derecho: Calendario / Lista
  readonly vistaAgenda = signal<'calendario' | 'lista'>(
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'lista' : 'calendario',
  );
  readonly mesCalendario = signal<string>(this.obtenerMesActual());
  readonly actividadesMes = signal<ActividadResumen[]>([]);
  readonly totalActividadesMes = signal(0);
  readonly cargandoMes = signal(false);
  readonly errorMes = signal<string | null>(null);

  // Tabla inferior: Actividades
  readonly actividadesTabla = signal<ActividadResumen[]>([]);
  readonly totalActividades = signal(0);
  readonly actPage = signal(1);
  readonly actLimit = signal(20);
  readonly actSortBy = signal('fecha');
  readonly actOrder = signal<OrdenDireccion>('ASC');
  readonly actBusqueda = signal('');
  readonly actDesde = signal('');
  readonly actHasta = signal('');
  readonly actTipo = signal('');
  readonly actEstado = signal<EstadoActividad | ''>('');
  readonly tiposActividad = signal<TipoActividadConteo[]>([]);
  readonly cargandoActividades = signal(false);
  readonly errorActividades = signal<string | null>(null);

  readonly tiposSugeridos = computed(() => this.tiposActividad().map((t) => t.tipo));

  // Modales CRUD y confirmaciones
  readonly modalCronogramaAbierto = signal(false);
  readonly cronogramaEditando = signal<CronogramaResumen | null>(null);

  readonly modalActividadAbierto = signal(false);
  readonly actividadEditando = signal<ActividadResumen | ActividadDetalle | null>(null);

  readonly actividadDetalle = signal<ActividadResumen | ActividadDetalle | null>(null);
  readonly actividadParaCancelar = signal<ActividadResumen | ActividadDetalle | null>(null);
  readonly cancelandoActividad = signal(false);

  readonly actividadParaEliminar = signal<ActividadResumen | ActividadDetalle | null>(null);
  readonly eliminandoActividad = signal(false);

  readonly cronogramaParaEliminar = signal<CronogramaResumen | null>(null);
  readonly eliminandoCronograma = signal(false);
  readonly finalizandoVencidos = signal(false);

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorToast) clearTimeout(this.temporizadorToast);
    });
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.actividadParaCancelar() && !this.cancelandoActividad()) {
      this.actividadParaCancelar.set(null);
    } else if (this.actividadParaEliminar() && !this.eliminandoActividad()) {
      this.actividadParaEliminar.set(null);
    } else if (this.cronogramaParaEliminar() && !this.eliminandoCronograma()) {
      this.cronogramaParaEliminar.set(null);
    }
  }

  ngOnInit(): void {
    this.leerQueryParamsIniciales();

    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('idHito'));
      if (Number.isNaN(id) || id <= 0) {
        this.errorHito.set('Identificador de hito inválido.');
        return;
      }
      this.idHito.set(id);
      this.cargarTodo();
    });
  }

  cargarTodo(): void {
    this.cargarTiposActividad();
    this.cargarCronogramas();
  }

  cargarTiposActividad(): void {
    this.cronogramasService.listarTiposActividad({ idHito: this.idHito() }).subscribe({
      next: (res) => this.tiposActividad.set(res.data),
      error: () => undefined,
    });
  }

  cargarCronogramas(): void {
    this.cargandoCronogramas.set(true);
    this.errorCronogramas.set(null);
    this.errorHito.set(null);

    this.cronogramasService
      .listarCronogramas(this.idHito(), {
        page: this.cronPage(),
        limit: this.cronLimit(),
        sortBy: this.cronSortBy(),
        order: this.cronOrder(),
        q: this.cronBusqueda(),
        estado: this.cronEstado(),
        desde: this.cronDesde(),
        hasta: this.cronHasta(),
      })
      .subscribe({
        next: (res) => {
          this.hito.set(res.hito);
          this.cronogramas.set(res.data);
          this.totalCronogramas.set(res.meta.total);
          this.cargandoCronogramas.set(false);

          if (!this.seleccionInicialAplicada) {
            this.seleccionInicialAplicada = true;
            const qpCron = this.route.snapshot.queryParamMap.get('cronograma');
            if (qpCron === 'todas') {
              this.cronogramaSeleccionadoId.set('todas');
            } else if (qpCron && Number(qpCron) > 0) {
              this.cronogramaSeleccionadoId.set(Number(qpCron));
            } else if (this.puedeEscribir() && res.data.length > 0) {
              this.cronogramaSeleccionadoId.set(res.data[0].id);
            } else {
              this.cronogramaSeleccionadoId.set('todas');
            }

            if (!this.route.snapshot.queryParamMap.get('mes')) {
              const cronSel = this.cronogramaSeleccionado();
              if (cronSel) {
                this.mesCalendario.set(cronSel.fechaInicio.slice(0, 7));
              }
            }
          } else {
            const sel = this.cronogramaSeleccionadoId();
            if (sel !== 'todas' && !res.data.some((c) => c.id === sel)) {
              this.cronogramaSeleccionadoId.set(res.data[0]?.id ?? 'todas');
            }
          }

          this.cargarCalendarioMes();
          this.cargarActividadesTabla();
        },
        error: (err) => {
          this.cargandoCronogramas.set(false);
          const msg = extraerMensajeErrorHttp(err);
          if ((err as { status?: number })?.status === 404) {
            this.errorHito.set(msg);
          } else {
            this.errorCronogramas.set(msg);
          }
        },
      });
  }

  cargarCalendarioMes(): void {
    const idHito = this.idHito();
    if (!idHito) return;

    this.cargandoMes.set(true);
    this.errorMes.set(null);

    const { desde, hasta } = this.calcularRangoRejillaMes(this.mesCalendario());
    const sel = this.cronogramaSeleccionadoId();

    this.cronogramasService
      .listarActividades(idHito, {
        page: 1,
        limit: 100,
        sortBy: 'fecha',
        order: 'ASC',
        idCronograma: sel === 'todas' ? undefined : sel,
        desde,
        hasta,
      })
      .subscribe({
        next: (res) => {
          this.actividadesMes.set(res.data);
          this.totalActividadesMes.set(res.meta.total);
          this.cargandoMes.set(false);
        },
        error: (err) => {
          this.errorMes.set(extraerMensajeErrorHttp(err));
          this.cargandoMes.set(false);
        },
      });
  }

  cargarActividadesTabla(): void {
    const idHito = this.idHito();
    if (!idHito) return;

    if (this.actDesde() && this.actHasta() && this.actDesde() > this.actHasta()) {
      return;
    }

    this.cargandoActividades.set(true);
    this.errorActividades.set(null);

    const sel = this.cronogramaSeleccionadoId();

    this.cronogramasService
      .listarActividades(idHito, {
        page: this.actPage(),
        limit: this.actLimit(),
        sortBy: this.actSortBy(),
        order: this.actOrder(),
        idCronograma: sel === 'todas' ? undefined : sel,
        q: this.actBusqueda(),
        desde: this.actDesde(),
        hasta: this.actHasta(),
        tipo: this.actTipo(),
        estado: this.actEstado(),
      })
      .subscribe({
        next: (res) => {
          this.actividadesTabla.set(res.data);
          this.totalActividades.set(res.meta.total);
          this.cargandoActividades.set(false);
        },
        error: (err) => {
          this.errorActividades.set(extraerMensajeErrorHttp(err));
          this.cargandoActividades.set(false);
        },
      });
  }

  alSeleccionarCronograma(id: number | 'todas'): void {
    this.cronogramaSeleccionadoId.set(id);
    this.actPage.set(1);
    const cron = id === 'todas' ? null : this.cronogramas().find((c) => c.id === id) ?? null;
    if (cron) {
      this.mesCalendario.set(cron.fechaInicio.slice(0, 7));
    }
    this.sincronizarUrl();
    this.cargarCalendarioMes();
    this.cargarActividadesTabla();
  }

  alCambiarVistaAgenda(vista: 'calendario' | 'lista'): void {
    this.vistaAgenda.set(vista);
    this.sincronizarUrl();
  }

  alCambiarMesCalendario(nuevoMes: string): void {
    this.mesCalendario.set(nuevoMes);
    this.sincronizarUrl();
    this.cargarCalendarioMes();
  }

  alCambiarPaginacionTabla(evento: CambioPaginacionEvento): void {
    this.actPage.set(evento.page);
    this.actLimit.set(evento.limit);
    this.sincronizarUrl();
    this.cargarActividadesTabla();
  }

  alCambiarOrdenTabla(evento: CambioOrdenEvento): void {
    this.actSortBy.set(evento.sortBy || 'fecha');
    this.actOrder.set(evento.order);
    this.actPage.set(1);
    this.sincronizarUrl();
    this.cargarActividadesTabla();
  }

  alBuscarActividades(texto: string): void {
    this.actBusqueda.set(texto);
    this.actPage.set(1);
    this.sincronizarUrl();
    this.cargarActividadesTabla();
  }

  alCambiarFiltroActividad(campo: 'desde' | 'hasta' | 'tipo' | 'estado', valor: string): void {
    switch (campo) {
      case 'desde':
        this.actDesde.set(valor);
        break;
      case 'hasta':
        this.actHasta.set(valor);
        break;
      case 'tipo':
        this.actTipo.set(valor);
        break;
      case 'estado':
        this.actEstado.set(valor as EstadoActividad | '');
        break;
    }
    this.actPage.set(1);
    this.sincronizarUrl();
    this.cargarActividadesTabla();
  }

  limpiarFiltrosActividades(): void {
    this.actBusqueda.set('');
    this.actDesde.set('');
    this.actHasta.set('');
    this.actTipo.set('');
    this.actEstado.set('');
    this.actPage.set(1);
    this.sincronizarUrl();
    this.cargarActividadesTabla();
  }

  limpiarFiltrosCronogramas(): void {
    this.cronBusqueda.set('');
    this.cronEstado.set('');
    this.cronDesde.set('');
    this.cronHasta.set('');
    this.cronPage.set(1);
    this.cargarCronogramas();
  }

  abrirCrearCronograma(): void {
    this.cronogramaEditando.set(null);
    this.modalCronogramaAbierto.set(true);
  }

  abrirEditarCronograma(cron: CronogramaResumen): void {
    this.cronogramaEditando.set(cron);
    this.modalCronogramaAbierto.set(true);
  }

  alGuardarCronograma(detalle: { id: number }): void {
    const fueEdicion = this.cronogramaEditando() !== null;
    this.modalCronogramaAbierto.set(false);
    this.cronogramaEditando.set(null);
    this.cronogramaSeleccionadoId.set(detalle.id);
    this.sincronizarUrl();
    this.mostrarToast(fueEdicion ? 'Cronograma guardado.' : 'Cronograma creado.');
    this.cargarTodo();
  }

  abrirNuevaActividad(cron: CronogramaResumen): void {
    this.actividadEditando.set(null);
    this.cronogramaSeleccionadoId.set(cron.id);
    this.modalActividadAbierto.set(true);
  }

  abrirEditarActividad(act: ActividadResumen | ActividadDetalle): void {
    this.actividadDetalle.set(null);
    this.actividadEditando.set(act);
    this.modalActividadAbierto.set(true);
  }

  alGuardarActividad(): void {
    this.modalActividadAbierto.set(false);
    this.actividadEditando.set(null);
    this.mostrarToast('Actividad guardada.');
    this.cargarTodo();
  }

  confirmarCancelarActividad(): void {
    const act = this.actividadParaCancelar();
    if (!act) return;
    this.cancelandoActividad.set(true);
    this.errorAccion.set(null);

    this.cronogramasService.cancelarActividad(act.id).subscribe({
      next: () => {
        this.cancelandoActividad.set(false);
        this.actividadParaCancelar.set(null);
        this.actividadDetalle.set(null);
        this.mostrarToast('Actividad cancelada.');
        this.cargarTodo();
      },
      error: (err) => {
        this.cancelandoActividad.set(false);
        this.errorAccion.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  confirmarEliminarActividad(): void {
    const act = this.actividadParaEliminar();
    if (!act) return;
    this.eliminandoActividad.set(true);
    this.errorAccion.set(null);

    this.cronogramasService.eliminarActividad(act.id).subscribe({
      next: () => {
        this.eliminandoActividad.set(false);
        this.actividadParaEliminar.set(null);
        this.actividadDetalle.set(null);
        this.mostrarToast('Actividad eliminada.');
        this.cargarTodo();
      },
      error: (err) => {
        this.eliminandoActividad.set(false);
        this.errorAccion.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  confirmarEliminarCronograma(): void {
    const cron = this.cronogramaParaEliminar();
    if (!cron) return;
    this.eliminandoCronograma.set(true);
    this.errorAccion.set(null);

    this.cronogramasService.eliminarCronograma(cron.id).subscribe({
      next: () => {
        this.eliminandoCronograma.set(false);
        this.cronogramaParaEliminar.set(null);
        this.mostrarToast('Cronograma eliminado.');
        this.cargarTodo();
      },
      error: (err) => {
        this.eliminandoCronograma.set(false);
        this.errorAccion.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  ejecutarFinalizarVencidos(): void {
    this.finalizandoVencidos.set(true);
    this.errorAccion.set(null);
    this.cronogramasService.finalizarVencidos().subscribe({
      next: (res) => {
        this.finalizandoVencidos.set(false);
        this.mostrarToast(
          res.cronogramasFinalizados > 0
            ? `Se finalizaron ${res.cronogramasFinalizados} cronograma(s) vencido(s).`
            : 'No había cronogramas vencidos pendientes por finalizar.',
        );
        this.cargarTodo();
      },
      error: (err) => {
        this.finalizandoVencidos.set(false);
        this.errorAccion.set(extraerMensajeErrorHttp(err));
      },
    });
  }

  esActividadUnica(act: ActividadResumen | ActividadDetalle | null): boolean {
    if (!act) return false;
    const total = this.conteosPorCronograma().get(act.idCronograma);
    return total !== undefined && total <= 1;
  }

  private mostrarToast(mensaje: string): void {
    this.toastExito.set(mensaje);
    if (this.temporizadorToast) clearTimeout(this.temporizadorToast);
    this.temporizadorToast = setTimeout(() => this.toastExito.set(null), 5000);
  }

  private leerQueryParamsIniciales(): void {
    const qp = this.route.snapshot.queryParamMap;
    const vista = qp.get('vista');
    if (vista === 'calendario' || vista === 'lista') {
      this.vistaAgenda.set(vista);
    }
    const mes = qp.get('mes');
    if (mes && /^\d{4}-\d{2}$/.test(mes)) {
      this.mesCalendario.set(mes);
    }
    const q = qp.get('q');
    if (q) this.actBusqueda.set(q);
    const desde = qp.get('desde');
    if (desde) this.actDesde.set(desde);
    const hasta = qp.get('hasta');
    if (hasta) this.actHasta.set(hasta);
    const tipo = qp.get('tipo');
    if (tipo) this.actTipo.set(tipo);
    const estado = qp.get('estado');
    if (estado === 'Activa' || estado === 'Cancelada' || estado === 'Finalizada') {
      this.actEstado.set(estado);
    }
    const sortBy = qp.get('sortBy');
    if (sortBy) this.actSortBy.set(sortBy);
    const order = qp.get('order');
    if (order === 'ASC' || order === 'DESC') this.actOrder.set(order);
    const page = Number(qp.get('page'));
    if (!Number.isNaN(page) && page >= 1) this.actPage.set(page);
    const limit = Number(qp.get('limit'));
    if (!Number.isNaN(limit) && limit >= 1 && limit <= 100) this.actLimit.set(limit);
  }

  private sincronizarUrl(): void {
    const sel = this.cronogramaSeleccionadoId();
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: {
        cronograma: sel === 'todas' ? 'todas' : String(sel),
        vista: this.vistaAgenda(),
        mes: this.mesCalendario(),
        q: this.actBusqueda() || null,
        desde: this.actDesde() || null,
        hasta: this.actHasta() || null,
        tipo: this.actTipo() || null,
        estado: this.actEstado() || null,
        sortBy: this.actSortBy() !== 'fecha' ? this.actSortBy() : null,
        order: this.actOrder() !== 'ASC' ? this.actOrder() : null,
        page: this.actPage() > 1 ? this.actPage() : null,
        limit: this.actLimit() !== 20 ? this.actLimit() : null,
      },
    });
  }

  private obtenerMesActual(): string {
    const ahora = new Date();
    return `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}`;
  }

  private calcularRangoRejillaMes(mesStr: string): { desde: string; hasta: string } {
    const [anioStr, mesNumStr] = mesStr.split('-');
    const anio = Number(anioStr);
    const mesIndex = Number(mesNumStr) - 1;
    const primerDia = new Date(Date.UTC(anio, mesIndex, 1));
    const ultimoDia = new Date(Date.UTC(anio, mesIndex + 1, 0));
    const offsetInicio = (primerDia.getUTCDay() + 6) % 7;
    const inicioRejilla = new Date(Date.UTC(anio, mesIndex, 1 - offsetInicio));
    const totalCeldas = Math.ceil((offsetInicio + ultimoDia.getUTCDate()) / 7) * 7;
    const finRejilla = new Date(inicioRejilla.getTime() + (totalCeldas - 1) * 86_400_000);
    return {
      desde: inicioRejilla.toISOString().slice(0, 10),
      hasta: finRejilla.toISOString().slice(0, 10),
    };
  }
}
