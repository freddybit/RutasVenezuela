import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { PREFERENCIAS_TRANSPORTE, RutaDetalle } from './models/ruta.model';
import { RutasService } from './services/rutas.service';

@Component({
  selector: 'app-ruta-detalle-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './ruta-detalle.page.html',
})
export class RutaDetallePageComponent implements OnInit {
  private readonly rutasService = inject(RutasService);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  readonly modosTransporte = PREFERENCIAS_TRANSPORTE;
  readonly esVisitante = computed(() => this.authService.rolActual() === 'visitante');

  readonly idRuta = signal(Number(this.route.snapshot.paramMap.get('id')));
  readonly ruta = signal<RutaDetalle | null>(null);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

  // Simulador interactivo de ETA ([REQ-30])
  readonly horaSalida = signal('09:00');
  readonly modoTransporte = signal('a pie');

  ngOnInit(): void {
    this.cargarDetalle();
  }

  cargarDetalle(conSimulacion = false): void {
    const id = this.idRuta();
    if (!Number.isInteger(id) || id < 1) {
      this.error.set('Identificador de ruta inválido.');
      return;
    }

    this.cargando.set(true);
    this.error.set(null);

    const opciones = conSimulacion
      ? { horaSalida: this.horaSalida(), modoTransporte: this.modoTransporte() }
      : {};

    this.rutasService.obtenerDetalle(id, opciones).subscribe({
      next: (det) => {
        this.ruta.set(det);
        if (!conSimulacion) {
          this.horaSalida.set(det.eta.horaSalida);
          this.modoTransporte.set(det.eta.modoTransporte);
        }
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.error.set(extraerMensajeErrorHttp(err, 'No se pudo cargar el detalle de la ruta.'));
      },
    });
  }

  recalcularEta(): void {
    this.cargarDetalle(true);
  }

  alternarFavorita(): void {
    const actual = this.ruta();
    if (!actual || !this.esVisitante()) {
      return;
    }

    const peticion$ = actual.esFavorita
      ? this.rutasService.quitarFavorita(actual.id)
      : this.rutasService.agregarFavorita(actual.id);

    peticion$.subscribe({
      next: (res) => {
        this.ruta.set({ ...actual, esFavorita: res.esFavorita });
      },
      error: (err) => {
        this.error.set(extraerMensajeErrorHttp(err, 'No se pudo actualizar favorita.'));
      },
    });
  }
}
