import {
  Component,
  DestroyRef,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { extraerMensajeErrorHttp } from '../../../shared/utils/error-http.util';
import { Administrador } from '../models/administrador.model';
import { AdministradoresService } from '../services/administradores.service';

@Component({
  selector: 'app-administrador-baja',
  imports: [FormsModule],
  templateUrl: './administrador-baja.component.html',
})
export class AdministradorBajaComponent {
  private readonly api = inject(AdministradoresService);
  readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  readonly eliminada = output<void>();
  readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  readonly destino = signal<Administrador | null>(null);
  readonly eliminando = signal(false);
  readonly errorBaja = signal('');
  documentoConfirmacion = '';

  abrir(cuenta: Administrador): void {
    this.destino.set(cuenta);
    this.documentoConfirmacion = '';
    this.errorBaja.set('');
    this.dialogo().nativeElement.showModal();
  }

  cerrarBaja(): void {
    if (!this.eliminando()) this.dialogo().nativeElement.close();
  }

  confirmarBaja(): void {
    const cuenta = this.destino();
    if (
      !cuenta ||
      this.eliminando() ||
      this.auth.sesion()?.id === cuenta.id ||
      this.documentoConfirmacion !== cuenta.cedulaPasaporte
    )
      return;
    this.eliminando.set(true);
    this.errorBaja.set('');
    this.api
      .eliminar(cuenta.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.eliminando.set(false);
          this.cerrarBaja();
          this.eliminada.emit();
        },
        error: (err) => {
          this.eliminando.set(false);
          this.errorBaja.set(extraerMensajeErrorHttp(err));
        },
      });
  }
}
