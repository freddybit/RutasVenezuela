import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { EMPTY, expand, reduce, Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService, TablaReportePdf } from '../../core/services/pdf-export.service';
import { MunicipioResumen } from '../../shared/models/territorio.model';
import { CatalogoTerritorialService } from '../../shared/services/catalogo-territorial.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { FiltrosMonitoreo, ReporteMonitoreo } from './models/monitoreo-infraestructura.model';
import { MonitoreoInfraestructuraService } from './services/monitoreo-infraestructura.service';

const FILTROS_INICIALES: FiltrosMonitoreo = {
  inicio: null,
  fin: null,
  estado: null,
  severidad: null,
  idMunicipio: null,
};

@Component({
  selector: 'app-monitoreo-infraestructura-reporte-page',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './monitoreo-infraestructura-reporte.page.html',
})
export class MonitoreoInfraestructuraReportePageComponent implements OnInit {
  private readonly servicio = inject(MonitoreoInfraestructuraService);
  private readonly catalogo = inject(CatalogoTerritorialService);
  private readonly auth = inject(AuthService);
  private readonly pdf = inject(PdfExportService);
  private readonly destroyRef = inject(DestroyRef);
  private consulta?: Subscription;
  readonly titulo = 'Monitoreo de Vías e Infraestructura Crítica';
  readonly severidades = { critica: 'Crítica', media: 'Media', baja: 'Baja' };
  readonly tipos = { via: 'Vía', hito: 'Hito' };
  readonly estados = { activo: 'Activo', preliminar: 'Preliminar' };
  filtros = { ...FILTROS_INICIALES };
  readonly municipios = signal<MunicipioResumen[]>([]);
  readonly reporte = signal<ReporteMonitoreo | null>(null);
  readonly error = signal('');
  readonly errorMunicipios = signal('');
  readonly errorPdf = signal('');
  readonly cargando = signal(false);
  readonly exportando = signal(false);
  readonly tarjetas = computed(() => {
    const k = this.reporte()?.kpis;
    return k
      ? [
          { etiqueta: 'Reportes abiertos', valor: String(k.totalReportes) },
          { etiqueta: 'Severidad crítica', valor: String(k.critica) },
          { etiqueta: 'Severidad media', valor: String(k.media) },
          { etiqueta: 'Severidad baja', valor: String(k.baja) },
        ]
      : [];
  });

  ngOnInit(): void {
    this.catalogo
      .listarTodosMunicipios()
      .pipe(
        expand(({ meta }) =>
          meta.page < meta.totalPages
            ? this.catalogo.listarTodosMunicipios({ page: meta.page + 1 })
            : EMPTY,
        ),
        reduce((todos, pagina) => todos.concat(pagina.data), [] as MunicipioResumen[]),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (municipios) => this.municipios.set(municipios),
        error: (err) =>
          this.errorMunicipios.set(
            extraerMensajeErrorHttp(err, 'No se pudo cargar la lista de municipios.'),
          ),
      });
    this.cargar();
  }

  cargar(): void {
    this.consulta?.unsubscribe();
    this.error.set('');
    this.errorPdf.set('');
    this.reporte.set(null);
    const { inicio, fin } = this.filtros;
    if (inicio && fin && inicio > fin) {
      this.cargando.set(false);
      this.error.set('La fecha de inicio debe ser anterior o igual a la fecha final.');
      return;
    }
    this.cargando.set(true);
    this.consulta = this.servicio
      .consultar(this.filtros)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (reporte) => {
          this.reporte.set(reporte);
          this.cargando.set(false);
        },
        error: (err) => {
          this.error.set(extraerMensajeErrorHttp(err, 'No se pudo cargar el monitoreo de vías.'));
          this.cargando.set(false);
        },
      });
  }

  limpiar(): void {
    this.filtros = { ...FILTROS_INICIALES };
    this.cargar();
  }

  fecha(valor: string | null): string {
    return valor ? valor.split('-').reverse().join('/') : '—';
  }

  periodo(filtros: FiltrosMonitoreo): string {
    if (filtros.inicio && filtros.fin)
      return `${this.fecha(filtros.inicio)} – ${this.fecha(filtros.fin)}`;
    if (filtros.inicio) return `Desde ${this.fecha(filtros.inicio)}`;
    if (filtros.fin) return `Hasta ${this.fecha(filtros.fin)}`;
    return 'Todas las fechas';
  }

  generador(rep: ReporteMonitoreo): string {
    const sesion = this.auth.sesion();
    const { rol, idActor } = rep.generador;
    return sesion?.id === idActor && sesion.rol === rol
      ? sesion.nombre
      : `${rol === 'administrador' ? 'Administrador' : 'Ente público'} #${idActor}`;
  }

  async exportarPdf(): Promise<void> {
    const rep = this.reporte();
    if (!rep || this.exportando()) return;
    const f = rep.filtros;
    const municipio = this.municipios().find((m) => m.id === f.idMunicipio);
    const tablas: TablaReportePdf[] = rep.grupos.map((grupo) => ({
      titulo: `Incidencias · Severidad ${this.severidades[grupo.severidad].toLowerCase()}`,
      columnas: [
        'N.º',
        'Elemento afectado',
        'Tipo',
        'Estado',
        'Detección',
        'Resolución estimada',
        'Días activo',
        'Prórroga',
      ],
      filas: grupo.elementos.flatMap((e) =>
        e.reportes.map((r) => [
          r.numeroReporte,
          e.elemento,
          this.tipos[e.tipo],
          this.estados[r.estado],
          this.fecha(r.fechaDeteccion),
          this.fecha(r.fechaEstimadaResolucion),
          r.diasActivo,
          this.fecha(r.fechaProrroga),
        ]),
      ),
    }));
    if (!tablas.length) tablas.push({ titulo: 'Incidencias abiertas', columnas: [], filas: [] });
    tablas.push({
      titulo: 'Recurrencia por elemento',
      columnas: ['Elemento afectado', 'Tipo', 'Crítica', 'Media', 'Baja', 'Total'],
      filas: rep.recurrencia.map((e) => [
        e.elemento,
        this.tipos[e.tipo],
        e.critica,
        e.media,
        e.baja,
        e.total,
      ]),
    });
    this.exportando.set(true);
    this.errorPdf.set('');
    try {
      await this.pdf.exportarReporte({
        codigoReporte: rep.codigoReporte,
        generadoEn: rep.generadoEn,
        titulo: this.titulo,
        orientacion: 'landscape',
        nombreArchivo: 'REP-07-monitoreo-infraestructura.pdf',
        subtitulo: `Generado por ${this.generador(rep)}`,
        filtrosResumen: [
          { etiqueta: 'Período de detección', valor: this.periodo(f) },
          { etiqueta: 'Estado', valor: f.estado ? this.estados[f.estado] : 'Preliminar y activo' },
          { etiqueta: 'Severidad', valor: f.severidad ? this.severidades[f.severidad] : 'Todas' },
          {
            etiqueta: 'Municipio de los hitos',
            valor: municipio
              ? `${municipio.nombre} (${municipio.nombreEstado})`
              : String(f.idMunicipio ?? 'Todos'),
          },
        ],
        kpis: this.tarjetas(),
        tablas,
      });
    } catch {
      this.errorPdf.set('No se pudo exportar el PDF. Inténtalo de nuevo.');
    } finally {
      this.exportando.set(false);
    }
  }
}
