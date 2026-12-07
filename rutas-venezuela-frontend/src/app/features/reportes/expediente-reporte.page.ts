import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { VisitanteResumen } from '../visitantes/models/visitante.model';
import { VisitantesService } from '../visitantes/services/visitantes.service';
import { ReporteExpedienteRespuesta } from './models/reporte.model';
import { ReportesService } from './services/reportes.service';

@Component({
  selector: 'app-expediente-reporte-page',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './expediente-reporte.page.html',
})
export class ExpedienteReportePageComponent implements OnInit {
  private readonly reportesService = inject(ReportesService);
  private readonly visitantesService = inject(VisitantesService);
  private readonly authService = inject(AuthService);
  private readonly pdfExport = inject(PdfExportService);
  private readonly route = inject(ActivatedRoute);

  readonly rolActual = this.authService.rolActual;
  readonly esAdministrador = computed(() => this.rolActual() === 'administrador');

  readonly visitantes = signal<VisitanteResumen[]>([]);
  readonly idVisitante = signal<number | null>(null);
  readonly desde = signal('');
  readonly hasta = signal('');
  readonly soloValidos = signal(true);

  readonly cargando = signal(false);
  readonly exportandoPdf = signal(false);
  readonly error = signal<string | null>(null);
  readonly reporte = signal<ReporteExpedienteRespuesta | null>(null);

  ngOnInit(): void {
    const queryVis = Number(this.route.snapshot.queryParamMap.get('visitante'));

    if (this.esAdministrador()) {
      this.visitantesService
        .listarVisitantes({ limit: 100, sortBy: 'apellidos', order: 'ASC' })
        .subscribe({
          next: (res) => {
            this.visitantes.set(res.data);
            const inicial =
              Number.isInteger(queryVis) && queryVis > 0
                ? queryVis
                : (res.data[0]?.id ?? null);
            this.idVisitante.set(inicial);
            if (inicial !== null) {
              this.cargarReporte();
            }
          },
          error: () => {
            this.cargarReporte();
          },
        });
      return;
    }

    this.cargarReporte();
  }

  cargarReporte(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.reportesService
      .obtenerReporteExpediente({
        idVisitante: this.esAdministrador() ? this.idVisitante() : undefined,
        desde: this.desde() || undefined,
        hasta: this.hasta() || undefined,
        soloValidos: this.soloValidos(),
      })
      .subscribe({
        next: (data) => {
          this.reporte.set(data);
          this.cargando.set(false);
        },
        error: (err) => {
          this.cargando.set(false);
          this.error.set(
            extraerMensajeErrorHttp(err, 'No se pudo generar el expediente del visitante.'),
          );
        },
      });
  }

  alCambiarDesde(fecha: string): void {
    this.desde.set(fecha);
    if (this.hasta() && fecha && this.hasta() < fecha) {
      this.hasta.set(fecha);
    }
    this.cargarReporte();
  }

  alCambiarHasta(fecha: string): void {
    this.hasta.set(fecha);
    if (this.desde() && fecha && fecha < this.desde()) {
      this.desde.set(fecha);
    }
    this.cargarReporte();
  }

  limpiarFiltros(): void {
    this.desde.set('');
    this.hasta.set('');
    this.soloValidos.set(true);
    this.cargarReporte();
  }

  async exportarPdf(): Promise<void> {
    const rep = this.reporte();
    if (!rep || this.exportandoPdf()) {
      return;
    }
    this.exportandoPdf.set(true);
    try {
      await this.pdfExport.exportarReporte({
        codigoReporte: 'REP-01',
        titulo: 'Expediente del Visitante, Accesibilidad y Pasaporte',
        subtitulo: `${rep.expediente.nombres} ${rep.expediente.apellidos} · ${rep.expediente.cedulaPasaporte}`,
        nombreArchivo: `REP-01-${rep.pasaporte.codigoPasaporte || rep.expediente.cedulaPasaporte}.pdf`,
        generadoEn: rep.generadoEn,
        filtrosResumen: [
          { etiqueta: 'Desde', valor: rep.filtros.desde ?? 'Inicio' },
          { etiqueta: 'Hasta', valor: rep.filtros.hasta ?? 'Actual' },
          {
            etiqueta: 'Sellos',
            valor: rep.filtros.soloValidos ? 'Solo válidos' : 'Incluye invalidados',
          },
        ],
        kpis: [
          { etiqueta: 'Rango actual', valor: rep.pasaporte.rangoActual },
          { etiqueta: 'Sellos válidos', valor: String(rep.pasaporte.totalSellosValidos) },
          { etiqueta: 'Medallas obtenidas', valor: String(rep.pasaporte.totalMedallasObtenidas) },
          { etiqueta: 'Rutas completadas', valor: String(rep.pasaporte.totalRutasCompletadas) },
        ],
        seccionesClaveValor: [
          {
            titulo: 'Ficha del Visitante y Emergencias',
            pares: [
              { etiqueta: 'Documento', valor: rep.expediente.cedulaPasaporte },
              {
                etiqueta: 'Nombre completo',
                valor: `${rep.expediente.nombres} ${rep.expediente.apellidos}`,
              },
              { etiqueta: 'País / Idioma', valor: `${rep.expediente.paisOrigen} · ${rep.expediente.idiomaNativo}` },
              { etiqueta: 'Grupo sanguíneo', valor: rep.expediente.grupoSanguineo },
              { etiqueta: 'Teléfono de emergencia', valor: rep.expediente.telefonoEmergencia },
              {
                etiqueta: 'Accesibilidad',
                valor: rep.expediente.especificacionesAccesibilidad ?? 'Sin requerimientos especiales',
              },
              {
                etiqueta: 'Pasaporte turístico',
                valor: `${rep.pasaporte.codigoPasaporte} (${rep.pasaporte.estadoPasaporte})`,
              },
            ],
          },
        ],
        tablas: [
          {
            titulo: 'Medallas Obtenidas',
            columnas: ['Título', 'Tipo de regla', 'Criterio', 'Fecha obtención'],
            filas: rep.medallasObtenidas.map((m) => [
              m.titulo,
              m.tipoRegla,
              m.categoriaRequerida ?? m.nombreRecorrido ?? '—',
              this.formatearFecha(m.fechaObtencion),
            ]),
            mensajeVacio: 'El visitante aún no ha desbloqueado medallas.',
          },
          {
            titulo: 'Bitácora Cronológica de Sellos 3D',
            columnas: ['Fecha', 'Hora', 'Hito', 'Ubicación', 'Coordenadas 3D (Lat, Lon, Elev, Alt)', 'Estado'],
            filas: rep.sellos3D.map((s) => [
              this.formatearFecha(s.fechaPaso),
              s.horaPaso,
              s.hito,
              `${s.parroquia}, ${s.municipio} (${s.estado})`,
              `${s.latitud.toFixed(4)}, ${s.longitud.toFixed(4)} · ${s.elevacionSobreNivelMar.toFixed(0)}m · alt ${s.alturaDentroEstructura.toFixed(1)}m`,
              s.validado ? 'Válido' : 'Invalidado',
            ]),
            mensajeVacio: 'No hay sellos presenciales en el rango seleccionado.',
          },
        ],
      });
    } finally {
      this.exportandoPdf.set(false);
    }
  }

  private formatearFecha(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
      return iso.slice(0, 10);
    }
    return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
  }
}
