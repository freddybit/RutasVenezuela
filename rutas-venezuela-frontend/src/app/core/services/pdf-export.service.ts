import { Injectable } from '@angular/core';

export interface FiltroResumenPdf {
  etiqueta: string;
  valor: string;
}

export interface KpiResumenPdf {
  etiqueta: string;
  valor: string;
}

export interface SeccionClaveValorPdf {
  titulo: string;
  pares: { etiqueta: string; valor: string }[];
}

export interface TablaReportePdf {
  titulo: string;
  columnas: string[];
  filas: (string | number)[][];
  anchosColumnas?: Record<number, number>;
  mensajeVacio?: string;
}

export interface ConfigReportePdf {
  codigoReporte: string;
  titulo: string;
  subtitulo?: string;
  nombreArchivo: string;
  orientacion?: 'portrait' | 'landscape';
  generadoEn?: string;
  filtrosResumen?: FiltroResumenPdf[];
  kpis?: KpiResumenPdf[];
  seccionesClaveValor?: SeccionClaveValorPdf[];
  tablas: TablaReportePdf[];
}

const COLOR_AZUL_ORINOCO: [number, number, number] = [20, 54, 93];
const COLOR_ORO_VENEZUELA: [number, number, number] = [242, 183, 5];
const COLOR_TEXTO: [number, number, number] = [30, 41, 59];
const COLOR_TEXTO_SUAVE: [number, number, number] = [100, 116, 139];
const COLOR_FONDO_SUAVE: [number, number, number] = [248, 250, 252];

/**
 * Servicio compartido de exportación a PDF (`D-23`, `D-29`) usando `jspdf` + `jspdf-autotable`
 * cargados de forma diferida para mantener ligero el bundle inicial.
 */
