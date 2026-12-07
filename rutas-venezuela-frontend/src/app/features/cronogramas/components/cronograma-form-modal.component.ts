import {
  Component,
  computed,
  effect,
  HostListener,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { extraerMensajeErrorHttp } from '../../../shared/utils/error-http.util';
import {
  ActividadSimple,
  capitalizarTipoActividad,
  CrearActividadPayload,
  CronogramaDetalle,
  CronogramaResumen,
  formatearFechaCorta,
} from '../models/cronograma.model';
import { CronogramasService } from '../services/cronogramas.service';

export interface ActividadBorrador {
  claveLocal: number;
  nombre: string;
  tipo: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  cupoMaximo: string;
  entradaLibre: boolean;
  costoEntrada: string;
}

@Component({
  selector: 'app-cronograma-form-modal',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './cronograma-form-modal.component.html',
})
export class CronogramaFormModalComponent {
  private readonly cronogramasService = inject(CronogramasService);
  private secuenciaLocal = 1;

  readonly abierto = input<boolean>(false);
  readonly idHito = input.required<number>();
  readonly hitoLibreAcceso = input<boolean>(false);
  readonly cronogramaEditar = input<CronogramaResumen | null>(null);
  readonly tiposSugeridos = input<readonly string[]>([]);

  readonly cerrar = output<void>();
  readonly guardado = output<CronogramaDetalle>();

  readonly nombre = signal('');
  readonly fechaInicio = signal('');
  readonly fechaFin = signal('');
  readonly actividadesBorrador = signal<ActividadBorrador[]>([]);
  readonly actividadesExistentes = signal<ActividadSimple[]>([]);
  readonly cargandoDetalle = signal(false);

  readonly erroresCampo = signal<Record<string, string>>({});
  readonly resumenError = signal<string | null>(null);
  readonly guardando = signal(false);

  readonly esEdicion = computed(() => this.cronogramaEditar() !== null);
  readonly estaFinalizado = computed(() => this.cronogramaEditar()?.estado === 'Finalizado');

  readonly formatearFecha = formatearFechaCorta;
  readonly capitalizarTipo = capitalizarTipoActividad;

  constructor() {
    effect(() => {
      const estaAbierto = this.abierto();
      const editar = this.cronogramaEditar();
      if (!estaAbierto) {
        return;
      }

      untracked(() => {
        this.erroresCampo.set({});
        this.resumenError.set(null);
        this.actividadesExistentes.set([]);

        if (editar) {
          this.nombre.set(editar.nombre);
          this.fechaInicio.set(editar.fechaInicio);
          this.fechaFin.set(editar.fechaFin);
          this.actividadesBorrador.set([]);
          this.cargarDetalleEdicion(editar.id);
        } else {
          this.nombre.set('');
          this.fechaInicio.set('');
          this.fechaFin.set('');
          this.actividadesBorrador.set([this.crearBorradorVacio('')]);
        }
      });
    });
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.abierto() && !this.guardando()) {
      this.cerrar.emit();
    }
  }

  private cargarDetalleEdicion(idCronograma: number): void {
    this.cargandoDetalle.set(true);
    this.cronogramasService.obtenerCronograma(idCronograma).subscribe({
      next: (detalle) => {
        this.actividadesExistentes.set(detalle.actividades);
        this.cargandoDetalle.set(false);
      },
      error: () => {
        this.cargandoDetalle.set(false);
      },
    });
  }

  private crearBorradorVacio(fechaInicial = ''): ActividadBorrador {
    const libre = this.hitoLibreAcceso();
    return {
      claveLocal: this.secuenciaLocal++,
      nombre: '',
      tipo: '',
      fecha: fechaInicial,
      horaInicio: '09:00',
      horaFin: '11:00',
      cupoMaximo: '',
      entradaLibre: libre,
      costoEntrada: libre ? '0' : '',
    };
  }

  agregarBloqueActividad(): void {
    this.actividadesBorrador.update((lista) => [
      ...lista,
      this.crearBorradorVacio(this.fechaInicio()),
    ]);
  }

  quitarBloqueActividad(claveLocal: number): void {
    if (this.actividadesBorrador().length <= 1) {
      return;
    }
    this.actividadesBorrador.update((lista) => lista.filter((b) => b.claveLocal !== claveLocal));
  }

  actualizarCampoActividad<K extends keyof ActividadBorrador>(
    claveLocal: number,
    campo: K,
    valor: ActividadBorrador[K],
  ): void {
    this.actividadesBorrador.update((lista) =>
      lista.map((item) => {
        if (item.claveLocal !== claveLocal) {
          return item;
        }
        const actualizado = { ...item, [campo]: valor };
        if (campo === 'entradaLibre') {
          if (valor === true) {
            actualizado.costoEntrada = '0';
          } else if (actualizado.costoEntrada === '0') {
            actualizado.costoEntrada = '';
          }
        }
        return actualizado;
      }),
    );
  }

  private validar(): boolean {
    const errores: Record<string, string> = {};
    const nombreLimpio = this.nombre().trim();
    const inicio = this.fechaInicio().trim();
    const fin = this.fechaFin().trim();

    if (!nombreLimpio) {
      errores['nombre'] = 'Escribe el nombre del cronograma.';
    } else if (nombreLimpio.length > 100) {
      errores['nombre'] = 'Máximo 100 caracteres.';
    }

    if (!inicio) {
      errores['fechaInicio'] = 'Indica la fecha de inicio.';
    }
    if (!fin) {
      errores['fechaFin'] = 'Indica la fecha de fin.';
    } else if (inicio && inicio > fin) {
      errores['fechaFin'] = 'RR-09: La fecha de inicio no puede ser posterior a la fecha de fin.';
    }

    if (this.esEdicion()) {
      if (inicio && fin && inicio <= fin) {
        const fuera = this.actividadesExistentes().filter(
          (a) => a.fecha < inicio || a.fecha > fin,
        );
        if (fuera.length > 0) {
          const lista = fuera
            .slice(0, 4)
            .map((a) => `${a.nombre} (${this.formatearFecha(a.fecha)})`)
            .join(', ');
          errores['periodo'] = `RR-11: Estas actividades quedarían fuera del periodo: ${lista}.`;
        }
      }
    } else {
      const bloques = this.actividadesBorrador();
      if (bloques.length === 0) {
        errores['actividades'] = 'RR-08: Agrega al menos una actividad.';
      }

      bloques.forEach((b, idx) => {
        const pref = `act_${b.claveLocal}`;
        if (!b.nombre.trim()) {
          errores[`${pref}_nombre`] = `Actividad ${idx + 1}: Escribe el nombre de la actividad.`;
        }
        if (!b.tipo.trim()) {
          errores[`${pref}_tipo`] = `Actividad ${idx + 1}: Indica el tipo de actividad.`;
        }
        if (!b.fecha.trim()) {
          errores[`${pref}_fecha`] = `Actividad ${idx + 1}: Indica la fecha.`;
        } else if (inicio && fin && (b.fecha < inicio || b.fecha > fin)) {
          errores[`${pref}_fecha`] = `RR-11: La fecha debe estar entre ${this.formatearFecha(inicio)} y ${this.formatearFecha(fin)}.`;
        }
        if (!b.horaInicio.trim() || !b.horaFin.trim() || b.horaInicio >= b.horaFin) {
          errores[`${pref}_horaFin`] =
            `RR-10: Actividad ${idx + 1}: la hora de inicio debe ser menor que la hora de fin.`;
        }

        const cupoStr = String(b.cupoMaximo ?? '').trim();
        if (cupoStr !== '') {
          const cupoNum = Number(cupoStr);
          if (!Number.isInteger(cupoNum) || cupoNum < 1 || cupoNum > 999999) {
            errores[`${pref}_cupo`] = `Actividad ${idx + 1}: cupo entre 1 y 999.999.`;
          }
        }

        if (!b.entradaLibre) {
          const costoStr = String(b.costoEntrada ?? '').trim();
          if (costoStr !== '') {
            const costoNum = Number(costoStr);
            if (
              Number.isNaN(costoNum) ||
              costoNum < 0 ||
              !/^\d+(\.\d{1,2})?$/.test(costoStr)
            ) {
              errores[`${pref}_costo`] = `Actividad ${idx + 1}: monto válido ≥ 0 con hasta 2 decimales.`;
            }
          }
        }
      });
    }

    this.erroresCampo.set(errores);
    if (Object.keys(errores).length > 0) {
      this.resumenError.set(Object.values(errores)[0]);
      return false;
    }

    this.resumenError.set(null);
    return true;
  }

  enviar(): void {
    if (!this.validar()) {
      return;
    }

    this.guardando.set(true);
    this.resumenError.set(null);

    const editar = this.cronogramaEditar();

    if (editar) {
      const payload = this.estaFinalizado()
        ? { nombre: this.nombre().trim() }
        : {
            nombre: this.nombre().trim(),
            fechaInicio: this.fechaInicio().trim(),
            fechaFin: this.fechaFin().trim(),
          };

      this.cronogramasService.actualizarCronograma(editar.id, payload).subscribe({
        next: (res) => {
          this.guardando.set(false);
          this.guardado.emit(res);
        },
        error: (err) => {
          this.guardando.set(false);
          this.resumenError.set(extraerMensajeErrorHttp(err));
        },
      });
      return;
    }

    const actividades: CrearActividadPayload[] = this.actividadesBorrador().map((b) => {
      const cupoStr = String(b.cupoMaximo ?? '').trim();
      const costoStr = String(b.costoEntrada ?? '').trim();
      return {
        nombre: b.nombre.trim(),
        tipo: b.tipo.trim().toLowerCase(),
        fecha: b.fecha.trim(),
        horaInicio: b.horaInicio.trim(),
        horaFin: b.horaFin.trim(),
        cupoMaximo: cupoStr === '' ? null : Number(cupoStr),
        costoEntrada: b.entradaLibre ? 0 : costoStr === '' ? null : Number(costoStr),
      };
    });

    this.cronogramasService
      .crearCronograma(this.idHito(), {
        nombre: this.nombre().trim(),
        fechaInicio: this.fechaInicio().trim(),
        fechaFin: this.fechaFin().trim(),
        actividades,
      })
      .subscribe({
        next: (res) => {
          this.guardando.set(false);
          this.guardado.emit(res);
        },
        error: (err) => {
          this.guardando.set(false);
          this.resumenError.set(extraerMensajeErrorHttp(err));
        },
      });
  }
}
