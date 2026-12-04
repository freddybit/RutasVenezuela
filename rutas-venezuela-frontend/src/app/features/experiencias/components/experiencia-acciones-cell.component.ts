import { Component, input, output } from '@angular/core';
import { ExperienciaResumen } from '../models/experiencia.model';

/** Celda de acciones por fila para experiencias promocionales. */
@Component({
  selector: 'app-experiencia-acciones-cell',
  standalone: true,
  template: `
    <div class="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
        [attr.aria-label]="'Ver detalle de ' + experiencia().titulo"
        [title]="'Ver detalle de ' + experiencia().titulo"
        (click)="verDetalle.emit(experiencia())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">visibility</span>
      </button>

      @if (puedeGestionar()) {
        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
          [attr.aria-label]="'Editar ' + experiencia().titulo"
          [title]="'Editar ' + experiencia().titulo"
          (click)="editar.emit(experiencia())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
        </button>

        @if (experiencia().estadoVigencia === 'vigente') {
          <button
            type="button"
            class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-warning hover:bg-warning-bg transition-colors"
            [attr.aria-label]="'Finalizar vigencia de ' + experiencia().titulo"
            [title]="'Finalizar vigencia de ' + experiencia().titulo"
            (click)="finalizar.emit(experiencia())"
          >
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">event_busy</span>
          </button>
        }

        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-danger hover:bg-danger-bg transition-colors"
          [attr.aria-label]="'Eliminar ' + experiencia().titulo"
          [title]="'Eliminar ' + experiencia().titulo"
          (click)="eliminar.emit(experiencia())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
        </button>
      }
    </div>
  `,
})
export class ExperienciaAccionesCellComponent {
  readonly experiencia = input.required<ExperienciaResumen>();
  readonly puedeGestionar = input<boolean>(false);
  readonly verDetalle = output<ExperienciaResumen>();
  readonly editar = output<ExperienciaResumen>();
  readonly finalizar = output<ExperienciaResumen>();
  readonly eliminar = output<ExperienciaResumen>();
}
