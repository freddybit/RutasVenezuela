import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, HostListener, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService, TablaReportePdf } from '../../core/services/pdf-export.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { VisitanteResumen } from '../visitantes/models/visitante.model';
import { VisitantesService } from '../visitantes/services/visitantes.service';
import {
  RegistroHistorialMensualItem,
  ReporteHistorialVisitanteRespuesta,
} from './models/reporte-cobertura.model';
import { ReportesCoberturaService } from './services/reportes-cobertura.service';

@Component({
  selector: 'app-historial-visitante-reporte-page',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule],
  templateUrl: './historial-visitante-reporte.page.html',
})
export class HistorialVisitanteReportePageComponent implements OnInit {
  private readonly reportesCoberturaService = inject(ReportesCoberturaService);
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
  readonly tipoRegistro = signal<'todos' | 'recorrido' | 'visita' | 'credencial'>('todos');

  readonly pestanaActiva = signal<'mensual' | 'credenciales' | 'resenas' | 'incidencias'>(
    'mensual',
  );
  readonly registroSeleccionado = signal<RegistroHistorialMensualItem | null>(null);

  readonly cargando = signal(false);
  readonly exportandoPdf = signal(false);
  readonly error = signal<string | null>(null);
  readonly reporte = signal<ReporteHistorialVisitanteRespuesta | null>(null);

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
            this.cargarReporte();
          },
          error: () => {
            this.cargarReporte();
          },
        });
      return;
    }

    this.cargarReporte();
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.registroSeleccionado()) {
      this.cerrarDetalle();
    }
  }

  limpiarFiltros(): void {
    this.desde.set('');
    this.hasta.set('');
    this.tipoRegistro.set('todos');
    this.cargarReporte();
  }

  abrirDetalle(registro: RegistroHistorialMensualItem): void {
    this.registroSeleccionado.set(registro);
  }

  cerrarDetalle(): void {
    this.registroSeleccionado.set(null);
  }

  etiquetaEstadoRegistro(reg: RegistroHistorialMensualItem): string {
    if (reg.tipo === 'recorrido') {
      return reg.rutaCompletada ? 'Ruta completada' : 'Ruta en curso';
    }
    if (reg.tipo === 'hito') {
      return 'Visita sellada';
    }
    return reg.estadoPase ? `Pase ${reg.estadoPase}` : 'Credencial';
  }

  cargarReporte(): void {
    if (this.desde() && this.hasta() && this.desde() > this.hasta()) {
      this.error.set('La fecha inicial no puede ser posterior a la fecha final.');
      return;
    }

    this.cargando.set(true);
    this.error.set(null);

    this.reportesCoberturaService
      .obtenerReporteHistorialVisitante({
        idVisitante: this.esAdministrador() ? this.idVisitante() : undefined,
        desde: this.desde() || undefined,
        hasta: this.hasta() || undefined,
        tipoRegistro: this.tipoRegistro(),
      })
      .subscribe({
        next: (data) => {
          this.reporte.set(data);
          this.cargando.set(false);
        },
        error: (err) => {
          this.cargando.set(false);
          this.error.set(
            extraerMensajeErrorHttp(err, 'No se pudo generar el historial del visitante.'),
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
      const tablasMensuales: TablaReportePdf[] =
        rep.meses.length > 0
          ? rep.meses.map((m) => ({
              titulo: `${m.etiquetaMes} (${m.rutasCompletadas} rutas completadas · ${m.hitosVisitados} hitos · Bs. ${m.montoAbonado.toFixed(2)})`,
              columnas: [
                'Fecha',
                'Tipo',
                'Ruta o hito',
                'Completada / Estado',
                'Evaluación',
                'Credencial',
                'Monto (Bs.)',
              ],
              filas: m.registros.map((r) => [
                r.fecha,
                r.tipo === 'recorrido' ? 'Ruta' : r.tipo === 'hito' ? 'Hito' : 'Credencial',
                r.nombreDestino,
                this.etiquetaEstadoRegistro(r),
                r.evaluacionEmitida ? `Sí (${r.codigoResenia ?? 'Emitida'})` : 'No',
                r.codigoCredencial ?? '—',
                r.montoAbonado.toFixed(2),
              ]),
            }))
          : [
              {
                titulo: 'Bitácora mensual',
                columnas: ['Fecha', 'Tipo', 'Ruta o hito', 'Estado', 'Evaluación', 'Credencial', 'Monto (Bs.)'],
                filas: [],
                mensajeVacio: 'Sin actividades registradas en el período seleccionado.',
              },
            ];

      await this.pdfExport.exportarReporte({
        codigoReporte: 'REP-06',
        titulo: 'Historial del Visitante',
        subtitulo: `${rep.visitante.nombreCompleto} · ${rep.visitante.cedulaPasaporte}`,
        nombreArchivo: `REP-06-historial-${rep.visitante.codigoPasaporte || rep.visitante.cedulaPasaporte}.pdf`,
        orientacion: 'landscape',
        generadoEn: rep.generadoEn,
        filtrosResumen: [
          { etiqueta: 'Desde', valor: rep.filtros.desde ?? 'Inicio' },
          { etiqueta: 'Hasta', valor: rep.filtros.hasta ?? 'Actual' },
          { etiqueta: 'Tipo', valor: rep.filtros.tipoRegistro },
        ],
        kpis: [
          { etiqueta: 'Rutas completadas', valor: String(rep.totales.rutasCompletadas) },
          { etiqueta: 'Hitos visitados', valor: String(rep.totales.hitosVisitados) },
          { etiqueta: 'Evaluaciones emitidas', valor: String(rep.totales.evaluacionesEmitidas) },
          {
            etiqueta: 'Monto total abonado',
            valor: `Bs. ${rep.totales.montoTotalAbonado.toFixed(2)}`,
          },
        ],
        seccionesClaveValor: [
          {
            titulo: 'Datos del Visitante',
            pares: [
              { etiqueta: 'Nombre completo', valor: rep.visitante.nombreCompleto },
              { etiqueta: 'Cédula / Pasaporte', valor: rep.visitante.cedulaPasaporte },
              { etiqueta: 'Código de pasaporte', valor: rep.visitante.codigoPasaporte },
              {
                etiqueta: 'Credenciales',
                valor: `${rep.totales.credencialesEmitidas} emitidas (${rep.totales.credencialesCanjeadas} canjeadas)`,
              },
              {
                etiqueta: 'Incidencias reportadas',
                valor: String(rep.totales.incidenciasReportadas),
              },
            ],
          },
        ],
        tablas: [
          ...tablasMensuales,
          {
            titulo: 'Credenciales Digitales del Período',
            columnas: ['Código', 'Fecha', 'Hora', 'Destino', 'Beneficiarios', 'Estado', 'Monto (Bs.)'],
            filas: rep.credenciales.map((c) => [
              c.codigoCredencial,
              c.fechaCredencial,
              c.horaCredencial,
              c.nombreDestino,
              c.cantidadBeneficiarios,
              c.estadoPase,
              c.montoAbonado.toFixed(2),
            ]),
            mensajeVacio: 'No hay credenciales digitales en el período.',
          },
          {
            titulo: 'Reseñas Publicadas en el Período',
            columnas: ['Código', 'Fecha', 'Tipo', 'Destino', 'Calificación', 'Seguridad', 'Estado'],
            filas: rep.resenas.map((r) => [
              r.codigoResenia,
              r.fechaEmision,
              r.tipoDestino,
              r.nombreDestino,
              `${r.calificacion}/5`,
              `${r.indiceSeguridad}/5`,
              r.estadoResenia,
            ]),
            mensajeVacio: 'No hay reseñas emitidas en el período.',
          },
          {
            titulo: 'Incidencias Reportadas en el Período',
            columnas: ['N.º reporte', 'Fecha', 'Tipo', 'Elemento afectado', 'Severidad', 'Estado'],
            filas: rep.incidenciasReportadas.map((i) => [
              `#${String(i.numeroReporte).padStart(4, '0')}`,
              i.fechaDeteccion,
              i.tipoAfectado,
              i.nombreAfectado,
              i.nivelSeveridad,
              i.estadoOperativo,
            ]),
            mensajeVacio: 'No hay incidencias reportadas en el período.',
          },
        ],
      });
    } finally {
      this.exportandoPdf.set(false);
    }
  }
}
