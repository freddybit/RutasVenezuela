import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  ETIQUETAS_ROL,
  LoginRequest,
  ROLES_USUARIO,
  RolUsuario,
} from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';

interface ConfiguracionIdentificador {
  etiqueta: string;
  placeholder: string;
  ayuda: string;
}

interface AccesoDemo {
  rol: RolUsuario;
  etiquetaRol: string;
  actor: string;
  identificador: string;
  codigoLicencia?: string;
  contrasena: string;
}

const CONFIG_IDENTIFICADOR: Record<RolUsuario, ConfiguracionIdentificador> = {
  visitante: {
    etiqueta: 'Cédula o pasaporte',
    placeholder: 'V-18456723',
    ayuda: 'Número de cédula o pasaporte registrado en tu ficha.',
  },
  guia: {
    etiqueta: 'RTN',
    placeholder: 'RTN-10037',
    ayuda: 'Número de Registro Turístico Nacional (RTN).',
  },
  comercio: {
    etiqueta: 'RIF',
    placeholder: 'J-40101371-1',
    ayuda: 'Registro de Información Fiscal (RIF) jurídico del comercio.',
  },
  ente_publico: {
    etiqueta: 'RIF',
    placeholder: 'G-20004111-3',
    ayuda: 'Registro de Información Fiscal (RIF) institucional del ente.',
  },
  administrador: {
    etiqueta: 'Cédula o pasaporte',
    placeholder: 'V-10111222',
    ayuda: 'Cédula o pasaporte de la cuenta administrativa.',
  },
};

