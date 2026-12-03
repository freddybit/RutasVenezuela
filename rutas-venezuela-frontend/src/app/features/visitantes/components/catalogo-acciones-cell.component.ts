import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-catalogo-acciones-cell',
  standalone: true,
  template: `
    <div class="flex items-center justify-end gap-1.5">
      <button
        type="button"
        (click)="editar.emit()"
        title="Editar"
        aria-label="Editar registro"
        class="inline-flex h-8 w-8 items-center justify-center rounded border border-border text-text-muted hover:text-primary hover:bg-bg"
      >
        <span class="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
      </button>
      <button
        type="button"
        (click)="eliminar.emit()"
        [disabled]="deshabilitarEliminar()"
        [title]="motivoDeshabilitado() || 'Eliminar'"
        aria-label="Eliminar registro"
        class="inline-flex h-8 w-8 items-center justify-center rounded border border-border text-text-muted hover:text-danger hover:bg-danger-bg disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <span class="material-symbols-outlined text-[16px]" aria-hidden="true">delete</span>
      </button>
    </div>
  `,
})
export class CatalogoAccionesCellComponent {
  readonly deshabilitarEliminar = input<boolean>(false);
  readonly motivoDeshabilitado = input<string>('');
  readonly editar = output<void>();
  readonly eliminar = output<void>();
}
