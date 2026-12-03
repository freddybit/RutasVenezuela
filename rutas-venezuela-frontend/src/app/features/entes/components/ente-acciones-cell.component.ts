import { Component, input, output } from '@angular/core';
import { EnteResumen } from '../models/ente.model';

/** Celda de acciones por fila para la tabla de entes públicos. */
@Component({
  selector: 'app-ente-acciones-cell',
  standalone: true,
  template: `
    <div class="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
        [attr.aria-label]="'Gestionar competencias de ' + ente().denominacion"
        [title]="'Gestionar competencias de ' + ente().denominacion"
        (click)="competencias.emit(ente())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">map</span>
      </button>

      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
        [attr.aria-label]="'Editar ' + ente().denominacion"
        [title]="'Editar ' + ente().denominacion"
        (click)="editar.emit(ente())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
      </button>

      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-danger hover:bg-danger-bg transition-colors"
        [attr.aria-label]="'Eliminar ' + ente().denominacion"
        [title]="'Eliminar ' + ente().denominacion"
        (click)="eliminar.emit(ente())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
      </button>
    </div>
  `,
})
export class EnteAccionesCellComponent {
  readonly ente = input.required<EnteResumen>();
  readonly competencias = output<EnteResumen>();
  readonly editar = output<EnteResumen>();
  readonly eliminar = output<EnteResumen>();
}
