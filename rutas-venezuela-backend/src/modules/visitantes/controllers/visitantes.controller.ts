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
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import type { ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { Rol, type UsuarioSesion } from '../../../common/enums/rol.enum.js';
import {
  AuthBasicaGuard,
  type RequestConUsuario,
} from '../../../common/guards/auth-basica.guard.js';
import { RolesGuard } from '../../../common/guards/roles.guard.js';
import {
  ActualizarMiPerfilDto,
  ActualizarVisitanteAdminDto,
  CambiarEstadoVisitanteDto,
  ConsultarVisitantesDto,
  CrearVisitanteDto,
} from '../dto/visitante.dto.js';
import type {
  RegistroVisitanteRespuesta,
  VisitanteDetalle,
  VisitanteResumen,
} from '../models/visitante.model.js';
import { VisitantesService } from '../services/visitantes.service.js';

/** Controlador de registro público, perfil y gestión administrativa de visitantes (`[REQ-22]`). */
@Controller('visitantes')
export class VisitantesController {
  constructor(
    @Inject(VisitantesService) private readonly visitantesService: VisitantesService,
  ) {}

  @Post('registro')
  @HttpCode(HttpStatus.CREATED)
  registrarPublico(@Body() dto: CrearVisitanteDto): Promise<RegistroVisitanteRespuesta> {
    return this.visitantesService.registrarPublico(dto);
  }

  @Get('mi-perfil')
  @UseGuards(AuthBasicaGuard, RolesGuard)
  @Roles(Rol.VISITANTE)
  obtenerMiPerfil(@Req() req: RequestConUsuario): Promise<VisitanteDetalle> {
    const usuario = this.extraerUsuario(req);
    return this.visitantesService.obtenerMiPerfil(usuario.id);
  }

  @Patch('mi-perfil')
  @UseGuards(AuthBasicaGuard, RolesGuard)
  @Roles(Rol.VISITANTE)
  actualizarMiPerfil(
    @Body() dto: ActualizarMiPerfilDto,
    @Req() req: RequestConUsuario,
  ): Promise<VisitanteDetalle> {
    const usuario = this.extraerUsuario(req);
    return this.visitantesService.actualizarMiPerfil(usuario.id, dto);
  }

  @Get()
  @UseGuards(AuthBasicaGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  listar(@Query() consulta: ConsultarVisitantesDto): Promise<ResultadoPaginado<VisitanteResumen>> {
    return this.visitantesService.listarVisitantes(consulta);
  }

  @Get(':id')
  @UseGuards(AuthBasicaGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  obtener(@Param('id', ParseIntPipe) id: number): Promise<VisitanteDetalle> {
    return this.visitantesService.obtenerVisitante(id);
  }

  @Post()
  @UseGuards(AuthBasicaGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  crear(@Body() dto: CrearVisitanteDto): Promise<VisitanteDetalle> {
    return this.visitantesService.crearVisitanteAdmin(dto);
  }

  @Patch(':id/estado')
  @UseGuards(AuthBasicaGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  cambiarEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CambiarEstadoVisitanteDto,
  ): Promise<VisitanteDetalle> {
    return this.visitantesService.cambiarEstadoVisitante(id, dto);
  }

  @Patch(':id')
  @UseGuards(AuthBasicaGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarVisitanteAdminDto,
  ): Promise<VisitanteDetalle> {
    return this.visitantesService.actualizarVisitanteAdmin(id, dto);
  }

  private extraerUsuario(req: RequestConUsuario): UsuarioSesion {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return req.usuario;
  }
}
