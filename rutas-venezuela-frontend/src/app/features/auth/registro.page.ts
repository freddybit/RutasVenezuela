import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import {
  GRUPOS_SANGUINEOS,
  GrupoSanguineo,
} from '../visitantes/models/visitante.model';
import { VisitantesService } from '../visitantes/services/visitantes.service';

@Component({
  selector: 'app-registro-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './registro.page.html',
})
export class RegistroPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly visitantesService = inject(VisitantesService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly gruposSanguineos = GRUPOS_SANGUINEOS;
  readonly mostrarContrasena = signal(false);
  readonly cargando = signal(false);
  readonly mensajeError = signal<string | null>(null);

  readonly formulario = this.fb.nonNullable.group({
    cedulaPasaporte: ['', [Validators.required, Validators.maxLength(20)]],
    nombres: ['', [Validators.required, Validators.maxLength(100)]],
    apellidos: ['', [Validators.required, Validators.maxLength(100)]],
    paisOrigen: ['Venezuela', [Validators.required, Validators.maxLength(60)]],
    idiomaNativo: ['Español', [Validators.required, Validators.maxLength(40)]],
    telefonoEmergencia: ['', [Validators.required, Validators.maxLength(20)]],
    grupoSanguineo: ['O+' as GrupoSanguineo, [Validators.required]],
    especificacionesAccesibilidad: ['', [Validators.maxLength(1000)]],
    contrasena: ['', [Validators.required, Validators.minLength(4), Validators.maxLength(50)]],
    confirmarContrasena: ['', [Validators.required]],
  });

  alternarContrasena(): void {
    this.mostrarContrasena.update((v) => !v);
  }

  campoInvalido(campo: keyof typeof this.formulario.controls): boolean {
    const ctrl = this.formulario.controls[campo];
    return ctrl.invalid && (ctrl.dirty || ctrl.touched);
  }

  clavesNoCoinciden(): boolean {
    const confirm = this.formulario.controls.confirmarContrasena;
    return (
      (confirm.dirty || confirm.touched) &&
      this.formulario.controls.contrasena.value !== confirm.value
    );
  }

  enviar(): void {
    this.mensajeError.set(null);
    this.formulario.markAllAsTouched();

    if (this.formulario.invalid) {
      return;
    }

    const raw = this.formulario.getRawValue();
    if (raw.contrasena !== raw.confirmarContrasena) {
      this.mensajeError.set('Las contraseñas no coinciden.');
      return;
    }

    this.cargando.set(true);
    this.visitantesService
      .registrarPublico({
        cedulaPasaporte: raw.cedulaPasaporte.trim(),
        nombres: raw.nombres.trim(),
        apellidos: raw.apellidos.trim(),
        paisOrigen: raw.paisOrigen.trim(),
        idiomaNativo: raw.idiomaNativo.trim(),
        telefonoEmergencia: raw.telefonoEmergencia.trim(),
        grupoSanguineo: raw.grupoSanguineo,
        especificacionesAccesibilidad: raw.especificacionesAccesibilidad.trim() || undefined,
        contrasena: raw.contrasena,
      })
      .subscribe({
        next: (resp) => {
          this.cargando.set(false);
          this.authService.establecerSesion(resp.sesion);
          void this.router.navigate(['/pasaporte'], { queryParams: { bienvenida: '1' } });
        },
        error: (err) => {
          this.cargando.set(false);
          this.mensajeError.set(
            extraerMensajeErrorHttp(err, 'No se pudo completar tu registro. Verifica los datos.'),
          );
        },
      });
  }
}
