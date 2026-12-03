import { Component, input, output } from '@angular/core';
import { HitoResumen } from '../models/hito.model';

/** Celda de acciones por fila para las tablas de hitos patrimoniales. */
@Component({
  selector: 'app-hito-acciones-cell',
  standalone: true,
  template: `
    <div class="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
        [attr.aria-label]="'Ver ficha de ' + hito().nombre"
        [title]="'Ver ficha de ' + hito().nombre"
        (click)="ver.emit(hito())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">visibility</span>
      </button>

      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
        [attr.aria-label]="'Ver cronogramas de ' + hito().nombre"
        [title]="'Ver cronogramas de ' + hito().nombre"
        (click)="cronogramas.emit(hito())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">calendar_month</span>
      </button>

      @if (puedeEditar()) {
        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
          [attr.aria-label]="'Editar ' + hito().nombre"
          [title]="'Editar ' + hito().nombre"
          (click)="editar.emit(hito())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
        </button>
      }

      @if (puedeCambiarEstado()) {
        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
          [attr.aria-label]="'Cambiar estado operativo de ' + hito().nombre"
          [title]="'Cambiar estado operativo de ' + hito().nombre"
          (click)="cambiarEstado.emit(hito())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">
            published_with_changes
          </span>
        </button>
      }

      @if (puedeCerrar()) {
        <button
          type="button"
          class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-danger hover:bg-danger-bg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          [disabled]="hito().estadoOperativo === 'cerrado permanentemente'"
          [attr.aria-label]="
            hito().estadoOperativo === 'cerrado permanentemente'
              ? hito().nombre + ' ya está cerrado permanentemente'
              : 'Cerrar permanentemente ' + hito().nombre
          "
          [title]="
            hito().estadoOperativo === 'cerrado permanentemente'
              ? 'Este hito ya está cerrado permanentemente'
              : 'Cerrar permanentemente (borrado lógico)'
          "
          (click)="cerrar.emit(hito())"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
        </button>
      }
    </div>
  `,
})
export class HitoAccionesCellComponent {
  readonly hito = input.required<HitoResumen>();
  readonly puedeEditar = input<boolean>(false);
  readonly puedeCambiarEstado = input<boolean>(false);
  readonly puedeCerrar = input<boolean>(false);

  readonly ver = output<HitoResumen>();
  readonly cronogramas = output<HitoResumen>();
  readonly editar = output<HitoResumen>();
  readonly cambiarEstado = output<HitoResumen>();
  readonly cerrar = output<HitoResumen>();
}
