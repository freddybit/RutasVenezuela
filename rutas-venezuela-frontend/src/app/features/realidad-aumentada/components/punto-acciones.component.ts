import { Component, input, output } from '@angular/core';
import { PuntoAnclaje } from '../models/realidad-aumentada.model';

@Component({
  selector: 'app-punto-acciones',
  template: `
    <div class="flex gap-3">
      <button
        type="button"
        class="font-medium text-primary"
        [attr.aria-label]="'Editar punto ' + punto().id"
        (click)="editar.emit(punto())"
      >
        Editar
      </button>
      <button
        type="button"
        class="font-medium text-danger"
        [attr.aria-label]="'Eliminar punto ' + punto().id"
        (click)="eliminar.emit(punto())"
      >
        Eliminar
      </button>
    </div>
  `,
})
export class PuntoAccionesComponent {
  readonly punto = input.required<PuntoAnclaje>();
  readonly editar = output<PuntoAnclaje>();
  readonly eliminar = output<PuntoAnclaje>();
}
