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
  Put,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import type { ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import { AuthBasicaGuard, type RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { RolesGuard } from '../../../common/guards/roles.guard.js';
import {
  ActualizarComercioDto,
  ActualizarMiComercioDto,
  ConsultarComerciosDto,
  CrearComercioDto,
  SincronizarHorariosComercioDto,
} from '../dto/comercio.dto.js';
import type {
  CatalogosComerciosRespuesta,
  ComercioDetalle,
  ComercioResumen,
  MensajeEliminacionComercio,
  MiComercioRespuesta,
} from '../models/comercio.model.js';
import { ComerciosService } from '../services/comercios.service.js';

const TODOS_LOS_ROLES = [
  Rol.ADMINISTRADOR,
  Rol.ENTE_PUBLICO,
  Rol.VISITANTE,
  Rol.GUIA,
  Rol.COMERCIO,
] as const;

/** Controlador de comercios aliados, ubicación 3D y horarios `disponible` (`[REQ-24]`, `D-31`). */
@Controller('comercios')
@UseGuards(AuthBasicaGuard, RolesGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  }),
)
export class ComerciosController {
  constructor(@Inject(ComerciosService) private readonly comerciosService: ComerciosService) {}

  @Get('mi-comercio')
  @Roles(Rol.COMERCIO)
  obtenerMiComercio(@Req() req: RequestConUsuario): Promise<MiComercioRespuesta> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.comerciosService.obtenerMiComercio(req.usuario.id);
  }

  @Patch('mi-comercio')
  @Roles(Rol.COMERCIO)
  actualizarMiComercio(
    @Req() req: RequestConUsuario,
    @Body() dto: ActualizarMiComercioDto,
  ): Promise<MiComercioRespuesta> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.comerciosService.actualizarMiComercio(req.usuario.id, dto);
  }

  @Put('mi-comercio/horarios')
  @Roles(Rol.COMERCIO)
  sincronizarMisHorarios(
    @Req() req: RequestConUsuario,
    @Body() dto: SincronizarHorariosComercioDto,
  ): Promise<ComercioDetalle> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.comerciosService.sincronizarHorarios(req.usuario.id, dto, req.usuario);
  }

  @Get('catalogos')
  @Roles(...TODOS_LOS_ROLES)
  obtenerCatalogos(): Promise<CatalogosComerciosRespuesta> {
    return this.comerciosService.obtenerCatalogos();
  }

  @Get()
  @Roles(...TODOS_LOS_ROLES)
  listar(
    @Req() req: RequestConUsuario,
    @Query() consulta: ConsultarComerciosDto,
  ): Promise<ResultadoPaginado<ComercioResumen>> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.comerciosService.listarComercios(consulta, req.usuario);
  }

  @Post()
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  crear(@Body() dto: CrearComercioDto): Promise<ComercioDetalle> {
    return this.comerciosService.crearComercio(dto);
  }

  @Put(':id/horarios')
  @Roles(Rol.ADMINISTRADOR)
  sincronizarHorarios(
    @Req() req: RequestConUsuario,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SincronizarHorariosComercioDto,
  ): Promise<ComercioDetalle> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.comerciosService.sincronizarHorarios(id, dto, req.usuario);
  }

  @Get(':id')
  @Roles(...TODOS_LOS_ROLES)
  obtener(
    @Req() req: RequestConUsuario,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ComercioDetalle> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.comerciosService.obtenerComercio(id, req.usuario);
  }

  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR)
  actualizar(
    @Req() req: RequestConUsuario,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarComercioDto,
  ): Promise<ComercioDetalle> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.comerciosService.actualizarComercio(id, dto, req.usuario);
  }

  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR)
  eliminar(@Param('id', ParseIntPipe) id: number): Promise<MensajeEliminacionComercio> {
    return this.comerciosService.eliminarComercio(id);
  }
}
