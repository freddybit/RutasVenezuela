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
import { AuthBasicaGuard, type RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { RolesGuard } from '../../../common/guards/roles.guard.js';
import {
  ActualizarHitoDto,
  CambiarEstadoHitoDto,
  ConsultarCategoriasHitoDto,
  ConsultarHitosDto,
  ConsultarMismaCoordenadaDto,
  CrearHitoDto,
  VerificarNombreHitoDto,
} from '../dto/hito.dto.js';
import type {
  CategoriaHitoConteo,
  HitoDetalle,
  HitoResumen,
  MensajeEliminacionHito,
  RespuestaCambioEstadoHito,
  RespuestaMismaCoordenada,
  VerificacionNombreHito,
} from '../models/hito.model.js';
import { HitosService } from '../services/hitos.service.js';

/** Controlador de hitos patrimoniales (`[REQ-02]`, `D-18`, `D-20`). */
@Controller('hitos')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class HitosController {
  constructor(@Inject(HitosService) private readonly hitosService: HitosService) {}

  @Get('categorias')
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  listarCategorias(
    @Query() consulta: ConsultarCategoriasHitoDto,
  ): Promise<{ data: CategoriaHitoConteo[] }> {
    return this.hitosService.listarCategorias(consulta);
  }

  @Get('verificar-nombre')
  @Roles(Rol.ADMINISTRADOR)
  verificarNombre(@Query() consulta: VerificarNombreHitoDto): Promise<VerificacionNombreHito> {
    return this.hitosService.verificarNombre(consulta);
  }

  @Get('misma-coordenada')
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  buscarMismaCoordenada(
    @Query() consulta: ConsultarMismaCoordenadaDto,
  ): Promise<RespuestaMismaCoordenada> {
    return this.hitosService.buscarMismaCoordenada(consulta);
  }

  @Get()
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  listar(
    @Query() consulta: ConsultarHitosDto,
    @Req() req: RequestConUsuario,
  ): Promise<ResultadoPaginado<HitoResumen>> {
    return this.hitosService.listarHitos(consulta, this.extraerUsuario(req));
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
  ): Promise<HitoDetalle> {
    return this.hitosService.obtenerHito(id, this.extraerUsuario(req));
  }

  @Post()
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  crear(@Body() dto: CrearHitoDto, @Req() req: RequestConUsuario): Promise<HitoDetalle> {
    return this.hitosService.crearHito(dto, this.extraerUsuario(req));
  }

  @Patch(':id/estado')
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  cambiarEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CambiarEstadoHitoDto,
    @Req() req: RequestConUsuario,
  ): Promise<RespuestaCambioEstadoHito> {
    return this.hitosService.cambiarEstado(id, dto, this.extraerUsuario(req));
  }

  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarHitoDto,
    @Req() req: RequestConUsuario,
  ): Promise<RespuestaCambioEstadoHito> {
    return this.hitosService.actualizarHito(id, dto, this.extraerUsuario(req));
  }

  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR)
  eliminar(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
  ): Promise<MensajeEliminacionHito> {
    return this.hitosService.eliminarHitoLogico(id, this.extraerUsuario(req));
  }

  private extraerUsuario(req: RequestConUsuario): UsuarioSesion {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return req.usuario;
  }
}
