import { Component, input, output } from '@angular/core';
import { ResenaItem } from '../models/resena.model';

@Component({
  selector: 'app-resena-acciones-cell',
  standalone: true,
  template: `
    <div class="flex items-center justify-end gap-1.5">
      @if (puedeEditar()) {
        <button
          type="button"
          (click)="editar.emit(resena())"
          title="Editar mi reseña"
          aria-label="Editar reseña"
          class="inline-flex h-8 w-8 items-center justify-center rounded border border-border text-text-muted hover:text-primary hover:bg-bg"
        >
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
        </button>
      }

      @if (puedeModerar()) {
        <button
          type="button"
          (click)="moderar.emit(resena())"
          [title]="
            resena().estadoResenia === 'visible'
              ? 'Ocultar reseña por moderación'
              : 'Restaurar reseña a visible'
          "
          [attr.aria-label]="
            resena().estadoResenia === 'visible' ? 'Ocultar reseña' : 'Restaurar reseña'
          "
          class="inline-flex h-8 items-center gap-1 rounded border border-border px-2 text-xs font-medium text-danger hover:bg-danger-bg"
        >
          <span class="material-symbols-outlined text-[15px]" aria-hidden="true">
            {{ resena().estadoResenia === 'visible' ? 'visibility_off' : 'visibility' }}
          </span>
          <span>{{ resena().estadoResenia === 'visible' ? 'Ocultar' : 'Restaurar' }}</span>
        </button>
      }

      @if (!puedeEditar() && !puedeModerar()) {
        <span class="text-xs text-text-muted">—</span>
      }
    </div>
  `,
})
export class ResenaAccionesCellComponent {
  readonly resena = input.required<ResenaItem>();
  readonly puedeEditar = input<boolean>(false);
  readonly puedeModerar = input<boolean>(false);
  readonly editar = output<ResenaItem>();
  readonly moderar = output<ResenaItem>();
}
