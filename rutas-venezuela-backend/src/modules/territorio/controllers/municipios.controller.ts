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
  ActualizarMunicipioDto,
  ConsultarMunicipiosDto,
  CrearMunicipioDto,
} from '../dto/municipio.dto.js';
import { ConsultarParroquiasDto } from '../dto/parroquia.dto.js';
import type {
  MensajeEliminacion,
  MunicipioResumen,
  ParroquiaResumen,
} from '../models/territorio.model.js';
import { TerritorioService } from '../services/territorio.service.js';

/** Controlador de municipios de la división político-territorial (`[REQ-01]`, `D-18`). */
@Controller('municipios')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class MunicipiosController {
  constructor(@Inject(TerritorioService) private readonly territorioService: TerritorioService) {}

  @Get()
  listar(@Query() consulta: ConsultarMunicipiosDto): Promise<ResultadoPaginado<MunicipioResumen>> {
    return this.territorioService.listarMunicipios(consulta);
  }

  @Get(':idMunicipio/parroquias')
  listarParroquiasPorMunicipio(
    @Param('idMunicipio', ParseIntPipe) idMunicipio: number,
    @Query() consulta: ConsultarParroquiasDto,
  ): Promise<ResultadoPaginado<ParroquiaResumen>> {
    return this.territorioService.listarParroquiasPorMunicipio(idMunicipio, consulta);
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number): Promise<MunicipioResumen> {
    return this.territorioService.obtenerMunicipio(id);
  }

  @Post()
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  crear(@Body() dto: CrearMunicipioDto): Promise<MunicipioResumen> {
    return this.territorioService.crearMunicipio(dto);
  }

  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarMunicipioDto,
  ): Promise<MunicipioResumen> {
    return this.territorioService.actualizarMunicipio(id, dto);
  }

  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR)
  eliminar(@Param('id', ParseIntPipe) id: number): Promise<MensajeEliminacion> {
    return this.territorioService.eliminarMunicipio(id);
  }
}
