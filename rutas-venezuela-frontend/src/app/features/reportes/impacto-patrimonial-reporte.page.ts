import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { EMPTY, expand, forkJoin, Observable, reduce, Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { RespuestaPaginada } from '../../shared/models/paginacion.model';
import { EstadoResumen, MunicipioResumen } from '../../shared/models/territorio.model';
import { CatalogoTerritorialService } from '../../shared/services/catalogo-territorial.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { HitosService } from '../hitos/services/hitos.service';
import { HitoResumen } from '../hitos/models/hito.model';
import {
  ConteoVisitas,
  FiltrosImpacto,
  FRANJAS_VISITA,
  ImpactoPatrimonial,
} from './models/impacto-patrimonial.model';
import { ImpactoPatrimonialService } from './services/impacto-patrimonial.service';

const INICIALES: FiltrosImpacto = {
  inicio: null,
  fin: null,
  idEstado: null,
  idMunicipio: null,
  idHito: null,
  franja: null,
};

function todasLasPaginas<T>(leer: (pagina: number) => Observable<RespuestaPaginada<T>>) {
  return leer(1).pipe(
    expand(({ meta }) => (meta.page < meta.totalPages ? leer(meta.page + 1) : EMPTY)),
    reduce((todos, pagina) => todos.concat(pagina.data), [] as T[]),
  );
}

@Component({
  selector: 'app-impacto-patrimonial-reporte-page',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './impacto-patrimonial-reporte.page.html',
})
export class ImpactoPatrimonialReportePageComponent implements OnInit {
  private readonly servicio = inject(ImpactoPatrimonialService);
  private readonly territorio = inject(CatalogoTerritorialService);
  private readonly hitosService = inject(HitosService);
  private readonly auth = inject(AuthService);
  private readonly pdf = inject(PdfExportService);
  private readonly destroyRef = inject(DestroyRef);
  private consulta?: Subscription;
  readonly titulo = 'Afluencia Turística e Impacto Patrimonial';
  readonly franjas = FRANJAS_VISITA;
  readonly catalogos = signal<{
    estados: EstadoResumen[];
    municipios: MunicipioResumen[];
    hitos: HitoResumen[];
  }>({ estados: [], municipios: [], hitos: [] });
  readonly reporte = signal<ImpactoPatrimonial | null>(null);
  readonly error = signal('');
  readonly errorCatalogo = signal('');
  readonly errorPdf = signal('');
  readonly cargando = signal(false);
  readonly exportando = signal(false);
  filtros = { ...INICIALES };

  readonly tarjetas = computed(() => {
    const k = this.reporte()?.kpis;
    return k
      ? [
          { etiqueta: 'Visitas registradas', valor: String(k.visitas) },
          { etiqueta: 'Municipios con visitas', valor: String(k.municipios) },
          { etiqueta: 'Hitos con visitas', valor: String(k.hitos) },
          { etiqueta: 'Franja horaria pico', valor: k.franjasPico.join(', ') || 'Sin visitas' },
        ]
      : [];
  });

  ngOnInit(): void {
    forkJoin({
      estados: todasLasPaginas((page) => this.territorio.listarEstados({ page })),
      municipios: todasLasPaginas((page) => this.territorio.listarTodosMunicipios({ page })),
      hitos: todasLasPaginas((page) => this.hitosService.listar({ page, limit: 100 })),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (datos) => this.catalogos.set(datos),
        error: (err) =>
          this.errorCatalogo.set(
            extraerMensajeErrorHttp(err, 'No se pudieron cargar los filtros territoriales.'),
          ),
      });
    this.cargar();
  }

  cargar(): void {
    this.consulta?.unsubscribe();
    this.reporte.set(null);
    this.error.set('');
    this.errorPdf.set('');
    const { inicio, fin } = this.filtros;
    if (inicio && fin && inicio > fin) {
      this.error.set('La fecha inicial debe ser anterior o igual a la fecha final.');
      this.cargando.set(false);
      return;
    }
    this.cargando.set(true);
    this.consulta = this.servicio
      .consultar(this.filtros)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rep) => {
          this.reporte.set(rep);
          this.cargando.set(false);
        },
        error: (err) => {
          this.error.set(
            extraerMensajeErrorHttp(err, 'No se pudo cargar el reporte de afluencia.'),
          );
          this.cargando.set(false);
        },
      });
  }

  limpiar(): void {
    this.filtros = { ...INICIALES };
    this.cargar();
  }

  esMaximo(valor: number, fila: ConteoVisitas): boolean {
    return valor > 0 && valor === Math.max(...fila.porFranja);
  }

  periodo(f: FiltrosImpacto): string {
    const desde = f.inicio?.split('-').reverse().join('/');
    const hasta = f.fin?.split('-').reverse().join('/');
    if (desde && hasta) return `${desde} – ${hasta}`;
    if (desde) return `Desde ${desde}`;
    if (hasta) return `Hasta ${hasta}`;
    return 'Todas las fechas';
  }

  generador(rep: ImpactoPatrimonial): string {
    const sesion = this.auth.sesion();
    return sesion?.id === rep.generador.idActor && sesion.rol === rep.generador.rol
      ? sesion.nombre
      : `Ente público #${rep.generador.idActor}`;
  }

  async exportarPdf(): Promise<void> {
    const rep = this.reporte();
    if (!rep || this.exportando()) return;
    const filtros = rep.filtros;
    const catalogos = this.catalogos();
    const valores = (fila: ConteoVisitas) => [
      ...fila.porFranja.map((n) => (this.esMaximo(n, fila) ? `${n}*` : n)),
      fila.total,
    ];
    const columnas = ['Hito', 'Parroquia', ...rep.franjas, 'Total'];
    const tablas = rep.municipios.map((m) => ({
      titulo: `${m.municipio} · ${m.estado}`,
      columnas,
      filas: [
        ...m.hitos.map((h) => [h.hito, h.parroquia, ...valores(h)]),
        ['Subtotal por municipio', '', ...valores(m.subtotal)],
      ],
    }));
    tablas.push({
      titulo: 'Total general',
      columnas,
      filas: [['Total general', '', ...valores(rep.totalGeneral)]],
    });
    const nombre = (id: number | null, opciones: { id: number; nombre: string }[]) =>
      opciones.find((o) => o.id === id)?.nombre ?? String(id ?? 'Todos');
    const tarjetas = this.tarjetas().map((t) => ({ ...t }));
    const pico = rep.kpis.franjasPico;
    const detalleEmpate = pico.length > 1 ? ` Franjas pico: ${pico.join(', ')}.` : '';
    if (pico.length > 1) tarjetas[3].valor = `${pico.length} franjas empatadas`;
    this.exportando.set(true);
    this.errorPdf.set('');
    try {
      await this.pdf.exportarReporte({
        codigoReporte: rep.codigoReporte,
        titulo: this.titulo,
        generadoEn: rep.generadoEn,
        nombreArchivo: 'REP-08-impacto-patrimonial.pdf',
        orientacion: 'landscape',
        subtitulo: `Generado por ${this.generador(rep)} · * Franja con más visitas de la fila. Horario de 06:00 a antes de 22:00.${detalleEmpate}`,
        filtrosResumen: [
          { etiqueta: 'Período', valor: this.periodo(filtros) },
          { etiqueta: 'Estado', valor: nombre(filtros.idEstado, catalogos.estados) },
          { etiqueta: 'Municipio', valor: nombre(filtros.idMunicipio, catalogos.municipios) },
          { etiqueta: 'Hito', valor: nombre(filtros.idHito, catalogos.hitos) },
          { etiqueta: 'Franja', valor: filtros.franja ?? 'Todas' },
        ],
        kpis: tarjetas,
        tablas,
      });
    } catch {
      this.errorPdf.set('No se pudo exportar el PDF. Inténtalo de nuevo.');
    } finally {
      this.exportando.set(false);
    }
  }
}
