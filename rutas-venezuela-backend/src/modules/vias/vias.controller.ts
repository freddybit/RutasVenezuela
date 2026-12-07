import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { Rol } from '../../common/enums/rol.enum.js';
import { AuthBasicaGuard } from '../../common/guards/auth-basica.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { CambiosViaDto, ConsultaViasDto } from './vias.dto.js';
import { ViasService } from './vias.service.js';

@Controller('vias')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class ViasController {
  constructor(@Inject(ViasService) private readonly vias: ViasService) {}
  @Get() listar(@Query() consulta: ConsultaViasDto) {
    return this.vias.listar(consulta);
  }
  @Get('catalogo') catalogo() {
    return this.vias.catalogo();
  }
  @Get(':id') detalle(@Param('id', ParseIntPipe) id: number) {
    return this.vias.detalle(id);
  }
  @Post()
  @Roles(Rol.ADMINISTRADOR)
  crear(@Body() dto: CambiosViaDto) {
    return this.vias.guardar(dto);
  }
  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR)
  editar(@Param('id', ParseIntPipe) id: number, @Body() dto: CambiosViaDto) {
    return this.vias.guardar(dto, id);
  }
  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR)
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.vias.eliminar(id);
  }
}
