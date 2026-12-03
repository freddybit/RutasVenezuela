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
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import type { ResultadoPaginado } from '../../../common/dto/paginacion.dto.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import { AuthBasicaGuard } from '../../../common/guards/auth-basica.guard.js';
import { RolesGuard } from '../../../common/guards/roles.guard.js';
import {
  ActualizarEstadoDto,
  ConsultarEstadosDto,
  CrearEstadoDto,
} from '../dto/estado.dto.js';
import { ConsultarMunicipiosDto } from '../dto/municipio.dto.js';
import type {
  EstadoCreado,
  EstadoResumen,
  MensajeEliminacion,
  MunicipioResumen,
} from '../models/territorio.model.js';
import { TerritorioService } from '../services/territorio.service.js';

/** Controlador de estados de la división político-territorial (`[REQ-01]`, `D-18`). */
@Controller('estados')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class EstadosController {
  constructor(@Inject(TerritorioService) private readonly territorioService: TerritorioService) {}

  @Get()
  listar(@Query() consulta: ConsultarEstadosDto): Promise<ResultadoPaginado<EstadoResumen>> {
    return this.territorioService.listarEstados(consulta);
  }

  @Get(':idEstado/municipios')
  listarMunicipiosPorEstado(
    @Param('idEstado', ParseIntPipe) idEstado: number,
    @Query() consulta: ConsultarMunicipiosDto,
  ): Promise<ResultadoPaginado<MunicipioResumen>> {
    return this.territorioService.listarMunicipiosPorEstado(idEstado, consulta);
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number): Promise<EstadoResumen> {
    return this.territorioService.obtenerEstado(id);
  }

  @Post()
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  crear(@Body() dto: CrearEstadoDto): Promise<EstadoCreado> {
    return this.territorioService.crearEstado(dto);
  }

  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarEstadoDto,
  ): Promise<EstadoResumen> {
    return this.territorioService.actualizarEstado(id, dto);
  }

  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR)
  eliminar(@Param('id', ParseIntPipe) id: number): Promise<MensajeEliminacion> {
    return this.territorioService.eliminarEstado(id);
  }
}
