import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol } from '../../../common/enums/rol.enum.js';
import { ReportesService } from './reportes.service.js';

describe('ReportesService', () => {
  const queryMock = vi.fn();

  const dataSourceMock = {
    query: queryMock,
  } as unknown as DataSource;

  let service: ReportesService;

  beforeEach(() => {
    queryMock.mockReset();
    service = new ReportesService(dataSourceMock);
  });

  it('debe generar [REP-01] expediente del visitante forzado al id en sesión para rol visitante', async () => {
    queryMock
      .mockResolvedValueOnce([
        {
          id_visitante: '1',
          cedula_pasaporte: 'V-18456723',
          nombres: 'Carlos',
          apellidos: 'Pérez',
          pais_origen: 'Venezuela',
          idioma_nativo: 'Español',
          telefono_emergencia: '+58-414-0000001',
          grupo_sanguineo: 'O+',
          especificaciones_accesibilidad: 'Rampa preferencial',
          estado_cuenta: 'activo',
          id_pasaporte_turistico: '1',
          codigo_pasaporte: 'PAS-2026-0001',
          fecha_apertura: '2026-01-05T00:00:00.000Z',
          estado_pasaporte: 'activo',
          nombre_rango: 'Explorador',
        },
      ])
      .mockResolvedValueOnce([{ sellos_validos: '5', rutas_completadas: '1', estados_visitados: '2' }])
      .mockResolvedValueOnce([
        {
          id_insignia_turistica: '1',
          titulo_insignia: 'Historiador',
          tipo_regla: 'categoría',
          categoria_requerida: 'histórico',
          nombre_recorrido: null,
          fecha_obtencion: '2026-03-10T00:00:00.000Z',
        },
      ])
      .mockResolvedValueOnce([
        {
          id_paso: '10',
          fecha_paso: '2026-03-14T00:00:00.000Z',
          hora_paso: '10:00:00',
          id_hito: '1',
          nombre_hito: 'Panteón Nacional',
          nombre_parroquia: 'Altagracia',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
          categorias: ['histórico'],
          latitud: '10.5117',
          longitud: '-66.9122',
          elevacion_sobre_nivel_mar: '920',
          altura_dentro_estructura: '0',
          validado: true,
        },
      ]);

    const res = await service.generarReporteExpediente(
      { idVisitante: 99, soloValidos: 'true' },
      { id: 1, rol: Rol.VISITANTE },
    );

    expect(queryMock).toHaveBeenNthCalledWith(1, expect.any(String), [1]);
    expect(res.expediente.grupoSanguineo).toBe('O+');
    expect(res.pasaporte.rangoActual).toBe('Explorador');
    expect(res.sellos3D[0].elevacionSobreNivelMar).toBe(920);
  });

  it('debe generar [REP-02] auditoría de cobertura de rutas con secuencia unificada y promedios', async () => {
    queryMock
      .mockResolvedValueOnce([
        { id_visitante: '1', nombre_completo: 'Carlos Pérez', cedula_pasaporte: 'V-18456723' },
      ])
      .mockResolvedValueOnce([
        {
          id_ruta_turistica: '1',
          nombre_recorrido: 'Ruta Bolivariana',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
          id_visitante_creador: null,
          nivel_dificultad: 'baja',
          duracion: '3.0',
          recorridos_realizados: '4',
        },
      ])
      .mockResolvedValueOnce([{ id_ruta_turistica: '1', categoria: 'histórico' }])
      .mockResolvedValueOnce([
        { id_ruta_turistica: '1', orden: '1', tipo: 'parada', id_hito: null, nombre: 'Capitolio' },
        { id_ruta_turistica: '1', orden: '2', tipo: 'hito', id_hito: '1', nombre: 'Panteón' },
        { id_ruta_turistica: '1', orden: '3', tipo: 'hito', id_hito: '2', nombre: 'Casa Natal' },
      ])
      .mockResolvedValueOnce([{ id_hito: '1' }])
      .mockResolvedValueOnce([]);

    const res = await service.generarReporteCoberturaRutas({}, { id: 1, rol: Rol.VISITANTE });

    expect(res.totales.totalRutas).toBe(1);
    expect(res.totales.promedioCobertura).toBe(50);
    expect(res.rutas[0].secuencia).toHaveLength(3);
    expect(res.rutas[0].hitosVisitados).toBe(1);
  });

  it('debe generar [REP-03] catálogo 3D con co-ubicaciones y afluencia filtrada por competencia', async () => {
    queryMock
      .mockResolvedValueOnce([
        {
          id_hito: '10',
          nombre_hito: 'Mirador Torre Este',
          nombre_parroquia: 'Catedral',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
          categorias: ['arquitectura'],
          estado_operativo: 'disponible',
          libre_acceso: false,
          latitud: '10.500000',
          longitud: '-66.900000',
          elevacion_sobre_nivel_mar: '900',
          altura_dentro_estructura: '35',
          total_sellos_presenciales: '12',
        },
      ])
      .mockResolvedValueOnce([
        {
          id_hito: '10',
          nombre_hito: 'Mirador Torre Este',
          latitud: '10.500000',
          longitud: '-66.900000',
          altura_dentro_estructura: '35',
        },
        {
          id_hito: '11',
          nombre_hito: 'Galería Planta Baja',
          latitud: '10.500000',
          longitud: '-66.900000',
          altura_dentro_estructura: '0',
        },
      ]);

    const res = await service.generarReporteAfluenciaHitos(
      { soloMismaCoordenada: 'true' },
      { id: 2, rol: Rol.ENTE_PUBLICO },
    );

    expect(res.filtros.competencia).toBe('mia');
    expect(res.totales.totalSellosPresenciales).toBe(12);
    expect(res.hitos[0].hitosMismaCoordenadaHorizontal[0].nombreHito).toBe('Galería Planta Baja');
  });
});
