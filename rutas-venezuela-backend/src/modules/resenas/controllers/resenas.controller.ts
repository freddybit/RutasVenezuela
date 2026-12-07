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
  ActualizarResenaDto,
  ConsultarResenasDto,
  CrearResenaDto,
  ModerarResenaDto,
} from '../dto/resena.dto.js';
import type { DestinosElegiblesResena, ResenaItem } from '../models/resena.model.js';
import { ResenasService } from '../services/resenas.service.js';

/** Controlador de Evaluaciones de Experiencia / Reseñas (`[REQ-21]`). */
@Controller('resenas')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class ResenasController {
  constructor(@Inject(ResenasService) private readonly resenasService: ResenasService) {}

  @Get()
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  listarResenas(
    @Query() consulta: ConsultarResenasDto,
    @Req() req: RequestConUsuario,
  ): Promise<ResultadoPaginado<ResenaItem>> {
    return this.resenasService.listarResenas(consulta, this.extraerUsuario(req));
  }

  @Get('elegibles')
  @Roles(Rol.VISITANTE)
  obtenerElegibles(@Req() req: RequestConUsuario): Promise<DestinosElegiblesResena> {
    return this.resenasService.obtenerElegibles(this.extraerUsuario(req));
  }

  @Post()
  @Roles(Rol.VISITANTE)
  @HttpCode(HttpStatus.CREATED)
  crearResena(
    @Body() dto: CrearResenaDto,
    @Req() req: RequestConUsuario,
  ): Promise<ResenaItem> {
    return this.resenasService.crearResena(dto, this.extraerUsuario(req));
  }

  @Patch(':id')
  @Roles(Rol.VISITANTE)
  actualizarResena(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarResenaDto,
    @Req() req: RequestConUsuario,
  ): Promise<ResenaItem> {
    return this.resenasService.actualizarResena(id, dto, this.extraerUsuario(req));
  }

  @Patch(':id/moderar')
  @Roles(Rol.ADMINISTRADOR)
  moderarResena(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ModerarResenaDto,
  ): Promise<ResenaItem> {
    return this.resenasService.moderarResena(id, dto);
  }

  private extraerUsuario(req: RequestConUsuario): UsuarioSesion {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return req.usuario;
  }
}
