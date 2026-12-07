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
import { CodigoQrSvgComponent } from '../../shared/components/codigo-qr-svg/codigo-qr-svg.component';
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
import { ToastService } from '../../shared/services/toast.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { obtenerImagenPatrimonio } from '../../shared/utils/patrimonio-imagen.util';
import { VisitanteResumen } from '../visitantes/models/visitante.model';
import { VisitantesService } from '../visitantes/services/visitantes.service';
import { CredencialAccionesCellComponent } from './components/credencial-acciones-cell.component';
import {
  CatalogosDestinosCredencial,
  CredencialItem,
  ESTADOS_PASE,
  EstadoPase,
  TipoDestinoCredencial,
} from './models/credencial.model';
import { CredencialesService } from './services/credenciales.service';
import {
  evaluarHorarioCredencial,
  SugerenciaHorarioHito,
  sugerirProximoHorarioHito,
} from './utils/horario-credencial.util';

@Component({
  selector: 'app-credenciales-page',
  standalone: true,
  imports: [
    FormsModule,
    DataTableComponent,
    FilterBarComponent,
    CodigoQrSvgComponent,
  ],
  templateUrl: './credenciales.page.html',
})
export class CredencialesPageComponent implements OnInit {
  private readonly credencialesService = inject(CredencialesService);
  private readonly visitantesService = inject(VisitantesService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;

  readonly estadosPase = ESTADOS_PASE;
  readonly rolActual = this.authService.rolActual;
  readonly esAdministrador = computed(() => this.rolActual() === 'administrador');
  readonly esVisitante = computed(() => this.rolActual() === 'visitante');

  readonly toastExito = signal<string | null>(null);
  readonly visitantesCatalogo = signal<VisitanteResumen[]>([]);
  readonly catalogos = signal<CatalogosDestinosCredencial>({
    hitosPagados: [],
    experienciasVigentes: [],
  });

  // Estado de la tabla paginada en servidor
  readonly credenciales = signal<CredencialItem[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limit = signal(20);
  readonly sortBy = signal('fechaCredencial');
  readonly order = signal<OrdenDireccion>('DESC');
  readonly q = signal('');
  readonly filtroEstado = signal<EstadoPase | ''>('');
  readonly filtroTipoDestino = signal<TipoDestinoCredencial | ''>('');
  readonly filtroDesde = signal('');
  readonly filtroHasta = signal('');
  readonly filtroVisitanteId = signal<number | null>(null);
  readonly cargando = signal(false);
  readonly errorTabla = signal<string | null>(null);

  readonly resumenEstados = computed(() => {
    const lista = this.credenciales();
    return {
      emitidos: lista.filter((c) => c.estadoPase === 'emitido').length,
      canjeados: lista.filter((c) => c.estadoPase === 'canjeado').length,
      inactivos: lista.filter(
        (c) => c.estadoPase === 'cancelado' || c.estadoPase === 'vencido',
      ).length,
    };
  });

  readonly tieneFiltrosActivos = computed(
    () =>
      this.filtroEstado() !== '' ||
      this.filtroTipoDestino() !== '' ||
      this.filtroDesde() !== '' ||
      this.filtroHasta() !== '' ||
      this.filtroVisitanteId() !== null,
  );

  readonly chipsFiltros = computed<readonly FiltroChipActivo[]>(() => {
    const chips: FiltroChipActivo[] = [];
    if (this.filtroEstado()) {
      chips.push({ id: 'estado', etiqueta: 'Estado', valor: this.filtroEstado() });
    }
    if (this.filtroTipoDestino()) {
      chips.push({
        id: 'tipo',
        etiqueta: 'Destino',
        valor: this.filtroTipoDestino() === 'hito' ? 'Hitos pagados' : 'Experiencias',
      });
    }
    if (this.filtroVisitanteId() !== null) {
      const vis = this.visitantesCatalogo().find((v) => v.id === this.filtroVisitanteId());
      chips.push({
        id: 'visitante',
        etiqueta: 'Titular',
        valor: vis ? `${vis.apellidos}, ${vis.nombres}` : `#${this.filtroVisitanteId()}`,
      });
    }
    if (this.filtroDesde()) {
      chips.push({ id: 'desde', etiqueta: 'Desde', valor: this.filtroDesde() });
    }
    if (this.filtroHasta()) {
      chips.push({ id: 'hasta', etiqueta: 'Hasta', valor: this.filtroHasta() });
    }
    return chips;
  });

  // Modal Emitir credencial ([REQ-16])
  readonly modalEmitirAbierto = signal(false);
  readonly formTipoDestino = signal<TipoDestinoCredencial>('hito');
  readonly formIdHito = signal<number | null>(null);
  readonly formIdExperiencia = signal<number | null>(null);
  readonly formIdVisitante = signal<number | null>(null);
  readonly formFecha = signal('');
  readonly formHora = signal('10:00');
  readonly formBeneficiarios = signal(1);
  readonly formMonto = signal(10);
  readonly guardandoModal = signal(false);
  readonly errorModal = signal<string | null>(null);

  // Modal Confirmación Cancelar / Vencer
  readonly accionCredencial = signal<{ tipo: 'cancelar' | 'vencer'; item: CredencialItem } | null>(
    null,
  );
  readonly procesandoAccion = signal(false);

  readonly hitoSeleccionadoDetalle = computed(() => {
    const id = this.formIdHito();
    return this.catalogos().hitosPagados.find((h) => h.id === id) ?? null;
  });

  readonly experienciaSeleccionadaDetalle = computed(() => {
    const id = this.formIdExperiencia();
    return this.catalogos().experienciasVigentes.find((e) => e.id === id) ?? null;
  });

  readonly sugerenciaHorarioHito = computed<SugerenciaHorarioHito | null>(() => {
    if (this.formTipoDestino() !== 'hito') {
      return null;
    }
    const hito = this.hitoSeleccionadoDetalle();
    if (!hito || hito.horarios.length === 0) {
      return null;
    }
    return sugerirProximoHorarioHito(hito.horarios, this.obtenerFechaHoyIso());
  });

  readonly evaluacionHorarioModal = computed(() => {
    if (this.formTipoDestino() !== 'hito') {
      return { valido: true, motivo: null, sugerencia: null };
    }
    const hito = this.hitoSeleccionadoDetalle();
    if (!hito || hito.horarios.length === 0) {
      return { valido: true, motivo: null, sugerencia: null };
    }
    return evaluarHorarioCredencial(
      hito.horarios,
      this.formFecha(),
      this.formHora(),
      this.obtenerFechaHoyIso(),
    );
  });

  readonly fechaMinimaModal = computed(() => {
    const hoy = this.obtenerFechaHoyIso();
    if (this.formTipoDestino() === 'experiencia') {
      const inicio = this.experienciaSeleccionadaDetalle()?.fechaActivacion?.slice(0, 10);
      return inicio && inicio > hoy ? inicio : hoy;
    }
    return hoy;
  });

  readonly esFechaPasadaModal = computed(
    () => Boolean(this.formFecha()) && this.formFecha() < this.obtenerFechaHoyIso(),
  );

  readonly formularioBloqueadoPorFechaOHorario = computed(
    () =>
      this.esFechaPasadaModal() ||
      (this.formTipoDestino() === 'hito' && !this.evaluacionHorarioModal().valido),
  );

  readonly imagenDestinoModal = computed(() => {
    if (this.formTipoDestino() === 'hito') {
      const h = this.hitoSeleccionadoDetalle();
      return obtenerImagenPatrimonio({ nombre: h?.nombre, tipo: 'hito' });
    }
    const exp = this.experienciaSeleccionadaDetalle();
    return obtenerImagenPatrimonio({ nombre: exp?.titulo, tipo: 'ruta' });
  });

  readonly codigoPreviewModal = computed(() => {
    const tipo = this.formTipoDestino() === 'hito' ? 'H' : 'E';
    const refId =
      this.formTipoDestino() === 'hito'
        ? (this.formIdHito() ?? 0)
        : (this.formIdExperiencia() ?? 0);
    const fecha = (this.formFecha() || '2026-00-00').replace(/-/g, '');
    return `CRED-${tipo}${refId}-${fecha.slice(-4)}`;
  });

  readonly columnas = computed<readonly ColumnaTabla<CredencialItem>[]>(() => {
    const cols: ColumnaTabla<CredencialItem>[] = [
      {
        id: 'codigo',
        accessorKey: 'codigoCredencial',
        header: 'Código',
        enableSorting: true,
      },
      {
        id: 'destino',
        accessorFn: (row) =>
          row.tipoDestino === 'hito'
            ? `${row.nombreHito ?? 'Hito'} (Hito)`
            : `${row.tituloExperiencia ?? 'Experiencia'} (Promoción)`,
        header: 'Destino',
        enableSorting: false,
      },
    ];

    if (this.esAdministrador()) {
      cols.push({
        id: 'titular',
        accessorFn: (row) => `${row.nombreVisitante} (${row.cedulaVisitante})`,
        header: 'Titular',
        enableSorting: false,
      });
    }

    cols.push(
      {
        id: 'fechaCredencial',
        accessorFn: (row) => `${this.formatearFechaCorta(row.fechaCredencial)} ${row.horaCredencial}`,
        header: 'Fecha y hora',
        enableSorting: true,
      },
      {
        id: 'beneficiarios',
        accessorFn: (row) => `${row.cantidadBeneficiarios} pers.`,
        header: 'Beneficiarios',
        enableSorting: false,
      },
      {
        id: 'montoAbonado',
        accessorFn: (row) => `$${row.montoAbonado.toFixed(2)}`,
        header: 'Monto',
        enableSorting: true,
      },
      {
        id: 'estadoPase',
        accessorKey: 'estadoPase',
        header: 'Estado',
        enableSorting: true,
      },
      {
        id: 'fechaHoraCanje',
        accessorFn: (row) =>
          row.fechaHoraCanje
            ? `${this.formatearFechaCorta(row.fechaHoraCanje)}${row.validadorNombre ? ' · ' + row.validadorNombre : ''}`
            : '—',
        header: 'Canje / Validador',
        enableSorting: true,
      },
      {
        id: 'acciones',
        header: 'Acciones',
        enableSorting: false,
        cell: ({ row }) =>
          flexRenderComponent(CredencialAccionesCellComponent, {
            inputs: {
              credencial: row.original,
              esAdministrador: this.esAdministrador(),
            },
            outputs: {
              cancelar: (item) => this.accionCredencial.set({ tipo: 'cancelar', item }),
              vencer: (item) => this.accionCredencial.set({ tipo: 'vencer', item }),
            },
          }),
      },
    );

    return cols;
  });

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.modalEmitirAbierto()) {
      this.modalEmitirAbierto.set(false);
    } else if (this.accionCredencial()) {
      this.accionCredencial.set(null);
    }
  }

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorToast !== null) {
        clearTimeout(this.temporizadorToast);
      }
    });

    this.cargarCatalogosDestinos();
    if (this.esAdministrador()) {
      this.visitantesService
        .listarVisitantes({ limit: 100, sortBy: 'apellidos', order: 'ASC' })
        .subscribe({
          next: (res) => {
            this.visitantesCatalogo.set(res.data);
            if (this.formIdVisitante() === null && res.data.length > 0) {
              this.formIdVisitante.set(res.data[0].id);
            }
          },
        });
    }
    this.cargarCredenciales();
  }

  cargarCatalogosDestinos(): void {
    this.credencialesService.obtenerCatalogosDestinos().subscribe({
      next: (cats) => {
        this.catalogos.set(cats);
        if (this.formIdHito() === null && cats.hitosPagados.length > 0) {
          this.formIdHito.set(cats.hitosPagados[0].id);
        }
        if (this.formIdExperiencia() === null && cats.experienciasVigentes.length > 0) {
          this.formIdExperiencia.set(cats.experienciasVigentes[0].id);
        }
      },
    });
  }

  cargarCredenciales(): void {
    this.cargando.set(true);
    this.errorTabla.set(null);

    this.credencialesService
      .listarCredenciales({
        page: this.page(),
        limit: this.limit(),
        sortBy: this.sortBy(),
        order: this.order(),
        q: this.q(),
        estadoPase: this.filtroEstado(),
        tipoDestino: this.filtroTipoDestino(),
        desde: this.filtroDesde() || undefined,
        hasta: this.filtroHasta() || undefined,
        idVisitante: this.esAdministrador() ? this.filtroVisitanteId() : null,
      })
      .subscribe({
        next: (res) => {
          this.credenciales.set(res.data);
          this.total.set(res.meta.total);
          this.cargando.set(false);
        },
        error: (err) => {
          this.cargando.set(false);
          this.errorTabla.set(
            extraerMensajeErrorHttp(err, 'No se pudo cargar la lista de credenciales digitales.'),
          );
        },
      });
  }

  alCambiarPaginacion(ev: CambioPaginacionEvento): void {
    this.page.set(ev.page);
    this.limit.set(ev.limit);
    this.cargarCredenciales();
  }

  alCambiarOrden(ev: CambioOrdenEvento): void {
    this.sortBy.set(ev.sortBy || 'fechaCredencial');
    this.order.set(ev.order);
    this.page.set(1);
    this.cargarCredenciales();
  }

  alBuscar(q: string): void {
    this.q.set(q);
    this.page.set(1);
    this.cargarCredenciales();
  }

  alCambiarDesdeFiltro(fecha: string): void {
    this.filtroDesde.set(fecha);
    if (this.filtroHasta() && fecha && this.filtroHasta() < fecha) {
      this.filtroHasta.set(fecha);
    }
    this.page.set(1);
    this.cargarCredenciales();
  }

  alCambiarHastaFiltro(fecha: string): void {
    this.filtroHasta.set(fecha);
    if (this.filtroDesde() && fecha && fecha < this.filtroDesde()) {
      this.filtroDesde.set(fecha);
    }
    this.page.set(1);
    this.cargarCredenciales();
  }

  removerChipFiltro(id: string): void {
    switch (id) {
      case 'estado':
        this.filtroEstado.set('');
        break;
      case 'tipo':
        this.filtroTipoDestino.set('');
        break;
      case 'visitante':
        this.filtroVisitanteId.set(null);
        break;
      case 'desde':
        this.filtroDesde.set('');
        break;
      case 'hasta':
        this.filtroHasta.set('');
        break;
    }
    this.page.set(1);
    this.cargarCredenciales();
  }

  limpiarFiltros(): void {
    this.q.set('');
    this.filtroEstado.set('');
    this.filtroTipoDestino.set('');
    this.filtroDesde.set('');
    this.filtroHasta.set('');
    this.filtroVisitanteId.set(null);
    this.page.set(1);
    this.cargarCredenciales();
  }

  abrirModalEmitir(): void {
    const hoy = new Date().toISOString().slice(0, 10);
    const cats = this.catalogos();
    const tipoInicial: TipoDestinoCredencial =
      cats.hitosPagados.length > 0 ? 'hito' : 'experiencia';

    this.formTipoDestino.set(tipoInicial);
    this.formIdHito.set(cats.hitosPagados[0]?.id ?? null);
    this.formIdExperiencia.set(cats.experienciasVigentes[0]?.id ?? null);
    this.formBeneficiarios.set(1);

    if (tipoInicial === 'hito' && cats.hitosPagados[0]) {
      this.aplicarSugerenciaParaHito(cats.hitosPagados[0].horarios, hoy);
      this.formMonto.set(10);
    } else if (tipoInicial === 'experiencia' && cats.experienciasVigentes[0]) {
      const exp = cats.experienciasVigentes[0];
      const inicio = exp.fechaActivacion.slice(0, 10);
      this.formFecha.set(inicio > hoy ? inicio : hoy);
      this.formHora.set('10:00');
      this.formMonto.set(exp.precioTotal);
    } else {
      this.formFecha.set(hoy);
      this.formHora.set('10:00');
      this.formMonto.set(10);
    }

    if (this.esAdministrador() && this.formIdVisitante() === null) {
      this.formIdVisitante.set(this.visitantesCatalogo()[0]?.id ?? null);
    }

    this.errorModal.set(null);
    this.modalEmitirAbierto.set(true);
  }

  alCambiarTipoDestinoModal(tipo: TipoDestinoCredencial): void {
    this.formTipoDestino.set(tipo);
    const hoy = new Date().toISOString().slice(0, 10);
    if (tipo === 'hito') {
      const hito = this.hitoSeleccionadoDetalle();
      if (hito) {
        this.aplicarSugerenciaParaHito(hito.horarios, hoy);
      }
      this.formMonto.set(10);
      return;
    }

    const exp = this.experienciaSeleccionadaDetalle();
    if (exp) {
      const inicio = exp.fechaActivacion.slice(0, 10);
      if (this.formFecha() < inicio || this.formFecha() > exp.fechaVencimiento.slice(0, 10)) {
        this.formFecha.set(inicio > hoy ? inicio : hoy);
      }
      this.formMonto.set(Number((exp.precioTotal * this.formBeneficiarios()).toFixed(2)));
    }
  }

  alCambiarHitoModal(idHito: number | null): void {
    this.formIdHito.set(idHito);
    const hito = this.catalogos().hitosPagados.find((h) => h.id === idHito);
    if (hito) {
      const hoy = new Date().toISOString().slice(0, 10);
      this.aplicarSugerenciaParaHito(hito.horarios, hoy);
    }
  }

  usarSugerenciaHorarioHito(): void {
    const sug = this.sugerenciaHorarioHito();
    if (sug) {
      this.formFecha.set(sug.fecha);
      this.formHora.set(sug.horaApertura);
    }
  }

  alCambiarExperienciaModal(idExp: number): void {
    this.formIdExperiencia.set(idExp);
    const exp = this.catalogos().experienciasVigentes.find((e) => e.id === idExp);
    if (exp) {
      const hoy = new Date().toISOString().slice(0, 10);
      const inicio = exp.fechaActivacion.slice(0, 10);
      if (this.formFecha() < inicio || this.formFecha() > exp.fechaVencimiento.slice(0, 10)) {
        this.formFecha.set(inicio > hoy ? inicio : hoy);
      }
      this.formMonto.set(Number((exp.precioTotal * this.formBeneficiarios()).toFixed(2)));
    }
  }

  alCambiarBeneficiariosModal(cant: number): void {
    this.formBeneficiarios.set(cant);
    if (this.formTipoDestino() === 'experiencia') {
      const exp = this.experienciaSeleccionadaDetalle();
      if (exp && cant >= 1) {
        this.formMonto.set(Number((exp.precioTotal * cant).toFixed(2)));
      }
    }
  }

  guardarCredencial(): void {
    this.errorModal.set(null);
    const tipo = this.formTipoDestino();
    const idHito = tipo === 'hito' ? this.formIdHito() : null;
    const idExp = tipo === 'experiencia' ? this.formIdExperiencia() : null;

    if (tipo === 'hito' && !idHito) {
      this.errorModal.set('Selecciona un hito patrimonial pagado.');
      return;
    }
    if (tipo === 'experiencia' && !idExp) {
      this.errorModal.set('Selecciona una experiencia promocional vigente.');
      return;
    }
    if (!this.formFecha() || !this.formHora()) {
      this.errorModal.set('Indica fecha y hora programadas para la credencial.');
      return;
    }
    if (this.esFechaPasadaModal()) {
      this.errorModal.set('No se pueden emitir credenciales para fechas anteriores a hoy.');
      return;
    }
    if (tipo === 'hito' && !this.evaluacionHorarioModal().valido) {
      this.errorModal.set(
        this.evaluacionHorarioModal().motivo ??
          '[RR-36] El hito seleccionado no atiende en la fecha u hora programada.',
      );
      return;
    }
    if (this.esAdministrador() && !this.formIdVisitante()) {
      this.errorModal.set('Selecciona el visitante titular de la credencial.');
      return;
    }

    const exp = this.experienciaSeleccionadaDetalle();
    const montoFinal =
      tipo === 'experiencia' && exp
        ? Number((exp.precioTotal * Number(this.formBeneficiarios())).toFixed(2))
        : Number(this.formMonto());

    this.guardandoModal.set(true);

    this.credencialesService
      .emitirCredencial({
        idHito,
        idExperienciaTuristica: idExp,
        fechaCredencial: this.formFecha(),
        horaCredencial: this.formHora(),
        cantidadBeneficiarios: Number(this.formBeneficiarios()),
        montoAbonado: montoFinal,
        idVisitante: this.esAdministrador() ? (this.formIdVisitante() ?? undefined) : undefined,
      })
      .subscribe({
        next: (creada) => {
          this.guardandoModal.set(false);
          this.modalEmitirAbierto.set(false);
          this.cargarCredenciales();
          this.mostrarToast(
            `Credencial ${creada.codigoCredencial} emitida correctamente en estado "${creada.estadoPase}".`,
          );
        },
        error: (err) => {
          this.guardandoModal.set(false);
          this.errorModal.set(
            extraerMensajeErrorHttp(err, 'No se pudo emitir la credencial digital.'),
          );
        },
      });
  }

  confirmarAccionCredencial(): void {
    const accion = this.accionCredencial();
    if (!accion || this.procesandoAccion()) {
      return;
    }
    this.procesandoAccion.set(true);

    const peticion$ =
      accion.tipo === 'cancelar'
        ? this.credencialesService.cancelarCredencial(accion.item.id)
        : this.credencialesService.marcarVencida(accion.item.id);

    peticion$.subscribe({
      next: (actualizada) => {
        this.procesandoAccion.set(false);
        this.accionCredencial.set(null);
        this.cargarCredenciales();
        this.mostrarToast(
          `Credencial ${actualizada.codigoCredencial} actualizada a estado "${actualizada.estadoPase}".`,
        );
      },
      error: (err) => {
        this.procesandoAccion.set(false);
        this.accionCredencial.set(null);
        const msg = extraerMensajeErrorHttp(err, 'No se pudo actualizar el estado de la credencial.');
        this.errorTabla.set(msg);
        this.toastService.error(msg);
      },
    });
  }

  private obtenerFechaHoyIso(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private aplicarSugerenciaParaHito(
    horarios: CatalogosDestinosCredencial['hitosPagados'][number]['horarios'],
    hoy: string,
  ): void {
    const sugerencia = sugerirProximoHorarioHito(horarios, hoy);
    if (sugerencia) {
      this.formFecha.set(sugerencia.fecha);
      this.formHora.set(sugerencia.horaApertura);
    } else {
      this.formFecha.set(hoy);
      this.formHora.set('10:00');
    }
  }

  private formatearFechaCorta(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
      return iso.slice(0, 10);
    }
    const dia = String(d.getUTCDate()).padStart(2, '0');
    const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
    const anio = d.getUTCFullYear();
    return `${dia}/${mes}/${anio}`;
  }

  private mostrarToast(mensaje: string): void {
    this.toastExito.set(mensaje);
    this.toastService.exito(mensaje);
    if (this.temporizadorToast !== null) {
      clearTimeout(this.temporizadorToast);
    }
    this.temporizadorToast = setTimeout(() => this.toastExito.set(null), 4000);
  }
}
