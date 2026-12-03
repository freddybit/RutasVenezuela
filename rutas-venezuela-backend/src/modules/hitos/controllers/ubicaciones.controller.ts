import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Inject,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import type { ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import { AuthBasicaGuard } from '../../../common/guards/auth-basica.guard.js';
import { RolesGuard } from '../../../common/guards/roles.guard.js';
import {
  ActualizarUbicacionDto,
  ConsultarUbicacionesDto,
  UbicacionHitoDto,
} from '../dto/ubicacion.dto.js';
import type {
  MensajeEliminacionUbicacion,
  ResultadoObtenerOCrearUbicacion,
  UbicacionResumen,
} from '../models/hito.model.js';
import { UbicacionesService } from '../services/ubicaciones.service.js';

/** Controlador de ubicaciones geográficas tridimensionales (`[REQ-03]`, `[RR-02]`). */
@Controller('ubicaciones')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class UbicacionesController {
  constructor(
    @Inject(UbicacionesService) private readonly ubicacionesService: UbicacionesService,
  ) {}

  @Get()
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  listar(
    @Query() consulta: ConsultarUbicacionesDto,
  ): Promise<ResultadoPaginado<UbicacionResumen>> {
    return this.ubicacionesService.listarUbicaciones(consulta);
  }

  @Get(':id')
  @Roles(
    Rol.ADMINISTRADOR,
    Rol.ENTE_PUBLICO,
    Rol.VISITANTE,
    Rol.GUIA,
    Rol.COMERCIO,
  )
  obtener(@Param('id', ParseIntPipe) id: number): Promise<UbicacionResumen> {
    return this.ubicacionesService.obtenerUbicacion(id);
  }

  @Post('obtener-o-crear')
  @Roles(Rol.ADMINISTRADOR)
  async obtenerOCrear(
    @Body() dto: UbicacionHitoDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ResultadoObtenerOCrearUbicacion> {
    const resultado = await this.ubicacionesService.obtenerOCrear(dto);
    res.status(resultado.creada ? HttpStatus.CREATED : HttpStatus.OK);
    return resultado;
  }

  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarUbicacionDto,
  ): Promise<UbicacionResumen> {
    return this.ubicacionesService.actualizarUbicacion(id, dto);
  }

  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR)
  eliminar(@Param('id', ParseIntPipe) id: number): Promise<MensajeEliminacionUbicacion> {
    return this.ubicacionesService.eliminarUbicacion(id);
  }
}
