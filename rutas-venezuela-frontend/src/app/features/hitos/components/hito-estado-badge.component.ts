import { Component, computed, input } from '@angular/core';
import { EstadoOperativoHito, formatearEstadoOperativo } from '../models/hito.model';

interface EstiloBadgeHito {
  clasesContenedor: string;
  tipoIndicador: 'punto' | 'medio' | 'vacio' | 'candado';
}

const ESTILOS_ESTADO: Record<EstadoOperativoHito, EstiloBadgeHito> = {
  disponible: {
    clasesContenedor: 'bg-hito-disponible-bg text-hito-disponible border-hito-disponible/30',
    tipoIndicador: 'punto',
  },
  'en restauración': {
    clasesContenedor: 'bg-hito-restauracion-bg text-hito-restauracion border-hito-restauracion/30',
    tipoIndicador: 'medio',
  },
  'clausurado temporalmente': {
    clasesContenedor: 'bg-hito-clausurado-bg text-hito-clausurado border-hito-clausurado/30',
    tipoIndicador: 'vacio',
  },
  'cerrado permanentemente': {
    clasesContenedor: 'bg-hito-cerrado-bg text-hito-cerrado border-hito-cerrado/30',
    tipoIndicador: 'candado',
  },
};

/**
 * Insignia de estado operativo de hito patrimonial según `docs/design/sistema-de-diseno.md` §2.4.
 * Siempre combina color + forma/icono + texto.
 */
@Component({
  selector: 'app-hito-estado-badge',
  standalone: true,
  template: `
    <span
      class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap"
      [class]="estilo().clasesContenedor"
    >
      @switch (estilo().tipoIndicador) {
        @case ('punto') {
          <span class="w-2 h-2 rounded-full bg-current shrink-0" aria-hidden="true"></span>
        }
        @case ('medio') {
          <span
            class="w-2.5 h-2.5 rounded-full border border-current shrink-0 overflow-hidden inline-flex"
            aria-hidden="true"
          >
            <span class="w-1/2 h-full bg-current"></span>
          </span>
        }
        @case ('vacio') {
          <span class="w-2 h-2 rounded-full border-[1.5px] border-current shrink-0" aria-hidden="true"></span>
        }
        @case ('candado') {
          <span class="material-symbols-outlined text-[13px] leading-none" aria-hidden="true">lock</span>
        }
      }
      <span>{{ etiqueta() }}</span>
    </span>
  `,
})
export class HitoEstadoBadgeComponent {
  readonly estado = input.required<EstadoOperativoHito>();

  readonly etiqueta = computed(() => formatearEstadoOperativo(this.estado()));
  readonly estilo = computed(() => ESTILOS_ESTADO[this.estado()]);
}
