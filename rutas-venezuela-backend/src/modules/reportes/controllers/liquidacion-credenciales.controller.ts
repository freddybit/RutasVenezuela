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
import { ConsultarLiquidacionCredencialesDto } from '../dto/liquidacion-credenciales.dto.js';
import { LiquidacionCredencialesService } from '../services/liquidacion-credenciales.service.js';

@Controller('reportes')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class LiquidacionCredencialesController {
  constructor(
    @Inject(LiquidacionCredencialesService)
    private readonly servicio: LiquidacionCredencialesService,
  ) {}

  @Get('liquidacion-credenciales')
  @Roles(Rol.COMERCIO, Rol.GUIA)
  consultar(@Query() consulta: ConsultarLiquidacionCredencialesDto, @Req() req: RequestConUsuario) {
    if (!req.usuario) throw new UnauthorizedException('Sesión requerida.');
    return this.servicio.consultar(consulta, req.usuario);
  }
}
