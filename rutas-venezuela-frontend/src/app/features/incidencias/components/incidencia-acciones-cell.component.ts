import { Component, computed, input, output } from '@angular/core';
import { IncidenciaResumen } from '../models/incidencia.model';

/** Celda de acciones contextuales para reportes de incidencias en ruta. */
@Component({
  selector: 'app-incidencia-acciones-cell',
  standalone: true,
  template: `
    <div class="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
        [attr.aria-label]="'Ver detalle del reporte #' + incidencia().numeroReporte"
        [title]="'Ver detalle del reporte #' + incidencia().numeroReporte"
        (click)="verDetalle.emit(incidencia())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">visibility</span>
      </button>

      @if (puedeEditarPreliminar()) {
        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
          [attr.aria-label]="'Editar reporte #' + incidencia().numeroReporte"
          [title]="'Editar reporte #' + incidencia().numeroReporte"
          (click)="editar.emit(incidencia())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
        </button>
      }

      @if (puedeVerificar()) {
        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
          [attr.aria-label]="'Verificar reporte #' + incidencia().numeroReporte"
          [title]="'Verificar y activar reporte #' + incidencia().numeroReporte"
          (click)="verificar.emit(incidencia())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">verified</span>
        </button>
      }

      @if (puedeProrrogar()) {
        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-warning hover:bg-warning-bg transition-colors"
          [attr.aria-label]="'Prorrogar reporte #' + incidencia().numeroReporte"
          [title]="'Registrar prórroga de reporte #' + incidencia().numeroReporte"
          (click)="prorrogar.emit(incidencia())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">event_repeat</span>
        </button>
      }

      @if (puedeCerrar()) {
        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-success hover:bg-success-bg transition-colors"
          [attr.aria-label]="'Cerrar reporte #' + incidencia().numeroReporte"
          [title]="'Cerrar incidencia #' + incidencia().numeroReporte"
          (click)="cerrar.emit(incidencia())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">task_alt</span>
        </button>
      }
    </div>
  `,
})
export class IncidenciaAccionesCellComponent {
  readonly incidencia = input.required<IncidenciaResumen>();
  readonly esEntePublico = input<boolean>(false);

  readonly verDetalle = output<IncidenciaResumen>();
  readonly editar = output<IncidenciaResumen>();
  readonly verificar = output<IncidenciaResumen>();
  readonly prorrogar = output<IncidenciaResumen>();
  readonly cerrar = output<IncidenciaResumen>();

  readonly puedeEditarPreliminar = computed(
    () => this.incidencia().esAutor && this.incidencia().estadoOperativo === 'preliminar',
  );

  readonly puedeGestionarEnte = computed(
    () => this.esEntePublico() && this.incidencia().enMiCompetencia,
  );

  readonly puedeVerificar = computed(
    () => this.puedeGestionarEnte() && this.incidencia().estadoOperativo === 'preliminar',
  );

  readonly puedeProrrogar = computed(
    () => this.puedeGestionarEnte() && this.incidencia().estadoOperativo === 'activo',
  );

  readonly puedeCerrar = computed(
    () => this.puedeGestionarEnte() && this.incidencia().estadoOperativo !== 'resuelto',
  );
}
