import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService, TablaReportePdf } from '../../core/services/pdf-export.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import {
  FiltrosLiquidacion,
  ReporteLiquidacion,
  ServicioCanjeado,
  ServicioLiquidado,
  TotalesLiquidacion,
} from './models/liquidacion-credenciales.model';
import { LiquidacionCredencialesService } from './services/liquidacion-credenciales.service';

const MESES = new Intl.DateTimeFormat('es-VE', { month: 'long', year: 'numeric', timeZone: 'UTC' });

@Component({
  selector: 'app-liquidacion-credenciales-reporte-page',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './liquidacion-credenciales-reporte.page.html',
})
export class LiquidacionCredencialesReportePageComponent implements OnInit {
  private readonly servicio = inject(LiquidacionCredencialesService);
  private readonly auth = inject(AuthService);
  private readonly pdf = inject(PdfExportService);
  private readonly destroyRef = inject(DestroyRef);
  private consulta?: Subscription;
  readonly titulo = 'Liquidación de Credenciales y Promociones';
  readonly reporte = signal<ReporteLiquidacion | null>(null);
  readonly servicios = signal<ServicioCanjeado[]>([]);
  readonly cargando = signal(false);
  readonly catalogoListo = signal(false);
  readonly exportando = signal(false);
  readonly error = signal('');
  readonly errorPdf = signal('');
  inicio = '';
  fin = '';
  seleccionado: ServicioCanjeado | null = null;
  readonly tarjetas = computed(() => {
    const k = this.reporte()?.kpis;
    return k
      ? [
          { etiqueta: 'Credenciales canjeadas', valor: String(k.credenciales) },
          { etiqueta: 'Beneficiarios', valor: String(k.beneficiarios) },
          { etiqueta: 'Hitos y experiencias', valor: String(k.servicios) },
          { etiqueta: 'Monto total abonado', valor: this.bolivares(k.montoBs) },
        ]
      : [];
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.consulta?.unsubscribe();
    this.reporte.set(null);
    this.error.set('');
    this.errorPdf.set('');
    if (this.inicio && this.fin && this.inicio > this.fin) {
      this.error.set('La fecha inicial debe ser anterior o igual a la fecha final.');
      this.cargando.set(false);
      return;
    }
    const filtros: FiltrosLiquidacion = {
      inicio: this.inicio || null,
      fin: this.fin || null,
      idHito: this.seleccionado?.tipo === 'hito' ? this.seleccionado.id : null,
      idExperiencia: this.seleccionado?.tipo === 'experiencia' ? this.seleccionado.id : null,
    };
    this.cargando.set(true);
    this.consulta = this.servicio
      .consultar(filtros)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rep) => {
          if (Object.values(rep.filtros).every((v) => v === null)) {
            const opciones = new Map<string, ServicioCanjeado>();
            for (const mes of rep.meses) {
              for (const { tipo, id, nombre } of mes.servicios) {
                opciones.set(`${tipo}:${id}`, { tipo, id, nombre });
              }
            }
            this.catalogoListo.set(true);
            this.servicios.set(
              [...opciones.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
            );
          }
          this.reporte.set(rep);
          this.cargando.set(false);
        },
        error: (err) => {
          this.error.set(
            extraerMensajeErrorHttp(
              err,
              'No se pudo cargar la liquidación. Vuelve a aplicar los filtros.',
            ),
          );
          this.cargando.set(false);
        },
      });
  }

  limpiar(): void {
    this.inicio = '';
    this.fin = '';
    this.seleccionado = null;
    this.cargar();
  }

  bolivares(monto: string): string {
    const [entero, centavos = '00'] = monto.split('.');
    return 'Bs. ' + entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + centavos.padEnd(2, '0');
  }

  fecha(fechaIso: string): string {
    return fechaIso.split('-').reverse().join('/');
  }
  mes(valor: string): string {
    return MESES.format(new Date(valor + '-01T12:00:00Z'));
  }
  periodo(f: FiltrosLiquidacion): string {
    if (f.inicio && f.fin) return `${this.fecha(f.inicio)} – ${this.fecha(f.fin)}`;
    if (f.inicio) return `Desde ${this.fecha(f.inicio)}`;
    if (f.fin) return `Hasta ${this.fecha(f.fin)}`;
    return 'Todas las fechas';
  }

  generador(rep: ReporteLiquidacion): string {
    const s = this.auth.sesion();
    return s?.id === rep.generador.idActor && s.rol === rep.generador.rol
      ? s.nombre
      : `${rep.generador.rol === 'guia' ? 'Guía' : 'Comercio'} #${rep.generador.idActor}`;
  }

  etiqueta(s: ServicioCanjeado): string {
    return `${s.tipo === 'hito' ? 'Hito' : 'Experiencia'} · ${s.nombre}`;
  }

  promocion(s: ServicioLiquidado): string {
    const x = s.experiencia;
    return x
      ? `Activación ${this.fecha(x.fechaActivacion)} · Precio total ${this.bolivares(x.precioTotalBs)} · Descuento ${x.porcentajeDescuento} %`
      : '';
  }

  servicioAplicado(f: FiltrosLiquidacion): string {
    if (f.idHito === null && f.idExperiencia === null) return 'Todos';
    const tipo = f.idHito !== null ? 'hito' : 'experiencia';
    const id = f.idHito ?? f.idExperiencia;
    const actual = this.servicios().find((s) => s.tipo === tipo && s.id === id);
    return actual ? this.etiqueta(actual) : `${tipo} #${id}`;
  }

  async exportarPdf(): Promise<void> {
    const rep = this.reporte();
    if (!rep || this.exportando()) return;
    const resumen = (t: TotalesLiquidacion) => [
      t.credenciales,
      t.beneficiarios,
      this.bolivares(t.montoBs),
    ];
    const columnasResumen = ['Credenciales canjeadas', 'Beneficiarios', 'Monto abonado'];
    const tablas: TablaReportePdf[] = [];
    for (const m of rep.meses) {
      const filas: (string | number)[][] = [];
      for (const s of m.servicios) {
        if (s.experiencia) {
          filas.push(['Experiencia', '', s.experiencia.titulo + ' · ' + this.promocion(s), '', '']);
        }
        for (const c of s.credenciales) {
          filas.push([
            c.codigo,
            this.fecha(c.fechaProgramada) + ' · ' + c.horaProgramada,
            s.nombre,
            c.beneficiarios,
            this.bolivares(c.montoBs),
          ]);
        }
      }
      tablas.push({
        titulo: this.mes(m.mes),
        columnas: [
          'Código de credencial',
          'Fecha y hora programada',
          'Hito o servicio',
          'Beneficiarios',
          'Monto abonado',
        ],
        filas,
      });
      tablas.push({
        titulo: `Subtotal de ${this.mes(m.mes)}`,
        columnas: columnasResumen,
        filas: [resumen(m.subtotal)],
      });
    }
    tablas.push({
      titulo: 'Total del período',
      columnas: columnasResumen,
      filas: [resumen(rep.totalPeriodo)],
    });
    this.exportando.set(true);
    this.errorPdf.set('');
    try {
      await this.pdf.exportarReporte({
        codigoReporte: rep.codigoReporte,
        titulo: this.titulo,
        generadoEn: rep.generadoEn,
        nombreArchivo: 'REP-09-liquidacion-credenciales.pdf',
        orientacion: 'landscape',
        subtitulo: `Generado por ${this.generador(rep)}`,
        filtrosResumen: [
          { etiqueta: 'Período programado', valor: this.periodo(rep.filtros) },
          { etiqueta: 'Hito o servicio', valor: this.servicioAplicado(rep.filtros) },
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
