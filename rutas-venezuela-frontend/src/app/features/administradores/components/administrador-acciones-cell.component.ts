import { Component, input, output } from '@angular/core';
import { Administrador } from '../models/administrador.model';

@Component({
  selector: 'app-administrador-acciones',
  template: `
    <div class="inline-flex items-center gap-1">
      @if (esPropia()) {
        <span class="rounded bg-primary-soft px-2 py-1 text-xs font-semibold text-primary">TÚ</span>
      }
      <button
        type="button"
        class="rounded-md p-2 text-primary hover:bg-primary-soft"
        [attr.aria-label]="'Ver o editar a ' + cuenta().nombre + ' ' + cuenta().apellido"
        title="Ver o editar ficha"
        (click)="editar.emit(cuenta())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
      </button>
      <button
        type="button"
        class="rounded-md p-2 text-danger hover:bg-danger-bg"
        [attr.aria-label]="'Eliminar a ' + cuenta().nombre + ' ' + cuenta().apellido"
        title="Eliminar cuenta"
        (click)="eliminar.emit(cuenta())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
      </button>
    </div>
  `,
})
export class AdministradorAccionesCellComponent {
  readonly esPropia = input.required<boolean>();
  readonly cuenta = input.required<Administrador>();
  readonly editar = output<Administrador>();
  readonly eliminar = output<Administrador>();
}
