import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { paginar, type ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { esCodigoPg, obtenerConstraintPg } from '../../../common/utils/postgres-error.util.js';
import type {
  ActualizarAdministradorDto,
  ConsultarAdministradoresDto,
  CrearAdministradorDto,
  OrdenAdministrador,
} from '../dto/administrador.dto.js';
import type { Administrador } from '../models/administrador.model.js';

const COLUMNAS =
  'id_administrador::float8 AS id, cedula_pasaporte AS "cedulaPasaporte", nombre, apellido, correo';
const ORDEN: Record<OrdenAdministrador, string> = {
  id: 'id_administrador',
  cedulaPasaporte: 'cedula_pasaporte',
  nombre: 'nombre',
  apellido: 'apellido',
  correo: 'correo',
};

@Injectable()
export class AdministradoresService {
  constructor(@Inject(DataSource) private readonly bd: DataSource) {}

  async listar(consulta: ConsultarAdministradoresDto): Promise<ResultadoPaginado<Administrador>> {
    const { page = 1, limit = 10, sortBy = 'apellido', order = 'ASC', q = '' } = consulta;
    const parametros = [
      q,
      consulta.cedulaPasaporte ?? '',
      consulta.nombre ?? '',
      consulta.apellido ?? '',
      consulta.correo ?? '',
    ].map((valor) => valor.trim());
    const filtro = `FROM administrador
      WHERE strpos(lower(concat_ws(' ', cedula_pasaporte, nombre, apellido, correo)), lower($1)) > 0
        AND strpos(lower(cedula_pasaporte), lower($2)) > 0
        AND strpos(lower(nombre), lower($3)) > 0
        AND strpos(lower(apellido), lower($4)) > 0
        AND strpos(lower(correo), lower($5)) > 0`;
    return this.bd.transaction('REPEATABLE READ', async (tx) => {
      const [conteo] = await tx.query<{ total: string }[]>(
        `SELECT count(*) AS total ${filtro}`,
        parametros,
      );
      const filas = await tx.query<Administrador[]>(
        `SELECT ${COLUMNAS} ${filtro}
         ORDER BY ${ORDEN[sortBy]} ${order === 'DESC' ? 'DESC' : 'ASC'}, id_administrador ASC
         LIMIT $6 OFFSET $7`,
        [...parametros, limit, (page - 1) * limit],
      );
      return paginar(filas, Number(conteo.total), { page, limit, sortBy, order });
    });
  }

  async obtener(id: number, tx: EntityManager = this.bd.manager): Promise<Administrador> {
    const [fila] = await tx.query<Administrador[]>(
      `SELECT ${COLUMNAS} FROM administrador WHERE id_administrador = $1`,
      [id],
    );
    if (!fila) throw new NotFoundException('La cuenta de administrador no existe.');
    return fila;
  }

  async crear(dto: CrearAdministradorDto): Promise<Administrador> {
    try {
      return await this.bd.transaction(async (tx) => {
        const [coincidencia] = await tx.query<{ actor: string }[]>(
          `SELECT 'un guía' AS actor FROM guia
             WHERE upper(btrim($1)) IN (upper(btrim(rtn)), upper(btrim(codigo_licencia)))
           UNION ALL
           SELECT 'un comercio' FROM comercio WHERE upper(btrim(rif)) = upper(btrim($1))
           UNION ALL
           SELECT 'un ente público' FROM ente_publico WHERE upper(btrim(rif)) = upper(btrim($1))
           LIMIT 1`,
          [dto.cedulaPasaporte],
        );
        if (coincidencia) {
          throw new ConflictException(`Este identificador ya pertenece a ${coincidencia.actor}.`);
        }
        const [registro] = await tx.query<{ id: string }[]>(
          'SELECT fn_registrar_administrador($1,$2,$3,$4,$5) AS id',
          [dto.cedulaPasaporte, dto.nombre, dto.apellido, dto.correo, dto.contrasena],
        );
        return this.obtener(Number(registro.id), tx);
      });
    } catch (error) {
      if (
        esCodigoPg(error, 'P0001') &&
        error instanceof Error &&
        error.message.includes('[RR-69]')
      ) {
        throw new ConflictException('La cédula o pasaporte ya pertenece a un visitante.');
      }
      if (
        (esCodigoPg(error, '23505') && obtenerConstraintPg(error) === 'uq_administrador_clave') ||
        (esCodigoPg(error, 'P0001') &&
          error instanceof Error &&
          error.message.includes('Ya existe un administrador'))
      ) {
        throw new ConflictException('Ya existe un administrador con esa cédula o pasaporte.');
      }
      throw error;
    }
  }

  async actualizar(id: number, dto: ActualizarAdministradorDto): Promise<Administrador> {
    if (
      [dto.nombre, dto.apellido, dto.correo, dto.contrasena].every((valor) => valor === undefined)
    ) {
      throw new BadRequestException('Indique al menos un campo para actualizar.');
    }
    try {
      return await this.bd.transaction(async (tx) => {
        await tx.query('CALL sp_actualizar_administrador($1,$2,$3,$4,$5)', [
          id,
          dto.nombre ?? null,
          dto.apellido ?? null,
          dto.correo ?? null,
          dto.contrasena ?? null,
        ]);
        return this.obtener(id, tx);
      });
    } catch (error) {
      this.traducirCuentaInexistente(error);
      throw error;
    }
  }

  async eliminar(id: number, ejecutor: number): Promise<{ mensaje: string }> {
    if (id === ejecutor) throw new ConflictException('No puede eliminar su propia cuenta.');
    try {
      await this.bd.query('CALL sp_eliminar_administrador($1,$2)', [id, ejecutor]);
    } catch (error) {
      this.traducirCuentaInexistente(error);
      if (esCodigoPg(error, '23503')) {
        throw new ConflictException(
          'La cuenta tiene registros vinculados que impiden su eliminación.',
        );
      }
      if (
        esCodigoPg(error, 'P0001') &&
        error instanceof Error &&
        /El ejecutor/.test(error.message)
      ) {
        throw new ForbiddenException('La cuenta de la sesión ya no puede administrar cuentas.');
      }
      throw error;
    }
    return { mensaje: 'Cuenta de administrador eliminada.' };
  }

  private traducirCuentaInexistente(error: unknown): void {
    if (
      esCodigoPg(error, 'P0001') &&
      error instanceof Error &&
      /No existe el administrador/.test(error.message)
    ) {
      throw new NotFoundException('La cuenta de administrador no existe.');
    }
  }
}
