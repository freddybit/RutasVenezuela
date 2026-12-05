import { DatePipe } from '@angular/common';
import { Component, computed, HostListener, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { EstadoResumen, MunicipioResumen } from '../../shared/models/territorio.model';
import { CatalogoTerritorialService } from '../../shared/services/catalogo-territorial.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import {
  ParroquiaCoberturaItem,
  ReporteCoberturaTerritorialRespuesta,
} from './models/reporte-cobertura.model';
import { ReportesCoberturaService } from './services/reportes-cobertura.service';

const ESTADOS_OPERATIVOS_HITO = [
  'disponible',
  'en restauración',
  'clausurado temporalmente',
  'cerrado permanentemente',
] as const;

@Component({
  selector: 'app-cobertura-territorial-reporte-page',
  standalone: true,
  imports: [DatePipe, FormsModule],
  templateUrl: './cobertura-territorial-reporte.page.html',
})
export class CoberturaTerritorialReportePageComponent implements OnInit {
  private readonly reportesCoberturaService = inject(ReportesCoberturaService);
  private readonly catalogoTerritorial = inject(CatalogoTerritorialService);
  private readonly authService = inject(AuthService);
  private readonly pdfExport = inject(PdfExportService);

  readonly estadosOperativos = ESTADOS_OPERATIVOS_HITO;
  readonly rolActual = this.authService.rolActual;
  readonly esEntePublico = computed(() => this.rolActual() === 'ente_publico');

  readonly estados = signal<EstadoResumen[]>([]);
  readonly municipios = signal<MunicipioResumen[]>([]);

  readonly idEstado = signal<number | null>(null);
  readonly idMunicipio = signal<number | null>(null);
  readonly estadoOperativo = signal('');
  readonly soloSinHitos = signal(false);
  readonly soloMiCompetencia = signal(true);

  readonly pestanaActiva = signal<'parroquias' | 'resumen'>('parroquias');
  readonly parroquiaSeleccionada = signal<ParroquiaCoberturaItem | null>(null);

  readonly cargando = signal(false);
  readonly exportandoPdf = signal(false);
  readonly error = signal<string | null>(null);
  readonly reporte = signal<ReporteCoberturaTerritorialRespuesta | null>(null);

  readonly municipiosFiltrados = computed(() => {
    const est = this.idEstado();
    const todos = this.municipios();
    return est ? todos.filter((m) => m.idEstado === est) : todos;
  });

  readonly resumenMunicipioDetalle = computed(() => {
    const p = this.parroquiaSeleccionada();
    const rep = this.reporte();
    if (!p || !rep) return null;
    return rep.resumenMunicipios.find((m) => m.idMunicipio === p.idMunicipio) ?? null;
  });

  readonly resumenEstadoDetalle = computed(() => {
    const p = this.parroquiaSeleccionada();
    const rep = this.reporte();
    if (!p || !rep) return null;
    return rep.resumenEstados.find((e) => e.idEstado === p.idEstado) ?? null;
  });

  ngOnInit(): void {
    this.catalogoTerritorial.listarEstados().subscribe({
      next: (res) => this.estados.set(res.data),
    });
    this.catalogoTerritorial.listarTodosMunicipios().subscribe({
      next: (res) => this.municipios.set(res.data),
    });
    this.cargarReporte();
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.parroquiaSeleccionada()) {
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
    this.estadoOperativo.set('');
    this.soloSinHitos.set(false);
    this.soloMiCompetencia.set(true);
    this.cargarReporte();
  }

  abrirDetalle(parroquia: ParroquiaCoberturaItem): void {
    this.parroquiaSeleccionada.set(parroquia);
  }

  cerrarDetalle(): void {
    this.parroquiaSeleccionada.set(null);
  }

