import {
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  DIAS_SEMANA,
  DiaSemana,
  EstadoResumen,
  formatearDiaSemana,
  MunicipioResumen,
  ParroquiaResumen,
} from '../../shared/models/territorio.model';
import { CatalogoTerritorialService } from '../../shared/services/catalogo-territorial.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { HitoEstadoBadgeComponent } from './components/hito-estado-badge.component';
import {
  CATEGORIAS_SUGERIDAS,
  capitalizarCategoria,
  CrearHitoPayload,
  ESTADOS_OPERATIVOS_HITO,
  EstadoOperativoHito,
  formatearEstadoOperativo,
  HitoCoordenadaItem,
  HorarioHitoPayload,
} from './models/hito.model';
import { HitosService } from './services/hitos.service';

interface FilaDiaMatriz {
  diaSemana: DiaSemana;
  activo: boolean;
  horaApertura: string;
  horaCierre: string;
}

interface DiaEspecialItem {
  fecha: string;
  horaApertura: string;
  horaCierre: string;
}

function crearMatrizInicial(): FilaDiaMatriz[] {
  return DIAS_SEMANA.map((dia) => ({
    diaSemana: dia.valor,
    activo: false,
    horaApertura: '09:00',
    horaCierre: '17:00',
  }));
}

@Component({
  selector: 'app-hito-form-page',
  standalone: true,
  imports: [FormsModule, RouterLink, HitoEstadoBadgeComponent],
  templateUrl: './hito-form.page.html',
})
export class HitoFormPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly hitosService = inject(HitosService);
  private readonly catalogoService = inject(CatalogoTerritorialService);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorNombre: ReturnType<typeof setTimeout> | null = null;
  private temporizadorCoordenada: ReturnType<typeof setTimeout> | null = null;

  readonly estadosOperativos = ESTADOS_OPERATIVOS_HITO;
  readonly formatearEstado = formatearEstadoOperativo;
  readonly formatearDia = formatearDiaSemana;
  readonly capitalizarCategoria = capitalizarCategoria;

  readonly idHitoEdicion = signal<number | null>(null);
  readonly esEdicion = computed(() => this.idHitoEdicion() !== null);
  readonly retornoTerritorio = signal(false);

  readonly cargandoInicial = signal(false);
  readonly errorCarga = signal<string | null>(null);
  readonly guardando = signal(false);
  readonly toastExito = signal<string | null>(null);
  readonly erroresResumen = signal<string[]>([]);

  // Identificación
  readonly nombre = signal('');
  readonly descripcion = signal('');
  readonly estadoOperativo = signal<EstadoOperativoHito>('disponible');
  readonly categoriasDisponibles = signal<string[]>([...CATEGORIAS_SUGERIDAS]);
  readonly categoriasSeleccionadas = signal<string[]>([]);
  readonly nuevaCategoria = signal('');
  readonly verificandoNombre = signal(false);
  readonly estadoNombre = signal<'neutro' | 'disponible' | 'ocupado'>('neutro');
  readonly mensajeNombre = signal<string | null>(null);

  // Ubicación territorial
  readonly estados = signal<EstadoResumen[]>([]);
  readonly municipios = signal<MunicipioResumen[]>([]);
  readonly parroquias = signal<ParroquiaResumen[]>([]);
  readonly idEstado = signal<number | null>(null);
  readonly idMunicipio = signal<number | null>(null);
  readonly idParroquia = signal<number | null>(null);

  // Ubicación geográfica 3D
  readonly latitud = signal('');
  readonly longitud = signal('');
  readonly elevacion = signal('');
  readonly alturaInterna = signal('0');
  readonly hitosMismaCoordenada = signal<HitoCoordenadaItem[]>([]);
  readonly consultandoCoordenada = signal(false);

  // Acceso y horarios
  readonly libreAcceso = signal(true);
  readonly matrizDias = signal<FilaDiaMatriz[]>(crearMatrizInicial());
  readonly diasEspeciales = signal<DiaEspecialItem[]>([]);
  readonly agregandoEspecial = signal(false);
  readonly especialFecha = signal('');
  readonly especialApertura = signal('09:00');
  readonly especialCierre = signal('13:00');
  readonly errorDiaEspecial = signal<string | null>(null);

  readonly nombreEstadoSeleccionado = computed(
    () => this.estados().find((e) => e.id === this.idEstado())?.nombre ?? '—',
  );
  readonly nombreMunicipioSeleccionado = computed(
    () => this.municipios().find((m) => m.id === this.idMunicipio())?.nombre ?? '—',
  );
  readonly nombreParroquiaSeleccionada = computed(
    () => this.parroquias().find((p) => p.id === this.idParroquia())?.nombre ?? '—',
  );

  readonly resumenHorario = computed(() => {
    if (this.libreAcceso()) return 'Libre acceso';
    const diasActivos = this.matrizDias()
      .filter((d) => d.activo)
      .map((d) => this.formatearDia(d.diaSemana).slice(0, 3));
    const especiales = this.diasEspeciales().length;
    if (diasActivos.length === 0 && especiales === 0) return 'Sin horarios definidos';
    const partes: string[] = [];
    if (diasActivos.length > 0) partes.push(diasActivos.join(', '));
    if (especiales > 0) partes.push(`${especiales} esp.`);
    return partes.join(' · ');
  });

  readonly listaCoordenadaOrdenada = computed(() => {
    const actualAltura = Number(this.alturaInterna());
    const alturaValida = Number.isNaN(actualAltura) ? 0 : actualAltura;
    const actualItem = {
      id: this.idHitoEdicion() ?? -1,
      nombre: this.nombre().trim() || 'Nuevo hito',
      alturaDentroEstructura: alturaValida,
      esActual: true,
    };

    const existentes = this.hitosMismaCoordenada().map((item) => ({
      id: item.id,
      nombre: item.nombre,
      alturaDentroEstructura: item.alturaDentroEstructura,
      esActual: false,
    }));

    return [actualItem, ...existentes].sort(
      (a, b) => b.alturaDentroEstructura - a.alturaDentroEstructura,
    );
  });

  readonly rutaVolver = computed(() => (this.retornoTerritorio() ? '/territorio' : '/hitos'));

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorNombre) clearTimeout(this.temporizadorNombre);
      if (this.temporizadorCoordenada) clearTimeout(this.temporizadorCoordenada);
    });
  }

  ngOnInit(): void {
    const paramId = this.route.snapshot.paramMap.get('id');
    const qp = this.route.snapshot.queryParamMap;
    this.retornoTerritorio.set(qp.get('retorno') === 'territorio');

    this.cargarCategoriasDisponibles();
    this.cargarEstados();

    if (paramId) {
      const id = Number(paramId);
      if (Number.isNaN(id) || id <= 0) {
        this.errorCarga.set('Identificador de hito inválido.');
        return;
      }
      this.idHitoEdicion.set(id);
      this.cargarHitoParaEdicion(id);
    } else {
      this.aplicarPreseleccionTerritorial();
    }
  }

  alCambiarNombre(valor: string): void {
    this.nombre.set(valor);
    this.programarVerificacionNombre();
  }

  alCambiarEstado(valor: string): void {
    const idEst = valor ? Number(valor) : null;
    this.idEstado.set(idEst);
    this.idMunicipio.set(null);
    this.idParroquia.set(null);
    this.municipios.set([]);
    this.parroquias.set([]);
    this.estadoNombre.set('neutro');
    this.mensajeNombre.set(null);

    if (idEst) {
      this.catalogoService.listarMunicipiosPorEstado(idEst, { limit: 100 }).subscribe({
        next: (res) => this.municipios.set(res.data),
      });
    }
  }

  alCambiarMunicipio(valor: string): void {
    const idMun = valor ? Number(valor) : null;
    this.idMunicipio.set(idMun);
    this.idParroquia.set(null);
    this.parroquias.set([]);
    this.estadoNombre.set('neutro');
    this.mensajeNombre.set(null);

    if (idMun) {
      this.catalogoService.listarParroquiasPorMunicipio(idMun, { limit: 100 }).subscribe({
        next: (res) => this.parroquias.set(res.data),
      });
    }
  }

  alCambiarParroquia(valor: string): void {
    this.idParroquia.set(valor ? Number(valor) : null);
    this.programarVerificacionNombre();
  }

  alternarCategoria(categoria: string): void {
    const normalizada = categoria.trim().toLowerCase();
    this.categoriasSeleccionadas.update((actual) =>
      actual.includes(normalizada)
        ? actual.filter((c) => c !== normalizada)
        : [...actual, normalizada],
    );
  }

  agregarCategoriaPersonalizada(): void {
    const limpia = this.nuevaCategoria().trim().toLowerCase();
    if (!limpia || limpia.length > 50) return;

    if (!this.categoriasDisponibles().includes(limpia)) {
      this.categoriasDisponibles.update((lista) => [...lista, limpia]);
    }
    if (!this.categoriasSeleccionadas().includes(limpia)) {
      this.categoriasSeleccionadas.update((lista) => [...lista, limpia]);
    }
    this.nuevaCategoria.set('');
  }

  alCambiarCoordenada(): void {
    if (this.temporizadorCoordenada) clearTimeout(this.temporizadorCoordenada);
    this.temporizadorCoordenada = setTimeout(() => {
      const lat = Number(this.latitud());
      const lon = Number(this.longitud());
      if (
        this.latitud().trim() === '' ||
        this.longitud().trim() === '' ||
        Number.isNaN(lat) ||
        Number.isNaN(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) {
        this.hitosMismaCoordenada.set([]);
        return;
      }

      this.consultandoCoordenada.set(true);
      this.hitosService
        .buscarMismaCoordenada(lat, lon, this.idHitoEdicion() ?? undefined)
        .subscribe({
          next: (res) => {
            this.hitosMismaCoordenada.set(res.data);
            this.consultandoCoordenada.set(false);
          },
          error: () => {
            this.consultandoCoordenada.set(false);
          },
        });
    }, 350);
  }

  alternarDiaMatriz(diaSemana: DiaSemana, activo: boolean): void {
    this.matrizDias.update((lista) =>
      lista.map((fila) => (fila.diaSemana === diaSemana ? { ...fila, activo } : fila)),
    );
  }

  actualizarHoraMatriz(
    diaSemana: DiaSemana,
    campo: 'horaApertura' | 'horaCierre',
    valor: string,
  ): void {
    this.matrizDias.update((lista) =>
      lista.map((fila) => (fila.diaSemana === diaSemana ? { ...fila, [campo]: valor } : fila)),
    );
  }

  agregarDiaEspecial(): void {
    const fecha = this.especialFecha().trim();
    const horaApertura = this.especialApertura().trim();
    const horaCierre = this.especialCierre().trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      this.errorDiaEspecial.set('RR-07: Indica una fecha válida en formato AAAA-MM-DD.');
      return;
    }
    if (!horaApertura || !horaCierre || horaApertura >= horaCierre) {
      this.errorDiaEspecial.set('RR-03: La hora de apertura debe ser menor que la hora de cierre.');
      return;
    }

    this.errorDiaEspecial.set(null);
    this.diasEspeciales.update((lista) => [...lista, { fecha, horaApertura, horaCierre }]);
    this.especialFecha.set('');
    this.agregandoEspecial.set(false);
  }

  quitarDiaEspecial(indice: number): void {
    this.diasEspeciales.update((lista) => lista.filter((_, idx) => idx !== indice));
  }

  guardar(registrarOtro = false): void {
    if (this.guardando()) return;

    const errores = this.validarFormulario();
    if (errores.length > 0) {
      this.erroresResumen.set(errores);
      return;
    }

    this.erroresResumen.set([]);
    this.guardando.set(true);
    this.toastExito.set(null);

    const payload = this.construirPayload();
    const idEdicion = this.idHitoEdicion();

    if (idEdicion !== null) {
      this.hitosService.actualizar(idEdicion, payload).subscribe({
        next: (res) => {
          this.guardando.set(false);
          const sufijo =
            res.actividadesCanceladas > 0
              ? ` (${res.actividadesCanceladas} actividades canceladas por RR-12).`
              : '';
          this.toastExito.set(`Cambios guardados en «${res.hito.nombre}»${sufijo}`);
          void this.router.navigate(['/hitos', res.hito.id]);
        },
        error: (err) => {
          this.guardando.set(false);
          this.erroresResumen.set([extraerMensajeErrorHttp(err)]);
        },
      });
      return;
    }

    this.hitosService.crear(payload).subscribe({
      next: (creado) => {
        this.guardando.set(false);
        if (registrarOtro) {
          this.toastExito.set(`Hito «${creado.nombre}» registrado. Puedes cargar el siguiente.`);
          this.reiniciarCamposParaOtro();
        } else {
          void this.router.navigate(['/hitos', creado.id]);
        }
      },
      error: (err) => {
        this.guardando.set(false);
        this.erroresResumen.set([extraerMensajeErrorHttp(err)]);
      },
    });
  }

  private validarFormulario(): string[] {
    const errores: string[] = [];

    if (!this.nombre().trim()) {
      errores.push('Escribe el nombre del hito patrimonial.');
    } else if (this.nombre().trim().length > 150) {
      errores.push('El nombre del hito no puede superar 150 caracteres.');
    }

    if (this.estadoNombre() === 'ocupado') {
      errores.push('Ya existe otro hito con ese nombre en la parroquia seleccionada.');
    }

    if (this.categoriasSeleccionadas().length === 0) {
      errores.push('RR-06: Selecciona al menos una categoría temática para el hito.');
    }

    if (!this.idEstado() || !this.idMunicipio() || !this.idParroquia()) {
      errores.push('Selecciona Estado, Municipio y Parroquia para ubicar el hito.');
    }

    const lat = Number(this.latitud());
    const lon = Number(this.longitud());
    const elev = Number(this.elevacion());
    const alt = Number(this.alturaInterna());

    if (this.latitud().trim() === '' || Number.isNaN(lat) || lat < -90 || lat > 90) {
      errores.push('RR-02: La latitud debe ser un decimal entre -90 y 90 grados.');
    }
    if (this.longitud().trim() === '' || Number.isNaN(lon) || lon < -180 || lon > 180) {
      errores.push('RR-02: La longitud debe ser un decimal entre -180 y 180 grados.');
    }
    if (this.elevacion().trim() === '' || Number.isNaN(elev)) {
      errores.push('Indica la elevación sobre el nivel del mar en metros.');
    }
    if (this.alturaInterna().trim() === '' || Number.isNaN(alt) || alt < 0) {
      errores.push('RR-02: La altura dentro de la estructura no puede ser negativa.');
    }

    if (!this.libreAcceso()) {
      const activos = this.matrizDias().filter((d) => d.activo);
      const especiales = this.diasEspeciales();

      if (activos.length === 0 && especiales.length === 0) {
        errores.push('RR-05: Un hito sin libre acceso debe tener al menos un horario de visita.');
      }

      for (const dia of activos) {
        if (!dia.horaApertura || !dia.horaCierre || dia.horaApertura >= dia.horaCierre) {
          errores.push(
            `RR-03: En ${this.formatearDia(dia.diaSemana)}, la hora de apertura debe ser menor que la de cierre.`,
          );
        }
      }
    }

    return errores;
  }

  private construirPayload(): CrearHitoPayload {
    const horarios: HorarioHitoPayload[] = [];
    if (!this.libreAcceso()) {
      for (const dia of this.matrizDias()) {
        if (dia.activo) {
          horarios.push({
            diaEspecial: false,
            diaSemana: dia.diaSemana,
            horaApertura: dia.horaApertura,
            horaCierre: dia.horaCierre,
          });
        }
      }
      for (const esp of this.diasEspeciales()) {
        horarios.push({
          diaEspecial: true,
          fecha: esp.fecha,
          horaApertura: esp.horaApertura,
          horaCierre: esp.horaCierre,
        });
      }
    }

    return {
      idParroquia: this.idParroquia()!,
      nombre: this.nombre().trim(),
      descripcion: this.descripcion().trim() || null,
      estadoOperativo: this.estadoOperativo(),
      libreAcceso: this.libreAcceso(),
      categorias: this.categoriasSeleccionadas(),
      ubicacion: {
        latitud: Number(this.latitud()),
        longitud: Number(this.longitud()),
        elevacionSobreNivelMar: Number(this.elevacion()),
        alturaDentroEstructura: Number(this.alturaInterna()),
      },
      horarios,
    };
  }

  private reiniciarCamposParaOtro(): void {
    this.nombre.set('');
    this.descripcion.set('');
    this.estadoOperativo.set('disponible');
    this.categoriasSeleccionadas.set([]);
    this.estadoNombre.set('neutro');
    this.mensajeNombre.set(null);
    this.latitud.set('');
    this.longitud.set('');
    this.elevacion.set('');
    this.alturaInterna.set('0');
    this.hitosMismaCoordenada.set([]);
    this.libreAcceso.set(true);
    this.matrizDias.set(crearMatrizInicial());
    this.diasEspeciales.set([]);
  }

  private programarVerificacionNombre(): void {
    if (this.temporizadorNombre) clearTimeout(this.temporizadorNombre);
    const idParroquia = this.idParroquia();
    const nombre = this.nombre().trim();

    if (!idParroquia || nombre.length < 2) {
      this.estadoNombre.set('neutro');
      this.mensajeNombre.set(null);
      return;
    }

    this.temporizadorNombre = setTimeout(() => {
      this.verificandoNombre.set(true);
      this.hitosService
        .verificarNombre(idParroquia, nombre, this.idHitoEdicion() ?? undefined)
        .subscribe({
          next: (res) => {
            this.verificandoNombre.set(false);
            if (res.disponible) {
              this.estadoNombre.set('disponible');
              this.mensajeNombre.set(
                `✓ Nombre disponible en ${this.nombreParroquiaSeleccionada()}`,
              );
            } else {
              this.estadoNombre.set('ocupado');
              this.mensajeNombre.set(
                `Ya existe «${res.hitoExistente?.nombre ?? nombre}» en esta parroquia.`,
              );
            }
          },
          error: () => {
            this.verificandoNombre.set(false);
          },
        });
    }, 350);
  }

  private cargarCategoriasDisponibles(): void {
    this.hitosService.listarCategorias().subscribe({
      next: (res) => {
        const fusion = new Set<string>(CATEGORIAS_SUGERIDAS);
        for (const item of res.data) {
          fusion.add(item.categoria.toLowerCase());
        }
        this.categoriasDisponibles.set(Array.from(fusion));
      },
    });
  }

  private cargarEstados(): void {
    this.catalogoService.listarEstados({ limit: 100 }).subscribe({
      next: (res) => this.estados.set(res.data),
    });
  }

  private aplicarPreseleccionTerritorial(): void {
    const qp = this.route.snapshot.queryParamMap;
    const est = Number(qp.get('idEstado'));
    const mun = Number(qp.get('idMunicipio'));
    const par = Number(qp.get('idParroquia'));

    if (!Number.isNaN(est) && est > 0) {
      this.idEstado.set(est);
      this.catalogoService.listarMunicipiosPorEstado(est, { limit: 100 }).subscribe({
        next: (res) => {
          this.municipios.set(res.data);
          if (!Number.isNaN(mun) && mun > 0) {
            this.idMunicipio.set(mun);
            this.catalogoService.listarParroquiasPorMunicipio(mun, { limit: 100 }).subscribe({
              next: (resPar) => {
                this.parroquias.set(resPar.data);
                if (!Number.isNaN(par) && par > 0) {
                  this.idParroquia.set(par);
                }
              },
            });
          }
        },
      });
    }
  }

  private cargarHitoParaEdicion(id: number): void {
    this.cargandoInicial.set(true);
    this.errorCarga.set(null);

    this.hitosService.obtener(id).subscribe({
      next: (hito) => {
        this.nombre.set(hito.nombre);
        this.descripcion.set(hito.descripcion ?? '');
        this.estadoOperativo.set(hito.estadoOperativo);
        this.categoriasSeleccionadas.set([...hito.categorias]);
        const fusion = new Set<string>(this.categoriasDisponibles());
        for (const cat of hito.categorias) fusion.add(cat);
        this.categoriasDisponibles.set(Array.from(fusion));

        this.idEstado.set(hito.estado.id);
        this.idMunicipio.set(hito.municipio.id);
        this.idParroquia.set(hito.parroquia.id);

        this.catalogoService.listarMunicipiosPorEstado(hito.estado.id, { limit: 100 }).subscribe({
          next: (res) => this.municipios.set(res.data),
        });
        this.catalogoService
          .listarParroquiasPorMunicipio(hito.municipio.id, { limit: 100 })
          .subscribe({
            next: (res) => this.parroquias.set(res.data),
          });

        this.latitud.set(String(hito.ubicacion.latitud));
        this.longitud.set(String(hito.ubicacion.longitud));
        this.elevacion.set(String(hito.ubicacion.elevacionSobreNivelMar));
        this.alturaInterna.set(String(hito.ubicacion.alturaDentroEstructura));
        this.hitosMismaCoordenada.set(hito.hitosMismaCoordenada);

        this.libreAcceso.set(hito.libreAcceso);
        const matriz = crearMatrizInicial();
        const especiales: DiaEspecialItem[] = [];

        for (const ho of hito.horarios) {
          if (ho.diaEspecial && ho.fecha) {
            especiales.push({
              fecha: ho.fecha,
              horaApertura: ho.horaApertura,
              horaCierre: ho.horaCierre,
            });
          } else {
            const idx = matriz.findIndex((m) => m.diaSemana === ho.diaSemana);
            if (idx >= 0) {
              matriz[idx] = {
                diaSemana: ho.diaSemana,
                activo: true,
                horaApertura: ho.horaApertura,
                horaCierre: ho.horaCierre,
              };
            }
          }
        }

        this.matrizDias.set(matriz);
        this.diasEspeciales.set(especiales);
        this.cargandoInicial.set(false);
      },
      error: (err) => {
        this.errorCarga.set(extraerMensajeErrorHttp(err));
        this.cargandoInicial.set(false);
      },
    });
  }
}
