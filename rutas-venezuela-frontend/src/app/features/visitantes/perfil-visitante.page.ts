import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { VisitanteDetalle } from './models/visitante.model';
import { VisitantesService } from './services/visitantes.service';

@Component({
  selector: 'app-perfil-visitante-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './perfil-visitante.page.html',
})
export class PerfilVisitantePageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly visitantesService = inject(VisitantesService);
  private readonly destroyRef = inject(DestroyRef);

  private temporizadorToast: ReturnType<typeof setTimeout> | null = null;

  readonly perfil = signal<VisitanteDetalle | null>(null);
  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly errorCarga = signal<string | null>(null);
  readonly errorFormulario = signal<string | null>(null);
  readonly toastExito = signal<string | null>(null);

  readonly formulario = this.fb.nonNullable.group({
    paisOrigen: ['', [Validators.required, Validators.maxLength(60)]],
    idiomaNativo: ['', [Validators.required, Validators.maxLength(40)]],
    telefonoEmergencia: ['', [Validators.required, Validators.maxLength(20)]],
    especificacionesAccesibilidad: ['', [Validators.maxLength(1000)]],
    nuevaContrasena: ['', [Validators.minLength(4), Validators.maxLength(50)]],
    confirmarContrasena: [''],
  });

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorToast !== null) {
        clearTimeout(this.temporizadorToast);
      }
    });
    this.cargarPerfil();
  }

  cargarPerfil(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    this.visitantesService.obtenerMiPerfil().subscribe({
      next: (detalle) => {
        this.perfil.set(detalle);
        this.formulario.patchValue({
          paisOrigen: detalle.paisOrigen,
          idiomaNativo: detalle.idiomaNativo,
          telefonoEmergencia: detalle.telefonoEmergencia,
          especificacionesAccesibilidad: detalle.especificacionesAccesibilidad ?? '',
          nuevaContrasena: '',
          confirmarContrasena: '',
        });
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.errorCarga.set(extraerMensajeErrorHttp(err, 'No se pudo cargar tu perfil.'));
      },
    });
  }

  guardar(): void {
    this.errorFormulario.set(null);
    this.formulario.markAllAsTouched();

    const pais = this.formulario.controls.paisOrigen.value.trim();
    const idioma = this.formulario.controls.idiomaNativo.value.trim();
    const telefono = this.formulario.controls.telefonoEmergencia.value.trim();
    const accesibilidad = this.formulario.controls.especificacionesAccesibilidad.value.trim();
    const nuevaPass = this.formulario.controls.nuevaContrasena.value;
    const confirmarPass = this.formulario.controls.confirmarContrasena.value;

    if (!pais || !idioma || !telefono) {
      this.errorFormulario.set(
        'País de origen, idioma nativo y teléfono de emergencia son obligatorios.',
      );
      return;
    }

    if (nuevaPass.length > 0) {
      if (nuevaPass.length < 4 || nuevaPass.length > 50) {
        this.errorFormulario.set('La nueva contraseña debe tener entre 4 y 50 caracteres.');
        return;
      }
      if (nuevaPass !== confirmarPass) {
        this.errorFormulario.set('La confirmación de contraseña no coincide.');
        return;
      }
    }

    this.guardando.set(true);
    this.visitantesService
      .actualizarMiPerfil({
        paisOrigen: pais,
        idiomaNativo: idioma,
        telefonoEmergencia: telefono,
        especificacionesAccesibilidad: accesibilidad || null,
        nuevaContrasena: nuevaPass.length > 0 ? nuevaPass : undefined,
      })
      .subscribe({
        next: (actualizado) => {
          this.perfil.set(actualizado);
          this.formulario.patchValue({ nuevaContrasena: '', confirmarContrasena: '' });
          this.guardando.set(false);
          this.mostrarToast('Perfil y preferencias de accesibilidad actualizados.');
        },
        error: (err) => {
          this.guardando.set(false);
          this.errorFormulario.set(
            extraerMensajeErrorHttp(err, 'No se pudieron guardar los cambios del perfil.'),
          );
        },
      });
  }

  private mostrarToast(mensaje: string): void {
    this.toastExito.set(mensaje);
    if (this.temporizadorToast !== null) {
      clearTimeout(this.temporizadorToast);
    }
    this.temporizadorToast = setTimeout(() => this.toastExito.set(null), 4000);
  }
}
