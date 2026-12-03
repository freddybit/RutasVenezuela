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
  ActualizarRutaDto,
  CambiarEstadoRutaDto,
  ConsultarEtaDto,
  ConsultarRutasDto,
  CrearRutaDto,
} from '../dto/ruta.dto.js';
import type {
  CatalogosRutasRespuesta,
  RutaDetalle,
  RutaPorHitoItem,
  RutaResumen,
} from '../models/ruta.model.js';
import { RutasService } from '../services/rutas.service.js';

/**
 * Controlador de rutas turísticas (`[REQ-08]`, `[REQ-09]`, `[REQ-26]`, `[REQ-27]`, `[REQ-30]`).
 */
@Controller('rutas')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class RutasController {
  constructor(@Inject(RutasService) private readonly rutasService: RutasService) {}

  @Get()
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  listar(
    @Query() consulta: ConsultarRutasDto,
    @Req() req: RequestConUsuario,
  ): Promise<ResultadoPaginado<RutaResumen>> {
    return this.rutasService.listarRutas(consulta, this.extraerUsuario(req));
  }

  @Get('catalogos/filtros')
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  obtenerCatalogos(): Promise<CatalogosRutasRespuesta> {
    return this.rutasService.obtenerCatalogos();
  }

  @Get('por-hito/:idHito')
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  listarPorHito(@Param('idHito', ParseIntPipe) idHito: number): Promise<RutaPorHitoItem[]> {
    return this.rutasService.listarRutasPorHito(idHito);
  }

  @Get(':id')
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  obtenerDetalle(
    @Param('id', ParseIntPipe) id: number,
    @Query() consultaEta: ConsultarEtaDto,
    @Req() req: RequestConUsuario,
  ): Promise<RutaDetalle> {
    return this.rutasService.obtenerRutaDetalle(id, this.extraerUsuario(req), consultaEta);
  }

  @Post()
  @Roles(Rol.ADMINISTRADOR, Rol.VISITANTE)
  @HttpCode(HttpStatus.CREATED)
  crear(@Body() dto: CrearRutaDto, @Req() req: RequestConUsuario): Promise<RutaDetalle> {
    return this.rutasService.crearRuta(dto, this.extraerUsuario(req));
  }

  @Patch(':id/estado')
  @Roles(Rol.ADMINISTRADOR, Rol.VISITANTE)
  cambiarEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CambiarEstadoRutaDto,
    @Req() req: RequestConUsuario,
  ): Promise<RutaDetalle> {
    return this.rutasService.cambiarEstadoRuta(id, dto, this.extraerUsuario(req));
  }

  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR, Rol.VISITANTE)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarRutaDto,
    @Req() req: RequestConUsuario,
  ): Promise<RutaDetalle> {
    return this.rutasService.actualizarRuta(id, dto, this.extraerUsuario(req));
  }

  @Post(':id/favorita')
  @Roles(Rol.VISITANTE)
  @HttpCode(HttpStatus.OK)
  agregarFavorita(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
  ): Promise<{ esFavorita: true; idRuta: number }> {
    return this.rutasService.agregarFavorita(id, this.extraerUsuario(req));
  }

  @Delete(':id/favorita')
  @Roles(Rol.VISITANTE)
  quitarFavorita(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
  ): Promise<{ esFavorita: false; idRuta: number }> {
    return this.rutasService.quitarFavorita(id, this.extraerUsuario(req));
  }

  private extraerUsuario(req: RequestConUsuario): UsuarioSesion {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return req.usuario;
  }
}
