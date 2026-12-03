import { Component, computed, input } from '@angular/core';
import { EstadoActividad } from '../models/cronograma.model';

/**
 * Insignia de estado de actividad cultural (`Activa` / `Cancelada` / `Finalizada`) con indicador + texto.
 */
@Component({
  selector: 'app-estado-actividad-badge',
  standalone: true,
  template: `
    <span
      class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap"
      [class]="clases()"
    >
      @switch (estado()) {
        @case ('Activa') {
          <span class="w-2 h-2 rounded-full bg-current shrink-0" aria-hidden="true"></span>
        }
        @case ('Cancelada') {
          <span
            class="w-2 h-2 rounded-full border-[1.5px] border-current shrink-0"
            aria-hidden="true"
          ></span>
        }
        @case ('Finalizada') {
          <span class="material-symbols-outlined text-[13px] leading-none" aria-hidden="true">
            check_circle
          </span>
        }
      }
      <span>{{ estado() }}</span>
    </span>
  `,
})
export class EstadoActividadBadgeComponent {
  readonly estado = input.required<EstadoActividad>();

  readonly clases = computed(() => {
    switch (this.estado()) {
      case 'Activa':
        return 'bg-activa-bg text-activa border-activa/30';
      case 'Cancelada':
        return 'bg-cancelada-bg text-cancelada border-cancelada/30';
      case 'Finalizada':
        return 'bg-finalizada-bg text-finalizada border-finalizada/30';
    }
  });
}
