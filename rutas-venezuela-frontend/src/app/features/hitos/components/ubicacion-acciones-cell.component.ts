import { Component, input, output } from '@angular/core';
import { UbicacionResumen } from '../models/hito.model';

/** Celda de acciones por fila para la pestaña Ubicaciones 3D (`[REQ-03]`). */
@Component({
  selector: 'app-ubicacion-acciones-cell',
  standalone: true,
  template: `
    <div class="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
        [attr.aria-label]="'Recalibrar ubicación #' + ubicacion().id"
        [title]="'Recalibrar ubicación #' + ubicacion().id"
        (click)="recalibrar.emit(ubicacion())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
      </button>

      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-danger hover:bg-danger-bg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        [disabled]="ubicacion().usos.total > 0"
        [attr.aria-label]="
          ubicacion().usos.total > 0
            ? 'No se puede eliminar la ubicación #' + ubicacion().id + ' porque está en uso'
            : 'Eliminar ubicación #' + ubicacion().id
        "
        [title]="
          ubicacion().usos.total > 0
            ? 'Esta ubicación está asignada a hitos, comercios o paradas.'
            : 'Eliminar ubicación sin uso'
        "
        (click)="eliminar.emit(ubicacion())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
      </button>
    </div>
  `,
})
export class UbicacionAccionesCellComponent {
  readonly ubicacion = input.required<UbicacionResumen>();
  readonly recalibrar = output<UbicacionResumen>();
  readonly eliminar = output<UbicacionResumen>();
}
