import { Component, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HitoResumen } from '../../hitos/models/hito.model';
import { DatosPuntoAnclaje, leerDecimalRA, PuntoAnclaje } from '../models/realidad-aumentada.model';

type CampoNumerico = Exclude<keyof DatosPuntoAnclaje, 'idHito' | 'recursoTridimensional'>;

interface CampoFormulario {
  clave: CampoNumerico;
  etiqueta: string;
  decimales: number;
  minimo: number;
  maximo: number;
}

const CAMPOS: readonly CampoFormulario[] = [
  { clave: 'latitud', etiqueta: 'Latitud (°)', decimales: 6, minimo: -90, maximo: 90 },
  { clave: 'longitud', etiqueta: 'Longitud (°)', decimales: 6, minimo: -180, maximo: 180 },
  {
    clave: 'altitudRespectoSuelo',
    etiqueta: 'Altitud respecto al suelo (m)',
    decimales: 2,
    minimo: -99999.99,
    maximo: 99999.99,
  },
  { clave: 'azimut', etiqueta: 'Azimut (°)', decimales: 3, minimo: 0, maximo: 359.999 },
  { clave: 'inclinacion', etiqueta: 'Inclinación (°)', decimales: 3, minimo: -90, maximo: 90 },
  { clave: 'rotacion', etiqueta: 'Rotación (°)', decimales: 3, minimo: 0, maximo: 359.999 },
  {
    clave: 'radioEfectivo',
    etiqueta: 'Radio de activación (m)',
    decimales: 2,
    minimo: 0.01,
    maximo: 999999.99,
  },
  {
    clave: 'escalaVisualizacion',
    etiqueta: 'Escala de visualización',
    decimales: 3,
    minimo: 0.001,
    maximo: 999.999,
  },
];

@Component({
  selector: 'app-punto-form',
  imports: [FormsModule],
  templateUrl: './punto-form.component.html',
})
export class PuntoFormComponent implements OnInit {
  readonly punto = input.required<PuntoAnclaje | null>();
  readonly hitos = input.required<readonly HitoResumen[]>();
  readonly guardando = input(false);
  readonly errorServidor = input<string | null>(null);
  readonly guardar = output<DatosPuntoAnclaje>();
  readonly cancelar = output<void>();
  readonly error = signal('');
  readonly campos = CAMPOS;
  idHito: number | null = null;
  referencia = '';
  valores: Record<CampoNumerico, string> = {
    latitud: '',
    longitud: '',
    altitudRespectoSuelo: '',
    azimut: '',
    inclinacion: '',
    rotacion: '',
    radioEfectivo: '',
    escalaVisualizacion: '',
  };

  ngOnInit(): void {
    const punto = this.punto();
    if (!punto) return;
    this.idHito = punto.idHito;
    this.referencia = punto.recursoTridimensional;
    for (const { clave } of CAMPOS) this.valores[clave] = String(punto[clave]).replace('.', ',');
  }

  enviar(): void {
    if (this.guardando()) return;
    const referencia = this.referencia.trim();
    if (!this.idHito || !referencia || referencia.length > 255) {
      this.error.set('Selecciona un hito e indica una referencia de hasta 255 caracteres.');
      return;
    }
    const numeros = {} as Record<CampoNumerico, number>;
    for (const campo of CAMPOS) {
      const valor = leerDecimalRA(this.valores[campo.clave], campo.decimales);
      if (!Number.isFinite(valor) || valor < campo.minimo || valor > campo.maximo) {
        this.error.set(
          `${campo.etiqueta} debe estar entre ${campo.minimo} y ${campo.maximo}, con hasta ${campo.decimales} decimales.`,
        );
        return;
      }
      numeros[campo.clave] = valor;
    }
    this.error.set('');
    this.guardar.emit({ ...numeros, idHito: this.idHito, recursoTridimensional: referencia });
  }
}
