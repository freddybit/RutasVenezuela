import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import type { ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import { AuthBasicaGuard, type RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { RolesGuard } from '../../../common/guards/roles.guard.js';
import {
  ActualizarIncidenciaPreliminarDto,
  CrearIncidenciaDto,
  ListarIncidenciasQueryDto,
  ProrrogarIncidenciaDto,
  VerificarIncidenciaDto,
} from '../dto/incidencia.dto.js';
import type {
  CatalogosIncidencias,
  IncidenciaDetalle,
  IncidenciaResumen,
} from '../models/incidencia.model.js';
import { IncidenciasService } from '../services/incidencias.service.js';

const TODOS_LOS_ROLES = [
  Rol.ADMINISTRADOR,
  Rol.ENTE_PUBLICO,
  Rol.VISITANTE,
  Rol.GUIA,
  Rol.COMERCIO,
] as const;

const ROLES_GENERADORES = [Rol.VISITANTE, Rol.GUIA, Rol.ENTE_PUBLICO] as const;

/** Controlador de reportes de incidencias en ruta (`[REQ-18]`, `[REQ-19]`, `D-33`). */
@Controller('incidencias')
@UseGuards(AuthBasicaGuard, RolesGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  }),
)
export class IncidenciasController {
  constructor(
    @Inject(IncidenciasService) private readonly incidenciasService: IncidenciasService,
  ) {}

  @Get('catalogos')
  @Roles(...TODOS_LOS_ROLES)
  obtenerCatalogos(): Promise<CatalogosIncidencias> {
    return this.incidenciasService.obtenerCatalogos();
  }

  @Get()
  @Roles(...TODOS_LOS_ROLES)
  listar(
    @Req() req: RequestConUsuario,
    @Query() consulta: ListarIncidenciasQueryDto,
  ): Promise<ResultadoPaginado<IncidenciaResumen>> {
    return this.incidenciasService.listar(consulta, this.extraerUsuario(req));
  }

  @Get(':id')
  @Roles(...TODOS_LOS_ROLES)
  obtenerPorId(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
  ): Promise<IncidenciaDetalle> {
    return this.incidenciasService.obtenerPorId(id, this.extraerUsuario(req));
  }

  @Post()
  @Roles(...ROLES_GENERADORES)
  @HttpCode(HttpStatus.CREATED)
  crear(
    @Req() req: RequestConUsuario,
    @Body() dto: CrearIncidenciaDto,
  ): Promise<IncidenciaDetalle> {
    return this.incidenciasService.crear(dto, this.extraerUsuario(req));
  }

  @Patch(':id')
  @Roles(...ROLES_GENERADORES)
  actualizarPreliminar(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
    @Body() dto: ActualizarIncidenciaPreliminarDto,
  ): Promise<IncidenciaDetalle> {
    return this.incidenciasService.actualizarPreliminar(id, dto, this.extraerUsuario(req));
  }

  @Patch(':id/verificar')
  @Roles(Rol.ENTE_PUBLICO)
  verificar(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
    @Body() dto: VerificarIncidenciaDto,
  ): Promise<IncidenciaDetalle> {
    return this.incidenciasService.verificar(id, dto, this.extraerUsuario(req));
  }

  @Patch(':id/prorrogar')
  @Roles(Rol.ENTE_PUBLICO)
  prorrogar(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
    @Body() dto: ProrrogarIncidenciaDto,
  ): Promise<IncidenciaDetalle> {
    return this.incidenciasService.prorrogar(id, dto, this.extraerUsuario(req));
  }

  @Patch(':id/cerrar')
  @Roles(Rol.ENTE_PUBLICO)
  cerrar(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
  ): Promise<IncidenciaDetalle> {
    return this.incidenciasService.cerrar(id, this.extraerUsuario(req));
  }

  private extraerUsuario(req: RequestConUsuario): UsuarioSesion {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no autenticada.');
    }
    return req.usuario;
  }
}
