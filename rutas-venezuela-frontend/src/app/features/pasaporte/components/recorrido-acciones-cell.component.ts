import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecorridoResumenItem } from '../models/pasaporte.model';

@Component({
  selector: 'app-recorrido-acciones-cell',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="flex items-center justify-end gap-1.5">
      <a
        [routerLink]="['/rutas', recorrido().idRuta]"
        class="inline-flex h-8 items-center gap-1 rounded border border-border px-2 text-xs font-medium text-primary hover:bg-primary-soft/60"
      >
        <span class="material-symbols-outlined text-[15px]" aria-hidden="true">visibility</span>
        <span>Ver ruta</span>
      </a>

      @if (esVisitante() && !recorrido().completado) {
        <button
          type="button"
          (click)="completar.emit(recorrido())"
          [disabled]="procesandoId() === recorrido().idRuta"
          class="inline-flex h-8 items-center gap-1 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 px-2.5 text-xs font-medium text-white"
        >
          <span class="material-symbols-outlined text-[15px]" aria-hidden="true">task_alt</span>
          <span>{{ procesandoId() === recorrido().idRuta ? 'Cerrando…' : 'Completar' }}</span>
        </button>
      }
    </div>
  `,
})
export class RecorridoAccionesCellComponent {
  readonly recorrido = input.required<RecorridoResumenItem>();
  readonly esVisitante = input<boolean>(false);
  readonly procesandoId = input<number | null>(null);
  readonly completar = output<RecorridoResumenItem>();
}
