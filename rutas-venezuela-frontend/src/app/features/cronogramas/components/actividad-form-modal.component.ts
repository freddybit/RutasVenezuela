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
  ActividadDetalle,
  ActividadResumen,
  capitalizarTipoActividad,
  CronogramaResumen,
  formatearFechaCorta,
} from '../models/cronograma.model';
import { CronogramasService } from '../services/cronogramas.service';

@Component({
  selector: 'app-actividad-form-modal',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './actividad-form-modal.component.html',
})
export class ActividadFormModalComponent {
  private readonly cronogramasService = inject(CronogramasService);

  readonly abierto = input<boolean>(false);
  readonly cronograma = input<CronogramaResumen | null>(null);
  readonly actividadEditar = input<ActividadResumen | ActividadDetalle | null>(null);
  readonly hitoLibreAcceso = input<boolean>(false);
  readonly tiposSugeridos = input<readonly string[]>([]);

  readonly cerrar = output<void>();
  readonly guardado = output<ActividadDetalle>();

  readonly nombre = signal('');
  readonly tipo = signal('');
  readonly fecha = signal('');
  readonly horaInicio = signal('09:00');
  readonly horaFin = signal('11:00');
  readonly cupoMaximo = signal('');
  readonly entradaLibre = signal(false);
  readonly costoEntrada = signal('');

  readonly erroresCampo = signal<Record<string, string>>({});
  readonly resumenError = signal<string | null>(null);
  readonly guardando = signal(false);

  readonly esEdicion = computed(() => this.actividadEditar() !== null);
  readonly fechaMin = computed(
    () => this.actividadEditar()?.cronograma.fechaInicio ?? this.cronograma()?.fechaInicio ?? '',
  );
  readonly fechaMax = computed(
    () => this.actividadEditar()?.cronograma.fechaFin ?? this.cronograma()?.fechaFin ?? '',
  );

  readonly formatearFecha = formatearFechaCorta;
  readonly capitalizarTipo = capitalizarTipoActividad;

  constructor() {
    effect(() => {
      const estaAbierto = this.abierto();
      const edit = this.actividadEditar();
      if (!estaAbierto) {
        return;
      }

      untracked(() => {
        this.erroresCampo.set({});
        this.resumenError.set(null);

        if (edit) {
          this.nombre.set(edit.nombre);
          this.tipo.set(edit.tipo);
          this.fecha.set(edit.fecha);
          this.horaInicio.set(edit.horaInicio);
          this.horaFin.set(edit.horaFin);
          this.cupoMaximo.set(edit.cupoMaximo !== null ? String(edit.cupoMaximo) : '');
          const esLibre = edit.costoEntrada === 0;
          this.entradaLibre.set(esLibre);
          this.costoEntrada.set(edit.costoEntrada !== null ? String(edit.costoEntrada) : '');
        } else {
          const cron = this.cronograma();
          this.nombre.set('');
          this.tipo.set('');
          this.fecha.set(cron?.fechaInicio ?? '');
          this.horaInicio.set('09:00');
          this.horaFin.set('11:00');
          this.cupoMaximo.set('');
          this.entradaLibre.set(this.hitoLibreAcceso());
          this.costoEntrada.set(this.hitoLibreAcceso() ? '0' : '');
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

  alCambiarEntradaLibre(marcada: boolean): void {
    this.entradaLibre.set(marcada);
    if (marcada) {
      this.costoEntrada.set('0');
      this.limpiarErrorCampo('costoEntrada');
    } else if (this.costoEntrada() === '0') {
      this.costoEntrada.set('');
    }
  }

  limpiarErrorCampo(campo: string): void {
    const actuales = this.erroresCampo();
    if (actuales[campo]) {
      const copia = { ...actuales };
      delete copia[campo];
      this.erroresCampo.set(copia);
    }
  }

  validarFormulario(): boolean {
    const errores: Record<string, string> = {};
    const nombreLimpio = this.nombre().trim();
    const tipoLimpio = this.tipo().trim();
    const fechaVal = this.fecha().trim();
    const inicioVal = this.horaInicio().trim();
    const finVal = this.horaFin().trim();
    const minF = this.fechaMin();
    const maxF = this.fechaMax();

    if (!nombreLimpio) {
      errores['nombre'] = 'Escribe el nombre de la actividad.';
    } else if (nombreLimpio.length > 100) {
      errores['nombre'] = 'Máximo 100 caracteres.';
    }

    if (!tipoLimpio) {
      errores['tipo'] = 'Indica el tipo de actividad.';
    } else if (tipoLimpio.length > 50) {
      errores['tipo'] = 'Máximo 50 caracteres.';
    }

    if (!fechaVal) {
      errores['fecha'] = 'Indica la fecha de la actividad.';
    } else if (minF && maxF && (fechaVal < minF || fechaVal > maxF)) {
      errores['fecha'] = `RR-11: La fecha debe estar entre ${this.formatearFecha(minF)} y ${this.formatearFecha(maxF)}.`;
    }

    if (!inicioVal) {
      errores['horaInicio'] = 'Indica la hora de inicio.';
    }
    if (!finVal) {
      errores['horaFin'] = 'Indica la hora de fin.';
    } else if (inicioVal && inicioVal >= finVal) {
      errores['horaFin'] = 'RR-10: La hora de inicio debe ser menor que la hora de fin.';
    }

    const cupoStr = String(this.cupoMaximo() ?? '').trim();
    if (cupoStr !== '') {
      const cupoNum = Number(cupoStr);
      if (!Number.isInteger(cupoNum) || cupoNum < 1 || cupoNum > 999999) {
        errores['cupoMaximo'] = 'Indica un número entero entre 1 y 999.999.';
      }
    }

    if (!this.entradaLibre()) {
      const costoStr = String(this.costoEntrada() ?? '').trim();
      if (costoStr !== '') {
        const costoNum = Number(costoStr);
        if (
          Number.isNaN(costoNum) ||
          costoNum < 0 ||
          !/^\d+(\.\d{1,2})?$/.test(costoStr)
        ) {
          errores['costoEntrada'] = 'Indica un monto de 0 o más, con hasta 2 decimales.';
        }
      }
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
    if (!this.validarFormulario()) {
      return;
    }

    const cupoStr = String(this.cupoMaximo() ?? '').trim();
    const costoStr = String(this.costoEntrada() ?? '').trim();

    const payload = {
      nombre: this.nombre().trim(),
      tipo: this.tipo().trim().toLowerCase(),
      fecha: this.fecha().trim(),
      horaInicio: this.horaInicio().trim(),
      horaFin: this.horaFin().trim(),
      cupoMaximo: cupoStr === '' ? null : Number(cupoStr),
      costoEntrada: this.entradaLibre()
        ? 0
        : costoStr === ''
          ? null
          : Number(costoStr),
    };

    this.guardando.set(true);
    this.resumenError.set(null);

    const edit = this.actividadEditar();
    const obs$ = edit
      ? this.cronogramasService.actualizarActividad(edit.id, payload)
      : this.cronogramasService.crearActividad(this.cronograma()!.id, payload);

    obs$.subscribe({
      next: (resultado) => {
        this.guardando.set(false);
        this.guardado.emit(resultado);
      },
      error: (err) => {
        this.guardando.set(false);
        this.resumenError.set(extraerMensajeErrorHttp(err));
      },
    });
  }
}
