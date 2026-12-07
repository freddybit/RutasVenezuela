import { Component, input, output } from '@angular/core';
import { VisitanteResumen } from '../models/visitante.model';

@Component({
  selector: 'app-visitante-acciones-cell',
  standalone: true,
  template: `
    <div class="flex items-center justify-end gap-1.5">
      <button
        type="button"
        (click)="verPasaporte.emit(visitante())"
        title="Ver pasaporte"
        class="inline-flex h-8 items-center gap-1 rounded border border-border px-2 text-xs font-medium text-primary hover:bg-primary-soft/60"
      >
        <span class="material-symbols-outlined text-[16px]" aria-hidden="true">badge</span>
        <span>Pasaporte</span>
      </button>
      <button
        type="button"
        (click)="editar.emit(visitante())"
        title="Editar visitante"
        aria-label="Editar visitante"
        class="inline-flex h-8 w-8 items-center justify-center rounded border border-border text-text-muted hover:text-primary hover:bg-bg"
      >
        <span class="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
      </button>
      <button
        type="button"
        (click)="alternarEstado.emit(visitante())"
        [title]="visitante().estadoCuenta === 'activo' ? 'Desactivar cuenta' : 'Activar cuenta'"
        [attr.aria-label]="
          visitante().estadoCuenta === 'activo' ? 'Desactivar cuenta' : 'Activar cuenta'
        "
        class="inline-flex h-8 w-8 items-center justify-center rounded border border-border text-text-muted hover:text-danger hover:bg-danger-bg"
      >
        <span class="material-symbols-outlined text-[16px]" aria-hidden="true">
          {{ visitante().estadoCuenta === 'activo' ? 'block' : 'check_circle' }}
        </span>
      </button>
    </div>
  `,
})
export class VisitanteAccionesCellComponent {
  readonly visitante = input.required<VisitanteResumen>();
  readonly verPasaporte = output<VisitanteResumen>();
  readonly editar = output<VisitanteResumen>();
  readonly alternarEstado = output<VisitanteResumen>();
}
