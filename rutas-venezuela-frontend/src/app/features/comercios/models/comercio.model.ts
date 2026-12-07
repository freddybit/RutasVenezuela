import { OrdenDireccion } from '../../../shared/models/paginacion.model';
import { DiaSemana } from '../../../shared/models/territorio.model';

export interface HorarioComercioItem {
  idHorario?: number;
  diaSemana: DiaSemana;
  horaApertura: string;
  horaCierre: string;
}

export interface UbicacionComercioItem {
  id?: number;
  latitud: number;
  longitud: number;
  elevacionSobreNivelMar: number;
  alturaDentroEstructura: number;
}

export interface CoUbicadoComercioItem {
  tipo: 'comercio' | 'hito';
  id: number;
  nombre: string;
  detalle: string;
  elevacionSobreNivelMar: number;
  alturaDentroEstructura: number;
}

export interface ConteosComercio {
  totalExperiencias: number;
  totalCredencialesValidadas: number;
  totalReportes: number;
}

export interface ComercioResumen {
  id: number;
  idPerfil: number;
  rif: string;
  razonSocial: string;
  categoriaComercial: string;
  aforo: number;
  permisoSanitario: string;
  cuentaBancaria?: string;
  ubicacion: UbicacionComercioItem;
  horarios: HorarioComercioItem[];
  totalHorarios: number;
}

export interface ComercioDetalle extends ComercioResumen {
  coUbicados: CoUbicadoComercioItem[];
  conteos: ConteosComercio;
}

export interface MiComercioRespuesta extends ComercioDetalle {
  cuentaBancaria: string;
  resumen: {
    totalHorarios: number;
    totalExperiencias: number;
    totalCredencialesValidadas: number;
  };
}

export interface CatalogosComerciosRespuesta {
  categoriasComerciales: string[];
}

export interface ParametrosConsultaComercios {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: OrdenDireccion;
  q?: string;
  categoriaComercial?: string;
  diaSemana?: DiaSemana | '';
  aforoMin?: number | null;
}

export interface CrearComercioPayload {
  rif: string;
  razonSocial: string;
  categoriaComercial: string;
  aforo: number;
  permisoSanitario: string;
  cuentaBancaria: string;
  contrasena: string;
  ubicacion: UbicacionComercioItem;
  horarios?: HorarioComercioItem[];
}

export interface ActualizarComercioPayload {
  razonSocial?: string;
  categoriaComercial?: string;
  aforo?: number;
  permisoSanitario?: string;
  cuentaBancaria?: string;
  contrasena?: string;
  ubicacion?: UbicacionComercioItem;
  horarios?: HorarioComercioItem[];
}
