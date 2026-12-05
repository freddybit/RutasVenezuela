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
  ConsultarReporteCoberturaRaDto,
  ConsultarReporteCoberturaTerritorialDto,
  ConsultarReporteHistorialVisitanteDto,
} from '../dto/reporte-cobertura.dto.js';
import type {
  ReporteCoberturaRaRespuesta,
  ReporteCoberturaTerritorialRespuesta,
  ReporteHistorialVisitanteRespuesta,
} from '../models/reporte-cobertura.model.js';
import { ReportesCoberturaService } from '../services/reportes-cobertura.service.js';

/** Controlador de reportes `[REP-04]`, `[REP-05]` y `[REP-06]` (`D-35`). */
@Controller('reportes')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class ReportesCoberturaController {
  constructor(
    @Inject(ReportesCoberturaService)
    private readonly reportesCoberturaService: ReportesCoberturaService,
  ) {}

  @Get('cobertura-territorial')
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  generarReporteCoberturaTerritorial(
    @Query() consulta: ConsultarReporteCoberturaTerritorialDto,
    @Req() req: RequestConUsuario,
  ): Promise<ReporteCoberturaTerritorialRespuesta> {
    return this.reportesCoberturaService.generarReporteCoberturaTerritorial(
      consulta,
      this.extraerUsuario(req),
    );
  }

  @Get('cobertura-ra')
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  generarReporteCoberturaRa(
    @Query() consulta: ConsultarReporteCoberturaRaDto,
    @Req() req: RequestConUsuario,
  ): Promise<ReporteCoberturaRaRespuesta> {
    return this.reportesCoberturaService.generarReporteCoberturaRa(
      consulta,
      this.extraerUsuario(req),
    );
  }

  @Get('historial-visitante')
  @Roles(Rol.VISITANTE, Rol.ADMINISTRADOR)
  generarReporteHistorialVisitante(
    @Query() consulta: ConsultarReporteHistorialVisitanteDto,
    @Req() req: RequestConUsuario,
  ): Promise<ReporteHistorialVisitanteRespuesta> {
    return this.reportesCoberturaService.generarReporteHistorialVisitante(
      consulta,
      this.extraerUsuario(req),
    );
  }

  private extraerUsuario(req: RequestConUsuario): UsuarioSesion {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return req.usuario;
  }
}
