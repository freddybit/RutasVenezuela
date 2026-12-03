import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { PdfExportService } from './pdf-export.service';

const saveMock = vi.fn();
const rectMock = vi.fn();
const roundedRectMock = vi.fn();
const textMock = vi.fn();
const setFillColorMock = vi.fn();
const setDrawColorMock = vi.fn();
const setTextColorMock = vi.fn();
const setFontMock = vi.fn();
const setFontSizeMock = vi.fn();
const addPageMock = vi.fn();
const setPageMock = vi.fn();

vi.mock('jspdf', () => ({
  jsPDF: vi.fn().mockImplementation(function MockJsPdf(this: Record<string, unknown>) {
    Object.assign(this, {
      internal: {
        pageSize: {
          getWidth: () => 612,
          getHeight: () => 792,
        },
      },
      rect: rectMock,
      roundedRect: roundedRectMock,
      text: textMock,
      setFillColor: setFillColorMock,
      setDrawColor: setDrawColorMock,
      setTextColor: setTextColorMock,
      setFont: setFontMock,
      setFontSize: setFontSizeMock,
      splitTextToSize: (txt: string) => [txt],
      addPage: addPageMock,
      getNumberOfPages: () => 1,
      setPage: setPageMock,
      save: saveMock,
    });
  }),
}));

const autoTableMock = vi.fn();
vi.mock('jspdf-autotable', () => ({
  default: autoTableMock,
}));

describe('PdfExportService', () => {
  it('debe construir el documento institucional con tablas y guardarlo como .pdf', async () => {
    saveMock.mockClear();
    autoTableMock.mockClear();

    const service = TestBed.inject(PdfExportService);
    await service.exportarReporte({
      codigoReporte: 'REP-01',
      titulo: 'Expediente del Visitante',
      nombreArchivo: 'expediente-carlos',
      kpis: [{ etiqueta: 'Sellos válidos', valor: '5' }],
      seccionesClaveValor: [
        {
          titulo: 'Ficha Médica',
          pares: [{ etiqueta: 'Grupo sanguíneo', valor: 'O+' }],
        },
      ],
      tablas: [
        {
          titulo: 'Secuencia (conforma ∪ usa)',
          columnas: ['Hito', 'Secuencia'],
          filas: [['Panteón Nacional', '#1 Capitolio → #2 Panteón']],
          anchosColumnas: { 0: 150, 1: 300 },
        },
      ],
    });

    expect(autoTableMock).toHaveBeenCalledTimes(2);
    const tablaConfig = autoTableMock.mock.calls[1][1] as {
      body: string[][];
      columnStyles?: Record<number, { cellWidth: number }>;
    };
    expect(tablaConfig.body[0][1]).toBe('#1 Capitolio  >  #2 Panteón');
    expect(tablaConfig.columnStyles?.[0]).toEqual({ cellWidth: 150 });
    expect(saveMock).toHaveBeenCalledWith('expediente-carlos.pdf');
  });
});
