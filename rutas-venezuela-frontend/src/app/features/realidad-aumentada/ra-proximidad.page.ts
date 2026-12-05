import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { leerDecimalRA, PuntoCercano } from './models/realidad-aumentada.model';
import { RealidadAumentadaService } from './services/realidad-aumentada.service';

@Component({
  selector: 'app-ra-proximidad',
  imports: [FormsModule, RouterLink],
  templateUrl: './ra-proximidad.page.html',
})
export class RaProximidadPageComponent {
  private readonly servicio = inject(RealidadAumentadaService);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  readonly puntos = signal<PuntoCercano[] | null>(null);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly metros = new Intl.NumberFormat('es-VE', { maximumFractionDigits: 2 });

  latitud = '';
  longitud = '';
  elevacion = '';

  limpiarResultado(): void {
    this.puntos.set(null);
    this.error.set('');
  }

  consultar(): void {
    if (this.cargando()) return;
    this.limpiarResultado();
    const latitud = leerDecimalRA(this.latitud, 6);
    const longitud = leerDecimalRA(this.longitud, 6);
    const elevacion = leerDecimalRA(this.elevacion, 2);

    if (!Number.isFinite(latitud) || Math.abs(latitud) > 90) {
      this.error.set('Escribe una latitud entre −90 y 90 con hasta seis decimales.');
      return;
    }
    if (!Number.isFinite(longitud) || Math.abs(longitud) > 180) {
      this.error.set('Escribe una longitud entre −180 y 180 con hasta seis decimales.');
      return;
    }
    if (!Number.isFinite(elevacion) || Math.abs(elevacion) > 99999.99) {
      this.error.set('Escribe una elevación entre −99999,99 y 99999,99 m con hasta dos decimales.');
      return;
    }

    this.cargando.set(true);
    this.servicio
      .consultarProximidad({ latitud, longitud, elevacion })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.cargando.set(false)),
      )
      .subscribe({
        next: (puntos) => this.puntos.set(puntos),
        error: (error: unknown) => this.error.set(extraerMensajeErrorHttp(error)),
      });
  }

  enlaceRecurso(referencia: string): string | null {
    try {
      const url = new URL(referencia);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }
}