@Injectable({ providedIn: 'root' })
export class PdfExportService {
  async exportarReporte(config: ConfigReportePdf): Promise<void> {
    const [{ jsPDF }, autoTableModule] = await Promise.all([
      import('jspdf'),
      import('jspdf-autotable'),
    ]);
    const autoTable = autoTableModule.default;

    const orientacion = config.orientacion ?? 'portrait';
    const doc = new jsPDF({ orientation: orientacion, unit: 'pt', format: 'letter' });
    const anchoPagina = doc.internal.pageSize.getWidth();
    const altoPagina = doc.internal.pageSize.getHeight();
    const margen = 40;
    const anchoUtil = anchoPagina - margen * 2;

    // Cabecera institucional
    doc.setFillColor(...COLOR_AZUL_ORINOCO);
    doc.rect(0, 0, anchoPagina, 72, 'F');
    doc.setFillColor(...COLOR_ORO_VENEZUELA);
    doc.rect(0, 72, anchoPagina, 3, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(
      this.normalizarTextoPdf(`RUTASVENEZUELA · REPORTE OFICIAL ${config.codigoReporte}`),
      margen,
      26,
    );

    doc.setFontSize(15);
    doc.text(this.normalizarTextoPdf(config.titulo), margen, 48);

    const fechaEmision = this.formatearFechaHora(config.generadoEn);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(this.normalizarTextoPdf(`Emitido: ${fechaEmision}`), anchoPagina - margen, 26, {
      align: 'right',
    });

    let cursorY = 94;

    if (config.subtitulo) {
      doc.setTextColor(...COLOR_TEXTO_SUAVE);
      doc.setFontSize(9.5);
      const lineas = doc.splitTextToSize(this.normalizarTextoPdf(config.subtitulo), anchoUtil);
      doc.text(lineas, margen, cursorY);
      cursorY += lineas.length * 12 + 6;
    }

    if (config.filtrosResumen && config.filtrosResumen.length > 0) {
      const textoFiltros = this.normalizarTextoPdf(
        config.filtrosResumen.map((f) => `${f.etiqueta}: ${f.valor}`).join('   |   '),
      );
      doc.setFillColor(...COLOR_FONDO_SUAVE);
      doc.setDrawColor(226, 232, 240);
      const lineasFiltros = doc.splitTextToSize(textoFiltros, anchoUtil - 16);
      const altoCaja = lineasFiltros.length * 11 + 14;
      doc.roundedRect(margen, cursorY, anchoUtil, altoCaja, 4, 4, 'FD');
      doc.setTextColor(...COLOR_TEXTO_SUAVE);
      doc.setFontSize(8.5);
      doc.text(lineasFiltros, margen + 8, cursorY + 14);
      cursorY += altoCaja + 12;
    }

    if (config.kpis && config.kpis.length > 0) {
      const columnasKpi = Math.min(4, config.kpis.length);
      const anchoTarjeta = (anchoUtil - (columnasKpi - 1) * 8) / columnasKpi;
      const altoTarjeta = 42;

      config.kpis.slice(0, columnasKpi).forEach((kpi, idx) => {
        const x = margen + idx * (anchoTarjeta + 8);
        doc.setFillColor(...COLOR_FONDO_SUAVE);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(x, cursorY, anchoTarjeta, altoTarjeta, 4, 4, 'FD');
        doc.setTextColor(...COLOR_TEXTO_SUAVE);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.text(this.normalizarTextoPdf(kpi.etiqueta), x + 8, cursorY + 14);
        doc.setTextColor(...COLOR_AZUL_ORINOCO);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.text(this.normalizarTextoPdf(kpi.valor), x + 8, cursorY + 32);
      });

      cursorY += altoTarjeta + 16;
    }

    if (config.seccionesClaveValor && config.seccionesClaveValor.length > 0) {
      for (const seccion of config.seccionesClaveValor) {
        if (cursorY > altoPagina - 110) {
          doc.addPage();
          cursorY = 48;
        }
        doc.setTextColor(...COLOR_AZUL_ORINOCO);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text(this.normalizarTextoPdf(seccion.titulo), margen, cursorY);
        cursorY += 10;

        const filasPares = seccion.pares.map((p) => [
          this.normalizarTextoPdf(p.etiqueta),
          this.normalizarTextoPdf(p.valor),
        ]);
        autoTable(doc, {
          startY: cursorY,
          margin: { left: margen, right: margen },
          tableWidth: anchoUtil,
          body: filasPares,
          theme: 'grid',
          styles: { fontSize: 8.5, textColor: COLOR_TEXTO, cellPadding: 5 },
          columnStyles: {
            0: { fontStyle: 'bold', cellWidth: 165, fillColor: COLOR_FONDO_SUAVE },
          },
        });

        const docConTabla = doc as unknown as { lastAutoTable?: { finalY: number } };
        cursorY = (docConTabla.lastAutoTable?.finalY ?? cursorY + 40) + 16;
      }
    }

    for (const tabla of config.tablas) {
      if (cursorY > altoPagina - 100) {
        doc.addPage();
        cursorY = 48;
      }
      doc.setTextColor(...COLOR_AZUL_ORINOCO);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(this.normalizarTextoPdf(tabla.titulo), margen, cursorY);
      cursorY += 10;

      if (tabla.filas.length === 0) {
        doc.setTextColor(...COLOR_TEXTO_SUAVE);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(9);
        doc.text(
          this.normalizarTextoPdf(
            tabla.mensajeVacio ?? 'Sin registros para los filtros seleccionados.',
          ),
          margen,
          cursorY + 12,
        );
        cursorY += 28;
        continue;
      }

      const columnStyles = tabla.anchosColumnas
        ? Object.fromEntries(
            Object.entries(tabla.anchosColumnas).map(([idx, cellWidth]) => [
              Number(idx),
              { cellWidth },
            ]),
          )
        : undefined;

      autoTable(doc, {
        startY: cursorY,
        margin: { left: margen, right: margen, bottom: 44 },
        tableWidth: anchoUtil,
        head: [tabla.columnas.map((c) => this.normalizarTextoPdf(c))],
        body: tabla.filas.map((f) => f.map((celda) => this.normalizarTextoPdf(celda))),
        theme: 'striped',
        headStyles: {
          fillColor: COLOR_AZUL_ORINOCO,
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 8.5,
        },
        styles: {
          fontSize: 8,
          textColor: COLOR_TEXTO,
          cellPadding: 4.5,
          overflow: 'linebreak',
        },
        columnStyles,
      });

      const docConTabla = doc as unknown as { lastAutoTable?: { finalY: number } };
      cursorY = (docConTabla.lastAutoTable?.finalY ?? cursorY + 40) + 18;
    }

    const totalPaginas = doc.getNumberOfPages();
    for (let i = 1; i <= totalPaginas; i += 1) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...COLOR_TEXTO_SUAVE);
      doc.text(
        this.normalizarTextoPdf(
          `RutasVenezuela · ${config.codigoReporte} · Documento generado desde la plataforma web`,
        ),
        margen,
        altoPagina - 20,
      );
      doc.text(`Página ${i} de ${totalPaginas}`, anchoPagina - margen, altoPagina - 20, {
        align: 'right',
      });
    }

    const nombreFinal = config.nombreArchivo.endsWith('.pdf')
      ? config.nombreArchivo
      : `${config.nombreArchivo}.pdf`;
    doc.save(nombreFinal);
  }

  private normalizarTextoPdf(valor: string | number): string {
    return String(valor)
      .replaceAll('→', ' > ')
      .replaceAll('←', ' < ')
      .replaceAll('↔', ' <-> ')
      .replaceAll('∪', ' y ')
      .replaceAll('★', '*')
      .replaceAll('—', '-')
      .replaceAll('–', '-')
      .replaceAll('…', '...')
      .replaceAll('«', '"')
      .replaceAll('»', '"')
      .replace(/[^\x20-\xFF\n\r\t]/g, '');
  }

  private formatearFechaHora(iso?: string): string {
    const fecha = iso ? new Date(iso) : new Date();
    if (Number.isNaN(fecha.getTime())) {
      return new Date().toLocaleString('es-VE');
    }
    return fecha.toLocaleString('es-VE');
  }
}
