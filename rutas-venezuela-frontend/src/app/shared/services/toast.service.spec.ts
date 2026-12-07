import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = new ToastService();
  });

  afterEach(() => {
    service.limpiarTodo();
    vi.useRealTimers();
  });

  it('debe apilar hasta un máximo de 3 toasts y autocerrar los de éxito en 5 segundos', () => {
    service.exito('Primero');
    service.info('Segundo');
    service.advertencia('Tercero');
    service.exito('Cuarto');

    expect(service.toasts().length).toBe(3);
    expect(service.toasts().map((t) => t.mensaje)).toEqual(['Segundo', 'Tercero', 'Cuarto']);

    vi.advanceTimersByTime(5000);
    expect(service.toasts().length).toBe(0);
  });

  it('debe mantener persistentes los toasts de error hasta cierre manual', () => {
    const id = service.error('Error crítico de validación');
    vi.advanceTimersByTime(15000);
    expect(service.toasts().length).toBe(1);

    service.cerrar(id);
    expect(service.toasts().length).toBe(0);
  });
});
