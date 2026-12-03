import {
  Controller,
  Get,
  Inject,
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
import {
  ConsultarReporteAfluenciaHitosDto,
  ConsultarReporteCoberturaRutasDto,
  ConsultarReporteExpedienteDto,
} from '../dto/reporte.dto.js';
import type {
  ReporteAfluenciaHitosRespuesta,
  ReporteCoberturaRutasRespuesta,
  ReporteExpedienteRespuesta,
} from '../models/reporte.model.js';
import { ReportesService } from '../services/reportes.service.js';

/** Controlador de reportes operativos `[REP-01]`, `[REP-02]` y `[REP-03]`. */
@Controller('reportes')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class ReportesController {
  constructor(@Inject(ReportesService) private readonly reportesService: ReportesService) {}

  @Get('expediente-visitante')
  @Roles(Rol.VISITANTE, Rol.ADMINISTRADOR)
  generarReporteExpediente(
    @Query() consulta: ConsultarReporteExpedienteDto,
    @Req() req: RequestConUsuario,
  ): Promise<ReporteExpedienteRespuesta> {
    return this.reportesService.generarReporteExpediente(consulta, this.extraerUsuario(req));
  }

  @Get('cobertura-rutas')
  @Roles(Rol.VISITANTE, Rol.GUIA, Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  generarReporteCoberturaRutas(
    @Query() consulta: ConsultarReporteCoberturaRutasDto,
    @Req() req: RequestConUsuario,
  ): Promise<ReporteCoberturaRutasRespuesta> {
    return this.reportesService.generarReporteCoberturaRutas(consulta, this.extraerUsuario(req));
  }

  @Get('afluencia-hitos')
  @Roles(Rol.ENTE_PUBLICO, Rol.ADMINISTRADOR)
  generarReporteAfluenciaHitos(
    @Query() consulta: ConsultarReporteAfluenciaHitosDto,
    @Req() req: RequestConUsuario,
  ): Promise<ReporteAfluenciaHitosRespuesta> {
    return this.reportesService.generarReporteAfluenciaHitos(consulta, this.extraerUsuario(req));
  }

  private extraerUsuario(req: RequestConUsuario): UsuarioSesion {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return req.usuario;
  }
}
