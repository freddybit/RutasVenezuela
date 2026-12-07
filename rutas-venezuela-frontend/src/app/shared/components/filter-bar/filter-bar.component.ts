import { Component, computed, input, output, signal } from '@angular/core';

export interface FiltroChipActivo {
  readonly id: string;
  readonly etiqueta: string;
  readonly valor: string;
}

/**
 * Barra avanzada de filtros multinivel con colapsado responsivo en móvil
 * y chips removibles de filtros activos (`Entregable #18`).
 */
@Component({
  selector: 'app-filter-bar',
  standalone: true,
  templateUrl: './filter-bar.component.html',
})
export class FilterBarComponent {
  readonly chips = input<readonly FiltroChipActivo[]>([]);
  readonly titulo = input<string>('Filtros');
  readonly mostrarLimpiar = input<boolean>(true);

  readonly removerChip = output<string>();
  readonly limpiarTodo = output<void>();

  readonly panelMovilAbierto = signal(false);
  readonly cantidadActivos = computed(() => this.chips().length);

  alternarPanelMovil(): void {
    this.panelMovilAbierto.update((abierto) => !abierto);
  }
}
