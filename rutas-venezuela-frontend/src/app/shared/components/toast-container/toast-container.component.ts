import { Component, inject } from '@angular/core';
import { TipoToast, ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  template: `
    @if (toasts().length > 0) {
      <section
        aria-label="Notificaciones del sistema"
        class="fixed bottom-4 right-4 left-4 sm:left-auto z-[60] flex flex-col gap-2 sm:w-96 pointer-events-none"
      >
        @for (toast of toasts(); track toast.id) {
          <div
            [attr.role]="toast.tipo === 'error' ? 'alert' : 'status'"
            [attr.aria-live]="toast.tipo === 'error' ? 'assertive' : 'polite'"
            (mouseenter)="pausar(toast.id)"
            (mouseleave)="reanudar(toast.id, toast.tipo)"
            (focusin)="pausar(toast.id)"
            (focusout)="reanudar(toast.id, toast.tipo)"
            [class]="obtenerClasesToast(toast.tipo)"
          >
            <span class="material-symbols-outlined text-[20px] shrink-0 mt-0.5" aria-hidden="true">
              {{ obtenerIcono(toast.tipo) }}
            </span>
            <p class="flex-1 text-sm font-medium leading-snug">{{ toast.mensaje }}</p>
            <button
              type="button"
              (click)="cerrar(toast.id)"
              aria-label="Cerrar notificación"
              title="Cerrar notificación"
              class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md opacity-75 hover:opacity-100 hover:bg-black/5 transition-colors"
            >
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
            </button>
          </div>
        }
      </section>
    }
  `,
})
export class ToastContainerComponent {
  private readonly toastService = inject(ToastService);
  readonly toasts = this.toastService.toasts;

  pausar(id: number): void {
    this.toastService.pausar(id);
  }

  reanudar(id: number, tipo: TipoToast): void {
    this.toastService.reanudar(id, tipo);
  }

  cerrar(id: number): void {
    this.toastService.cerrar(id);
  }

  obtenerIcono(tipo: TipoToast): string {
    switch (tipo) {
      case 'exito':
        return 'check_circle';
      case 'advertencia':
        return 'warning';
      case 'error':
        return 'error';
      default:
        return 'info';
    }
  }

  obtenerClasesToast(tipo: TipoToast): string {
    const base =
      'pointer-events-auto rv-fade-in flex items-start gap-2.5 rounded-lg border px-3.5 py-3 shadow-[0_8px_24px_rgb(31_35_40/0.16)] bg-surface';
    switch (tipo) {
      case 'exito':
        return `${base} border-success/40 bg-success-bg text-success`;
      case 'advertencia':
        return `${base} border-warning/40 bg-warning-bg text-warning`;
      case 'error':
        return `${base} border-danger/40 bg-danger-bg text-danger`;
      default:
        return `${base} border-info/40 bg-info-bg text-info`;
    }
  }
}
