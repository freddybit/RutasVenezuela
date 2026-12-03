import { ConflictException, NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol } from '../../../common/enums/rol.enum.js';
import { VisitantesService } from './visitantes.service.js';

describe('VisitantesService', () => {
  const queryMock = vi.fn();
  const managerQueryMock = vi.fn();
  const transactionMock = vi.fn();

  const dataSourceMock = {
    query: queryMock,
    transaction: transactionMock,
  } as unknown as DataSource;

  let service: VisitantesService;

  const filaVisitanteEjemplo = {
    id_visitante: '11',
    id_perfil: '44',
    cedula_pasaporte: 'V-25123456',
    nombres: 'Lucía',
    apellidos: 'Mendoza',
    pais_origen: 'Venezuela',
    idioma_nativo: 'Español',
    telefono_emergencia: '+58-414-1234567',
    grupo_sanguineo: 'O+',
    especificaciones_accesibilidad: 'Requiere rampas',
    estado_cuenta: 'activo',
    codigo_pasaporte: 'RV-P-000011',
    estado_pasaporte: 'activo',
    fecha_apertura: '2026-12-03T10:00:00.000Z',
    rango_actual: 'Novato',
    sellos_validos: '0',
    insignias_obtenidas: '0',
    rutas_completadas: '0',
  };

  beforeEach(() => {
    queryMock.mockReset();
    managerQueryMock.mockReset();
    transactionMock.mockReset();
    transactionMock.mockImplementation(
      async (cb: (m: { query: typeof managerQueryMock }) => unknown) =>
        cb({ query: managerQueryMock }),
    );
    service = new VisitantesService(dataSourceMock);
  });

  it('debe registrar un visitante público creando perfil + visitante sin recortar contraseña y devolviendo sesión', async () => {
    managerQueryMock
      .mockResolvedValueOnce([]) // no existe en visitante
      .mockResolvedValueOnce([]) // no existe en administrador [RR-69]
      .mockResolvedValueOnce([{ id_perfil: '44' }])
      .mockResolvedValueOnce([{ id_visitante: '11' }]);

    queryMock.mockResolvedValueOnce([filaVisitanteEjemplo]);

    const respuesta = await service.registrarPublico({
      cedulaPasaporte: 'V-25123456',
      nombres: 'Lucía',
      apellidos: 'Mendoza',
      paisOrigen: 'Venezuela',
      idiomaNativo: 'Español',
      telefonoEmergencia: '+58-414-1234567',
      grupoSanguineo: 'O+',
      especificacionesAccesibilidad: 'Requiere rampas',
      contrasena: '  clave.exacta  ',
    });

    expect(managerQueryMock).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('INSERT INTO perfil'),
      ['  clave.exacta  '],
    );
    expect(respuesta.visitante.codigoPasaporte).toBe('RV-P-000011');
    expect(respuesta.visitante.rangoActual).toBe('Novato');
    expect(respuesta.sesion).toEqual({
      id: 11,
      idPerfil: 44,
      rol: Rol.VISITANTE,
      nombre: 'Lucía Mendoza',
      subtitulo: 'V-25123456',
    });
  });

  it('debe rechazar con 409 Conflict si la cédula ya pertenece a un administrador ([RR-69])', async () => {
    managerQueryMock
      .mockResolvedValueOnce([]) // visitante
      .mockResolvedValueOnce([{ id_administrador: '1' }]); // administrador

    await expect(
      service.registrarPublico({
        cedulaPasaporte: 'V-10111222',
        nombres: 'Pedro',
        apellidos: 'Pérez',
        paisOrigen: 'Venezuela',
        idiomaNativo: 'Español',
        telefonoEmergencia: '+58-412-0000000',
        grupoSanguineo: 'A+',
        contrasena: 'clave',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('debe actualizar los campos editables de mi-perfil y la contraseña en perfil', async () => {
    managerQueryMock
      .mockResolvedValueOnce([{ id_perfil: '44' }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    queryMock.mockResolvedValueOnce([
      {
        ...filaVisitanteEjemplo,
        telefono_emergencia: '+58-424-9998877',
        especificaciones_accesibilidad: 'Audioguía',
      },
    ]);

    const actualizado = await service.actualizarMiPerfil(11, {
      telefonoEmergencia: '+58-424-9998877',
      especificacionesAccesibilidad: 'Audioguía',
      nuevaContrasena: '  nueva123  ',
    });

    expect(managerQueryMock).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('UPDATE visitante SET'),
      ['+58-424-9998877', 'Audioguía', 11],
    );
    expect(managerQueryMock).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('UPDATE perfil SET contrasena'),
      ['  nueva123  ', 44],
    );
    expect(actualizado.telefonoEmergencia).toBe('+58-424-9998877');
  });

  it('debe cambiar estado de cuenta lógico y lanzar 404 si no existe el visitante', async () => {
    queryMock
      .mockResolvedValueOnce([{ id_visitante: '11' }])
      .mockResolvedValueOnce([
        {
          ...filaVisitanteEjemplo,
          estado_cuenta: 'inactivo',
          estado_pasaporte: 'inactivo',
        },
      ]);

    const detalle = await service.cambiarEstadoVisitante(11, { estadoCuenta: 'inactivo' });
    expect(detalle.estadoCuenta).toBe('inactivo');
    expect(detalle.estadoPasaporte).toBe('inactivo');

    queryMock.mockResolvedValueOnce([]);
    await expect(
      service.cambiarEstadoVisitante(999, { estadoCuenta: 'inactivo' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('debe paginar, ordenar y filtrar visitantes desde servidor', async () => {
    queryMock
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([filaVisitanteEjemplo]);

    const res = await service.listarVisitantes({
      page: 1,
      limit: 20,
      sortBy: 'sellosValidos',
      order: 'DESC',
      estadoCuenta: 'activo',
      conAccesibilidad: 'true',
      q: 'Lucía',
    });

    expect(res.meta).toEqual({
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
      sortBy: 'sellosValidos',
      order: 'DESC',
    });
    expect(`${res.data[0].nombres} ${res.data[0].apellidos}`).toBe('Lucía Mendoza');
  });
});
