import { Component, input, output } from '@angular/core';
import { GuiaResumen } from '../models/guia.model';

/** Celda de acciones por fila para el directorio de guías turísticos. */
@Component({
  selector: 'app-guia-acciones-cell',
  standalone: true,
  template: `
    <div class="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
        [attr.aria-label]="'Ver detalle de ' + guia().rtn"
        [title]="'Ver detalle de ' + guia().rtn"
        (click)="verDetalle.emit(guia())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">visibility</span>
      </button>

      @if (esAdmin()) {
        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
          [attr.aria-label]="'Gestionar rutas asignadas de ' + guia().rtn"
          [title]="'Gestionar rutas asignadas de ' + guia().rtn"
          (click)="gestionarRutas.emit(guia())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">route</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
          [attr.aria-label]="'Editar guía ' + guia().rtn"
          [title]="'Editar guía ' + guia().rtn"
          (click)="editar.emit(guia())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-danger hover:bg-danger-bg transition-colors"
          [attr.aria-label]="'Eliminar guía ' + guia().rtn"
          [title]="'Eliminar guía ' + guia().rtn"
          (click)="eliminar.emit(guia())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
        </button>
      }
    </div>
  `,
})
export class GuiaAccionesCellComponent {
  readonly guia = input.required<GuiaResumen>();
  readonly esAdmin = input<boolean>(false);
  readonly verDetalle = output<GuiaResumen>();
  readonly gestionarRutas = output<GuiaResumen>();
  readonly editar = output<GuiaResumen>();
  readonly eliminar = output<GuiaResumen>();
}
