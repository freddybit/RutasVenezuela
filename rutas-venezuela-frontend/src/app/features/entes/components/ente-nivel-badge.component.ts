import { Component, computed, input } from '@angular/core';
import { formatearNivelTerritorial, NivelTerritorial } from '../models/ente.model';

/** Insignia accesible para el nivel territorial de un ente público. */
@Component({
  selector: 'app-ente-nivel-badge',
  standalone: true,
  template: `
    <span
      class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border"
      [class]="clasesBadge()"
    >
      <span class="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true"></span>
      <span>{{ etiqueta() }}</span>
    </span>
  `,
})
export class EnteNivelBadgeComponent {
  readonly nivel = input.required<NivelTerritorial>();

  readonly etiqueta = computed(() => formatearNivelTerritorial(this.nivel()));

  readonly clasesBadge = computed(() => {
    switch (this.nivel()) {
      case 'nacional':
        return 'bg-info-bg text-info border-info/30';
      case 'estadal':
        return 'bg-warning-bg text-warning border-warning/30';
      case 'municipal':
      default:
        return 'bg-success-bg text-success border-success/30';
    }
  });
}
