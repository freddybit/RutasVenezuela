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
  ActualizarInsigniaDto,
  ActualizarRangoDto,
  CompletarRecorridoDto,
  ConsultarHitosSellablesDto,
  ConsultarInsigniasDto,
  ConsultarRangosDto,
  ConsultarRecorridosDto,
  ConsultarSellosDto,
  CrearInsigniaDto,
  CrearRangoDto,
  CrearSelloDto,
} from '../dto/pasaporte.dto.js';
import type {
  CompletarRecorridoRespuesta,
  CrearSelloRespuesta,
  HitoSellableItem,
  InsigniaCatalogoItem,
  InvalidarSelloRespuesta,
  MensajeEliminacionCatalogo,
  PasaporteCompleto,
  RangoExploradorCatalogoItem,
  RecorridoResumenItem,
  RutaCatalogoLigera,
  SelloBitacoraItem,
} from '../models/pasaporte.model.js';
import { PasaporteService } from '../services/pasaporte.service.js';

/** Controlador del Pasaporte Turístico Digital (`[VA-01]`) y catálogos (`[REQ-31]`). */
@Controller('pasaporte')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class PasaporteController {
  constructor(@Inject(PasaporteService) private readonly pasaporteService: PasaporteService) {}

  @Get('mi-pasaporte')
  @Roles(Rol.VISITANTE)
  obtenerMiPasaporte(@Req() req: RequestConUsuario): Promise<PasaporteCompleto> {
    const usuario = this.extraerUsuario(req);
    return this.pasaporteService.obtenerPasaporteVisitante(usuario.id, usuario);
  }

  @Get('visitantes/:idVisitante')
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO, Rol.VISITANTE)
  obtenerPasaporteVisitante(
    @Param('idVisitante', ParseIntPipe) idVisitante: number,
    @Req() req: RequestConUsuario,
  ): Promise<PasaporteCompleto> {
    return this.pasaporteService.obtenerPasaporteVisitante(idVisitante, this.extraerUsuario(req));
  }

  @Post('visitantes/:idVisitante/recalcular')
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.OK)
  recalcularPasaporte(
    @Param('idVisitante', ParseIntPipe) idVisitante: number,
    @Req() req: RequestConUsuario,
  ): Promise<PasaporteCompleto> {
    return this.pasaporteService.recalcularPasaporte(idVisitante, this.extraerUsuario(req));
  }

  @Get('sellos')
  @Roles(Rol.VISITANTE, Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  listarSellos(
    @Query() consulta: ConsultarSellosDto,
    @Req() req: RequestConUsuario,
  ): Promise<ResultadoPaginado<SelloBitacoraItem>> {
    return this.pasaporteService.listarSellos(consulta, this.extraerUsuario(req));
  }

  @Get('catalogos/hitos-sellables')
  @Roles(Rol.VISITANTE, Rol.ADMINISTRADOR)
  listarHitosSellables(
    @Query() consulta: ConsultarHitosSellablesDto,
    @Req() req: RequestConUsuario,
  ): Promise<HitoSellableItem[]> {
    return this.pasaporteService.listarHitosSellables(consulta, this.extraerUsuario(req));
  }

  @Post('sellos')
  @Roles(Rol.VISITANTE, Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  registrarSello(
    @Body() dto: CrearSelloDto,
    @Req() req: RequestConUsuario,
  ): Promise<CrearSelloRespuesta> {
    return this.pasaporteService.registrarSello(dto, this.extraerUsuario(req));
  }

  @Patch('sellos/:idPaso/invalidar')
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  invalidarSello(
    @Param('idPaso', ParseIntPipe) idPaso: number,
  ): Promise<InvalidarSelloRespuesta> {
    return this.pasaporteService.invalidarSello(idPaso);
  }

  @Get('recorridos')
  @Roles(Rol.VISITANTE, Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  listarRecorridos(
    @Query() consulta: ConsultarRecorridosDto,
    @Req() req: RequestConUsuario,
  ): Promise<ResultadoPaginado<RecorridoResumenItem>> {
    return this.pasaporteService.listarRecorridos(consulta, this.extraerUsuario(req));
  }

  @Post('recorridos/:idRuta/completar')
  @Roles(Rol.VISITANTE)
  @HttpCode(HttpStatus.OK)
  completarRecorrido(
    @Param('idRuta', ParseIntPipe) idRuta: number,
    @Body() dto: CompletarRecorridoDto,
    @Req() req: RequestConUsuario,
  ): Promise<CompletarRecorridoRespuesta> {
    return this.pasaporteService.completarRecorrido(idRuta, dto, this.extraerUsuario(req));
  }

  @Get('rangos')
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  listarRangos(
    @Query() consulta: ConsultarRangosDto,
  ): Promise<ResultadoPaginado<RangoExploradorCatalogoItem>> {
    return this.pasaporteService.listarRangos(consulta);
  }

  @Post('rangos')
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  crearRango(@Body() dto: CrearRangoDto): Promise<RangoExploradorCatalogoItem> {
    return this.pasaporteService.crearRango(dto);
  }

  @Patch('rangos/:id')
  @Roles(Rol.ADMINISTRADOR)
  actualizarRango(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarRangoDto,
  ): Promise<RangoExploradorCatalogoItem> {
    return this.pasaporteService.actualizarRango(id, dto);
  }

  @Delete('rangos/:id')
  @Roles(Rol.ADMINISTRADOR)
  eliminarRango(@Param('id', ParseIntPipe) id: number): Promise<MensajeEliminacionCatalogo> {
    return this.pasaporteService.eliminarRango(id);
  }

  @Get('insignias')
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  listarInsignias(
    @Query() consulta: ConsultarInsigniasDto,
  ): Promise<ResultadoPaginado<InsigniaCatalogoItem>> {
    return this.pasaporteService.listarInsignias(consulta);
  }

  @Post('insignias')
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  crearInsignia(@Body() dto: CrearInsigniaDto): Promise<InsigniaCatalogoItem> {
    return this.pasaporteService.crearInsignia(dto);
  }

  @Patch('insignias/:id')
  @Roles(Rol.ADMINISTRADOR)
  actualizarInsignia(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarInsigniaDto,
  ): Promise<InsigniaCatalogoItem> {
    return this.pasaporteService.actualizarInsignia(id, dto);
  }

  @Delete('insignias/:id')
  @Roles(Rol.ADMINISTRADOR)
  eliminarInsignia(@Param('id', ParseIntPipe) id: number): Promise<MensajeEliminacionCatalogo> {
    return this.pasaporteService.eliminarInsignia(id);
  }

  @Get('catalogos/rutas')
  @Roles(Rol.ADMINISTRADOR)
  listarRutasCatalogo(): Promise<RutaCatalogoLigera[]> {
    return this.pasaporteService.listarRutasCatalogo();
  }

  private extraerUsuario(req: RequestConUsuario): UsuarioSesion {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return req.usuario;
  }
}