  cargarReporte(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.reportesCoberturaService
      .obtenerReporteCoberturaTerritorial({
        idEstado: this.idEstado(),
        idMunicipio: this.idMunicipio(),
        estadoOperativo: this.estadoOperativo() || undefined,
        soloSinHitos: this.soloSinHitos(),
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
              'No se pudo generar el reporte de cobertura territorial.',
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
      const estadoNombre =
        rep.filtros.idEstado !== null
          ? (this.estados().find((e) => e.id === rep.filtros.idEstado)?.nombre ??
            String(rep.filtros.idEstado))
          : 'Todos';
      const municipioNombre =
        rep.filtros.idMunicipio !== null
          ? (this.municipios().find((m) => m.id === rep.filtros.idMunicipio)?.nombre ??
            String(rep.filtros.idMunicipio))
          : 'Todos';

      await this.pdfExport.exportarReporte({
        codigoReporte: 'REP-04',
        titulo: 'Cobertura Territorial del Catálogo Patrimonial',
        subtitulo:
          rep.filtros.competencia === 'mia'
            ? 'Restringido a los municipios de competencia del ente público'
            : 'Cobertura jerárquica Estado -> Municipio -> Parroquia',
        nombreArchivo: 'REP-04-cobertura-territorial.pdf',
        orientacion: 'landscape',
        generadoEn: rep.generadoEn,
        filtrosResumen: [
          { etiqueta: 'Estado', valor: estadoNombre },
          { etiqueta: 'Municipio', valor: municipioNombre },
          { etiqueta: 'Estado operativo', valor: rep.filtros.estadoOperativo ?? 'Todos' },
          {
            etiqueta: 'Filtro sin hitos',
            valor: rep.filtros.soloSinHitos ? 'Solo parroquias sin hitos' : 'Todas las parroquias',
          },
        ],
        kpis: [
          { etiqueta: 'Parroquias totales', valor: String(rep.totales.totalParroquias) },
          { etiqueta: 'Parroquias sin hitos', valor: String(rep.totales.parroquiasSinHitos) },
          {
            etiqueta: 'Cobertura parroquial',
            valor: `${rep.totales.porcentajeCoberturaParroquial}%`,
          },
          { etiqueta: 'Total hitos', valor: String(rep.totales.totalHitos) },
        ],
        tablas: [
          {
            titulo: 'Resumen por Estado',
            columnas: [
              'Estado',
              'Municipios',
              'Parroquias',
              'Sin hitos',
              '% Cobertura',
              'Disponibles',
              'Total hitos',
            ],
            filas: rep.resumenEstados.map((e) => [
              e.estado,
              e.totalMunicipios,
              e.totalParroquias,
              e.parroquiasSinHitos,
              `${e.porcentajeCobertura}%`,
              e.disponibles,
              e.totalHitos,
            ]),
            mensajeVacio: 'Sin estados para los filtros seleccionados.',
          },
          {
            titulo: 'Resumen por Municipio',
            columnas: [
              'Estado',
              'Municipio',
              'Parroquias',
              'Sin hitos',
              '% Cobertura',
              'Total hitos',
            ],
            filas: rep.resumenMunicipios.map((m) => [
              m.estado,
              m.municipio,
              m.totalParroquias,
              m.parroquiasSinHitos,
              `${m.porcentajeCobertura}%`,
              m.totalHitos,
            ]),
            mensajeVacio: 'Sin municipios para los filtros seleccionados.',
          },
          {
            titulo: 'Detalle por Parroquia (parroquias sin hitos primero)',
            columnas: [
              'Estado',
              'Municipio',
              'Parroquia',
              'Disponibles',
              'En restauración',
              'Clausurados',
              'Cerrados',
              'Total hitos',
            ],
            filas: rep.parroquias.map((p) => [
              p.estado,
              p.municipio,
              p.parroquia,
              p.disponibles,
              p.enRestauracion,
              p.clausurados,
              p.cerrados,
              p.totalHitos,
            ]),
            mensajeVacio: 'No hay parroquias para los filtros seleccionados.',
          },
        ],
      });
    } finally {
      this.exportandoPdf.set(false);
    }
  }
}