const ACCESOS_DEMO: readonly AccesoDemo[] = [
  {
    rol: 'administrador',
    etiquetaRol: 'Administrador',
    actor: 'Freddy Fernández',
    identificador: 'V-10111222',
    contrasena: 'admin01.rutas',
  },
  {
    rol: 'ente_publico',
    etiquetaRol: 'Ente público',
    actor: 'Ministerio del Poder Popular para el Turismo',
    identificador: 'G-20004111-3',
    contrasena: 'ente01.institucional',
  },
  {
    rol: 'visitante',
    etiquetaRol: 'Visitante',
    actor: 'Carlos Andrés Pérez Rojas',
    identificador: 'V-18456723',
    contrasena: 'carlos.pérez2026',
  },
  {
    rol: 'guia',
    etiquetaRol: 'Guía turístico',
    actor: 'Guía nacional (INATUR)',
    identificador: 'RTN-10037',
    codigoLicencia: 'LIC-GT-2017-001',
    contrasena: 'guia01.caracas',
  },
  {
    rol: 'comercio',
    etiquetaRol: 'Comercio aliado',
    actor: 'Restaurant El Techo de la Plaza C.A.',
    identificador: 'J-40101371-1',
    contrasena: 'comercio01.caracas',
  },
];

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.page.html',
})
export class LoginPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly roles = ROLES_USUARIO;
  readonly etiquetasRol = ETIQUETAS_ROL;
  readonly accesosDemo = ACCESOS_DEMO;

  readonly rolSeleccionado = signal<RolUsuario>('visitante');
  readonly mostrarContrasena = signal(false);
  readonly cargando = signal(false);
  readonly mensajeError = signal<string | null>(null);

  readonly sesionExpirada = signal(
    this.route.snapshot.queryParamMap.get('motivo') === 'sesion-expirada',
  );

  readonly configuracionIdentificador = computed(
    () => CONFIG_IDENTIFICADOR[this.rolSeleccionado()],
  );
  readonly esGuia = computed(() => this.rolSeleccionado() === 'guia');

  readonly inputIdentificador = viewChild<ElementRef<HTMLInputElement>>('inputIdentificador');
  readonly inputLicencia = viewChild<ElementRef<HTMLInputElement>>('inputLicencia');
  readonly inputContrasena = viewChild<ElementRef<HTMLInputElement>>('inputContrasena');
  readonly botonEnviar = viewChild<ElementRef<HTMLButtonElement>>('botonEnviar');

  readonly formulario = this.fb.nonNullable.group({
    identificador: ['', [Validators.required, Validators.maxLength(50)]],
    codigoLicencia: ['', [Validators.maxLength(20)]],
    contrasena: ['', [Validators.required, Validators.maxLength(50)]],
  });

  constructor() {
    this.actualizarValidadorLicencia(this.rolSeleccionado());
  }

  seleccionarRol(rol: RolUsuario): void {
    if (this.rolSeleccionado() === rol) {
      return;
    }
    this.rolSeleccionado.set(rol);
    this.mensajeError.set(null);
    this.formulario.controls.identificador.markAsUntouched();
    this.formulario.controls.codigoLicencia.markAsUntouched();
    this.formulario.controls.contrasena.markAsUntouched();
    if (rol !== 'guia') {
      this.formulario.controls.codigoLicencia.setValue('');
    }
    this.actualizarValidadorLicencia(rol);
  }

  alternarVisibilidadContrasena(): void {
    this.mostrarContrasena.update((visible) => !visible);
  }

  aplicarAccesoDemo(acceso: AccesoDemo): void {
    this.rolSeleccionado.set(acceso.rol);
    this.actualizarValidadorLicencia(acceso.rol);
    this.mensajeError.set(null);

    this.formulario.patchValue({
      identificador: acceso.identificador,
      codigoLicencia: acceso.codigoLicencia ?? '',
      contrasena: acceso.contrasena,
    });
    this.formulario.markAsPristine();
    this.formulario.markAsUntouched();

    this.botonEnviar()?.nativeElement.focus();
  }

  campoInvalido(nombre: 'identificador' | 'codigoLicencia' | 'contrasena'): boolean {
    const control = this.formulario.controls[nombre];
    if (control.invalid && control.touched) {
      return true;
    }
    // También marcar vacío si el usuario escribió solo espacios.
    if (control.touched && typeof control.value === 'string' && control.value.trim().length === 0) {
      if (nombre === 'codigoLicencia' && !this.esGuia()) {
        return false;
      }
      return true;
    }
    return false;
  }

  obtenerErrorCampo(nombre: 'identificador' | 'codigoLicencia' | 'contrasena'): string | null {
    if (!this.campoInvalido(nombre)) {
      return null;
    }

    const control = this.formulario.controls[nombre];
    if (control.hasError('maxlength')) {
      return 'Supera la longitud máxima permitida.';
    }

    if (nombre === 'identificador') {
      return `Ingresa tu ${this.configuracionIdentificador().etiqueta.toLowerCase()}.`;
    }
    if (nombre === 'codigoLicencia') {
      return 'Ingresa tu código de licencia de guía.';
    }
    return 'Ingresa tu contraseña.';
  }

  enviar(): void {
    if (this.cargando()) {
      return;
    }

    this.mensajeError.set(null);
    this.formulario.markAllAsTouched();

    const { identificador, codigoLicencia, contrasena } = this.formulario.getRawValue();
    const identificadorLimpio = identificador.trim();
    const licenciaLimpia = codigoLicencia.trim();

    if (
      this.formulario.invalid ||
      identificadorLimpio.length === 0 ||
      (this.esGuia() && licenciaLimpia.length === 0)
    ) {
      this.enfocarPrimerError(identificadorLimpio, licenciaLimpia);
      return;
    }

    const payload: LoginRequest = {
      rol: this.rolSeleccionado(),
      identificador: identificadorLimpio,
      contrasena,
      ...(this.esGuia() ? { codigoLicencia: licenciaLimpia } : {}),
    };

    this.cargando.set(true);
    this.authService.login(payload).subscribe({
      next: () => {
        this.cargando.set(false);
        void this.router.navigate(['/']);
      },
      error: (err: unknown) => {
        this.cargando.set(false);
        this.mensajeError.set(this.interpretarErrorHttp(err));
      },
    });
  }

  private actualizarValidadorLicencia(rol: RolUsuario): void {
    const control = this.formulario.controls.codigoLicencia;
    if (rol === 'guia') {
      control.setValidators([Validators.required, Validators.maxLength(20)]);
    } else {
      control.setValidators([Validators.maxLength(20)]);
    }
    control.updateValueAndValidity();
  }

  private enfocarPrimerError(identificadorLimpio: string, licenciaLimpia: string): void {
    if (this.formulario.controls.identificador.invalid || identificadorLimpio.length === 0) {
      this.inputIdentificador()?.nativeElement.focus();
      return;
    }
    if (
      this.esGuia() &&
      (this.formulario.controls.codigoLicencia.invalid || licenciaLimpia.length === 0)
    ) {
      this.inputLicencia()?.nativeElement.focus();
      return;
    }
    if (this.formulario.controls.contrasena.invalid) {
      this.inputContrasena()?.nativeElement.focus();
    }
  }

  private interpretarErrorHttp(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0 || err.status >= 500) {
        return 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
      }
      const cuerpo = err.error as { message?: string | string[] } | null | undefined;
      if (cuerpo?.message) {
        return Array.isArray(cuerpo.message) ? cuerpo.message.join(' ') : cuerpo.message;
      }
    }
    return 'Credenciales inválidas. Verifica tus datos e inténtalo de nuevo.';
  }
}
