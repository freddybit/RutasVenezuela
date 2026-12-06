import {
  Controller,
  Get,
  Inject,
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
import { ConsultarMonitoreoInfraestructuraDto } from '../dto/monitoreo-infraestructura.dto.js';
import { MonitoreoInfraestructuraService } from '../services/monitoreo-infraestructura.service.js';

@Controller('reportes')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class MonitoreoInfraestructuraController {
  constructor(
    @Inject(MonitoreoInfraestructuraService)
    private readonly servicio: MonitoreoInfraestructuraService,
  ) {}

  @Get('monitoreo-infraestructura')
  @Roles(Rol.ADMINISTRADOR, Rol.ENTE_PUBLICO)
  consultar(
    @Query() consulta: ConsultarMonitoreoInfraestructuraDto,
    @Req() req: RequestConUsuario,
  ) {
    if (!req.usuario) throw new UnauthorizedException('Sesión requerida.');
    return this.servicio.consultar(consulta, req.usuario);
  }
}
