import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

export interface NodoSeguro {
  id: number;
  orden: number;
  codigo: string;
  nombre: string;
  modalidad: string;
  via: string;
}

@Injectable()
export class NodosSegurosService {
  constructor(@Inject(DataSource) private readonly db: DataSource) {}

  async porRuta(idRuta: number): Promise<NodoSeguro[]> {
    // La ruta exterior distingue una ruta sin candidatos de un ID inexistente
    // y permite calcular todos los estados con una sola lectura de PostgreSQL.
    const [ruta] = await this.db.query<{ nodos: NodoSeguro[] }[]>(
      `SELECT ARRAY(
         SELECT json_build_object(
           'id', p.id_parada_transporte, 'orden', u.orden_parada,
           'codigo', p.codigo_del_terminal, 'nombre', p.nombre_parada,
           'modalidad', p.modalidad_transporte, 'via', v.codigo_via
         )
         FROM usa u
         JOIN parada_transporte p USING (id_parada_transporte)
         JOIN infraestructura_fisica v USING (id_infraestructura_fisica)
         WHERE u.id_ruta_turistica = r.id_ruta_turistica
           AND p.estado_disponibilidad = 'activa'
           AND v.estado_via <> 'cierre total'
           AND NOT EXISTS (
             SELECT 1 FROM reporte_ruta i
             WHERE i.id_infraestructura_fisica = v.id_infraestructura_fisica
               AND i.estado_operativo = 'activo'
           )
         ORDER BY u.orden_parada
       ) AS nodos
       FROM ruta_turistica r
       WHERE r.id_ruta_turistica = $1`,
      [idRuta],
    );
    if (!ruta) throw new NotFoundException('La ruta turística no existe.');
    return ruta.nodos;
  }
}
