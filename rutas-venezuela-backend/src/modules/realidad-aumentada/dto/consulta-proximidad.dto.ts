import { type CrearPuntoDto, CoordenadasDto, Decimal } from './punto-anclaje.dto.js';
export class ConsultaProximidadDto extends CoordenadasDto {
  @Decimal(2, -99999.99, 99999.99)
  elevacion!: number;
}

export interface PuntoAnclaje extends CrearPuntoDto {
  id: number;
  nombreHito: string;
}
export interface PuntoCercano extends PuntoAnclaje {
  distanciaMetros: number;
}
