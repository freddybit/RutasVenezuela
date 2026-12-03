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
  ActualizarParroquiaDto,
  ConsultarParroquiasDto,
  CrearParroquiaDto,
} from '../dto/parroquia.dto.js';
import type { MensajeEliminacion, ParroquiaResumen } from '../models/territorio.model.js';
import { TerritorioService } from '../services/territorio.service.js';

/** Controlador de parroquias de la división político-territorial (`[REQ-01]`, `D-18`). */
@Controller('parroquias')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class ParroquiasController {
  constructor(@Inject(TerritorioService) private readonly territorioService: TerritorioService) {}

  @Get()
  listar(@Query() consulta: ConsultarParroquiasDto): Promise<ResultadoPaginado<ParroquiaResumen>> {
    return this.territorioService.listarParroquias(consulta);
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number): Promise<ParroquiaResumen> {
    return this.territorioService.obtenerParroquia(id);
  }

  @Post()
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  crear(@Body() dto: CrearParroquiaDto): Promise<ParroquiaResumen> {
    return this.territorioService.crearParroquia(dto);
  }

  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarParroquiaDto,
  ): Promise<ParroquiaResumen> {
    return this.territorioService.actualizarParroquia(id, dto);
  }

  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR)
  eliminar(@Param('id', ParseIntPipe) id: number): Promise<MensajeEliminacion> {
    return this.territorioService.eliminarParroquia(id);
  }
}
