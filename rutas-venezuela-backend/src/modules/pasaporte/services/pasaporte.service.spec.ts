import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol } from '../../../common/enums/rol.enum.js';
import { PasaporteService } from './pasaporte.service.js';

describe('PasaporteService', () => {
  const queryMock = vi.fn();

  const dataSourceMock = {
    query: queryMock,
  } as unknown as DataSource;

  let service: PasaporteService;

  beforeEach(() => {
    queryMock.mockReset();
    service = new PasaporteService(dataSourceMock);
  });

  it('debe rechazar con 403 si un visitante intenta ver el pasaporte de otro', async () => {
    await expect(
      service.obtenerPasaporteVisitante(2, { id: 1, rol: Rol.VISITANTE }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('debe construir el pasaporte completo con rangos, progreso de insignias e insignia más cercana', async () => {
    queryMock
      .mockResolvedValueOnce([
        {
          id_visitante: '1',
          cedula_pasaporte: 'V-20111222',
          nombres: 'María',
          apellidos: 'Rojas',
          estado_cuenta: 'activo',
          especificaciones_accesibilidad: null,
          id_pasaporte_turistico: '1',
          codigo_pasaporte: 'PAS-2026-0001',
          fecha_apertura: '2026-01-05T00:00:00.000Z',
          estado_pasaporte: 'activo',
          id_rango_explorador: '2',
          nombre_rango: 'Caminante',
          sellos_minimos: '2',
        },
      ])
      .mockResolvedValueOnce([
        { sellos_validos: '3', rutas_completadas: '1', estados_visitados: '2' },
      ])
      .mockResolvedValueOnce([
        { id_rango_explorador: '1', nombre_rango: 'Novato', sellos_minimos: '0' },
        { id_rango_explorador: '2', nombre_rango: 'Caminante', sellos_minimos: '2' },
        { id_rango_explorador: '3', nombre_rango: 'Explorador', sellos_minimos: '5' },
      ])
      .mockResolvedValueOnce([
        {
          id_insignia_turistica: '1',
          titulo_insignia: 'Historiador Inicial',
          descripcion: 'Visita 1 hito histórico',
          icono: 'workspace_premium',
          tipo_regla: 'categoría',
          categoria_requerida: 'histórico',
          cantidad_sellos: '1',
          id_ruta_turistica: null,
          nombre_recorrido: null,
          fecha_obtencion: '2026-02-01T10:00:00.000Z',
        },
        {
          id_insignia_turistica: '2',
          titulo_insignia: 'Ruta Centro Caracas',
          descripcion: 'Completa la ruta',
          icono: 'route',
          tipo_regla: 'ruta',
          categoria_requerida: null,
          cantidad_sellos: null,
          id_ruta_turistica: '1',
          nombre_recorrido: 'Ruta Bolivariana',
          fecha_obtencion: null,
        },
      ])
      .mockResolvedValueOnce([{ categoria: 'histórico', total: '2' }])
      .mockResolvedValueOnce([
        { id_ruta_turistica: '1', total_hitos: '3', hitos_sellados: '2', ruta_completada: false },
      ])
      .mockResolvedValueOnce([
        {
          id_hito: '5',
          nombre_hito: 'Casa Natal',
          nombre_parroquia: 'Catedral',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
        },
      ]);

    const res = await service.obtenerPasaporteVisitante(1, { id: 1, rol: Rol.VISITANTE });

    expect(res.rangoActual?.nombreRango).toBe('Caminante');
    expect(res.siguienteRango).toEqual({
      id: 3,
      nombreRango: 'Explorador',
      sellosMinimos: 5,
      sellosFaltantes: 2,
    });
    expect(res.resumen).toEqual({
      sellosValidos: 3,
      insigniasObtenidas: 1,
      totalInsignias: 2,
      rutasCompletadas: 1,
      estadosVisitados: 2,
    });
    expect(res.insigniaMasCercana?.id).toBe(2);
    expect(res.insigniaMasCercana?.hitosFaltantes[0].nombreHito).toBe('Casa Natal');
  });

  it('debe forzar idVisitante de la sesión al listar sellos como visitante', async () => {
    queryMock
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([
        {
          id_paso: '7',
          id_visitante: '1',
          nombre_visitante: 'María Rojas',
          id_hito: '4',
          nombre_hito: 'Panteón Nacional',
          categorias: ['histórico'],
          nombre_parroquia: 'Altagracia',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
          latitud: '10.511700',
          longitud: '-66.912200',
          elevacion_sobre_nivel_mar: '920.00',
          altura_dentro_estructura: '0.00',
          fecha_paso: '2026-03-14T00:00:00.000Z',
          hora_paso: '09:30:00',
          validado: true,
        },
      ]);

    const sellos = await service.listarSellos(
      { idVisitante: 99, page: 1, limit: 10 },
      { id: 1, rol: Rol.VISITANTE },
    );

    expect(queryMock).toHaveBeenNthCalledWith(1, expect.any(String), [1]);
    expect(sellos.data[0].horaPaso).toBe('09:30:00');
  });

  it('debe impedir eliminar rango inicial (0 sellos) o insignia con logros asociados', async () => {
    queryMock.mockResolvedValueOnce([
      {
        id_rango_explorador: '1',
        nombre_rango: 'Novato',
        sellos_minimos: '0',
        total_pasaportes: '0',
      },
    ]);

    await expect(service.eliminarRango(1)).rejects.toThrow(ConflictException);

    queryMock.mockResolvedValueOnce([
      {
        id_insignia_turistica: '1',
        titulo_insignia: 'Historiador',
        descripcion: 'Desc',
        icono: 'award',
        tipo_regla: 'categoría',
        categoria_requerida: 'histórico',
        cantidad_sellos: '1',
        id_ruta_turistica: null,
        nombre_recorrido: null,
        total_obtenidas: '4',
      },
    ]);

    await expect(service.eliminarInsignia(1)).rejects.toThrow(ConflictException);
  });

  it('debe validar regla [RR-66] al crear insignia por categoría sin datos completos', async () => {
    await expect(
      service.crearInsignia({
        tituloInsignia: 'Prueba',
        descripcion: 'Desc',
        tipoRegla: 'categoría',
        categoriaRequerida: '',
        cantidadSellos: 2,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('debe ejecutar fn_recalcular_pasaporte_visitante al recalcular pasaporte', async () => {
    const spyObtener = vi
      .spyOn(service, 'obtenerPasaporteVisitante')
      .mockResolvedValueOnce({} as never);
    queryMock.mockResolvedValueOnce([{ id_visitante: '1' }]).mockResolvedValueOnce([]);

    await service.recalcularPasaporte(1, { id: 1, rol: Rol.ADMINISTRADOR });

    expect(queryMock).toHaveBeenNthCalledWith(
      2,
      'SELECT fn_recalcular_pasaporte_visitante($1)',
      [1],
    );
    expect(spyObtener).toHaveBeenCalledWith(1, { id: 1, rol: Rol.ADMINISTRADOR });
  });

  it('debe estampar sello en paso y traducir duplicado uq_paso_clave a 409 Conflict', async () => {
    const spyPasaporte = vi
      .spyOn(service, 'obtenerPasaporteVisitante')
      .mockResolvedValue({} as never);

    queryMock
      .mockResolvedValueOnce([{ id_hito: '4', estado_operativo: 'disponible' }])
      .mockResolvedValueOnce([{ id_paso: '15' }])
      .mockResolvedValueOnce([
        {
          id_paso: '15',
          id_visitante: '1',
          nombre_visitante: 'María Rojas',
          id_hito: '4',
          nombre_hito: 'Panteón Nacional',
          categorias: ['histórico'],
          nombre_parroquia: 'Altagracia',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
          latitud: '10.5117',
          longitud: '-66.9122',
          elevacion_sobre_nivel_mar: '920',
          altura_dentro_estructura: '0',
          fecha_paso: '2026-12-03T00:00:00.000Z',
          hora_paso: '14:30:00',
          validado: true,
        },
      ]);

    const res = await service.registrarSello(
      { idHito: 4, fechaPaso: '2026-12-03', horaPaso: '14:30' },
      { id: 1, rol: Rol.VISITANTE },
    );

    expect(res.sello.id).toBe(15);
    expect(spyPasaporte).toHaveBeenCalledWith(1, { id: 1, rol: Rol.VISITANTE });

    queryMock
      .mockResolvedValueOnce([{ id_hito: '4', estado_operativo: 'disponible' }])
      .mockRejectedValueOnce({ code: '23505', driverError: { code: '23505' } });

    await expect(
      service.registrarSello({ idHito: 4 }, { id: 1, rol: Rol.VISITANTE }),
    ).rejects.toThrow(ConflictException);
  });

  it('debe invalidar sello por auditoría y completar recorrido del visitante', async () => {
    queryMock.mockResolvedValueOnce([{ id_paso: '9' }]);
    const inv = await service.invalidarSello(9);
    expect(inv.validado).toBe(false);

    vi.spyOn(service, 'obtenerPasaporteVisitante').mockResolvedValueOnce({} as never);
    queryMock
      .mockResolvedValueOnce([{ id_ruta_turistica: '1', estado_ruta: 'activa' }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ total: '1' }])
      .mockResolvedValueOnce([
        {
          id_ruta_turistica: '1',
          nombre_recorrido: 'Ruta Bolivariana',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
          nivel_dificultad: 'baja',
          id_visitante_creador: null,
          hitos_totales: '2',
          hitos_sellados: '2',
          completado: true,
          fecha_completado: '2026-12-03T15:00:00.000Z',
        },
      ])
      .mockResolvedValueOnce([]);

    const rec = await service.completarRecorrido(1, {}, { id: 1, rol: Rol.VISITANTE });
    expect(rec.recorrido.completado).toBe(true);
    expect(rec.recorrido.porcentajeAvance).toBe(100);
  });
});
