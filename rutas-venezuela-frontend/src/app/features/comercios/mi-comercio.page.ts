import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  DIAS_SEMANA,
  DiaSemana,
  formatearDiaSemana,
} from '../../shared/models/territorio.model';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import {
  ActualizarComercioPayload,
  HorarioComercioItem,
  MiComercioRespuesta,
} from './models/comercio.model';
import { ComerciosService } from './services/comercios.service';

const REGEX_HORA_24 = /^([01]\d|2[0-3]):[0-5]\d$/;

@Component({
  selector: 'app-mi-comercio-page',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './mi-comercio.page.html',
})
export class MiComercioPageComponent implements OnInit {
  private readonly comerciosService = inject(ComerciosService);

  readonly diasSemana = DIAS_SEMANA;
  readonly formatearDia = formatearDiaSemana;

  readonly comercio = signal<MiComercioRespuesta | null>(null);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

  readonly guardando = signal(false);
  readonly errorFormulario = signal<string | null>(null);
  readonly mensajeExito = signal<string | null>(null);

  // Campos editables
  readonly formRazonSocial = signal('');
  readonly formCategoria = signal('');
  readonly formAforo = signal('1');
  readonly formPermisoSanitario = signal('');
  readonly formCuentaBancaria = signal('');
  readonly mostrarCuenta = signal(false);
  readonly formContrasena = signal('');
  readonly mostrarContrasena = signal(false);
  readonly formLatitud = signal('0');
  readonly formLongitud = signal('0');
  readonly formElevacion = signal('0');
  readonly formAltura = signal('0');
  readonly formHorarios = signal<HorarioComercioItem[]>([]);

  readonly nuevoDia = signal<DiaSemana>('lunes');
  readonly nuevaApertura = signal('09:00');
  readonly nuevoCierre = signal('17:00');

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.comerciosService.obtenerMiComercio().subscribe({
      next: (datos) => {
        this.comercio.set(datos);
        this.sincronizarFormulario(datos);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(extraerMensajeErrorHttp(err));
        this.cargando.set(false);
      },
    });
  }

  agregarHorario(): void {
    const dia = this.nuevoDia();
    const ap = this.nuevaApertura().trim();
    const ci = this.nuevoCierre().trim();

    if (!REGEX_HORA_24.test(ap) || !REGEX_HORA_24.test(ci)) {
      this.errorFormulario.set('Las horas deben tener formato HH:mm (24h).');
      return;
    }
    if (ap >= ci) {
      this.errorFormulario.set('RR-03: La hora de apertura debe ser menor que la de cierre.');
      return;
    }
    const existe = this.formHorarios().some(
      (h) => h.diaSemana === dia && h.horaApertura === ap && h.horaCierre === ci,
    );
    if (!existe) {
      this.formHorarios.update((l) => [...l, { diaSemana: dia, horaApertura: ap, horaCierre: ci }]);
    }
    this.errorFormulario.set(null);
  }

  quitarHorario(idx: number): void {
    this.formHorarios.update((l) => l.filter((_, i) => i !== idx));
  }

  guardarCambios(): void {
    const razon = this.formRazonSocial().trim();
    const cat = this.formCategoria().trim();
    const aforo = Number(this.formAforo());
    const permiso = this.formPermisoSanitario().trim();
    const cuenta = this.formCuentaBancaria().trim();
    const lat = Number(this.formLatitud());
    const lon = Number(this.formLongitud());
    const elev = Number(this.formElevacion());
    const alt = Number(this.formAltura());

    if (!razon || !cat || !permiso || !cuenta) {
      this.errorFormulario.set(
        'Razón social, categoría, permiso sanitario y cuenta bancaria son obligatorios.',
      );
      return;
    }
    if (!Number.isInteger(aforo) || aforo < 1) {
      this.errorFormulario.set('RR-58: El aforo debe ser al menos 1 persona.');
      return;
    }
    if (
      Number.isNaN(lat) ||
      lat < -90 ||
      lat > 90 ||
      Number.isNaN(lon) ||
      lon < -180 ||
      lon > 180 ||
      Number.isNaN(elev) ||
      Number.isNaN(alt) ||
      alt < 0
    ) {
      this.errorFormulario.set('RR-02: Verifica las coordenadas geográficas 3D.');
      return;
    }

    const payload: ActualizarComercioPayload = {
      razonSocial: razon,
      categoriaComercial: cat,
      aforo,
      permisoSanitario: permiso,
      cuentaBancaria: cuenta,
      ubicacion: {
        latitud: lat,
        longitud: lon,
        elevacionSobreNivelMar: elev,
        alturaDentroEstructura: alt,
      },
      horarios: this.formHorarios().map((h) => ({
        diaSemana: h.diaSemana,
        horaApertura: h.horaApertura,
        horaCierre: h.horaCierre,
      })),
    };
    if (this.formContrasena().length > 0) {
      payload.contrasena = this.formContrasena();
    }

    this.guardando.set(true);
    this.errorFormulario.set(null);
    this.mensajeExito.set(null);

    this.comerciosService.actualizarMiComercio(payload).subscribe({
      next: (actualizado) => {
        this.comercio.set(actualizado);
        this.sincronizarFormulario(actualizado);
        this.guardando.set(false);
        this.mensajeExito.set('Los datos de tu comercio fueron actualizados.');
      },
      error: (err) => {
        this.errorFormulario.set(extraerMensajeErrorHttp(err));
        this.guardando.set(false);
      },
    });
  }

  private sincronizarFormulario(datos: MiComercioRespuesta): void {
    this.formRazonSocial.set(datos.razonSocial);
    this.formCategoria.set(datos.categoriaComercial);
    this.formAforo.set(String(datos.aforo));
    this.formPermisoSanitario.set(datos.permisoSanitario);
    this.formCuentaBancaria.set(datos.cuentaBancaria);
    this.formContrasena.set('');
    this.formLatitud.set(String(datos.ubicacion.latitud));
    this.formLongitud.set(String(datos.ubicacion.longitud));
    this.formElevacion.set(String(datos.ubicacion.elevacionSobreNivelMar));
    this.formAltura.set(String(datos.ubicacion.alturaDentroEstructura));
    this.formHorarios.set(datos.horarios.map((h) => ({ ...h })));
  }
}
