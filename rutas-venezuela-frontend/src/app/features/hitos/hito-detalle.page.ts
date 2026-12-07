import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { formatearDiaSemana } from '../../shared/models/territorio.model';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { obtenerImagenPatrimonio } from '../../shared/utils/patrimonio-imagen.util';
import { HitoEstadoBadgeComponent } from './components/hito-estado-badge.component';
import { HitoEstadoModalComponent } from './components/hito-estado-modal.component';
import {
  capitalizarCategoria,
  formatearCoordenada,
  formatearElevacion,
  HitoDetalle,
  RespuestaCambioEstadoHito,
} from './models/hito.model';
import { HitosService } from './services/hitos.service';

@Component({
  selector: 'app-hito-detalle-page',
  standalone: true,
  imports: [RouterLink, HitoEstadoBadgeComponent, HitoEstadoModalComponent],
  templateUrl: './hito-detalle.page.html',
})
export class HitoDetallePageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly hitosService = inject(HitosService);
  private readonly authService = inject(AuthService);

  readonly capitalizarCategoria = capitalizarCategoria;
  readonly formatearCoordenada = formatearCoordenada;
  readonly formatearElevacion = formatearElevacion;
  readonly formatearDia = formatearDiaSemana;

  readonly rolActual = this.authService.rolActual;
  readonly esAdministrador = computed(() => this.rolActual() === 'administrador');
  readonly esEntePublico = computed(() => this.rolActual() === 'ente_publico');

  readonly hito = signal<HitoDetalle | null>(null);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly toastExito = signal<string | null>(null);
  readonly abriendoModalEstado = signal(false);

  readonly puedeCambiarEstado = computed(() => {
    const actual = this.hito();
    if (!actual) return false;
    return this.esAdministrador() || (this.esEntePublico() && actual.enMiCompetencia);
  });

  readonly horariosRegulares = computed(
    () => this.hito()?.horarios.filter((h) => !h.diaEspecial) ?? [],
  );

  readonly horariosEspeciales = computed(
    () => this.hito()?.horarios.filter((h) => h.diaEspecial) ?? [],
  );

  readonly imagenHero = computed(() => {
    const actual = this.hito();
    return obtenerImagenPatrimonio({
      categorias: actual?.categorias,
      nombre: actual?.nombre,
      tipo: 'hito',
    });
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('id'));
      if (Number.isNaN(id) || id <= 0) {
        this.error.set('Identificador de hito inválido.');
        this.cargando.set(false);
        return;
      }
      this.cargarDetalle(id);
    });
  }

  cargarDetalle(id: number): void {
    this.cargando.set(true);
    this.error.set(null);

    this.hitosService.obtener(id).subscribe({
      next: (detalle) => {
        this.hito.set(detalle);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(extraerMensajeErrorHttp(err));
        this.cargando.set(false);
      },
    });
  }

  alGuardarEstado(res: RespuestaCambioEstadoHito): void {
    this.abriendoModalEstado.set(false);
    this.hito.set(res.hito);
    const sufijo =
      res.actividadesCanceladas > 0
        ? ` Se cancelaron ${res.actividadesCanceladas} actividades activas (RR-12).`
        : '';
    this.toastExito.set(`Estado operativo actualizado.${sufijo}`);
  }
}
