import {
  Component,
  computed,
  effect,
  HostListener,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { extraerMensajeErrorHttp } from '../../../shared/utils/error-http.util';
import {
  ESTADOS_OPERATIVOS_HITO,
  EstadoOperativoHito,
  formatearEstadoOperativo,
  HitoResumen,
  RespuestaCambioEstadoHito,
} from '../models/hito.model';
import { HitosService } from '../services/hitos.service';
import { HitoEstadoBadgeComponent } from './hito-estado-badge.component';

/**
 * Modal de cambio de estado operativo de un hito (`[RR-04]`, `[RR-12]`).
 * Consulta `GET /api/hitos/:id` para advertir si existen actividades activas que se cancelarán.
 */
@Component({
  selector: 'app-hito-estado-modal',
  standalone: true,
  imports: [FormsModule, HitoEstadoBadgeComponent],
  template: `
    @if (hito(); as hitoActual) {
      <div class="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-modal-estado-hito"
          class="w-full max-w-[480px] rounded-lg bg-surface border border-border shadow-modal p-6 space-y-4"
        >
          <div class="flex items-start justify-between gap-3">
            <div>
              <h2 id="titulo-modal-estado-hito" class="text-lg font-semibold text-text">
                Cambiar estado operativo
              </h2>
              <p class="text-sm text-text-muted mt-0.5">{{ hitoActual.nombre }}</p>
            </div>
            <button
              type="button"
              aria-label="Cerrar diálogo"
              [disabled]="guardando()"
              class="inline-flex items-center justify-center h-9 w-9 rounded-md text-text-muted hover:text-text hover:bg-bg disabled:opacity-50"
              (click)="cerrar.emit()"
            >
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
            </button>
          </div>

          @if (errorModal(); as err) {
            <div
              role="alert"
              class="p-3 rounded-md bg-danger-bg border border-danger/30 text-danger text-sm"
            >
              {{ err }}
            </div>
          }

          <fieldset class="space-y-2">
            <legend class="text-xs font-semibold uppercase tracking-wide text-text-muted">
              Selecciona el nuevo estado operativo (obligatorio)
            </legend>

            <div class="space-y-2 pt-1">
              @for (estado of estados; track estado) {
                <label
                  class="flex items-center justify-between gap-3 p-3 rounded-md border cursor-pointer transition-colors"
                  [class.border-primary]="estadoSeleccionado() === estado"
                  [class.bg-primary-soft/50]="estadoSeleccionado() === estado"
                  [class.border-border]="estadoSeleccionado() !== estado"
                >
                  <div class="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="estadoOperativoModal"
                      [value]="estado"
                      [checked]="estadoSeleccionado() === estado"
                      (change)="estadoSeleccionado.set(estado)"
                    />
                    <span class="text-sm font-medium text-text">
                      {{ formatearEstado(estado) }}
                    </span>
                  </div>
                  <app-hito-estado-badge [estado]="estado" />
                </label>
              }
            </div>
          </fieldset>

          @if (mostrarAdvertenciaRr12()) {
            <div
              role="alert"
              class="p-3 rounded-md bg-warning-bg border border-warning/30 text-warning text-xs space-y-1"
            >
              <p class="font-semibold flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">warning</span>
                <span>Impacto en agenda cultural (regla RR-12)</span>
              </p>
              <p>
                Este hito tiene
                <strong class="font-mono">{{ actividadesActivas() }}</strong>
                {{
                  actividadesActivas() === 1
                    ? 'actividad activa programada que pasará automáticamente a Cancelada.'
                    : 'actividades activas programadas que pasarán automáticamente a Cancelada.'
                }}
              </p>
            </div>
          }

          <div class="flex justify-end gap-2 pt-2">
            <button
              type="button"
              [disabled]="guardando()"
              class="min-h-11 md:min-h-9 px-4 rounded-md border border-border-strong bg-surface text-sm font-medium text-text hover:bg-bg disabled:opacity-50"
              (click)="cerrar.emit()"
            >
              Cancelar
            </button>
            <button
              type="button"
              [disabled]="guardando()"
              [attr.aria-busy]="guardando()"
              class="min-h-11 md:min-h-9 px-4 rounded-md bg-primary text-white text-sm font-medium hover:bg-primary-hover disabled:opacity-50"
              (click)="guardar()"
            >
              {{ guardando() ? 'Guardando…' : 'Guardar estado' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class HitoEstadoModalComponent {
  private readonly hitosService = inject(HitosService);

  readonly hito = input<HitoResumen | null>(null);
  readonly cerrar = output<void>();
  readonly guardado = output<RespuestaCambioEstadoHito>();

  readonly estados = ESTADOS_OPERATIVOS_HITO;
  readonly formatearEstado = formatearEstadoOperativo;

  readonly estadoSeleccionado = signal<EstadoOperativoHito>('disponible');
  readonly actividadesActivas = signal(0);
  readonly guardando = signal(false);
  readonly errorModal = signal<string | null>(null);

  readonly mostrarAdvertenciaRr12 = computed(
    () =>
      this.actividadesActivas() > 0 &&
      (this.estadoSeleccionado() === 'clausurado temporalmente' ||
        this.estadoSeleccionado() === 'cerrado permanentemente'),
  );

  constructor() {
    effect(() => {
      const actual = this.hito();
      if (!actual) {
        this.actividadesActivas.set(0);
        this.errorModal.set(null);
        return;
      }
      this.estadoSeleccionado.set(actual.estadoOperativo);
      this.errorModal.set(null);
      this.actividadesActivas.set(0);

      this.hitosService.obtener(actual.id).subscribe({
        next: (detalle) => {
          this.actividadesActivas.set(detalle.resumenOperativo.actividadesActivas);
        },
        error: () => {
          this.actividadesActivas.set(0);
        },
      });
    });
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.hito() && !this.guardando()) {
      this.cerrar.emit();
    }
  }

  guardar(): void {
    const actual = this.hito();
    if (!actual || this.guardando()) return;

    this.guardando.set(true);
    this.errorModal.set(null);

    this.hitosService.cambiarEstado(actual.id, this.estadoSeleccionado()).subscribe({
      next: (res) => {
        this.guardando.set(false);
        this.guardado.emit(res);
      },
      error: (err) => {
        this.guardando.set(false);
        this.errorModal.set(extraerMensajeErrorHttp(err));
      },
    });
  }
}
