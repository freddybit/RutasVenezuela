import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import type { ResultadoFinalizacionVencidos } from '../models/cronograma.model.js';

const INTERVALO_DEFECTO_MS = 3_600_000; // 1 hora

/**
 * Ejecuta `fn_finalizar_cronogramas_vencidos()` al iniciar el módulo, de forma periódica
 * configurable (`CRONOGRAMAS_VIGENCIA_INTERVALO_MS`) y bajo demanda desde API (`D-26`).
 */
@Injectable()
export class VigenciaCronogramasService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(VigenciaCronogramasService.name);
  private temporizador: ReturnType<typeof setInterval> | null = null;

  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(ConfigService) private readonly configService: ConfigService,
  ) {}

  onModuleInit(): void {
    const entorno = this.configService.get<string>('NODE_ENV');
    if (entorno === 'test') {
      return;
    }

    void this.ejecutarSilencioso('arranque');

    const valorCrudo = this.configService.get<string>('CRONOGRAMAS_VIGENCIA_INTERVALO_MS');
    const intervaloMs =
      valorCrudo !== undefined && valorCrudo.trim() !== ''
        ? Number(valorCrudo)
        : INTERVALO_DEFECTO_MS;

    if (!Number.isFinite(intervaloMs) || intervaloMs <= 0) {
      return;
    }

    this.temporizador = setInterval(() => {
      void this.ejecutarSilencioso('intervalo');
    }, intervaloMs);
    this.temporizador.unref?.();
  }

  onModuleDestroy(): void {
    if (this.temporizador !== null) {
      clearInterval(this.temporizador);
      this.temporizador = null;
    }
  }

  async ejecutarFinalizacionVencidos(): Promise<ResultadoFinalizacionVencidos> {
    const filas = await this.dataSource.query<{ finalizados: string | number }[]>(
      `SELECT fn_finalizar_cronogramas_vencidos() AS finalizados`,
    );

    return {
      cronogramasFinalizados: Number(filas[0]?.finalizados ?? 0),
      ejecutadoEn: new Date().toISOString(),
    };
  }

  private async ejecutarSilencioso(origen: 'arranque' | 'intervalo'): Promise<void> {
    try {
      const resultado = await this.ejecutarFinalizacionVencidos();
      if (resultado.cronogramasFinalizados > 0) {
        this.logger.log(
          `Vigencia (${origen}): ${resultado.cronogramasFinalizados} cronograma(s) vencido(s) pasaron a Finalizado.`,
        );
      }
    } catch (error) {
      const detalle = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `No se pudo ejecutar fn_finalizar_cronogramas_vencidos() en ${origen}: ${detalle}`,
      );
    }
  }
}
