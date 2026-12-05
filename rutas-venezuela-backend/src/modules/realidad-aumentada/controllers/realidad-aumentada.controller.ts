import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import { AuthBasicaGuard } from '../../../common/guards/auth-basica.guard.js';
import { RolesGuard } from '../../../common/guards/roles.guard.js';
import { ConsultaProximidadDto } from '../dto/consulta-proximidad.dto.js';
import { ActualizarPuntoDto, ConsultarPuntosDto, CrearPuntoDto } from '../dto/punto-anclaje.dto.js';
import { RealidadAumentadaService } from '../services/realidad-aumentada.service.js';

@Controller('ra')
@UseGuards(AuthBasicaGuard, RolesGuard)
@Roles(Rol.ADMINISTRADOR)
export class RealidadAumentadaController {
  constructor(
    @Inject(RealidadAumentadaService) private readonly servicio: RealidadAumentadaService,
  ) {}

  @Get('puntos')
  listar(@Query() consulta: ConsultarPuntosDto) {
    return this.servicio.listar(consulta);
  }

  @Get('puntos/:id')
  obtener(@Param('id', ParseIntPipe) id: number) {
    return this.servicio.obtener(id);
  }

  @Post('puntos')
  crear(@Body() dto: CrearPuntoDto) {
    return this.servicio.crear(dto);
  }

  @Patch('puntos/:id')
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarPuntoDto) {
    return this.servicio.actualizar(id, dto);
  }

  @Delete('puntos/:id')
  @HttpCode(204)
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.servicio.eliminar(id);
  }

  @Get('proximidad')
  @Roles(Rol.ADMINISTRADOR, Rol.VISITANTE, Rol.GUIA, Rol.COMERCIO, Rol.ENTE_PUBLICO)
  proximidad(@Query() origen: ConsultaProximidadDto) {
    return this.servicio.proximidad(origen);
  }
}
