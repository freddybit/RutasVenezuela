import { Component, input, output } from '@angular/core';
import { formatearDiaSemana, HorarioResumen } from '../../../shared/models/territorio.model';

/** Celda de acciones por fila para la tabla TanStack del catálogo de horarios. */
@Component({
  selector: 'app-horario-acciones-cell',
  standalone: true,
  template: `
    <div class="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md text-text-muted hover:text-primary hover:bg-primary-soft transition-colors"
        [attr.aria-label]="'Editar horario ' + etiquetaHorario()"
        [title]="'Editar horario ' + etiquetaHorario()"
        (click)="editar.emit(horario())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
      </button>

      <button
        type="button"
        class="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md transition-colors"
        [class.text-text-muted]="horario().usos.total === 0"
        [class.hover:text-danger]="horario().usos.total === 0"
        [class.hover:bg-danger-bg]="horario().usos.total === 0"
        [class.opacity-40]="horario().usos.total > 0"
        [class.cursor-not-allowed]="horario().usos.total > 0"
        [disabled]="horario().usos.total > 0"
        [attr.aria-label]="
          horario().usos.total > 0
            ? 'No se puede eliminar: horario en uso'
            : 'Eliminar horario ' + etiquetaHorario()
        "
        [title]="
          horario().usos.total > 0
            ? 'No se puede eliminar: está asignado a hitos, comercios o paradas'
            : 'Eliminar horario ' + etiquetaHorario()
        "
        (click)="eliminar.emit(horario())"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
      </button>
    </div>
  `,
})
export class HorarioAccionesCellComponent {
  readonly horario = input.required<HorarioResumen>();
  readonly editar = output<HorarioResumen>();
  readonly eliminar = output<HorarioResumen>();

  etiquetaHorario(): string {
    const h = this.horario();
    return `${formatearDiaSemana(h.diaSemana)} ${h.horaApertura}–${h.horaCierre}`;
  }
}
