import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FilterBarComponent } from './filter-bar.component';

describe('FilterBarComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FilterBarComponent],
    }).compileComponents();
  });

  it('debe renderizar chips activos y emitir removerChip y limpiarTodo', () => {
    const fixture = TestBed.createComponent(FilterBarComponent);
    fixture.componentRef.setInput('chips', [
      { id: 'estado', etiqueta: 'Estado', valor: 'Mérida' },
      { id: 'tipo', etiqueta: 'Tipo', valor: 'Solo fijas' },
    ]);
    fixture.detectChanges();

    const removerSpy = vi.fn();
    const limpiarSpy = vi.fn();
    fixture.componentInstance.removerChip.subscribe(removerSpy);
    fixture.componentInstance.limpiarTodo.subscribe(limpiarSpy);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Mérida');
    expect(el.textContent).toContain('Solo fijas');

    const btnQuitarEstado = el.querySelector<HTMLButtonElement>('button[aria-label="Quitar filtro Estado"]');
    expect(btnQuitarEstado).not.toBeNull();
    btnQuitarEstado?.click();
    expect(removerSpy).toHaveBeenCalledWith('estado');

    const botones = Array.from(el.querySelectorAll('button'));
    const btnLimpiar = botones.find((b) => b.textContent?.includes('Limpiar filtros'));
    expect(btnLimpiar).toBeDefined();
    btnLimpiar?.click();
    expect(limpiarSpy).toHaveBeenCalled();
  });
});
