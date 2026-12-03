import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseIntPipe,
  Patch,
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
import { ActualizarActividadDto, ConsultarTiposActividadDto } from '../dto/actividad.dto.js';
import type {
  ActividadDetalle,
  MensajeEliminacionActividad,
  TipoActividadConteo,
} from '../models/cronograma.model.js';
import { ActividadesService } from '../services/actividades.service.js';

/** Controlador de operaciones directas sobre actividades culturales (`[REQ-04]`, `D-06`, `D-17`). */
@Controller('actividades')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class ActividadesController {
  constructor(
    @Inject(ActividadesService) private readonly actividadesService: ActividadesService,
  ) {}

  @Get('tipos')
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  listarTipos(
    @Query() consulta: ConsultarTiposActividadDto,
  ): Promise<{ data: TipoActividadConteo[] }> {
    return this.actividadesService.listarTipos(consulta);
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
  ): Promise<ActividadDetalle> {
    return this.actividadesService.obtenerPorId(id, this.extraerUsuario(req));
  }

  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarActividadDto,
    @Req() req: RequestConUsuario,
  ): Promise<ActividadDetalle> {
    return this.actividadesService.actualizar(id, dto, this.extraerUsuario(req));
  }

  @Patch(':id/cancelar')
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  cancelar(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
  ): Promise<ActividadDetalle> {
    return this.actividadesService.cancelar(id, this.extraerUsuario(req));
  }

  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  eliminar(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
  ): Promise<MensajeEliminacionActividad> {
    return this.actividadesService.eliminar(id, this.extraerUsuario(req));
  }

  private extraerUsuario(req: RequestConUsuario): UsuarioSesion {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return req.usuario;
  }
}
