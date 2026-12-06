import { describe, expect, it } from 'vitest';
import { obtenerImagenPatrimonio } from './patrimonio-imagen.util';

describe('obtenerImagenPatrimonio', () => {
  it('debe asignar imagen religiosa ante categorías o nombres eclesiásticos', () => {
    const img = obtenerImagenPatrimonio({
      categorias: ['religioso', 'arquitectura'],
      nombre: 'Catedral de Caracas',
    });
    expect(img.src).toBe('/images/patrimonio/religioso.jpg');
  });

  it('debe asignar imagen de naturaleza para parques, miradores y teleférico', () => {
    const img = obtenerImagenPatrimonio({
      categorias: ['mirador'],
      nombre: 'Teleférico Warairarepano',
    });
    expect(img.src).toBe('/images/patrimonio/naturaleza.jpg');
  });

  it('debe asignar imagen de museo para museos, teatros y galerías', () => {
    const img = obtenerImagenPatrimonio({
      categorias: ['museo', 'arte'],
      nombre: 'Galería de Arte Nacional',
    });
    expect(img.src).toBe('/images/patrimonio/museo.jpg');
  });

  it('debe asignar imagen histórica ante monumentos o plazas', () => {
    const img = obtenerImagenPatrimonio({
      categorias: ['histórico'],
      nombre: 'Panteón Nacional',
    });
    expect(img.src).toBe('/images/patrimonio/historico.jpg');
  });

  it('debe usar fallback a ruta o histórico según el tipo de destino', () => {
    const ruta = obtenerImagenPatrimonio({
      nombre: 'Circuito Nocturno del Centro',
      tipo: 'ruta',
    });
    const hito = obtenerImagenPatrimonio({
      nombre: 'Sector Tradicional',
      tipo: 'hito',
    });

    expect(ruta.src).toBe('/images/patrimonio/ruta.jpg');
    expect(hito.src).toBe('/images/patrimonio/historico.jpg');
  });
});
