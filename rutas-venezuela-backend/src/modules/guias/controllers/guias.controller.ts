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
  ActualizarGuiaDto,
  ActualizarMiGuiaDto,
  AdscribirRutaGuiaDto,
  ConsultarGuiasDto,
  CrearGuiaDto,
  SincronizarRutasGuiaDto,
} from '../dto/guia.dto.js';
import type {
  CatalogosGuiasRespuesta,
  GuiaDetalle,
  GuiaResumen,
  MensajeDesadscripcionRuta,
  MensajeEliminacionGuia,
  MiGuiaRespuesta,
  RutaAsignadaGuiaItem,
} from '../models/guia.model.js';
import { GuiasService } from '../services/guias.service.js';

const TODOS_LOS_ROLES = [
  Rol.ADMINISTRADOR,
  Rol.ENTE_PUBLICO,
  Rol.VISITANTE,
  Rol.GUIA,
  Rol.COMERCIO,
] as const;

/** Controlador de guías turísticos, zonas `trabaja` y adscripción a rutas `sirve` (`[REQ-23]`, `[REQ-09]`, `D-31`). */
@Controller('guias')
@UseGuards(AuthBasicaGuard, RolesGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  }),
)
export class GuiasController {
  constructor(@Inject(GuiasService) private readonly guiasService: GuiasService) {}

  @Get('mi-perfil')
  @Roles(Rol.GUIA)
  obtenerMiPerfil(@Req() req: RequestConUsuario): Promise<MiGuiaRespuesta> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.guiasService.obtenerMiPerfil(req.usuario.id);
  }

  @Patch('mi-perfil')
  @Roles(Rol.GUIA)
  actualizarMiPerfil(
    @Req() req: RequestConUsuario,
    @Body() dto: ActualizarMiGuiaDto,
  ): Promise<MiGuiaRespuesta> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.guiasService.actualizarMiPerfil(req.usuario.id, dto);
  }

  @Put('mi-perfil/rutas')
  @Roles(Rol.GUIA)
  sincronizarMisRutas(
    @Req() req: RequestConUsuario,
    @Body() dto: SincronizarRutasGuiaDto,
  ): Promise<GuiaDetalle> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.guiasService.sincronizarRutasGuia(req.usuario.id, dto);
  }

  @Post('mi-perfil/rutas')
  @Roles(Rol.GUIA)
  @HttpCode(HttpStatus.CREATED)
  agregarMiRuta(
    @Req() req: RequestConUsuario,
    @Body() dto: AdscribirRutaGuiaDto,
  ): Promise<GuiaDetalle> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.guiasService.agregarRutaGuia(req.usuario.id, dto);
  }

  @Delete('mi-perfil/rutas/:idRuta')
  @Roles(Rol.GUIA)
  eliminarMiRuta(
    @Req() req: RequestConUsuario,
    @Param('idRuta', ParseIntPipe) idRuta: number,
  ): Promise<MensajeDesadscripcionRuta> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.guiasService.eliminarRutaGuia(req.usuario.id, idRuta);
  }

  @Get('catalogos')
  @Roles(...TODOS_LOS_ROLES)
  obtenerCatalogos(): Promise<CatalogosGuiasRespuesta> {
    return this.guiasService.obtenerCatalogos();
  }

  @Get()
  @Roles(...TODOS_LOS_ROLES)
  listar(@Query() consulta: ConsultarGuiasDto): Promise<ResultadoPaginado<GuiaResumen>> {
    return this.guiasService.listarGuias(consulta);
  }

  @Post()
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  crear(@Body() dto: CrearGuiaDto): Promise<GuiaDetalle> {
    return this.guiasService.crearGuia(dto);
  }

  @Get(':id/rutas')
  @Roles(...TODOS_LOS_ROLES)
  listarRutas(@Param('id', ParseIntPipe) id: number): Promise<RutaAsignadaGuiaItem[]> {
    return this.guiasService.listarRutasGuia(id);
  }

  @Put(':id/rutas')
  @Roles(Rol.ADMINISTRADOR)
  sincronizarRutas(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SincronizarRutasGuiaDto,
  ): Promise<GuiaDetalle> {
    return this.guiasService.sincronizarRutasGuia(id, dto);
  }

  @Post(':id/rutas')
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  agregarRuta(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AdscribirRutaGuiaDto,
  ): Promise<GuiaDetalle> {
    return this.guiasService.agregarRutaGuia(id, dto);
  }

  @Delete(':id/rutas/:idRuta')
  @Roles(Rol.ADMINISTRADOR)
  eliminarRuta(
    @Param('id', ParseIntPipe) id: number,
    @Param('idRuta', ParseIntPipe) idRuta: number,
  ): Promise<MensajeDesadscripcionRuta> {
    return this.guiasService.eliminarRutaGuia(id, idRuta);
  }

  @Get(':id')
  @Roles(...TODOS_LOS_ROLES)
  obtener(@Param('id', ParseIntPipe) id: number): Promise<GuiaDetalle> {
    return this.guiasService.obtenerGuia(id);
  }

  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarGuiaDto,
  ): Promise<GuiaDetalle> {
    return this.guiasService.actualizarGuia(id, dto);
  }

  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR)
  eliminar(@Param('id', ParseIntPipe) id: number): Promise<MensajeEliminacionGuia> {
    return this.guiasService.eliminarGuia(id);
  }
}
