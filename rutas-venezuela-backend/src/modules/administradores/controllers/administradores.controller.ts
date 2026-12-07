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
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import {
  AuthBasicaGuard,
  type RequestConUsuario,
} from '../../../common/guards/auth-basica.guard.js';
import { RolesGuard } from '../../../common/guards/roles.guard.js';
import {
  ActualizarAdministradorDto,
  ConsultarAdministradoresDto,
  CrearAdministradorDto,
} from '../dto/administrador.dto.js';
import { AdministradoresService } from '../services/administradores.service.js';

@Controller('administradores')
@UseGuards(AuthBasicaGuard, RolesGuard)
@Roles(Rol.ADMINISTRADOR)
export class AdministradoresController {
  constructor(@Inject(AdministradoresService) private readonly cuentas: AdministradoresService) {}

  @Get()
  listar(@Query() consulta: ConsultarAdministradoresDto) {
    return this.cuentas.listar(consulta);
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number) {
    return this.cuentas.obtener(id);
  }

  @Post()
  crear(@Body() dto: CrearAdministradorDto) {
    return this.cuentas.crear(dto);
  }

  @Patch(':id')
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarAdministradorDto) {
    return this.cuentas.actualizar(id, dto);
  }

  @Delete(':id')
  eliminar(@Param('id', ParseIntPipe) id: number, @Req() req: RequestConUsuario) {
    if (!req.usuario) throw new UnauthorizedException('Se requiere una sesión.');
    return this.cuentas.eliminar(id, req.usuario.id);
  }
}
