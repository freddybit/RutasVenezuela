import { DatePipe } from '@angular/common';
import { Component, computed, HostListener, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { CatalogosRutasRespuesta } from '../rutas/models/ruta.model';
import { RutasService } from '../rutas/services/rutas.service';
import {
  HitoCoberturaRaItem,
  ReporteCoberturaRaRespuesta,
} from './models/reporte-cobertura.model';
import { ReportesCoberturaService } from './services/reportes-cobertura.service';

const ESTADOS_OPERATIVOS_HITO = [
  'disponible',
  'en restauración',
  'clausurado temporalmente',
  'cerrado permanentemente',
] as const;

@Component({
  selector: 'app-cobertura-ra-reporte-page',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './cobertura-ra-reporte.page.html',
})
export class CoberturaRaReportePageComponent implements OnInit {
  private readonly reportesCoberturaService = inject(ReportesCoberturaService);
  private readonly rutasService = inject(RutasService);
  private readonly authService = inject(AuthService);
  private readonly pdfExport = inject(PdfExportService);

  readonly estadosOperativos = ESTADOS_OPERATIVOS_HITO;
  readonly rolActual = this.authService.rolActual;
  readonly esEntePublico = computed(() => this.rolActual() === 'ente_publico');
  readonly esAdministrador = computed(() => this.rolActual() === 'administrador');

  readonly catalogos = signal<CatalogosRutasRespuesta>({
    estados: [],
    municipios: [],
    categorias: [],
    hitos: [],
    vias: [],
  });

  readonly idEstado = signal<number | null>(null);
  readonly idMunicipio = signal<number | null>(null);
  readonly categoria = signal('');
  readonly estadoOperativo = signal('');
  readonly soloSinAnclajes = signal(false);
  readonly soloMiCompetencia = signal(true);

  readonly pestanaActiva = signal<'hitos' | 'municipios'>('hitos');
  readonly hitoSeleccionado = signal<HitoCoberturaRaItem | null>(null);

  readonly cargando = signal(false);
  readonly exportandoPdf = signal(false);
  readonly error = signal<string | null>(null);
  readonly reporte = signal<ReporteCoberturaRaRespuesta | null>(null);

  readonly municipiosFiltrados = computed(() => {
    const est = this.idEstado();
    const todos = this.catalogos().municipios;
    return est ? todos.filter((m) => m.idEstado === est) : todos;
  });

  ngOnInit(): void {
    this.rutasService.obtenerCatalogos().subscribe({
      next: (cats) => this.catalogos.set(cats),
    });
    this.cargarReporte();
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.hitoSeleccionado()) {
      this.cerrarDetalle();
    }
  }

  alCambiarEstado(valor: string): void {
    this.idEstado.set(valor ? +valor : null);
    this.idMunicipio.set(null);
    this.cargarReporte();
  }

  limpiarFiltros(): void {
    this.idEstado.set(null);
    this.idMunicipio.set(null);
    this.categoria.set('');
    this.estadoOperativo.set('');
    this.soloSinAnclajes.set(false);
    this.soloMiCompetencia.set(true);
    this.cargarReporte();
  }

  abrirDetalle(hito: HitoCoberturaRaItem): void {
    this.hitoSeleccionado.set(hito);
  }

  cerrarDetalle(): void {
    this.hitoSeleccionado.set(null);
  }

  cargarReporte(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.reportesCoberturaService
      .obtenerReporteCoberturaRa({
        idEstado: this.idEstado(),
        idMunicipio: this.idMunicipio(),
        categoria: this.categoria() || undefined,
        estadoOperativo: this.estadoOperativo() || undefined,
        soloSinAnclajes: this.soloSinAnclajes(),
        competencia: this.esEntePublico()
          ? this.soloMiCompetencia()
            ? 'mia'
            : 'todas'
          : 'todas',
      })
      .subscribe({
        next: (data) => {
          this.reporte.set(data);
          this.cargando.set(false);
        },
        error: (err) => {
          this.cargando.set(false);
          this.error.set(
            extraerMensajeErrorHttp(
              err,
              'No se pudo generar el reporte de cobertura de realidad aumentada.',
            ),
          );
        },
      });
  }

  async exportarPdf(): Promise<void> {
    const rep = this.reporte();
    if (!rep || this.exportandoPdf()) {
      return;
    }
    this.exportandoPdf.set(true);
    try {
      await this.pdfExport.exportarReporte({
        codigoReporte: 'REP-05',
        titulo: 'Cobertura de Realidad Aumentada de los Hitos',
        subtitulo:
          rep.filtros.competencia === 'mia'
            ? 'Restringido a los municipios de competencia del ente público'
            : 'Diagnóstico de anclajes geoespaciales y recursos 3D por municipio',
        nombreArchivo: 'REP-05-cobertura-ra.pdf',
        orientacion: 'landscape',
        generadoEn: rep.generadoEn,
        filtrosResumen: [
          { etiqueta: 'Categoría', valor: rep.filtros.categoria ?? 'Todas' },
          { etiqueta: 'Estado operativo', valor: rep.filtros.estadoOperativo ?? 'Todos' },
          {
            etiqueta: 'Anclajes RA',
            valor: rep.filtros.soloSinAnclajes ? 'Solo sin anclajes' : 'Todos los hitos',
          },
        ],
        kpis: [
          { etiqueta: 'Total hitos', valor: String(rep.totales.totalHitos) },
          { etiqueta: 'Con anclajes RA', valor: String(rep.totales.hitosConRa) },
          { etiqueta: 'Sin anclajes RA', valor: String(rep.totales.hitosSinRa) },
          { etiqueta: 'Cobertura RA', valor: `${rep.totales.porcentajeCoberturaRa}%` },
        ],
        tablas: [
          {
            titulo: 'Resumen de Cobertura RA por Municipio',
            columnas: [
              'Estado',
              'Municipio',
              'Total hitos',
              'Con RA',
              'Sin RA',
              'Puntos anclaje',
              '% Cobertura',
            ],
            filas: rep.resumenMunicipios.map((m) => [
              m.estado,
              m.municipio,
              m.totalHitos,
              m.hitosConRa,
              m.hitosSinRa,
              m.totalPuntosAnclaje,
              `${m.porcentajeCoberturaRa}%`,
            ]),
            mensajeVacio: 'Sin municipios para los filtros aplicados.',
          },
          {
            titulo: 'Detalle de Hitos y Recursos 3D (hitos sin anclajes primero)',
            columnas: [
              'Estado',
              'Municipio',
              'Parroquia',
              'Hito',
              'Categorías',
              'Estado operativo',
              'Anclajes',
              'Códigos recursos 3D',
            ],
            filas: rep.hitos.map((h) => [
              h.estado,
              h.municipio,
              h.parroquia,
              h.nombreHito,
              h.categorias.join(', ') || 'Sin categorías',
              h.estadoOperativo,
              h.cantidadPuntosAnclaje,
              h.codigosRecursos3d.length > 0 ? h.codigosRecursos3d.join('; ') : 'Sin anclajes',
            ]),
            mensajeVacio: 'No hay hitos que coincidan con los filtros seleccionados.',
          },
        ],
      });
    } finally {
      this.exportandoPdf.set(false);
    }
  }
}
