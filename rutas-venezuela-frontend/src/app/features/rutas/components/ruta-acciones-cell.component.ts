import { Component, input, output } from '@angular/core';
import { RutaResumen } from '../models/ruta.model';

@Component({
  selector: 'app-ruta-acciones-cell',
  standalone: true,
  template: `
    <div class="flex items-center justify-end gap-1.5">
      <button
        type="button"
        (click)="verDetalle.emit(ruta())"
        title="Ver circuito y ETA"
        aria-label="Ver detalle de ruta"
        class="inline-flex h-8 items-center gap-1 rounded border border-border px-2 text-xs font-medium text-primary hover:bg-primary-soft/60"
      >
        <span class="material-symbols-outlined text-[16px]" aria-hidden="true">visibility</span>
        <span>Detalle</span>
      </button>

      @if (mostrarFavorita()) {
        <button
          type="button"
          (click)="alternarFavorita.emit(ruta())"
          [title]="ruta().esFavorita ? 'Quitar de favoritas' : 'Guardar en favoritas'"
          [attr.aria-label]="ruta().esFavorita ? 'Quitar de favoritas' : 'Guardar en favoritas'"
          class="inline-flex h-8 w-8 items-center justify-center rounded border border-border hover:bg-bg"
          [class.text-accent]="ruta().esFavorita"
          [class.text-text-muted]="!ruta().esFavorita"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">
            {{ ruta().esFavorita ? 'star' : 'star_outline' }}
          </span>
        </button>
      }

      @if (puedeEditar()) {
        <button
          type="button"
          (click)="editar.emit(ruta())"
          title="Editar ruta"
          aria-label="Editar ruta"
          class="inline-flex h-8 w-8 items-center justify-center rounded border border-border text-text-muted hover:text-primary hover:bg-bg"
        >
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
        </button>
        <button
          type="button"
          (click)="alternarEstado.emit(ruta())"
          [title]="ruta().estadoRuta === 'activa' ? 'Desactivar ruta' : 'Activar ruta'"
          [attr.aria-label]="ruta().estadoRuta === 'activa' ? 'Desactivar ruta' : 'Activar ruta'"
          class="inline-flex h-8 w-8 items-center justify-center rounded border border-border text-text-muted hover:text-danger hover:bg-danger-bg"
        >
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">
            {{ ruta().estadoRuta === 'activa' ? 'block' : 'check_circle' }}
          </span>
        </button>
      }
    </div>
  `,
})
export class RutaAccionesCellComponent {
  readonly ruta = input.required<RutaResumen>();
  readonly mostrarFavorita = input<boolean>(false);
  readonly puedeEditar = input<boolean>(false);
  readonly verDetalle = output<RutaResumen>();
  readonly alternarFavorita = output<RutaResumen>();
  readonly editar = output<RutaResumen>();
  readonly alternarEstado = output<RutaResumen>();
}
