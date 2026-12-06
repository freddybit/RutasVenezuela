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
  CanjearCredencialDto,
  ConsultarCredencialesDto,
  CrearCredencialDto,
} from '../dto/credencial.dto.js';
import type {
  CatalogosDestinosCredencial,
  CredencialItem,
  VerificacionCredencialRespuesta,
} from '../models/credencial.model.js';
import { CredencialesService } from '../services/credenciales.service.js';

/** Controlador de Credenciales Digitales (`[REQ-16]`, `[REQ-17]`, `[REQ-29]`). */
@Controller('credenciales')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class CredencialesController {
  constructor(
    @Inject(CredencialesService) private readonly credencialesService: CredencialesService,
  ) {}

  @Get()
  @Roles(Rol.VISITANTE, Rol.GUIA, Rol.COMERCIO, Rol.ADMINISTRADOR)
  listarCredenciales(
    @Query() consulta: ConsultarCredencialesDto,
    @Req() req: RequestConUsuario,
  ): Promise<ResultadoPaginado<CredencialItem>> {
    return this.credencialesService.listarCredenciales(consulta, this.extraerUsuario(req));
  }

  @Get('catalogos/destinos')
  @Roles(Rol.VISITANTE, Rol.ADMINISTRADOR)
  obtenerCatalogosDestinos(): Promise<CatalogosDestinosCredencial> {
    return this.credencialesService.obtenerCatalogosDestinos();
  }

  @Get('verificar/:codigo')
  @Roles(Rol.GUIA, Rol.COMERCIO, Rol.ADMINISTRADOR)
  verificarPorCodigo(
    @Param('codigo') codigo: string,
    @Req() req: RequestConUsuario,
  ): Promise<VerificacionCredencialRespuesta> {
    return this.credencialesService.verificarPorCodigo(codigo, this.extraerUsuario(req));
  }

  @Post()
  @Roles(Rol.VISITANTE, Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  emitirCredencial(
    @Body() dto: CrearCredencialDto,
    @Req() req: RequestConUsuario,
  ): Promise<CredencialItem> {
    return this.credencialesService.emitirCredencial(dto, this.extraerUsuario(req));
  }

  @Post(':codigo/canjear')
  @Roles(Rol.GUIA, Rol.COMERCIO)
  @HttpCode(HttpStatus.OK)
  canjearPorCodigo(
    @Param('codigo') codigo: string,
    @Body() dto: CanjearCredencialDto,
    @Req() req: RequestConUsuario,
  ): Promise<CredencialItem> {
    return this.credencialesService.canjearPorCodigo(codigo, dto, this.extraerUsuario(req));
  }

  @Patch(':id/cancelar')
  @Roles(Rol.VISITANTE, Rol.GUIA, Rol.COMERCIO, Rol.ADMINISTRADOR)
  cancelarCredencial(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestConUsuario,
  ): Promise<CredencialItem> {
    return this.credencialesService.cancelarCredencial(id, this.extraerUsuario(req));
  }

  @Patch(':id/vencer')
  @Roles(Rol.ADMINISTRADOR)
  marcarVencida(@Param('id', ParseIntPipe) id: number): Promise<CredencialItem> {
    return this.credencialesService.marcarVencida(id);
  }

  private extraerUsuario(req: RequestConUsuario): UsuarioSesion {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return req.usuario;
  }
}
