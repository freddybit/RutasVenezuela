import { Component, computed, input } from '@angular/core';
import { EstadoCronograma } from '../models/cronograma.model';

/**
 * Insignia de estado de cronograma cultural (`Activo` / `Finalizado`) con indicador + texto.
 */
@Component({
  selector: 'app-estado-cronograma-badge',
  standalone: true,
  template: `
    <span
      class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap"
      [class]="clases()"
    >
      @if (estado() === 'Activo') {
        <span class="w-2 h-2 rounded-full bg-current shrink-0" aria-hidden="true"></span>
      } @else {
        <span class="material-symbols-outlined text-[13px] leading-none" aria-hidden="true">
          check_circle
        </span>
      }
      <span>{{ estado() }}</span>
    </span>
  `,
})
export class EstadoCronogramaBadgeComponent {
  readonly estado = input.required<EstadoCronograma>();

  readonly clases = computed(() =>
    this.estado() === 'Activo'
      ? 'bg-activa-bg text-activa border-activa/30'
      : 'bg-finalizada-bg text-finalizada border-finalizada/30',
  );
}
