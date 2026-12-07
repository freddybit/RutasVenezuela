import { Component, input, output } from '@angular/core';
import { SelloBitacoraItem } from '../models/pasaporte.model';

@Component({
  selector: 'app-sello-acciones-cell',
  standalone: true,
  template: `
    <div class="flex items-center justify-end gap-1.5">
      @if (puedeInvalidar() && sello().validado) {
        <button
          type="button"
          (click)="invalidar.emit(sello())"
          title="Invalidar sello por auditoría antifraude"
          aria-label="Invalidar sello"
          class="inline-flex h-8 items-center gap-1 rounded border border-danger/40 px-2.5 text-xs font-medium text-danger hover:bg-danger-bg"
        >
          <span class="material-symbols-outlined text-[15px]" aria-hidden="true">gpp_bad</span>
          <span>Invalidar</span>
        </button>
      } @else {
        <span class="text-xs text-text-muted">—</span>
      }
    </div>
  `,
})
export class SelloAccionesCellComponent {
  readonly sello = input.required<SelloBitacoraItem>();
  readonly puedeInvalidar = input<boolean>(false);
  readonly invalidar = output<SelloBitacoraItem>();
}
