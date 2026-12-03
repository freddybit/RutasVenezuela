import type { ConfigService } from '@nestjs/config';
import type { DataSource } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VigenciaCronogramasService } from './vigencia-cronogramas.service.js';

describe('VigenciaCronogramasService', () => {
  const queryMock = vi.fn();
  const dataSourceMock = {
    query: queryMock,
  } as unknown as DataSource;

  const getConfigMock = vi.fn();
  const configServiceMock = {
    get: getConfigMock,
  } as unknown as ConfigService;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('debe invocar fn_finalizar_cronogramas_vencidos() bajo demanda y retornar cantidad', async () => {
    queryMock.mockResolvedValueOnce([{ finalizados: '2' }]);
    const service = new VigenciaCronogramasService(dataSourceMock, configServiceMock);

    const res = await service.ejecutarFinalizacionVencidos();
    expect(queryMock).toHaveBeenCalledWith(
      'SELECT fn_finalizar_cronogramas_vencidos() AS finalizados',
    );
    expect(res.cronogramasFinalizados).toBe(2);
    expect(res.ejecutadoEn).toBeTruthy();
  });

  it('no debe programar timers ni consultar en NODE_ENV=test', () => {
    getConfigMock.mockImplementation((key: string) => (key === 'NODE_ENV' ? 'test' : undefined));
    const service = new VigenciaCronogramasService(dataSourceMock, configServiceMock);

    service.onModuleInit();
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('debe ejecutar al arrancar e iniciar intervalo periódico cuando no está en test', async () => {
    getConfigMock.mockImplementation((key: string) => {
      if (key === 'NODE_ENV') return 'production';
      if (key === 'CRONOGRAMAS_VIGENCIA_INTERVALO_MS') return '1000';
      return undefined;
    });
    queryMock.mockResolvedValue([{ finalizados: '0' }]);

    const service = new VigenciaCronogramasService(dataSourceMock, configServiceMock);
    service.onModuleInit();
    await Promise.resolve();
    expect(queryMock).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1000);
    expect(queryMock).toHaveBeenCalledTimes(2);

    service.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(2000);
    expect(queryMock).toHaveBeenCalledTimes(2);
  });
});
