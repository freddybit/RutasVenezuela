import { Component, input, output } from '@angular/core';
import { ActividadResumen } from '../models/cronograma.model';

@Component({
  selector: 'app-actividad-acciones-cell',
  standalone: true,
  template: `
    <div class="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
        [attr.aria-label]="'Editar actividad ' + actividad().nombre"
        [title]="'Editar actividad ' + actividad().nombre"
        (click)="editar.emit(actividad())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
      </button>

      @if (actividad().estado === 'Activa') {
        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-warning hover:bg-warning-bg transition-colors"
          [attr.aria-label]="'Cancelar actividad ' + actividad().nombre"
          [title]="'Cancelar actividad ' + actividad().nombre"
          (click)="cancelar.emit(actividad())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">block</span>
        </button>
      }

      <button
        type="button"
        [disabled]="esUnica()"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-danger hover:bg-danger-bg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        [attr.aria-label]="
          esUnica()
            ? 'No se puede eliminar ' + actividad().nombre + ': es la única actividad del cronograma'
            : 'Eliminar actividad ' + actividad().nombre
        "
        [title]="
          esUnica()
            ? 'Es la única actividad del cronograma; elimina el cronograma o agrega otra antes (RR-08).'
            : 'Eliminar actividad ' + actividad().nombre
        "
        (click)="eliminar.emit(actividad())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
      </button>
    </div>
  `,
})
export class ActividadAccionesCellComponent {
  readonly actividad = input.required<ActividadResumen>();
  readonly esUnica = input<boolean>(false);

  readonly editar = output<ActividadResumen>();
  readonly cancelar = output<ActividadResumen>();
  readonly eliminar = output<ActividadResumen>();
}
