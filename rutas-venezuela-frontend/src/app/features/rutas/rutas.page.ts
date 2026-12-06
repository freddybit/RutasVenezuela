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
import { Router, RouterLink } from '@angular/router';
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
import { ToastService } from '../../shared/services/toast.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { obtenerImagenPatrimonio } from '../../shared/utils/patrimonio-imagen.util';
import { RutaAccionesCellComponent } from './components/ruta-acciones-cell.component';
import {
  CatalogosRutasRespuesta,
  ESTADOS_RUTA,
  EstadoRuta,
  NIVELES_DIFICULTAD,
  PREFERENCIAS_TRANSPORTE,
  RutaResumen,
} from './models/ruta.model';
import { RutasService } from './services/rutas.service';

@Component({
  selector: 'app-rutas-page',
  standalone: true,
  imports: [FormsModule, RouterLink, DataTableComponent, FilterBarComponent],
  templateUrl: './rutas.page.html',
})
export class RutasPageComponent implements OnInit {
  private readonly rutasService = inject(RutasService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;

  readonly nivelesDificultad = NIVELES_DIFICULTAD;
  readonly estadosRuta = ESTADOS_RUTA;
  readonly preferenciasTransporte = PREFERENCIAS_TRANSPORTE;
  readonly vistaRutas = signal<'tabla' | 'galeria'>('tabla');
  readonly totalPaginasRutas = computed(() =>
    Math.max(1, Math.ceil(this.total() / Math.max(1, this.limit()))),
  );

  readonly rolActual = this.authService.rolActual;
  readonly usuarioId = computed(() => this.authService.sesion()?.id ?? null);
  readonly esAdministrador = computed(() => this.rolActual() === 'administrador');
  readonly esVisitante = computed(() => this.rolActual() === 'visitante');
  readonly esGuia = computed(() => this.rolActual() === 'guia');
  readonly puedeCrear = computed(() => this.esAdministrador() || this.esVisitante());
  readonly puedeVerReporteCobertura = computed(() => this.rolActual() !== 'comercio');

  readonly tituloPagina = computed(() => {
    const rol = this.rolActual();
    if (rol === 'administrador') {
      return 'Catálogo de Rutas Fijas';
    }
    if (rol === 'guia') {
      return 'Itinerarios y Rutas Asignadas';
    }
    return 'Rutas Turísticas y Culturales';
  });

  readonly toastExito = signal<string | null>(null);

  // Catálogos y cascada Estado -> Municipio
  readonly catalogos = signal<CatalogosRutasRespuesta>({
    estados: [],
    municipios: [],
    categorias: [],
    hitos: [],
    vias: [],
  });

  // Estado de tabla y filtros en servidor
  readonly rutas = signal<RutaResumen[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limit = signal(20);
  readonly sortBy = signal('nombre');
  readonly order = signal<OrdenDireccion>('ASC');
  readonly q = signal('');
  readonly filtroEstadoId = signal<number | null>(null);
  readonly filtroMunicipioId = signal<number | null>(null);
  readonly filtroCategoria = signal('');
  readonly filtroDificultad = signal('');
  readonly filtroTipo = signal<'fija' | 'dinamica' | ''>('');
  readonly filtroEstadoRuta = signal<EstadoRuta | ''>('');
  readonly soloFavoritas = signal(false);
  readonly soloMias = signal(false);
  readonly soloAsignadas = signal(false);
  readonly cargando = signal(false);
  readonly errorTabla = signal<string | null>(null);

  readonly municipiosFiltro = computed(() => {
    const idEst = this.filtroEstadoId();
    const todos = this.catalogos().municipios;
    return idEst ? todos.filter((m) => m.idEstado === idEst) : todos;
  });

  readonly tieneFiltrosActivos = computed(
    () =>
      this.filtroEstadoId() !== null ||
      this.filtroMunicipioId() !== null ||
      this.filtroCategoria() !== '' ||
      this.filtroDificultad() !== '' ||
      this.filtroTipo() !== '' ||
      this.filtroEstadoRuta() !== '' ||
      this.soloFavoritas() ||
      this.soloMias() ||
      this.soloAsignadas(),
  );

  readonly chipsFiltros = computed<readonly FiltroChipActivo[]>(() => {
    const chips: FiltroChipActivo[] = [];
    if (this.filtroEstadoId() !== null) {
      const est = this.catalogos().estados.find((e) => e.id === this.filtroEstadoId());
      chips.push({ id: 'estado', etiqueta: 'Estado', valor: est?.nombre ?? `#${this.filtroEstadoId()}` });
    }
    if (this.filtroMunicipioId() !== null) {
      const mun = this.catalogos().municipios.find((m) => m.id === this.filtroMunicipioId());
      chips.push({
        id: 'municipio',
        etiqueta: 'Municipio',
        valor: mun?.nombre ?? `#${this.filtroMunicipioId()}`,
      });
    }
    if (this.filtroCategoria()) {
      chips.push({ id: 'categoria', etiqueta: 'Categoría', valor: this.filtroCategoria() });
    }
    if (this.filtroDificultad()) {
      chips.push({ id: 'dificultad', etiqueta: 'Dificultad', valor: this.filtroDificultad() });
    }
    if (this.filtroTipo()) {
      chips.push({
        id: 'tipo',
        etiqueta: 'Tipo',
        valor: this.filtroTipo() === 'fija' ? 'Solo fijas' : 'Solo dinámicas',
      });
    }
    if (this.filtroEstadoRuta()) {
      chips.push({
        id: 'estadoRuta',
        etiqueta: 'Estado ruta',
        valor: this.filtroEstadoRuta(),
      });
    }
    if (this.soloFavoritas()) {
      chips.push({ id: 'favoritas', etiqueta: 'Vista', valor: 'Solo favoritas' });
    }
    if (this.soloMias()) {
      chips.push({ id: 'mias', etiqueta: 'Vista', valor: 'Mis rutas creadas' });
    }
    if (this.soloAsignadas()) {
      chips.push({ id: 'asignadas', etiqueta: 'Vista', valor: 'Mis itinerarios asignados' });
    }
    return chips;
  });

  readonly columnas: readonly ColumnaTabla<RutaResumen>[] = [
    {
      id: 'nombre',
      accessorKey: 'nombreRecorrido',
      header: 'Ruta turística',
      enableSorting: true,
    },
    {
      id: 'municipio',
      accessorFn: (row) => `${row.municipio}, ${row.estado}`,
      header: 'Ubicación',
      enableSorting: true,
    },
    {
      id: 'tipo',
      accessorFn: (row) => (row.esFija ? 'Fija' : 'Dinámica'),
      header: 'Tipo',
      enableSorting: false,
    },
    {
      id: 'categorias',
      accessorFn: (row) => (row.categorias.length > 0 ? row.categorias.join(' · ') : '—'),
      header: 'Categorías',
      enableSorting: false,
    },
    {
      id: 'dificultad',
      accessorKey: 'nivelDificultad',
      header: 'Dificultad',
      enableSorting: true,
    },
    {
      id: 'duracion',
      accessorFn: (row) => `${row.duracion.toFixed(1)} h (${row.totalHitos} hitos)`,
      header: 'Duración / Hitos',
      enableSorting: true,
    },
    {
      id: 'recorridosRealizados',
      accessorKey: 'recorridosRealizados',
      header: 'Recorridos',
      enableSorting: true,
    },
    {
      id: 'estadoRuta',
      accessorKey: 'estadoRuta',
      header: 'Estado',
      enableSorting: true,
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(RutaAccionesCellComponent, {
          inputs: {
            ruta: row.original,
            mostrarFavorita: this.esVisitante(),
            puedeEditar: this.puedeEditarRuta(row.original),
          },
          outputs: {
            verDetalle: (r) => void this.router.navigate(['/rutas', r.id]),
            alternarFavorita: (r) => this.alternarFavorita(r),
            editar: (r) => this.abrirModalEditar(r),
            alternarEstado: (r) => this.rutaCambioEstado.set(r),
          },
        }),
    },
  ];

  // Modal Constructor de Ruta (Crear / Editar)
  readonly modalAbierto = signal(false);
  readonly editandoRutaId = signal<number | null>(null);
  readonly formIdMunicipio = signal<number | null>(null);
  readonly formNombre = signal('');
  readonly formDuracion = signal(2.5);
  readonly formDificultad = signal('media');
  readonly formPreferencia = signal('');
  readonly formHoraInicio = signal('09:00');
  readonly formHitosSeleccionados = signal<{ id: number; nombre: string }[]>([]);
  readonly hitoAAgregarId = signal<number | null>(null);
  readonly soloHitosDelMunicipio = signal(false);
  readonly formIdsVias = signal<number[]>([]);
  readonly guardandoModal = signal(false);
  readonly errorModal = signal<string | null>(null);

  // Modal Cambio de Estado lógico
  readonly rutaCambioEstado = signal<RutaResumen | null>(null);
  readonly cambiandoEstado = signal(false);

  readonly hitosDisponiblesParaAgregar = computed(() => {
    const elegidos = new Set(this.formHitosSeleccionados().map((h) => h.id));
    const idMunicipio = this.formIdMunicipio();
    const soloMismoMuni = this.soloHitosDelMunicipio();

    const candidatos = this.catalogos().hitos.filter((h) => {
      if (elegidos.has(h.id)) {
        return false;
      }
      if (soloMismoMuni && idMunicipio !== null && h.idMunicipio !== idMunicipio) {
        return false;
      }
      return true;
    });

    if (idMunicipio === null) {
      return [...candidatos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    }

    return [...candidatos].sort((a, b) => {
      const aEsMuni = a.idMunicipio === idMunicipio ? 0 : 1;
      const bEsMuni = b.idMunicipio === idMunicipio ? 0 : 1;
      if (aEsMuni !== bEsMuni) {
        return aEsMuni - bEsMuni;
      }
      return a.nombre.localeCompare(b.nombre, 'es');
    });
  });

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.modalAbierto()) {
      this.modalAbierto.set(false);
    } else if (this.rutaCambioEstado()) {
      this.rutaCambioEstado.set(null);
    }
  }

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorToast !== null) {
        clearTimeout(this.temporizadorToast);
      }
    });

    this.cargarCatalogos();
    this.cargarRutas();
  }

  puedeEditarRuta(ruta: RutaResumen): boolean {
    if (this.esAdministrador()) {
      return true;
    }
    if (this.esVisitante() && !ruta.esFija && ruta.idVisitanteCreador === this.usuarioId()) {
      return true;
    }
    return false;
  }

  cargarCatalogos(): void {
    this.rutasService.obtenerCatalogos().subscribe({
      next: (cats) => {
        this.catalogos.set(cats);
        if (this.formIdMunicipio() === null && cats.municipios.length > 0) {
          this.formIdMunicipio.set(cats.municipios[0].id);
        }
      },
    });
  }

  cargarRutas(): void {
    this.cargando.set(true);
    this.errorTabla.set(null);
    this.rutasService
      .listarRutas({
        page: this.page(),
        limit: this.limit(),
        sortBy: this.sortBy(),
        order: this.order(),
        q: this.q(),
        idEstado: this.filtroEstadoId(),
        idMunicipio: this.filtroMunicipioId(),
        categoria: this.filtroCategoria(),
        dificultad: this.filtroDificultad(),
        tipo: this.filtroTipo(),
        estadoRuta: this.filtroEstadoRuta(),
        soloFavoritas: this.soloFavoritas() ? 'true' : '',
        soloMias: this.soloMias() ? 'true' : '',
        soloAsignadas: this.soloAsignadas() ? 'true' : '',
      })
      .subscribe({
        next: (res) => {
          this.rutas.set(res.data);
          this.total.set(res.meta.total);
          this.cargando.set(false);
        },
        error: (err) => {
          this.cargando.set(false);
          this.errorTabla.set(
            extraerMensajeErrorHttp(err, 'No se pudo cargar el catálogo de rutas.'),
          );
        },
      });
  }

  alCambiarEstadoFiltro(valor: string): void {
    const id = valor ? Number(valor) : null;
    this.filtroEstadoId.set(id);
    this.filtroMunicipioId.set(null);
    this.page.set(1);
    this.cargarRutas();
  }

  alCambiarPaginacion(ev: CambioPaginacionEvento): void {
    this.page.set(ev.page);
    this.limit.set(ev.limit);
    this.cargarRutas();
  }

  imagenParaRuta(ruta: RutaResumen) {
    return obtenerImagenPatrimonio({
      categorias: ruta.categorias,
      nombre: ruta.nombreRecorrido,
      tipo: 'ruta',
    });
  }

  alCambiarOrden(ev: CambioOrdenEvento): void {
    this.sortBy.set(ev.sortBy || 'nombre');
    this.order.set(ev.order);
    this.page.set(1);
    this.cargarRutas();
  }

  alBuscar(q: string): void {
    this.q.set(q);
    this.page.set(1);
    this.cargarRutas();
  }

  alCambiarSoloMias(activo: boolean): void {
    this.soloMias.set(activo);
    if (activo && this.filtroTipo() === 'fija') {
      this.filtroTipo.set('dinamica');
    }
    this.page.set(1);
    this.cargarRutas();
  }

  removerChipFiltro(id: string): void {
    switch (id) {
      case 'estado':
        this.filtroEstadoId.set(null);
        this.filtroMunicipioId.set(null);
        break;
      case 'municipio':
        this.filtroMunicipioId.set(null);
        break;
      case 'categoria':
        this.filtroCategoria.set('');
        break;
      case 'dificultad':
        this.filtroDificultad.set('');
        break;
      case 'tipo':
        this.filtroTipo.set('');
        break;
      case 'estadoRuta':
        this.filtroEstadoRuta.set('');
        break;
      case 'favoritas':
        this.soloFavoritas.set(false);
        break;
      case 'mias':
        this.soloMias.set(false);
        break;
      case 'asignadas':
        this.soloAsignadas.set(false);
        break;
    }
    this.page.set(1);
    this.cargarRutas();
  }

  limpiarFiltros(): void {
    this.q.set('');
    this.filtroEstadoId.set(null);
    this.filtroMunicipioId.set(null);
    this.filtroCategoria.set('');
    this.filtroDificultad.set('');
    this.filtroTipo.set('');
    this.filtroEstadoRuta.set('');
    this.soloFavoritas.set(false);
    this.soloMias.set(false);
    this.soloAsignadas.set(false);
    this.page.set(1);
    this.cargarRutas();
  }

  alternarFavorita(ruta: RutaResumen): void {
    const peticion$ = ruta.esFavorita
      ? this.rutasService.quitarFavorita(ruta.id)
      : this.rutasService.agregarFavorita(ruta.id);

    peticion$.subscribe({
      next: (res) => {
        this.rutas.update((lista) =>
          lista.map((r) => (r.id === ruta.id ? { ...r, esFavorita: res.esFavorita } : r)),
        );
        this.mostrarToast(
          res.esFavorita
            ? `Ruta "${ruta.nombreRecorrido}" guardada en favoritas.`
            : `Ruta "${ruta.nombreRecorrido}" quitada de favoritas.`,
        );
        if (this.soloFavoritas() && !res.esFavorita) {
          this.cargarRutas();
        }
      },
      error: (err) => {
        this.errorTabla.set(
          extraerMensajeErrorHttp(err, 'No se pudo actualizar la ruta en favoritas.'),
        );
      },
    });
  }

  abrirModalNueva(): void {
    this.editandoRutaId.set(null);
    this.formIdMunicipio.set(this.catalogos().municipios[0]?.id ?? null);
    this.soloHitosDelMunicipio.set(false);
    this.formNombre.set('');
    this.formDuracion.set(2.5);
    this.formDificultad.set('media');
    this.formPreferencia.set(this.esVisitante() ? 'a pie' : '');
    this.formHoraInicio.set('09:00');
    this.formHitosSeleccionados.set([]);
    this.formIdsVias.set(this.catalogos().vias[0] ? [this.catalogos().vias[0].id] : []);
    this.hitoAAgregarId.set(this.hitosDisponiblesParaAgregar()[0]?.id ?? null);
    this.errorModal.set(null);
    this.modalAbierto.set(true);
  }

  abrirModalEditar(ruta: RutaResumen): void {
    this.editandoRutaId.set(ruta.id);
    this.formIdMunicipio.set(ruta.idMunicipio);
    this.soloHitosDelMunicipio.set(false);
    this.formNombre.set(ruta.nombreRecorrido);
    this.formDuracion.set(ruta.duracion);
    this.formDificultad.set(ruta.nivelDificultad);
    this.formPreferencia.set(ruta.preferenciaTransporte ?? '');
    this.formHoraInicio.set(ruta.horaInicio ? ruta.horaInicio.slice(0, 5) : '');
    this.formHitosSeleccionados.set([]);
    this.formIdsVias.set([]);
    this.errorModal.set(null);
    this.modalAbierto.set(true);

    this.rutasService.obtenerDetalle(ruta.id).subscribe({
      next: (det) => {
        const hitosOrdenados = det.secuencia
          .filter((p) => p.tipo === 'hito' && p.idHito !== undefined)
          .map((p) => ({ id: p.idHito!, nombre: p.nombreHito ?? `Hito #${p.idHito}` }));
        this.formHitosSeleccionados.set(hitosOrdenados);
        this.formIdsVias.set(det.vias.map((v) => v.id));
        const primeroLibre = this.hitosDisponiblesParaAgregar()[0]?.id ?? null;
        this.hitoAAgregarId.set(primeroLibre);
      },
      error: (err) => {
        this.errorModal.set(
          extraerMensajeErrorHttp(err, 'No se pudo cargar la secuencia actual de la ruta.'),
        );
      },
    });
  }

  alCambiarMunicipioModal(idMunicipio: number): void {
    this.formIdMunicipio.set(idMunicipio);
    this.hitoAAgregarId.set(this.hitosDisponiblesParaAgregar()[0]?.id ?? null);
  }

  alCambiarFiltroHitosMunicipio(solo: boolean): void {
    this.soloHitosDelMunicipio.set(solo);
    this.hitoAAgregarId.set(this.hitosDisponiblesParaAgregar()[0]?.id ?? null);
  }

  agregarHitoASecuencia(): void {
    const id = Number(this.hitoAAgregarId());
    if (!id) {
      return;
    }
    const hito = this.catalogos().hitos.find((h) => h.id === id);
    if (!hito) {
      return;
    }
    this.formHitosSeleccionados.update((lista) => [...lista, { id: hito.id, nombre: hito.nombre }]);
    const siguiente = this.hitosDisponiblesParaAgregar()[0]?.id ?? null;
    this.hitoAAgregarId.set(siguiente);
  }

  moverHito(indice: number, direccion: -1 | 1): void {
    const destino = indice + direccion;
    this.formHitosSeleccionados.update((lista) => {
      if (destino < 0 || destino >= lista.length) {
        return lista;
      }
      const copia = [...lista];
      const [item] = copia.splice(indice, 1);
      copia.splice(destino, 0, item);
      return copia;
    });
  }

  quitarHito(indice: number): void {
    this.formHitosSeleccionados.update((lista) => lista.filter((_, i) => i !== indice));
    if (this.hitoAAgregarId() === null) {
      this.hitoAAgregarId.set(this.hitosDisponiblesParaAgregar()[0]?.id ?? null);
    }
  }

  alternarViaSeleccionada(idVia: number, marcada: boolean): void {
    this.formIdsVias.update((actual) => {
      if (marcada) {
        return actual.includes(idVia) ? actual : [...actual, idVia];
      }
      return actual.filter((id) => id !== idVia);
    });
  }

  guardarRuta(): void {
    this.errorModal.set(null);
    const idMuni = Number(this.formIdMunicipio());
    const nombre = this.formNombre().trim();
    const duracion = Number(this.formDuracion());
    const hitos = this.formHitosSeleccionados().map((h) => h.id);
    const vias = this.formIdsVias();

    if (!idMuni || !nombre || Number.isNaN(duracion) || duracion <= 0) {
      this.errorModal.set('Completa municipio, nombre del recorrido y una duración positiva.');
      return;
    }
    if (hitos.length < 2) {
      this.errorModal.set('[RR-15] Debes incluir al menos 2 hitos en la secuencia de la ruta.');
      return;
    }
    if (vias.length < 1) {
      this.errorModal.set('[RR-15] Debes seleccionar al menos 1 vía de despliegue.');
      return;
    }

    const payload = {
      idMunicipio: idMuni,
      nombreRecorrido: nombre,
      duracion,
      nivelDificultad: this.formDificultad(),
      preferenciaTransporte: this.formPreferencia() || null,
      horaInicio: this.formHoraInicio().trim() || null,
      idsHitos: hitos,
      idsVias: vias,
    };

    this.guardandoModal.set(true);
    const editId = this.editandoRutaId();
    const peticion$ = editId
      ? this.rutasService.actualizarRuta(editId, payload)
      : this.rutasService.crearRuta(payload);

    peticion$.subscribe({
      next: () => {
        this.guardandoModal.set(false);
        this.modalAbierto.set(false);
        this.cargarRutas();
        this.mostrarToast(
          editId ? 'Ruta turística actualizada correctamente.' : 'Ruta turística creada con éxito.',
        );
      },
      error: (err) => {
        this.guardandoModal.set(false);
        this.errorModal.set(extraerMensajeErrorHttp(err, 'No se pudo guardar la ruta.'));
      },
    });
  }

  confirmarCambioEstado(): void {
    const ruta = this.rutaCambioEstado();
    if (!ruta) {
      return;
    }
    const nuevoEstado: EstadoRuta = ruta.estadoRuta === 'activa' ? 'inactiva' : 'activa';
    this.cambiandoEstado.set(true);

    this.rutasService.cambiarEstado(ruta.id, nuevoEstado).subscribe({
      next: () => {
        this.cambiandoEstado.set(false);
        this.rutaCambioEstado.set(null);
        this.cargarRutas();
        this.mostrarToast(`Ruta "${ruta.nombreRecorrido}" marcada como ${nuevoEstado} ([RR-16]).`);
      },
      error: (err) => {
        this.cambiandoEstado.set(false);
        this.rutaCambioEstado.set(null);
        this.errorTabla.set(extraerMensajeErrorHttp(err, 'No se pudo cambiar el estado de la ruta.'));
      },
    });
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
