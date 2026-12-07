import {
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule, NgForm } from '@angular/forms';
import { extraerMensajeErrorHttp } from '../../../shared/utils/error-http.util';
import { Administrador } from '../models/administrador.model';
import { AdministradoresService } from '../services/administradores.service';

@Component({
  selector: 'app-administrador-form',
  imports: [FormsModule],
  templateUrl: './administrador-form.component.html',
  styleUrl: './administrador-form.component.css',
})
export class AdministradorFormComponent implements OnInit {
  private readonly api = inject(AdministradoresService);
  private readonly destroyRef = inject(DestroyRef);
  readonly id = input.required<number | null>();
  readonly cancelar = output<void>();
  readonly guardado = output<Administrador>();
  readonly baja = output<Administrador>();
  readonly cuenta = signal<Administrador | null>(null);
  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly documentoInput = viewChild<ElementRef<HTMLInputElement>>('documentoInput');
  readonly registrado = signal('');
  readonly error = signal('');
  readonly cambiarClave = signal(false);
  cedulaPasaporte = '';
  nombre = '';
  apellido = '';
  correo = '';
  contrasena = '';
  confirmacion = '';

  ngOnInit(): void {
    this.cargarFicha();
  }

  cargarFicha(): void {
    const id = this.id();
    if (id === null || this.cargando()) return;
    this.cargando.set(true);
    this.error.set('');
    this.api
      .obtener(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cuenta) => {
          this.cuenta.set(cuenta);
          this.cedulaPasaporte = cuenta.cedulaPasaporte;
          this.nombre = cuenta.nombre;
          this.apellido = cuenta.apellido;
          this.correo = cuenta.correo;
          this.cargando.set(false);
        },
        error: (err) => {
          this.error.set(extraerMensajeErrorHttp(err));
          this.cargando.set(false);
        },
      });
  }

  alternarClave(): void {
    this.cambiarClave.update((activa) => !activa);
    this.contrasena = '';
    this.confirmacion = '';
  }

  get cambiosPendientes(): boolean {
    const actual = this.cuenta();
    return (
      actual !== null &&
      (this.nombre !== actual.nombre ||
        this.apellido !== actual.apellido ||
        this.correo !== actual.correo ||
        Boolean(this.contrasena || this.confirmacion))
    );
  }

  guardar(form: NgForm, crearOtro = false): void {
    form.control.markAllAsTouched();
    if (this.guardando() || form.invalid) return;
    const id = this.id();
    const conClave = id === null || Boolean(this.contrasena || this.confirmacion);
    if (conClave && (!this.contrasena.trim() || this.contrasena !== this.confirmacion)) return;
    const datos = {
      nombre: this.nombre.trim(),
      apellido: this.apellido.trim(),
      correo: this.correo.trim(),
    };
    const solicitud =
      id === null
        ? this.api.registrar({
            ...datos,
            cedulaPasaporte: this.cedulaPasaporte.trim(),
            contrasena: this.contrasena,
          })
        : this.api.actualizar(id, conClave ? { ...datos, contrasena: this.contrasena } : datos);
    this.guardando.set(true);
    this.error.set('');
    this.registrado.set('');
    solicitud.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (cuenta) => {
        if (!crearOtro) {
          this.guardado.emit(cuenta);
          return;
        }
        const vacio = {
          documento: '',
          nombre: '',
          apellido: '',
          correo: '',
          clave: '',
          confirmacion: '',
        };
        form.resetForm(vacio);
        this.guardando.set(false);
        this.registrado.set(`Se registró a ${cuenta.nombre} ${cuenta.apellido}.`);
        this.documentoInput()?.nativeElement.focus();
      },
      error: (err) => {
        this.error.set(extraerMensajeErrorHttp(err));
        this.guardando.set(false);
      },
    });
  }
}
