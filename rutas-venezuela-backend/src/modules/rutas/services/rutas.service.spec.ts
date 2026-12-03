import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol } from '../../../common/enums/rol.enum.js';
import { RutasService } from './rutas.service.js';

describe('RutasService', () => {
  const queryMock = vi.fn();
  const managerQueryMock = vi.fn();
  const transactionMock = vi.fn();

  const dataSourceMock = {
    query: queryMock,
    transaction: transactionMock,
  } as unknown as DataSource;

  let service: RutasService;

  const filaRutaEjemplo = {
    id_ruta_turistica: '1',
    id_municipio: '12',
    nombre_municipio: 'Libertador',
    id_estado: '24',
    nombre_estado: 'Distrito Capital',
    nombre_recorrido: 'Ruta Bolivariana',
    duracion: '3.00',
    nivel_dificultad: 'baja',
    recorridos_realizados: '5',
    preferencia_transporte: 'a pie',
    hora_inicio: '09:00:00',
    estado_ruta: 'activa',
    id_visitante_creador: null,
    creador_nombre: null,
    categorias: ['histórico'],
    total_hitos: '2',
    total_paradas: '1',
    es_favorita: true,
    asignada_guia: false,
    hitos_sellados: '1',
  };

  beforeEach(() => {
    queryMock.mockReset();
    managerQueryMock.mockReset();
    transactionMock.mockReset();
    transactionMock.mockImplementation(
      async (cb: (m: { query: typeof managerQueryMock }) => unknown) =>
        cb({ query: managerQueryMock }),
    );
    service = new RutasService(dataSourceMock);
  });

  it('debe listar rutas paginadas en servidor con filtros regionales, temáticos y de avance', async () => {
    queryMock
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([filaRutaEjemplo]);

    const res = await service.listarRutas(
      { page: 1, limit: 20, sortBy: 'nombre', order: 'ASC', soloFavoritas: 'true' },
      { id: 1, rol: Rol.VISITANTE },
    );

    expect(res.meta.total).toBe(1);
    expect(res.data[0].esFija).toBe(true);
    expect(res.data[0].esFavorita).toBe(true);
    expect(res.data[0].porcentajeAvance).toBe(50);
  });

  it('debe crear una ruta dinámica asignando id_visitante_creador, conforma y se_despliega en transacción', async () => {
    managerQueryMock
      .mockResolvedValueOnce([{ id_municipio: '12' }])
      .mockResolvedValueOnce([
        { id_hito: '1', estado_operativo: 'disponible' },
        { id_hito: '2', estado_operativo: 'disponible' },
      ])
      .mockResolvedValueOnce([{ id_infraestructura_fisica: '5' }])
      .mockResolvedValueOnce([{ id_ruta_turistica: '21' }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const detalleMock = { id: 21, esFija: false };
    const spyDetalle = vi
      .spyOn(service, 'obtenerRutaDetalle')
      .mockResolvedValueOnce(detalleMock as never);

    const creada = await service.crearRuta(
      {
        idMunicipio: 12,
        nombreRecorrido: 'Mi Circuito',
        duracion: 2.5,
        nivelDificultad: 'media',
        preferenciaTransporte: 'a pie',
        horaInicio: '08:30',
        idsHitos: [1, 2],
        idsVias: [5],
      },
      { id: 3, rol: Rol.VISITANTE },
    );

    expect(managerQueryMock).toHaveBeenNthCalledWith(
      4,
      expect.stringContaining('INSERT INTO ruta_turistica'),
      [12, 'Mi Circuito', 2.5, 'media', 'a pie', '08:30', 3],
    );
    expect(spyDetalle).toHaveBeenCalledWith(21, { id: 3, rol: Rol.VISITANTE });
    expect(creada.id).toBe(21);
  });

  it('debe impedir que un visitante modifique o desactive una ruta fija o ajena (403)', async () => {
    managerQueryMock.mockResolvedValueOnce([{ id_municipio: '12', id_visitante_creador: null }]);

    await expect(
      service.actualizarRuta(1, { nombreRecorrido: 'Hack' }, { id: 1, rol: Rol.VISITANTE }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('debe preservar las posiciones de usa.orden_parada al actualizar hitos en conforma ([RR-17]/[RR-19])', async () => {
    managerQueryMock
      .mockResolvedValueOnce([{ id_municipio: '12', id_visitante_creador: null }]) // permiso admin
      .mockResolvedValueOnce([{ id_municipio: '12' }]) // municipio existe
      .mockResolvedValueOnce([
        { id_hito: '10', estado_operativo: 'disponible' },
        { id_hito: '11', estado_operativo: 'disponible' },
      ])
      .mockResolvedValueOnce([]) // DELETE conforma
      .mockResolvedValueOnce([{ id_usa: '5', orden_parada: '2' }]) // parada existente en posicion 2
      .mockResolvedValueOnce([]) // INSERT conforma pos 1
      .mockResolvedValueOnce([]); // INSERT conforma pos 3

    vi.spyOn(service, 'obtenerRutaDetalle').mockResolvedValueOnce({ id: 1 } as never);

    await service.actualizarRuta(
      1,
      { idsHitos: [10, 11] },
      { id: 1, rol: Rol.ADMINISTRADOR },
    );

    expect(managerQueryMock).toHaveBeenNthCalledWith(
      6,
      expect.stringContaining('INSERT INTO conforma'),
      [1, 10, 1],
    );
    expect(managerQueryMock).toHaveBeenNthCalledWith(
      7,
      expect.stringContaining('INSERT INTO conforma'),
      [1, 11, 3],
    );
  });

  it('debe calcular cobertura ([REQ-26]) y ETA ([REQ-30]) con alertas y recargos viales', async () => {
    queryMock
      .mockResolvedValueOnce([filaRutaEjemplo]) // base
      .mockResolvedValueOnce([
        {
          id_hito: '1',
          nombre_hito: 'Panteón Nacional',
          estado_operativo: 'disponible',
          orden: '2',
          nombre_parroquia: 'Altagracia',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
          latitud: '10.5',
          longitud: '-66.9',
          elevacion_sobre_nivel_mar: '920',
          altura_dentro_estructura: '0',
          categorias: ['histórico'],
          sellado: true,
        },
        {
          id_hito: '2',
          nombre_hito: 'Casa Natal',
          estado_operativo: 'disponible',
          orden: '3',
          nombre_parroquia: 'Catedral',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
          latitud: '10.5',
          longitud: '-66.9',
          elevacion_sobre_nivel_mar: '910',
          altura_dentro_estructura: '0',
          categorias: ['histórico'],
          sellado: false,
        },
      ]) // hitos
      .mockResolvedValueOnce([
        {
          id_parada_transporte: '1',
          codigo_del_terminal: 'TERM-1',
          nombre_parada: 'Estación Panteón',
          modalidad_transporte: 'autobús',
          estado_disponibilidad: 'activa',
          frecuencia_promedio_paso: '20',
          orden_parada: '1',
        },
      ]) // paradas
      .mockResolvedValueOnce([
        {
          id_infraestructura_fisica: '1',
          codigo_via: 'AV-BOLIVAR',
          tipo_via: 'avenida',
          estado_via: 'cierre parcial',
          condicion_terreno: 'Asfalto',
          desnivel: '5',
          modos: ['a pie', 'transporte público'],
        },
      ]) // vias
      .mockResolvedValueOnce([]) // guias
      .mockResolvedValueOnce([]) // experiencias
      .mockResolvedValueOnce([]) // incidencias
      .mockResolvedValueOnce([{ completado: false }]); // recorrido

    const detalle = await service.obtenerRutaDetalle(
      1,
      { id: 1, rol: Rol.VISITANTE },
      { horaSalida: '10:00', modoTransporte: 'a pie' },
    );

    expect(detalle.secuencia.map((s) => `${s.orden}:${s.tipo}`)).toEqual([
      '1:parada',
      '2:hito',
      '3:hito',
    ]);
    expect(detalle.cobertura).toEqual({
      totalHitos: 2,
      hitosSellados: 1,
      porcentajeAvance: 50,
      recorridoCompletado: false,
      hitosFaltantes: [{ idHito: 2, nombreHito: 'Casa Natal', orden: 3 }],
    });
    expect(detalle.eta.recargoParadasMinutos).toBe(10);
    expect(detalle.eta.recargoViasMinutos).toBe(15);
    expect(detalle.eta.duracionEstimadaMinutos).toBe(205);
    expect(detalle.eta.horaEstimadaFin).toBe('13:25');
    expect(detalle.eta.alertas[0]).toContain('cierre parcial');
  });

  it('debe traducir conflicto 23505 a ConflictException al duplicar nombre en municipio', async () => {
    managerQueryMock
      .mockResolvedValueOnce([{ id_municipio: '12' }])
      .mockResolvedValueOnce([
        { id_hito: '1', estado_operativo: 'disponible' },
        { id_hito: '2', estado_operativo: 'disponible' },
      ])
      .mockResolvedValueOnce([{ id_infraestructura_fisica: '5' }])
      .mockRejectedValueOnce({ code: '23505' });

    await expect(
      service.crearRuta(
        {
          idMunicipio: 12,
          nombreRecorrido: 'Duplicada',
          duracion: 2,
          nivelDificultad: 'baja',
          idsHitos: [1, 2],
          idsVias: [5],
        },
        { id: 1, rol: Rol.ADMINISTRADOR },
      ),
    ).rejects.toThrow(ConflictException);
  });
});
