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
  ActualizarExperienciaDto,
  ConsultarExperienciasDto,
  ConsultarPromocionesVigentesDto,
  CrearExperienciaDto,
} from '../dto/experiencia.dto.js';
import type {
  CatalogosExperienciasRespuesta,
  ExperienciaDetalle,
  ExperienciaResumen,
  MensajeEliminacionExperiencia,
} from '../models/experiencia.model.js';
import { ExperienciasService } from '../services/experiencias.service.js';

const TODOS_LOS_ROLES = [
  Rol.ADMINISTRADOR,
  Rol.ENTE_PUBLICO,
  Rol.VISITANTE,
  Rol.GUIA,
  Rol.COMERCIO,
] as const;

const ROLES_ESCRITURA = [Rol.ADMINISTRADOR, Rol.COMERCIO, Rol.GUIA] as const;

/** Controlador de experiencias turísticas promocionales y promociones vigentes (`[REQ-13]`..`[REQ-15]`, `[REQ-29]`, `D-32`). */
@Controller('experiencias')
@UseGuards(AuthBasicaGuard, RolesGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  }),
)
export class ExperienciasController {
  constructor(
    @Inject(ExperienciasService) private readonly experienciasService: ExperienciasService,
  ) {}

  @Get('catalogos')
  @Roles(...TODOS_LOS_ROLES)
  obtenerCatalogos(): Promise<CatalogosExperienciasRespuesta> {
    return this.experienciasService.obtenerCatalogos();
  }

  @Get('vigentes')
  @Roles(...TODOS_LOS_ROLES)
  listarVigentes(
    @Req() req: RequestConUsuario,
    @Query() consulta: ConsultarPromocionesVigentesDto,
  ): Promise<ResultadoPaginado<ExperienciaResumen>> {
    return this.experienciasService.listarPromocionesVigentes(consulta, this.extraerUsuario(req));
  }

  @Get()
  @Roles(...TODOS_LOS_ROLES)
  listar(
    @Req() req: RequestConUsuario,
    @Query() consulta: ConsultarExperienciasDto,
  ): Promise<ResultadoPaginado<ExperienciaResumen>> {
    return this.experienciasService.listarExperiencias(consulta, this.extraerUsuario(req));
  }

  @Get(':id')
  @Roles(...TODOS_LOS_ROLES)
  obtenerDetalle(@Param('id', ParseIntPipe) id: number): Promise<ExperienciaDetalle> {
    return this.experienciasService.obtenerDetalle(id);
  }

  @Post()
  @Roles(...ROLES_ESCRITURA)
  @HttpCode(HttpStatus.CREATED)
  crear(
    @Req() req: RequestConUsuario,
    @Body() dto: CrearExperienciaDto,
  ): Promise<ExperienciaDetalle> {
    return this.experienciasService.crearExperiencia(dto, this.extraerUsuario(req));
  }

  @Patch(':id/finalizar')
  @Roles(...ROLES_ESCRITURA)
  finalizar(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
  ): Promise<ExperienciaDetalle> {
    return this.experienciasService.finalizarExperiencia(id, this.extraerUsuario(req));
  }

  @Patch(':id')
  @Roles(...ROLES_ESCRITURA)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
    @Body() dto: ActualizarExperienciaDto,
  ): Promise<ExperienciaDetalle> {
    return this.experienciasService.actualizarExperiencia(id, dto, this.extraerUsuario(req));
  }

  @Delete(':id')
  @Roles(...ROLES_ESCRITURA)
  eliminar(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
  ): Promise<MensajeEliminacionExperiencia> {
    return this.experienciasService.eliminarExperiencia(id, this.extraerUsuario(req));
  }

  private extraerUsuario(req: RequestConUsuario): UsuarioSesion {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return req.usuario;
  }
}
