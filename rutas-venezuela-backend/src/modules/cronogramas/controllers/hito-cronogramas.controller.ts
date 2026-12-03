import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseIntPipe,
  Post,
  Query,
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
import { ConsultarActividadesDto } from '../dto/actividad.dto.js';
import { ConsultarCronogramasDto, CrearCronogramaDto } from '../dto/cronograma.dto.js';
import type {
  CronogramaDetalle,
  RespuestaActividadesHito,
  RespuestaCronogramasHito,
} from '../models/cronograma.model.js';
import { ActividadesService } from '../services/actividades.service.js';
import { CronogramasService } from '../services/cronogramas.service.js';

/** Controlador anidado por hito para cronogramas y consulta de actividades (`[REQ-04]`, `[REQ-32]`, `D-05`, `D-18`). */
@Controller('hitos')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class HitoCronogramasController {
  constructor(
    @Inject(CronogramasService) private readonly cronogramasService: CronogramasService,
    @Inject(ActividadesService) private readonly actividadesService: ActividadesService,
  ) {}

  @Get(':idHito/cronogramas')
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  listarCronogramas(
    @Param('idHito', ParseIntPipe) idHito: number,
    @Query() consulta: ConsultarCronogramasDto,
    @Req() req: RequestConUsuario,
  ): Promise<RespuestaCronogramasHito> {
    return this.cronogramasService.listarPorHito(idHito, consulta, this.extraerUsuario(req));
  }

  @Post(':idHito/cronogramas')
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  @HttpCode(HttpStatus.CREATED)
  crearCronograma(
    @Param('idHito', ParseIntPipe) idHito: number,
    @Body() dto: CrearCronogramaDto,
    @Req() req: RequestConUsuario,
  ): Promise<CronogramaDetalle> {
    return this.cronogramasService.crear(idHito, dto, this.extraerUsuario(req));
  }

  @Get(':idHito/actividades')
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  listarActividades(
    @Param('idHito', ParseIntPipe) idHito: number,
    @Query() consulta: ConsultarActividadesDto,
    @Req() req: RequestConUsuario,
  ): Promise<RespuestaActividadesHito> {
    return this.actividadesService.listarPorHito(idHito, consulta, this.extraerUsuario(req));
  }

  private extraerUsuario(req: RequestConUsuario): UsuarioSesion {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return req.usuario;
  }
}
