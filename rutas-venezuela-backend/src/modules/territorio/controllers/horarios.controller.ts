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
  ActualizarHorarioDto,
  ConsultarHorariosDto,
  CrearHorarioDto,
} from '../dto/horario.dto.js';
import type {
  HorarioResumen,
  MensajeEliminacion,
  ResultadoObtenerOCrearHorario,
} from '../models/territorio.model.js';
import { HorariosService } from '../services/horarios.service.js';

/** Controlador del catálogo maestro de horarios (`[RR-03]`). */
@Controller('horarios')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class HorariosController {
  constructor(@Inject(HorariosService) private readonly horariosService: HorariosService) {}

  @Get()
  listar(@Query() consulta: ConsultarHorariosDto): Promise<ResultadoPaginado<HorarioResumen>> {
    return this.horariosService.listarHorarios(consulta);
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number): Promise<HorarioResumen> {
    return this.horariosService.obtenerHorario(id);
  }

  @Post('obtener-o-crear')
  @Roles(Rol.ADMINISTRADOR)
  async obtenerOCrear(
    @Body() dto: CrearHorarioDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ResultadoObtenerOCrearHorario> {
    const resultado = await this.horariosService.obtenerOCrear(dto);
    res.status(resultado.creado ? HttpStatus.CREATED : HttpStatus.OK);
    return resultado;
  }

  @Post()
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  crear(@Body() dto: CrearHorarioDto): Promise<HorarioResumen> {
    return this.horariosService.crearHorario(dto);
  }

  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarHorarioDto,
  ): Promise<HorarioResumen> {
    return this.horariosService.actualizarHorario(id, dto);
  }

  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR)
  eliminar(@Param('id', ParseIntPipe) id: number): Promise<MensajeEliminacion> {
    return this.horariosService.eliminarHorario(id);
  }
}
