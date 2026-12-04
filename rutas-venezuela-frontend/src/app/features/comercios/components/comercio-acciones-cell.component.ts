import { Component, input, output } from '@angular/core';
import { ComercioResumen } from '../models/comercio.model';

/** Celda de acciones por fila para el directorio de comercios aliados. */
@Component({
  selector: 'app-comercio-acciones-cell',
  standalone: true,
  template: `
    <div class="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
        [attr.aria-label]="'Ver detalle de ' + comercio().razonSocial"
        [title]="'Ver detalle de ' + comercio().razonSocial"
        (click)="verDetalle.emit(comercio())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">visibility</span>
      </button>

      @if (esAdmin()) {
        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
          [attr.aria-label]="'Gestionar horarios de ' + comercio().razonSocial"
          [title]="'Gestionar horarios de ' + comercio().razonSocial"
          (click)="gestionarHorarios.emit(comercio())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">schedule</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
          [attr.aria-label]="'Editar ' + comercio().razonSocial"
          [title]="'Editar ' + comercio().razonSocial"
          (click)="editar.emit(comercio())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-danger hover:bg-danger-bg transition-colors"
          [attr.aria-label]="'Eliminar ' + comercio().razonSocial"
          [title]="'Eliminar ' + comercio().razonSocial"
          (click)="eliminar.emit(comercio())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
        </button>
      }
    </div>
  `,
})
export class ComercioAccionesCellComponent {
  readonly comercio = input.required<ComercioResumen>();
  readonly esAdmin = input<boolean>(false);
  readonly verDetalle = output<ComercioResumen>();
  readonly gestionarHorarios = output<ComercioResumen>();
  readonly editar = output<ComercioResumen>();
  readonly eliminar = output<ComercioResumen>();
}
