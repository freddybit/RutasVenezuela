import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';
import { AuthService } from '../../core/services/auth.service';
import {
  CambioOrdenEvento,
  CambioPaginacionEvento,
  ColumnaTabla,
  DataTableComponent,
} from '../../shared/components/data-table/data-table.component';
import { OrdenDireccion } from '../../shared/models/paginacion.model';
import {
  EstadoResumen,
  MunicipioResumen,
  ParroquiaResumen,
} from '../../shared/models/territorio.model';
import { CatalogoTerritorialService } from '../../shared/services/catalogo-territorial.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { HitoEstadoBadgeComponent } from '../hitos/components/hito-estado-badge.component';
import {
  ESTADOS_OPERATIVOS_HITO,
  EstadoOperativoHito,
  formatearEstadoOperativo,
  HitoResumen,
} from '../hitos/models/hito.model';
import { HitosService } from '../hitos/services/hitos.service';

@Component({
  selector: 'app-hito-cronograma-enlace-cell',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="space-y-0.5">
      <a
        [routerLink]="['/hitos', hito().id, 'cronogramas']"
        class="font-medium text-primary hover:underline"
      >
        {{ hito().nombre }}
      </a>
      @if (!hito().admiteActividades) {
        <p class="text-[11px] text-warning">No admite actividades nuevas</p>
      }
    </div>
  `,
})
export class HitoCronogramaEnlaceCellComponent {
  readonly hito = input.required<HitoResumen>();
}

@Component({
  selector: 'app-hito-ver-cronogramas-cell',
  standalone: true,
  template: `
    <button
      type="button"
      class="inline-flex items-center gap-1 min-h-11 md:min-h-8 px-2.5 rounded-md border border-border-strong bg-surface text-xs font-medium text-text hover:bg-bg"
      (click)="abrir.emit(hito())"
    >
      <span>Ver cronogramas</span>
      <span class="material-symbols-outlined text-[16px]" aria-hidden="true">chevron_right</span>
    </button>
  `,
})
export class HitoVerCronogramasCellComponent {
  readonly hito = input.required<HitoResumen>();
  readonly abrir = output<HitoResumen>();
}

@Component({
  selector: 'app-cronogramas-localizador-page',
  standalone: true,
  imports: [FormsModule, DataTableComponent],
  templateUrl: './cronogramas-localizador.page.html',
})
export class CronogramasLocalizadorPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly hitosService = inject(HitosService);
  private readonly catalogoService = inject(CatalogoTerritorialService);
  private readonly router = inject(Router);

  readonly rolActual = this.authService.rolActual;
  readonly esAdministrador = computed(() => this.rolActual() === 'administrador');
  readonly esEntePublico = computed(() => this.rolActual() === 'ente_publico');

  readonly estadosHito = ESTADOS_OPERATIVOS_HITO;
  readonly formatearEstado = formatearEstadoOperativo;

  readonly hitos = signal<HitoResumen[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limit = signal(20);
  readonly sortBy = signal('nombre');
  readonly order = signal<OrdenDireccion>('ASC');
  readonly busqueda = signal('');
  readonly filtroEstadoId = signal<number | null>(null);
  readonly filtroMunicipioId = signal<number | null>(null);
  readonly filtroParroquiaId = signal<number | null>(null);
  readonly filtroEstadoOperativo = signal<EstadoOperativoHito | ''>('');
  readonly soloMiCompetencia = signal(true);
  readonly cargando = signal(false);
  readonly errorTabla = signal<string | null>(null);

  readonly estadosCatalogo = signal<EstadoResumen[]>([]);
  readonly municipiosFiltro = signal<MunicipioResumen[]>([]);
  readonly parroquiasFiltro = signal<ParroquiaResumen[]>([]);

  readonly migasSeccion = computed(() => {
    if (this.esAdministrador()) {
      return ['Cultura', 'Cronogramas de actividades'];
    }
    if (this.esEntePublico()) {
      return ['Patrimonio', 'Cronogramas de actividades'];
    }
    return ['Agenda cultural'];
  });

  readonly tituloPagina = computed(() =>
    this.esAdministrador() || this.esEntePublico()
      ? 'Cronogramas de actividades'
      : 'Agenda cultural por hito',
  );

  readonly subtituloPagina = computed(() =>
    this.esAdministrador() || this.esEntePublico()
      ? 'Selecciona un hito patrimonial para programar, consultar o mantener sus cronogramas y actividades.'
      : 'Elige un hito patrimonial para consultar su calendario cultural, horarios y costos de entrada.',
  );

  readonly tieneFiltrosActivos = computed(
    () =>
      this.filtroEstadoId() !== null ||
      this.filtroMunicipioId() !== null ||
      this.filtroParroquiaId() !== null ||
      this.filtroEstadoOperativo() !== '' ||
      (this.esEntePublico() && !this.soloMiCompetencia()),
  );

  readonly columnas: readonly ColumnaTabla<HitoResumen>[] = [
    {
      id: 'nombre',
      header: 'Hito',
      enableSorting: true,
      cell: ({ row }) =>
        flexRenderComponent(HitoCronogramaEnlaceCellComponent, {
          inputs: { hito: row.original },
        }),
    },
    {
      id: 'parroquia',
      accessorFn: (row) => row.parroquia.nombre,
      header: 'Parroquia',
      enableSorting: true,
    },
    {
      id: 'municipio',
      accessorFn: (row) => row.municipio.nombre,
      header: 'Municipio',
      enableSorting: true,
    },
    {
      id: 'estado',
      accessorFn: (row) => row.estado.nombre,
      header: 'Estado',
      enableSorting: true,
    },
    {
      id: 'estadoOperativo',
      header: 'Estado operativo',
      enableSorting: true,
      cell: ({ row }) =>
        flexRenderComponent(HitoEstadoBadgeComponent, {
          inputs: { estado: row.original.estadoOperativo },
        }),
    },
    {
      id: 'libreAcceso',
      accessorFn: (row) => (row.libreAcceso ? 'Libre acceso' : 'Con horario'),
      header: 'Acceso',
      enableSorting: false,
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) =>
        flexRenderComponent(HitoVerCronogramasCellComponent, {
          inputs: { hito: row.original },
          outputs: {
            abrir: (hito) => void this.router.navigate(['/hitos', hito.id, 'cronogramas']),
          },
        }),
    },
  ];

  ngOnInit(): void {
    this.catalogoService.listarEstados().subscribe({
      next: (res) => this.estadosCatalogo.set(res.data),
      error: () => undefined,
    });
    this.cargarHitos();
  }

  cargarHitos(): void {
    this.cargando.set(true);
    this.errorTabla.set(null);

    this.hitosService
      .listar({
        page: this.page(),
        limit: this.limit(),
        sortBy: this.sortBy(),
        order: this.order(),
        q: this.busqueda(),
        idEstado: this.filtroEstadoId(),
        idMunicipio: this.filtroMunicipioId(),
        idParroquia: this.filtroParroquiaId(),
        estadoOperativo: this.filtroEstadoOperativo(),
        competencia: this.esEntePublico() && this.soloMiCompetencia() ? 'mia' : undefined,
      })
      .subscribe({
        next: (res) => {
          this.hitos.set(res.data);
          this.total.set(res.meta.total);
          this.cargando.set(false);
        },
        error: (err) => {
          this.errorTabla.set(extraerMensajeErrorHttp(err));
          this.cargando.set(false);
        },
      });
  }

  alCambiarPaginacion(evento: CambioPaginacionEvento): void {
    this.page.set(evento.page);
    this.limit.set(evento.limit);
    this.cargarHitos();
  }

  alCambiarOrden(evento: CambioOrdenEvento): void {
    this.sortBy.set(evento.sortBy || 'nombre');
    this.order.set(evento.order);
    this.page.set(1);
    this.cargarHitos();
  }

  alBuscar(texto: string): void {
    this.busqueda.set(texto);
    this.page.set(1);
    this.cargarHitos();
  }

  alCambiarEstadoTerritorial(valor: string): void {
    const id = valor ? Number(valor) : null;
    this.filtroEstadoId.set(id);
    this.filtroMunicipioId.set(null);
    this.filtroParroquiaId.set(null);
    this.municipiosFiltro.set([]);
    this.parroquiasFiltro.set([]);

    if (id) {
      this.catalogoService.listarMunicipiosPorEstado(id).subscribe({
        next: (res) => this.municipiosFiltro.set(res.data),
        error: () => undefined,
      });
    }
    this.page.set(1);
    this.cargarHitos();
  }

  alCambiarMunicipio(valor: string): void {
    const id = valor ? Number(valor) : null;
    this.filtroMunicipioId.set(id);
    this.filtroParroquiaId.set(null);
    this.parroquiasFiltro.set([]);

    if (id) {
      this.catalogoService.listarParroquiasPorMunicipio(id).subscribe({
        next: (res) => this.parroquiasFiltro.set(res.data),
        error: () => undefined,
      });
    }
    this.page.set(1);
    this.cargarHitos();
  }

  alCambiarParroquia(valor: string): void {
    this.filtroParroquiaId.set(valor ? Number(valor) : null);
    this.page.set(1);
    this.cargarHitos();
  }

  alCambiarEstadoOperativo(valor: string): void {
    this.filtroEstadoOperativo.set(valor as EstadoOperativoHito | '');
    this.page.set(1);
    this.cargarHitos();
  }

  alCambiarSoloMiCompetencia(marcada: boolean): void {
    this.soloMiCompetencia.set(marcada);
    this.page.set(1);
    this.cargarHitos();
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.filtroEstadoId.set(null);
    this.filtroMunicipioId.set(null);
    this.filtroParroquiaId.set(null);
    this.filtroEstadoOperativo.set('');
    this.soloMiCompetencia.set(true);
    this.municipiosFiltro.set([]);
    this.parroquiasFiltro.set([]);
    this.page.set(1);
    this.cargarHitos();
  }
}
