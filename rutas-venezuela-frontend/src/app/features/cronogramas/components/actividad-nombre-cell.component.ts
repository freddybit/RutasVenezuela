import { Component, input, output } from '@angular/core';
import { ActividadResumen } from '../models/cronograma.model';

@Component({
  selector: 'app-actividad-nombre-cell',
  standalone: true,
  template: `
    <button
      type="button"
      class="text-left font-medium hover:underline focus:outline-none focus:underline"
      [class.line-through]="actividad().estado === 'Cancelada'"
      [class.text-text-muted]="actividad().estado === 'Cancelada'"
      [class.text-primary]="actividad().estado !== 'Cancelada'"
      (click)="verDetalle.emit(actividad())"
    >
      {{ actividad().nombre }}
    </button>
  `,
})
export class ActividadNombreCellComponent {
  readonly actividad = input.required<ActividadResumen>();
  readonly verDetalle = output<ActividadResumen>();
}
