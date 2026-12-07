import { Component, computed, input } from '@angular/core';

interface CeldaQr {
  readonly x: number;
  readonly y: number;
}

/**
 * Representación visual QR SVG determinística de 21×21 a partir del código alfanumérico
 * de la credencial digital, sin dependencias externas.
 */
@Component({
  selector: 'app-codigo-qr-svg',
  standalone: true,
  template: `
    <div
      role="img"
      [attr.aria-label]="'Código QR visual para ' + codigo()"
      class="inline-flex flex-col items-center gap-1 rounded-lg border border-border bg-white p-2 shadow-card"
    >
      <svg
        [attr.width]="tamano()"
        [attr.height]="tamano()"
        viewBox="0 0 21 21"
        shape-rendering="crispEdges"
        aria-hidden="true"
      >
        <rect x="0" y="0" width="21" height="21" fill="#FFFFFF" />
        @for (celda of celdas(); track celda.x + '-' + celda.y) {
          <rect [attr.x]="celda.x" [attr.y]="celda.y" width="1" height="1" fill="#14365D" />
        }
      </svg>
      <span class="font-mono text-[10px] font-semibold tracking-wider text-primary select-all">
        {{ codigo() }}
      </span>
    </div>
  `,
})
export class CodigoQrSvgComponent {
  readonly codigo = input.required<string>();
  readonly tamano = input<number>(84);

  readonly celdas = computed<readonly CeldaQr[]>(() => {
    const size = 21;
    const grid = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

    const dibujarPatronBuscador = (ox: number, oy: number): void => {
      for (let dy = 0; dy < 7; dy++) {
        for (let dx = 0; dx < 7; dx++) {
          const borde = dx === 0 || dx === 6 || dy === 0 || dy === 6;
          const centro = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
          grid[oy + dy][ox + dx] = borde || centro;
        }
      }
    };

    dibujarPatronBuscador(0, 0);
    dibujarPatronBuscador(size - 7, 0);
    dibujarPatronBuscador(0, size - 7);

    // Patrón de sincronización (fila 6 y columna 6)
    for (let i = 8; i < size - 8; i++) {
      grid[6][i] = i % 2 === 0;
      grid[i][6] = i % 2 === 0;
    }

    const texto = this.codigo().trim().toUpperCase() || 'CRED-RV';
    let semilla = 2166136261;
    for (let i = 0; i < texto.length; i++) {
      semilla ^= texto.charCodeAt(i);
      semilla = Math.imul(semilla, 16777619);
    }

    const esZonaReservada = (x: number, y: number): boolean => {
      const topLeft = x <= 7 && y <= 7;
      const topRight = x >= size - 8 && y <= 7;
      const bottomLeft = x <= 7 && y >= size - 8;
      const timing = x === 6 || y === 6;
      return topLeft || topRight || bottomLeft || timing;
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (esZonaReservada(x, y)) {
          continue;
        }
        semilla ^= (x + 1) * 374761393 + (y + 1) * 668265263;
        semilla = Math.imul(semilla ^ (semilla >>> 13), 1274126177);
        grid[y][x] = ((semilla >>> 24) & 1) === 1;
      }
    }

    const resultado: CeldaQr[] = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (grid[y][x]) {
          resultado.push({ x, y });
        }
      }
    }
    return resultado;
  });
}
