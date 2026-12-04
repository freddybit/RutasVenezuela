import { Component, computed, input } from '@angular/core';
import {
  EstadoOperativoIncidencia,
  NivelSeveridadIncidencia,
} from '../models/incidencia.model';

/** Celda con badge semántico para severidad o estado operativo de incidencias. */
@Component({
  selector: 'app-incidencia-badge-cell',
  standalone: true,
  template: `
    <span
      class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap"
      [class]="claseBadge()"
    >
      {{ texto() }}
    </span>
  `,
})
export class IncidenciaBadgeCellComponent {
  readonly tipo = input.required<'severidad' | 'estado'>();
  readonly severidad = input<NivelSeveridadIncidencia>('bajo');
  readonly estado = input<EstadoOperativoIncidencia>('preliminar');
  readonly estaVencido = input<boolean>(false);

  readonly texto = computed(() => {
    if (this.tipo() === 'severidad') {
      const sev = this.severidad();
      if (sev === 'crítico') return 'Crítico';
      if (sev === 'medio') return 'Medio';
      return 'Bajo';
    }
    const est = this.estado();
    if (est === 'preliminar') return 'Preliminar';
    if (est === 'resuelto') return 'Resuelto';
    return this.estaVencido() ? 'Activo · Vencido' : 'Activo';
  });

  readonly claseBadge = computed(() => {
    if (this.tipo() === 'severidad') {
      const sev = this.severidad();
      if (sev === 'crítico') return 'bg-danger-bg text-danger border border-danger/20';
      if (sev === 'medio') return 'bg-warning-bg text-warning border border-warning/25';
      return 'bg-success-bg text-success border border-success/20';
    }
    const est = this.estado();
    if (est === 'preliminar') return 'bg-bg text-text border border-border';
    if (est === 'resuelto') return 'bg-success-bg text-success border border-success/20';
    if (this.estaVencido()) return 'bg-danger-bg text-danger border border-danger/20';
    return 'bg-primary-soft text-primary border border-primary/20';
  });
}
