import { ConsultaPaginada } from '../../../shared/models/paginacion.model';

export interface Administrador {
  id: number;
  cedulaPasaporte: string;
  nombre: string;
  apellido: string;
  correo: string;
}

export type DatosEdicion = Pick<Administrador, 'nombre' | 'apellido' | 'correo'> & {
  contrasena?: string;
};

export type FiltrosAdministrador = Pick<
  Administrador,
  'cedulaPasaporte' | 'nombre' | 'apellido' | 'correo'
>;
export type ConsultaAdministradores = ConsultaPaginada & Partial<FiltrosAdministrador>;
