import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { CatalogosRutasRespuesta, NIVELES_DIFICULTAD } from '../rutas/models/ruta.model';
import { RutasService } from '../rutas/services/rutas.service';
import { VisitanteResumen } from '../visitantes/models/visitante.model';
import { VisitantesService } from '../visitantes/services/visitantes.service';
import { ReporteCoberturaRutasRespuesta } from './models/reporte.model';
import { ReportesService } from './services/reportes.service';

@Component({
  selector: 'app-cobertura-rutas-reporte-page',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './cobertura-rutas-reporte.page.html',
})
export class CoberturaRutasReportePageComponent implements OnInit {
  private readonly reportesService = inject(ReportesService);
  private readonly rutasService = inject(RutasService);
  private readonly visitantesService = inject(VisitantesService);
  private readonly authService = inject(AuthService);
  private readonly pdfExport = inject(PdfExportService);

  readonly nivelesDificultad = NIVELES_DIFICULTAD;
  readonly rolActual = this.authService.rolActual;
  readonly puedeSeleccionarVisitante = computed(
    () => this.rolActual() === 'administrador' || this.rolActual() === 'ente_publico',
  );

  readonly catalogos = signal<CatalogosRutasRespuesta>({
    estados: [],
    municipios: [],
    categorias: [],
    hitos: [],
    vias: [],
  });
  readonly visitantes = signal<VisitanteResumen[]>([]);

  readonly idEstado = signal<number | null>(null);
  readonly idMunicipio = signal<number | null>(null);
  readonly categoria = signal('');
  readonly dificultad = signal('');
  readonly tipo = signal<'fija' | 'dinamica' | ''>('');
  readonly idVisitante = signal<number | null>(null);

  readonly cargando = signal(false);
  readonly exportandoPdf = signal(false);
  readonly error = signal<string | null>(null);
  readonly reporte = signal<ReporteCoberturaRutasRespuesta | null>(null);

  readonly municipiosFiltrados = computed(() => {
    const est = this.idEstado();
    const todos = this.catalogos().municipios;
    return est ? todos.filter((m) => m.idEstado === est) : todos;
  });

  ngOnInit(): void {
    this.rutasService.obtenerCatalogos().subscribe({
      next: (cats) => this.catalogos.set(cats),
    });

    if (this.puedeSeleccionarVisitante()) {
      this.visitantesService
        .listarVisitantes({ limit: 100, sortBy: 'apellidos', order: 'ASC' })
        .subscribe({
          next: (res) => this.visitantes.set(res.data),
        });
    }

    this.cargarReporte();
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
    this.dificultad.set('');
    this.tipo.set('');
    if (this.puedeSeleccionarVisitante()) {
      this.idVisitante.set(null);
    }
    this.cargarReporte();
  }

  cargarReporte(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.reportesService
      .obtenerReporteCoberturaRutas({
        idEstado: this.idEstado(),
        idMunicipio: this.idMunicipio(),
        categoria: this.categoria() || undefined,
        dificultad: this.dificultad() || undefined,
        tipo: this.tipo(),
        idVisitante: this.puedeSeleccionarVisitante() ? this.idVisitante() : null,
      })
      .subscribe({
        next: (data) => {
          this.reporte.set(data);
          this.cargando.set(false);
        },
        error: (err) => {
          this.cargando.set(false);
          this.error.set(
            extraerMensajeErrorHttp(err, 'No se pudo generar el reporte de cobertura de rutas.'),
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
        codigoReporte: 'REP-02',
        titulo: 'Auditoría de Rutas Turísticas, Cobertura y Progreso',
        subtitulo: rep.visitanteEvaluado
          ? `Visitante evaluado: ${rep.visitanteEvaluado.nombreCompleto} (${rep.visitanteEvaluado.cedulaPasaporte})`
          : 'Vista consolidada de circuitos activos',
        nombreArchivo: `REP-02-cobertura-rutas.pdf`,
        orientacion: 'landscape',
        generadoEn: rep.generadoEn,
        filtrosResumen: [
          {
            etiqueta: 'Categoría',
            valor: rep.filtros.categoria ?? 'Todas',
          },
          {
            etiqueta: 'Dificultad',
            valor: rep.filtros.dificultad ?? 'Todas',
          },
          {
            etiqueta: 'Tipo',
            valor: rep.filtros.tipo ?? 'Fijas y dinámicas',
          },
        ],
        kpis: [
          { etiqueta: 'Rutas activas evaluadas', valor: String(rep.totales.totalRutas) },
          { etiqueta: 'Rutas completadas', valor: String(rep.totales.rutasCompletadas) },
          { etiqueta: 'Promedio cobertura', valor: `${rep.totales.promedioCobertura}%` },
          { etiqueta: 'Recorridos acumulados', valor: String(rep.totales.totalRecorridosRealizados) },
        ],
        tablas: [
          {
            titulo: 'Detalle de Circuitos y Secuencia Unificada',
            columnas: [
              'Ruta turística',
              'Ubicación',
              'Tipo / Dificultad',
              'Secuencia ordenada (Hitos y Paradas)',
              'Avance',
              'Estado',
            ],
            anchosColumnas: { 0: 115, 1: 85, 2: 65, 3: 327, 4: 58, 5: 62 },
            filas: rep.rutas.map((r) => [
              r.nombreRecorrido,
              `${r.municipio}, ${r.estado}`,
              `${r.esFija ? 'Fija' : 'Dinámica'} · ${r.nivelDificultad}`,
              r.secuencia.map((s) => `#${s.orden} ${s.nombre}`).join(' > '),
              `${r.hitosVisitados}/${r.totalHitos} (${r.porcentajeAvance}%)`,
              r.completado ? 'Completada' : 'En progreso',
            ]),
            mensajeVacio: 'No hay rutas turísticas para los filtros seleccionados.',
          },
        ],
      });
    } finally {
      this.exportandoPdf.set(false);
    }
  }
}
