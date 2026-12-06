import { Injectable, signal } from '@angular/core';

export type TipoToast = 'exito' | 'info' | 'advertencia' | 'error';

export interface ToastMensaje {
  readonly id: number;
  readonly tipo: TipoToast;
  readonly mensaje: string;
}

/**
 * Servicio global de notificaciones flotantes (Toast) según `sistema-de-diseno.md` §7.7.
 * Mantiene hasta 3 mensajes apilados; éxito/info/advertencia se autocierran en 5 s,
 * mientras que los errores permanecen visibles hasta cierre manual.
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private siguienteId = 1;
  private readonly temporizadores = new Map<number, ReturnType<typeof setTimeout>>();

  readonly toasts = signal<readonly ToastMensaje[]>([]);

  exito(mensaje: string): number {
    return this.mostrar('exito', mensaje);
  }

  info(mensaje: string): number {
    return this.mostrar('info', mensaje);
  }

  advertencia(mensaje: string): number {
    return this.mostrar('advertencia', mensaje);
  }

  error(mensaje: string): number {
    return this.mostrar('error', mensaje);
  }

  mostrar(tipo: TipoToast, mensaje: string): number {
    const texto = mensaje.trim();
    if (!texto) {
      return -1;
    }

    const id = this.siguienteId++;
    this.toasts.update((actuales) => {
      const recortados = actuales.length >= 3 ? actuales.slice(actuales.length - 2) : actuales;
      return [...recortados, { id, tipo, mensaje: texto }];
    });

    if (tipo !== 'error') {
      this.programarAutocierre(id);
    }

    return id;
  }

  pausar(id: number): void {
    const timer = this.temporizadores.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.temporizadores.delete(id);
    }
  }

  reanudar(id: number, tipo: TipoToast): void {
    if (tipo !== 'error' && this.toasts().some((t) => t.id === id)) {
      this.programarAutocierre(id);
    }
  }

  cerrar(id: number): void {
    this.pausar(id);
    this.toasts.update((actuales) => actuales.filter((t) => t.id !== id));
  }

  limpiarTodo(): void {
    for (const timer of this.temporizadores.values()) {
      clearTimeout(timer);
    }
    this.temporizadores.clear();
    this.toasts.set([]);
  }

  private programarAutocierre(id: number): void {
    this.pausar(id);
    const timer = setTimeout(() => {
      this.cerrar(id);
    }, 5000);
    this.temporizadores.set(id, timer);
  }
}
