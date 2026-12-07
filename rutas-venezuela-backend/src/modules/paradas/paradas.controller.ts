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
import { CambiosParadaDto, ConsultaParadasDto } from './paradas.dto.js';
import { ParadasService } from './paradas.service.js';

@Controller('paradas')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class ParadasController {
  constructor(@Inject(ParadasService) private readonly paradas: ParadasService) {}
  @Get() listar(@Query() consulta: ConsultaParadasDto) {
    return this.paradas.listar(consulta);
  }
  @Get('catalogo') catalogo() {
    return this.paradas.catalogo();
  }
  @Get(':id') detalle(@Param('id', ParseIntPipe) id: number) {
    return this.paradas.detalle(id);
  }
  @Post()
  @Roles(Rol.ADMINISTRADOR)
  crear(@Body() dto: CambiosParadaDto) {
    return this.paradas.guardar(dto);
  }
  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR)
  editar(@Param('id', ParseIntPipe) id: number, @Body() dto: CambiosParadaDto) {
    return this.paradas.guardar(dto, id);
  }
  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR)
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.paradas.eliminar(id);
  }
}
