import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import { IncidenciasService } from './incidencias.service.js';

function fechaMasDias(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

describe('IncidenciasService', () => {
  const dataSourceMock = {
    query: vi.fn(),
  } as unknown as DataSource;

  let service: IncidenciasService;

  const visitante: UsuarioSesion = {
    id: 7,
    rol: Rol.VISITANTE,
    identificador: 'V-12345678',
    nombre: 'Ana Pérez',
  };

  const entePublico: UsuarioSesion = {
    id: 3,
    rol: Rol.ENTE_PUBLICO,
    identificador: 'J-20000001-1',
    nombre: 'IMATUR Mérida',
  };

  const admin: UsuarioSesion = {
    id: 1,
    rol: Rol.ADMINISTRADOR,
    identificador: 'V-00000001',
    nombre: 'Admin',
  };

  beforeEach(() => {
    vi.resetAllMocks();
    service = new IncidenciasService(dataSourceMock);
  });

  const filaDetalleEjemplo = (sobre: Record<string, unknown> = {}) => ({
    id_reporte_ruta: 15,
    numero_reporte: 15,
    fecha_deteccion: '2026-12-04 10:15:00',
    hora_deteccion: '10:15',
    fecha_resolucion: null,
    fecha_prorroga: null,
    justificacion_prorroga: null,
    narrativa_evento: 'Socavón en acceso principal al hito.',
    estado_operativo: 'preliminar',
    nivel_severidad: 'medio',
    id_hito: 4,
    nombre_hito: 'Basílica Menor',
    parroquia_hito: 'El Sagrario',
    municipio_hito: 'Libertador',
    estado_hito: 'Mérida',
    id_infraestructura_fisica: null,
    codigo_via: null,
    tipo_via: null,
    estado_via: null,
    condicion_terreno: null,
    id_perfil_genera: 50,
    generador_rol: 'visitante',
    generador_nombre: 'Ana Pérez',
    id_ente_verifica: null,
    ente_verifica_nombre: null,
    id_ente_cierra: null,
    ente_cierra_nombre: null,
    esta_vencido: false,
    es_autor: true,
    en_mi_competencia: false,
    ...sobre,
  });

  it('listar rechaza competencia=mia si el usuario no es ente_publico', async () => {
    await expect(
      service.listar({ page: 1, limit: 10, order: 'DESC', competencia: 'mia' }, visitante),
    ).rejects.toThrow(ForbiddenException);
  });

  it('listar pagina y aplica filtros de soloMios, vencidos y competencia=mia para ente_publico', async () => {
    const queryMock = vi.mocked(dataSourceMock.query);
    queryMock
      .mockResolvedValueOnce([{ id_perfil: 62 }])
      .mockResolvedValueOnce([{ total: 1 }])
      .mockResolvedValueOnce([filaDetalleEjemplo({ estado_operativo: 'activo', esta_vencido: true, en_mi_competencia: true })]);

    const res = await service.listar(
      {
        page: 1,
        limit: 10,
        order: 'DESC',
        competencia: 'mia',
        soloMios: 'true',
        vencidos: 'true',
        tipoAfectado: 'hito',
      },
      entePublico,
    );

    expect(res.meta.total).toBe(1);
    expect(res.data[0]?.estaVencido).toBe(true);
    expect(res.data[0]?.enMiCompetencia).toBe(true);
    expect(res.data[0]?.tipoAfectado).toBe('hito');
    expect(queryMock).toHaveBeenCalledTimes(3);
    const sqlSelect = queryMock.mock.calls[2][0];
    expect(sqlSelect).toContain('se_despliega');
    expect(sqlSelect).toContain('competencia');
  });

  it('obtenerPorId lanza 404 si la incidencia no existe', async () => {
    const queryMock = vi.mocked(dataSourceMock.query);
    queryMock.mockResolvedValueOnce([]);

    await expect(service.obtenerPorId(999, admin)).rejects.toThrow(NotFoundException);
  });

  it('crear rechaza violación XOR [RR-39] cuando se envían hito y vía o ninguno', async () => {
    await expect(
      service.crear(
        {
          idHito: 1,
          idInfraestructuraFisica: 2,
          nivelSeveridad: 'medio',
          narrativaEvento: 'Falla combinada que incumple XOR.',
        },
        visitante,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.crear(
        {
          nivelSeveridad: 'bajo',
          narrativaEvento: 'Sin hito ni vía especificada.',
        },
        visitante,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('crear como visitante resuelve id_perfil_genera e inserta en preliminar sin verificador [RR-43][RR-44]', async () => {
    const queryMock = vi.mocked(dataSourceMock.query);
    queryMock
      .mockResolvedValueOnce([{ id_perfil: 50 }]) // resolverIdPerfilOpcional
      .mockResolvedValueOnce([{ existe: true }]) // existe hito
      .mockResolvedValueOnce([{ id_reporte_ruta: 15 }]) // insert
      .mockResolvedValueOnce([{ id_perfil: 50 }]) // obtenerPorId -> perfil
      .mockResolvedValueOnce([filaDetalleEjemplo()]);

    const detalle = await service.crear(
      {
        idHito: 4,
        nivelSeveridad: 'medio',
        narrativaEvento: 'Socavón en acceso principal al hito.',
        fechaDeteccion: '2026-12-04',
        horaDeteccion: '10:15',
      },
      visitante,
    );

    const insertParams = queryMock.mock.calls[2][1] as unknown[];
    expect(insertParams[4]).toBe('preliminar');
    expect(insertParams[6]).toBe(50);
    expect(insertParams[9]).toBeNull();
    expect(detalle.estadoOperativo).toBe('preliminar');
  });

  it('crear como ente_publico bloquea 403 fuera de competencia territorial', async () => {
    const queryMock = vi.mocked(dataSourceMock.query);
    queryMock
      .mockResolvedValueOnce([{ id_perfil: 62 }])
      .mockResolvedValueOnce([{ existe: true }])
      .mockResolvedValueOnce([{ competente: false }]);

    await expect(
      service.crear(
        {
          idHito: 4,
          nivelSeveridad: 'crítico',
          narrativaEvento: 'Derrumbe total en el sector norte.',
          fechaResolucion: fechaMasDias(5),
        },
        entePublico,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('crear como ente_publico sobre vía sin rutas (o dentro de competencia) crea reporte activo con verificador', async () => {
    const queryMock = vi.mocked(dataSourceMock.query);
    const fechaRes = fechaMasDias(5);
    queryMock
      .mockResolvedValueOnce([{ id_perfil: 62 }])
      .mockResolvedValueOnce([{ existe: true }])
      .mockResolvedValueOnce([{ competente: true }])
      .mockResolvedValueOnce([{ id_reporte_ruta: 21 }])
      .mockResolvedValueOnce([{ id_perfil: 62 }])
      .mockResolvedValueOnce([
        filaDetalleEjemplo({
          id_reporte_ruta: 21,
          numero_reporte: 21,
          id_hito: null,
          nombre_hito: null,
          id_infraestructura_fisica: 9,
          codigo_via: 'VIA-009',
          tipo_via: 'sendero',
          estado_operativo: 'activo',
          fecha_resolucion: `${fechaRes} 23:59:59`,
          id_ente_verifica: 3,
          ente_verifica_nombre: 'IMATUR Mérida',
        }),
      ]);

    const res = await service.crear(
      {
        idInfraestructuraFisica: 9,
        nivelSeveridad: 'crítico',
        narrativaEvento: 'Deslizamiento de tierra cubre el sendero.',
        fechaDeteccion: fechaMasDias(0),
        horaDeteccion: '08:00',
        fechaResolucion: fechaRes,
      },
      entePublico,
    );

    const insertParams = queryMock.mock.calls[3][1] as unknown[];
    expect(insertParams[4]).toBe('activo');
    expect(insertParams[9]).toBe(3);
    expect(res.tipoAfectado).toBe('via');
    expect(res.estadoOperativo).toBe('activo');
  });

  it('actualizarPreliminar permite al autor en preliminar y rechaza 403 a tercero / 409 si no es preliminar', async () => {
    const queryMock = vi.mocked(dataSourceMock.query);

    queryMock.mockResolvedValueOnce([
      {
        id_reporte_ruta: 15,
        estado_operativo: 'activo',
        id_perfil_genera: 50,
        id_hito: 4,
        id_infraestructura_fisica: null,
        fecha_deteccion: '2026-12-04 10:15:00',
        fecha_resolucion: null,
        fecha_prorroga: null,
      },
    ]);
    await expect(
      service.actualizarPreliminar(15, { nivelSeveridad: 'crítico' }, visitante),
    ).rejects.toThrow(ConflictException);

    queryMock
      .mockResolvedValueOnce([
        {
          id_reporte_ruta: 15,
          estado_operativo: 'preliminar',
          id_perfil_genera: 999,
          id_hito: 4,
          id_infraestructura_fisica: null,
          fecha_deteccion: '2026-12-04 10:15:00',
          fecha_resolucion: null,
          fecha_prorroga: null,
        },
      ])
      .mockResolvedValueOnce([{ id_perfil: 50 }]);
    await expect(
      service.actualizarPreliminar(15, { nivelSeveridad: 'crítico' }, visitante),
    ).rejects.toThrow(ForbiddenException);

    queryMock
      .mockResolvedValueOnce([
        {
          id_reporte_ruta: 15,
          estado_operativo: 'preliminar',
          id_perfil_genera: 50,
          id_hito: 4,
          id_infraestructura_fisica: null,
          fecha_deteccion: '2026-12-04 10:15:00',
          fecha_resolucion: null,
          fecha_prorroga: null,
        },
      ])
      .mockResolvedValueOnce([{ id_perfil: 50 }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id_perfil: 50 }])
      .mockResolvedValueOnce([filaDetalleEjemplo({ nivel_severidad: 'crítico' })]);

    const editado = await service.actualizarPreliminar(
      15,
      { nivelSeveridad: 'crítico', narrativaEvento: 'Narrativa corregida con detalle completo.' },
      visitante,
    );
    expect(editado.nivelSeveridad).toBe('crítico');
  });

  it('verificar exige estado preliminar y fechaResolucion >= hoy y detección', async () => {
    const queryMock = vi.mocked(dataSourceMock.query);

    queryMock
      .mockResolvedValueOnce([
        {
          id_reporte_ruta: 15,
          estado_operativo: 'preliminar',
          id_perfil_genera: 50,
          id_hito: 4,
          id_infraestructura_fisica: null,
          fecha_deteccion: '2026-12-04 10:00:00',
          fecha_resolucion: null,
          fecha_prorroga: null,
        },
      ])
      .mockResolvedValueOnce([{ competente: true }]);

    await expect(
      service.verificar(15, { fechaResolucion: '2020-01-01' }, entePublico),
    ).rejects.toThrow(BadRequestException);

    const futura = fechaMasDias(7);
    queryMock
      .mockResolvedValueOnce([
        {
          id_reporte_ruta: 15,
          estado_operativo: 'preliminar',
          id_perfil_genera: 50,
          id_hito: 4,
          id_infraestructura_fisica: null,
          fecha_deteccion: '2026-12-04 10:00:00',
          fecha_resolucion: null,
          fecha_prorroga: null,
        },
      ])
      .mockResolvedValueOnce([{ competente: true }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id_perfil: 62 }])
      .mockResolvedValueOnce([
        filaDetalleEjemplo({
          estado_operativo: 'activo',
          fecha_resolucion: `${futura} 23:59:59`,
          id_ente_verifica: 3,
        }),
      ]);

    const verificado = await service.verificar(
      15,
      { fechaResolucion: futura, nivelSeveridad: 'crítico' },
      entePublico,
    );
    expect(verificado.estadoOperativo).toBe('activo');
  });

  it('prorrogar permite extender reporte activo vencido si nueva fecha >= hoy y > fecha_resolucion [RR-41][RR-42]', async () => {
    const queryMock = vi.mocked(dataSourceMock.query);
    const nuevaProrroga = fechaMasDias(10);

    queryMock
      .mockResolvedValueOnce([
        {
          id_reporte_ruta: 15,
          estado_operativo: 'activo',
          id_perfil_genera: 50,
          id_hito: 4,
          id_infraestructura_fisica: null,
          fecha_deteccion: '2026-11-01 09:00:00',
          fecha_resolucion: '2026-11-15 23:59:59',
          fecha_prorroga: null,
        },
      ])
      .mockResolvedValueOnce([{ competente: true }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id_perfil: 62 }])
      .mockResolvedValueOnce([
        filaDetalleEjemplo({
          estado_operativo: 'activo',
          fecha_resolucion: '2026-11-15 23:59:59',
          fecha_prorroga: `${nuevaProrroga} 23:59:59`,
          justificacion_prorroga: 'Lluvias retrasaron el muro de contención.',
          esta_vencido: false,
        }),
      ]);

    const prorrogado = await service.prorrogar(
      15,
      {
        fechaProrroga: nuevaProrroga,
        justificacionProrroga: 'Lluvias retrasaron el muro de contención.',
      },
      entePublico,
    );
    expect(prorrogado.justificacionProrroga).toContain('Lluvias');
    expect(prorrogado.estaVencido).toBe(false);
  });

  it('cerrar rechaza 409 si ya está resuelto y cierra un preliminar o activo asignando id_ente_cierra [RR-45]', async () => {
    const queryMock = vi.mocked(dataSourceMock.query);

    queryMock.mockResolvedValueOnce([
      {
        id_reporte_ruta: 15,
        estado_operativo: 'resuelto',
        id_perfil_genera: 50,
        id_hito: 4,
        id_infraestructura_fisica: null,
        fecha_deteccion: '2026-12-04 10:00:00',
        fecha_resolucion: '2026-12-06 23:59:59',
        fecha_prorroga: null,
      },
    ]);
    await expect(service.cerrar(15, entePublico)).rejects.toThrow(ConflictException);

    queryMock
      .mockResolvedValueOnce([
        {
          id_reporte_ruta: 15,
          estado_operativo: 'preliminar',
          id_perfil_genera: 50,
          id_hito: 4,
          id_infraestructura_fisica: null,
          fecha_deteccion: '2026-12-04 10:00:00',
          fecha_resolucion: null,
          fecha_prorroga: null,
        },
      ])
      .mockResolvedValueOnce([{ competente: true }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id_perfil: 62 }])
      .mockResolvedValueOnce([
        filaDetalleEjemplo({
          estado_operativo: 'resuelto',
          id_ente_verifica: 3,
          id_ente_cierra: 3,
          ente_cierra_nombre: 'IMATUR Mérida',
        }),
      ]);

    const cerrado = await service.cerrar(15, entePublico);
    expect(cerrado.estadoOperativo).toBe('resuelto');
    expect(cerrado.enteCierra?.id).toBe(3);
  });
});
