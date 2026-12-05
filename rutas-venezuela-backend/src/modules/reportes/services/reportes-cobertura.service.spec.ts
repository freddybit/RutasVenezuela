import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rol } from '../../../common/enums/rol.enum.js';
import { ReportesCoberturaService } from './reportes-cobertura.service.js';

describe('ReportesCoberturaService', () => {
  const queryMock = vi.fn();

  const dataSourceMock = {
    query: queryMock,
  } as unknown as DataSource;

  let service: ReportesCoberturaService;

  beforeEach(() => {
    queryMock.mockReset();
    service = new ReportesCoberturaService(dataSourceMock);
  });

  it('debe generar [REP-04] conservando parroquias sin hitos, aplicando competencia D-20 y filtro soloSinHitos sin alterar KPIs', async () => {
    queryMock.mockResolvedValueOnce([
      {
        id_estado: '1',
        nombre_estado: 'Distrito Capital',
        id_municipio: '1',
        nombre_municipio: 'Libertador',
        id_parroquia: '10',
        nombre_parroquia: 'San Agustín',
        total_hitos: '0',
        disponibles: '0',
        en_restauracion: '0',
        clausurados: '0',
        cerrados: '0',
      },
      {
        id_estado: '1',
        nombre_estado: 'Distrito Capital',
        id_municipio: '1',
        nombre_municipio: 'Libertador',
        id_parroquia: '11',
        nombre_parroquia: 'Altagracia',
        total_hitos: '3',
        disponibles: '2',
        en_restauracion: '1',
        clausurados: '0',
        cerrados: '0',
      },
    ]);

    const res = await service.generarReporteCoberturaTerritorial(
      { estadoOperativo: 'disponible', soloSinHitos: 'true' },
      { id: 5, rol: Rol.ENTE_PUBLICO },
    );

    expect(queryMock).toHaveBeenCalledWith(
      expect.stringContaining('LEFT JOIN hito h ON h.id_parroquia = pa.id_parroquia AND h.estado_operativo = $1'),
      ['disponible', 5],
    );
    expect(res.filtros.competencia).toBe('mia');
    expect(res.filtros.soloSinHitos).toBe(true);
    expect(res.totales.totalParroquias).toBe(2);
    expect(res.totales.parroquiasSinHitos).toBe(1);
    expect(res.totales.porcentajeCoberturaParroquial).toBe(50);
    expect(res.totales.totalHitos).toBe(3);
    expect(res.resumenEstados[0].totalMunicipios).toBe(1);
    expect(res.resumenMunicipios[0].porcentajeCobertura).toBe(50);
    expect(res.parroquias).toHaveLength(1);
    expect(res.parroquias[0].parroquia).toBe('San Agustín');
    expect(res.parroquias[0].sinHitos).toBe(true);
  });

  it('debe generar [REP-05] priorizando hitos sin puntos de anclaje RA, detalle 3D y cobertura por municipio', async () => {
    queryMock
      .mockResolvedValueOnce([
        {
          id_hito: '12',
          nombre_hito: 'Casa Natal del Libertador',
          id_estado: '1',
          nombre_estado: 'Distrito Capital',
          id_municipio: '1',
          nombre_municipio: 'Libertador',
          nombre_parroquia: 'Catedral',
          categorias: ['histórico', 'museo'],
          estado_operativo: 'disponible',
          cantidad_puntos_ra: '0',
          codigos_recursos_3d: [],
        },
        {
          id_hito: '15',
          nombre_hito: 'Teatro Teresa Carreño',
          id_estado: '1',
          nombre_estado: 'Distrito Capital',
          id_municipio: '1',
          nombre_municipio: 'Libertador',
          nombre_parroquia: 'San Agustín',
          categorias: ['arquitectura'],
          estado_operativo: 'disponible',
          cantidad_puntos_ra: '2',
          codigos_recursos_3d: ['ttc-fachada.glb', 'ttc-sala.glb'],
        },
      ])
      .mockResolvedValueOnce([
        {
          id_punto_geoespacial: '4',
          id_hito: '15',
          latitud: '10.500710',
          longitud: '-66.897590',
          altitud_respecto_suelo: '1.50',
          azimut: '45.000',
          inclinacion: '0.000',
          rotacion: '90.000',
          radio_efectivo: '15.00',
          escala_visualizacion: '1.000',
          recurso_tridimensional: 'ttc-fachada.glb',
        },
      ]);

    const res = await service.generarReporteCoberturaRa(
      { soloSinAnclajes: 'true' },
      { id: 1, rol: Rol.ADMINISTRADOR },
    );

    expect(res.filtros.competencia).toBe('todas');
    expect(res.totales.totalHitos).toBe(2);
    expect(res.totales.hitosConRa).toBe(1);
    expect(res.totales.hitosSinRa).toBe(1);
    expect(res.totales.hitosDisponiblesSinRa).toBe(1);
    expect(res.totales.totalPuntosAnclaje).toBe(2);
    expect(res.totales.porcentajeCoberturaRa).toBe(50);
    expect(res.resumenMunicipios[0].porcentajeCoberturaRa).toBe(50);
    expect(res.hitos).toHaveLength(1);
    expect(res.hitos[0].nombreHito).toBe('Casa Natal del Libertador');
  });

  it('debe generar [REP-06] forzando id_visitante de sesión, evitando doble conteo y devolviendo bloques complementarios', async () => {
    queryMock
      .mockResolvedValueOnce([
        {
          id_visitante: '1',
          id_perfil: '25',
          cedula_pasaporte: 'V-27561556',
          nombres: 'María Fernanda',
          apellidos: 'Rojas',
          estado_cuenta: 'activo',
          codigo_pasaporte: 'RV-P-004127',
        },
      ])
      .mockResolvedValueOnce([
        {
          id_recorrido: '10',
          id_ruta_turistica: '2',
          nombre_recorrido: 'Ruta del Cacao',
          nombre_municipio: 'Brión',
          nombre_estado: 'Miranda',
          completado: true,
          fecha_referencia: '2026-10-20',
        },
      ])
      .mockResolvedValueOnce([
        {
          id_paso: '101',
          id_hito: '5',
          nombre_hito: 'Panteón Nacional',
          nombre_parroquia: 'Altagracia',
          nombre_municipio: 'Libertador',
          nombre_estado: 'Distrito Capital',
          fecha_paso: '2026-10-18',
          hora_paso: '10:30:00',
        },
      ])
      .mockResolvedValueOnce([
        {
          id_credencial_digital: '50',
          codigo_credencial: 'RV-4HT10',
          fecha_credencial: '2026-10-18',
          hora_credencial: '10:00:00',
          monto_abonado: '300.00',
          cantidad_beneficiarios: '2',
          estado_pase: 'canjeado',
          id_hito: '5',
          nombre_hito: 'Panteón Nacional',
          ubicacion_hito: 'Altagracia, Libertador (Distrito Capital)',
          id_experiencia_turistica: null,
          titulo_experiencia: null,
          id_ruta_turistica: null,
          nombre_recorrido: null,
          ubicacion_ruta: null,
          fecha_hora_canje: '2026-10-18T10:15:00.000Z',
        },
        {
          id_credencial_digital: '51',
          codigo_credencial: 'RV-EXP01',
          fecha_credencial: '2026-10-22',
          hora_credencial: '14:00:00',
          monto_abonado: '450.00',
          cantidad_beneficiarios: '1',
          estado_pase: 'emitido',
          id_hito: null,
          nombre_hito: null,
          ubicacion_hito: null,
          id_experiencia_turistica: '8',
          titulo_experiencia: 'Tour Cacao',
          id_ruta_turistica: '99',
          nombre_recorrido: 'Otra Ruta',
          ubicacion_ruta: 'Acevedo (Miranda)',
          fecha_hora_canje: null,
        },
        {
          id_credencial_digital: '52',
          codigo_credencial: 'RV-CANC',
          fecha_credencial: '2026-10-25',
          hora_credencial: '16:00:00',
          monto_abonado: '999.00',
          cantidad_beneficiarios: '1',
          estado_pase: 'cancelado',
          id_hito: '5',
          nombre_hito: 'Panteón Nacional',
          ubicacion_hito: 'Altagracia, Libertador (Distrito Capital)',
          id_experiencia_turistica: null,
          titulo_experiencia: null,
          id_ruta_turistica: null,
          nombre_recorrido: null,
          ubicacion_ruta: null,
          fecha_hora_canje: null,
        },
      ])
      .mockResolvedValueOnce([
        {
          id_evaluacion_experiencia: '7',
          codigo_resenia: 'RES-00012',
          calificacion: '5',
          indice_seguridad: '4',
          fecha_emision: '2026-10-18',
          estado_resenia: 'visible',
          id_hito: '5',
          nombre_hito: 'Panteón Nacional',
          id_ruta_turistica: null,
          nombre_recorrido: null,
        },
      ])
      .mockResolvedValueOnce([
        {
          id_reporte_ruta: '3',
          numero_reporte: '14',
          fecha_deteccion: '2026-10-19',
          estado_operativo: 'activo',
          nivel_severidad: 'medio',
          id_hito: null,
          nombre_hito: null,
          codigo_via: 'VIA-DC-001',
        },
      ]);

    const res = await service.generarReporteHistorialVisitante(
      { idVisitante: 999, desde: '2026-10-01', hasta: '2026-10-31' },
      { id: 1, rol: Rol.VISITANTE },
    );

    expect(queryMock).toHaveBeenNthCalledWith(1, expect.any(String), [1]);
    expect(queryMock).toHaveBeenNthCalledWith(6, expect.any(String), [25, '2026-10-01', '2026-10-31']);
    expect(res.visitante.codigoPasaporte).toBe('RV-P-004127');
    expect(res.totales.rutasCompletadas).toBe(1);
    expect(res.totales.hitosVisitados).toBe(1);
    expect(res.totales.credencialesEmitidas).toBe(3);
    expect(res.totales.credencialesCanjeadas).toBe(1);
    expect(res.totales.evaluacionesEmitidas).toBe(1);
    expect(res.totales.incidenciasReportadas).toBe(1);
    // 300 + 450 = 750 (excluye la cancelada de 999)
    expect(res.totales.montoTotalAbonado).toBe(750);
    expect(res.meses).toHaveLength(1);
    expect(res.meses[0].claveMes).toBe('2026-10');
    expect(res.meses[0].etiquetaMes).toBe('Octubre 2026');
    expect(res.meses[0].montoAbonado).toBe(750);
    expect(res.credenciales).toHaveLength(3);
    expect(res.resenas).toHaveLength(1);
    expect(res.incidenciasReportadas).toHaveLength(1);
  });

  it('debe rechazar rango inválido desde > hasta y visitante inexistente en [REP-06]', async () => {
    await expect(
      service.generarReporteHistorialVisitante(
        { desde: '2026-11-01', hasta: '2026-10-01' },
        { id: 1, rol: Rol.VISITANTE },
      ),
    ).rejects.toThrow(BadRequestException);

    queryMock.mockResolvedValueOnce([]);
    await expect(
      service.generarReporteHistorialVisitante(
        { idVisitante: 999 },
        { id: 1, rol: Rol.ADMINISTRADOR },
      ),
    ).rejects.toThrow(NotFoundException);
  });
});
