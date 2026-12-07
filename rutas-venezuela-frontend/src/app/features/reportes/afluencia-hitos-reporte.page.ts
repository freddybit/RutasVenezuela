import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { CatalogosRutasRespuesta } from '../rutas/models/ruta.model';
import { RutasService } from '../rutas/services/rutas.service';
import { ReporteAfluenciaHitosRespuesta } from './models/reporte.model';
import { ReportesService } from './services/reportes.service';

const ESTADOS_OPERATIVOS_HITO = [
  'disponible',
  'en restauración',
  'clausurado temporalmente',
  'cerrado permanentemente',
] as const;

@Component({
  selector: 'app-afluencia-hitos-reporte-page',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './afluencia-hitos-reporte.page.html',
})
export class AfluenciaHitosReportePageComponent implements OnInit {
  private readonly reportesService = inject(ReportesService);
  private readonly rutasService = inject(RutasService);
  private readonly authService = inject(AuthService);
  private readonly pdfExport = inject(PdfExportService);

  readonly estadosOperativos = ESTADOS_OPERATIVOS_HITO;
  readonly rolActual = this.authService.rolActual;
  readonly esEntePublico = computed(() => this.rolActual() === 'ente_publico');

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
  readonly soloMismaCoordenada = signal(false);
  readonly soloMiCompetencia = signal(true);

  readonly cargando = signal(false);
  readonly exportandoPdf = signal(false);
  readonly error = signal<string | null>(null);
  readonly reporte = signal<ReporteAfluenciaHitosRespuesta | null>(null);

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
    this.soloMismaCoordenada.set(false);
    this.soloMiCompetencia.set(true);
    this.cargarReporte();
  }

  cargarReporte(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.reportesService
      .obtenerReporteAfluenciaHitos({
        idEstado: this.idEstado(),
        idMunicipio: this.idMunicipio(),
        categoria: this.categoria() || undefined,
        estadoOperativo: this.estadoOperativo() || undefined,
        soloMismaCoordenada: this.soloMismaCoordenada(),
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
            extraerMensajeErrorHttp(err, 'No se pudo generar el catálogo geográfico 3D.'),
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
        codigoReporte: 'REP-03',
        titulo: 'Catálogo Geográfico 3D y Afluencia de Hitos Patrimoniales',
        subtitulo:
          rep.filtros.competencia === 'mia'
            ? 'Restringido a los municipios de competencia del ente público'
            : 'Cobertura territorial completa',
        nombreArchivo: `REP-03-catalogo-3d-afluencia.pdf`,
        orientacion: 'landscape',
        generadoEn: rep.generadoEn,
        filtrosResumen: [
          { etiqueta: 'Categoría', valor: rep.filtros.categoria ?? 'Todas' },
          { etiqueta: 'Estado operativo', valor: rep.filtros.estadoOperativo ?? 'Todos' },
          {
            etiqueta: 'Co-ubicación 3D',
            valor: rep.filtros.soloMismaCoordenada ? 'Solo compartidas' : 'Todas',
          },
        ],
        kpis: [
          { etiqueta: 'Total hitos', valor: String(rep.totales.totalHitos) },
          { etiqueta: 'Disponibles', valor: String(rep.totales.disponibles) },
          { etiqueta: 'Con co-ubicación 3D', valor: String(rep.totales.hitosConCoubicacion) },
          { etiqueta: 'Sellos presenciales válidos', valor: String(rep.totales.totalSellosPresenciales) },
        ],
        tablas: [
          {
            titulo: 'Georreferenciación 3D y Afluencia por Hito',
            columnas: [
              'Hito',
              'Ubicación',
              'Estado operativo',
              'Coordenadas 3D (Lat, Lon, Elev, Alt)',
              'Misma coordenada horizontal',
              'Sellos válidos',
            ],
            anchosColumnas: { 0: 120, 1: 115, 2: 85, 3: 170, 4: 152, 5: 70 },
            filas: rep.hitos.map((h) => [
              h.nombreHito,
              `${h.parroquia}, ${h.municipio} (${h.estado})`,
              h.estadoOperativo,
              `${h.latitud.toFixed(4)}, ${h.longitud.toFixed(4)} · ${h.elevacionSobreNivelMar.toFixed(0)}m · alt ${h.alturaDentroEstructura.toFixed(1)}m`,
              h.hitosMismaCoordenadaHorizontal.length > 0
                ? h.hitosMismaCoordenadaHorizontal
                    .map((p) => `${p.nombreHito} (${p.alturaDentroEstructura.toFixed(1)}m)`)
                    .join('; ')
                : 'Único',
              h.totalSellosPresenciales,
            ]),
            mensajeVacio: 'No hay hitos patrimoniales para los filtros aplicados.',
          },
        ],
      });
    } finally {
      this.exportandoPdf.set(false);
    }
  }
}
