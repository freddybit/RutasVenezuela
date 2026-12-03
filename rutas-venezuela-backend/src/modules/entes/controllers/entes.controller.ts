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
  ActualizarEntePublicoDto,
  AsignarCompetenciaDto,
  ConsultarCompetenciasDto,
  ConsultarEntesDto,
  CrearEntePublicoDto,
  SincronizarCompetenciasDto,
} from '../dto/ente.dto.js';
import type {
  CompetenciaMunicipio,
  EnteDetalle,
  EnteResumen,
  MensajeEliminacionEnte,
  MiEnteRespuesta,
} from '../models/ente.model.js';
import { EntesService } from '../services/entes.service.js';

/** Controlador de entes públicos patrimoniales y competencias municipales (`[REQ-25]`, `D-20`). */
@Controller('entes')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class EntesController {
  constructor(@Inject(EntesService) private readonly entesService: EntesService) {}

  @Get('mi-ente')
  @Roles(Rol.ENTE_PUBLICO)
  obtenerMiEnte(@Req() req: RequestConUsuario): Promise<MiEnteRespuesta> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.entesService.obtenerMiEnte(req.usuario.id);
  }

  @Get()
  @Roles(Rol.ADMINISTRADOR)
  listar(@Query() consulta: ConsultarEntesDto): Promise<ResultadoPaginado<EnteResumen>> {
    return this.entesService.listarEntes(consulta);
  }

  @Get(':id')
  @Roles(Rol.ADMINISTRADOR)
  obtener(@Param('id', ParseIntPipe) id: number): Promise<EnteDetalle> {
    return this.entesService.obtenerEnte(id);
  }

  @Post()
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  crear(@Body() dto: CrearEntePublicoDto): Promise<EnteDetalle> {
    return this.entesService.crearEnte(dto);
  }

  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR)
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  )
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarEntePublicoDto,
  ): Promise<EnteDetalle> {
    return this.entesService.actualizarEnte(id, dto);
  }

  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR)
  eliminar(@Param('id', ParseIntPipe) id: number): Promise<MensajeEliminacionEnte> {
    return this.entesService.eliminarEnte(id);
  }

  @Get(':id/competencias')
  @Roles(Rol.ADMINISTRADOR)
  listarCompetencias(
    @Param('id', ParseIntPipe) id: number,
    @Query() consulta: ConsultarCompetenciasDto,
  ): Promise<ResultadoPaginado<CompetenciaMunicipio>> {
    return this.entesService.listarCompetencias(id, consulta);
  }

  @Put(':id/competencias')
  @Roles(Rol.ADMINISTRADOR)
  sincronizarCompetencias(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SincronizarCompetenciasDto,
  ): Promise<EnteDetalle> {
    return this.entesService.sincronizarCompetencias(id, dto);
  }

  @Post(':id/competencias')
  @Roles(Rol.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  agregarCompetencia(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AsignarCompetenciaDto,
  ): Promise<CompetenciaMunicipio> {
    return this.entesService.agregarCompetencia(id, dto);
  }

  @Delete(':id/competencias/:idMunicipio')
  @Roles(Rol.ADMINISTRADOR)
  eliminarCompetencia(
    @Param('id', ParseIntPipe) id: number,
    @Param('idMunicipio', ParseIntPipe) idMunicipio: number,
  ): Promise<{ mensaje: string; idEnte: number; idMunicipio: number }> {
    return this.entesService.eliminarCompetencia(id, idMunicipio);
  }
}
