import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import {
  AuthBasicaGuard,
  type RequestConUsuario,
} from '../../../common/guards/auth-basica.guard.js';
import { RolesGuard } from '../../../common/guards/roles.guard.js';
import { CrearActividadDto } from '../dto/actividad.dto.js';
import { ActualizarCronogramaDto } from '../dto/cronograma.dto.js';
import type {
  ActividadDetalle,
  CronogramaDetalle,
  MensajeEliminacionCronograma,
  ResultadoFinalizacionVencidos,
} from '../models/cronograma.model.js';
import { ActividadesService } from '../services/actividades.service.js';
import { CronogramasService } from '../services/cronogramas.service.js';
import { VigenciaCronogramasService } from '../services/vigencia-cronogramas.service.js';

/** Controlador de operaciones directas sobre cronogramas (`[REQ-04]`, `D-26`). */
@Controller('cronogramas')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class CronogramasController {
  constructor(
    @Inject(CronogramasService) private readonly cronogramasService: CronogramasService,
    @Inject(ActividadesService) private readonly actividadesService: ActividadesService,
    @Inject(VigenciaCronogramasService)
    private readonly vigenciaService: VigenciaCronogramasService,
  ) {}

  @Post('finalizar-vencidos')
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.OK)
  finalizarVencidos(): Promise<ResultadoFinalizacionVencidos> {
    return this.vigenciaService.ejecutarFinalizacionVencidos();
  }

  @Get(':id')
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  obtener(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
  ): Promise<CronogramaDetalle> {
    return this.cronogramasService.obtenerPorId(id, this.extraerUsuario(req));
  }

  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarCronogramaDto,
    @Req() req: RequestConUsuario,
  ): Promise<CronogramaDetalle> {
    return this.cronogramasService.actualizar(id, dto, this.extraerUsuario(req));
  }

  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  eliminar(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
  ): Promise<MensajeEliminacionCronograma> {
    return this.cronogramasService.eliminar(id, this.extraerUsuario(req));
  }

  @Post(':id/actividades')
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  @HttpCode(HttpStatus.CREATED)
  crearActividad(
    @Param('id', ParseIntPipe) idCronograma: number,
    @Body() dto: CrearActividadDto,
    @Req() req: RequestConUsuario,
  ): Promise<ActividadDetalle> {
    return this.actividadesService.crear(idCronograma, dto, this.extraerUsuario(req));
  }

  private extraerUsuario(req: RequestConUsuario): UsuarioSesion {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return req.usuario;
  }
}
