export interface ImagenPatrimonio {
  readonly src: string;
  readonly alt: string;
  readonly etiqueta: string;
}

export interface OpcionesImagenPatrimonio {
  readonly categorias?: readonly string[] | null;
  readonly nombre?: string | null;
  readonly tipo?: 'hito' | 'ruta';
}

const IMAGEN_HISTORICO: ImagenPatrimonio = {
  src: '/images/patrimonio/historico.jpg',
  alt: 'Arquitectura patrimonial y plaza histórica de Venezuela',
  etiqueta: 'Patrimonio Histórico',
};

const IMAGEN_NATURALEZA: ImagenPatrimonio = {
  src: '/images/patrimonio/naturaleza.jpg',
  alt: 'Paisaje natural y mirador panorámico de montaña venezolana',
  etiqueta: 'Naturaleza y Miradores',
};

const IMAGEN_RELIGIOSO: ImagenPatrimonio = {
  src: '/images/patrimonio/religioso.jpg',
  alt: 'Fachada colonial de arquitectura religiosa en Venezuela',
  etiqueta: 'Arquitectura Religiosa',
};

const IMAGEN_MUSEO: ImagenPatrimonio = {
  src: '/images/patrimonio/museo.jpg',
  alt: 'Patio colonial y galería de museo cultural venezolano',
  etiqueta: 'Museos y Cultura',
};

const IMAGEN_RUTA: ImagenPatrimonio = {
  src: '/images/patrimonio/ruta.jpg',
  alt: 'Recorrido turístico por calle colonial venezolana con vista a la montaña',
  etiqueta: 'Ruta Turística',
};

function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function contieneAlguno(texto: string, palabras: readonly string[]): boolean {
  return palabras.some((palabra) => texto.includes(palabra));
}

/**
 * Selecciona una fotografía editorial local coherente para un hito o ruta
 * a partir de sus categorías o nombre, sin requerir URLs externas ni columnas en BD.
 */
export function obtenerImagenPatrimonio(
  opciones: OpcionesImagenPatrimonio = {},
): ImagenPatrimonio {
  const partes: string[] = [];
  if (opciones.categorias?.length) {
    partes.push(...opciones.categorias);
  }
  if (opciones.nombre) {
    partes.push(opciones.nombre);
  }

  const texto = normalizarTexto(partes.join(' '));

  if (
    contieneAlguno(texto, [
      'religioso',
      'catedral',
      'iglesia',
      'basilica',
      'capilla',
      'santuario',
    ])
  ) {
    return IMAGEN_RELIGIOSO;
  }

  if (
    contieneAlguno(texto, [
      'naturaleza',
      'parque',
      'mirador',
      'teleferico',
      'montana',
      'avila',
      'waraira',
      'jardin',
      'cascada',
    ])
  ) {
    return IMAGEN_NATURALEZA;
  }

  if (
    contieneAlguno(texto, [
      'museo',
      'arte',
      'teatro',
      'galeria',
      'cultural',
      'casa natal',
      'biblioteca',
    ])
  ) {
    return IMAGEN_MUSEO;
  }

  if (
    contieneAlguno(texto, [
      'historico',
      'monumento',
      'plaza',
      'fortaleza',
      'panteon',
      'arquitectura',
      'castillo',
    ])
  ) {
    return IMAGEN_HISTORICO;
  }

  return opciones.tipo === 'ruta' ? IMAGEN_RUTA : IMAGEN_HISTORICO;
}
