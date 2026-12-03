import { Component, input, output } from '@angular/core';
import { CredencialItem } from '../models/credencial.model';

@Component({
  selector: 'app-credencial-acciones-cell',
  standalone: true,
  template: `
    <div class="flex items-center justify-end gap-1.5">
      @if (credencial().estadoPase === 'emitido') {
        <button
          type="button"
          (click)="cancelar.emit(credencial())"
          title="Cancelar credencial"
          aria-label="Cancelar credencial"
          class="inline-flex h-8 items-center gap-1 rounded border border-danger/40 px-2.5 text-xs font-medium text-danger hover:bg-danger-bg"
        >
          <span class="material-symbols-outlined text-[15px]" aria-hidden="true">cancel</span>
          <span>Cancelar</span>
        </button>

        @if (esAdministrador()) {
          <button
            type="button"
            (click)="vencer.emit(credencial())"
            title="Marcar como vencida"
            aria-label="Marcar credencial como vencida"
            class="inline-flex h-8 items-center gap-1 rounded border border-border px-2.5 text-xs font-medium text-warning hover:bg-warning-bg"
          >
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">event_busy</span>
            <span>Vencer</span>
          </button>
        }
      } @else {
        <span class="text-xs text-text-muted">—</span>
      }
    </div>
  `,
})
export class CredencialAccionesCellComponent {
  readonly credencial = input.required<CredencialItem>();
  readonly esAdministrador = input<boolean>(false);
  readonly cancelar = output<CredencialItem>();
  readonly vencer = output<CredencialItem>();
}
