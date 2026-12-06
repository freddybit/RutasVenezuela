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
import { ConsultarImpactoPatrimonialDto } from '../dto/impacto-patrimonial.dto.js';
import { ImpactoPatrimonialService } from '../services/impacto-patrimonial.service.js';

@Controller('reportes')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class ImpactoPatrimonialController {
  constructor(
    @Inject(ImpactoPatrimonialService)
    private readonly servicio: ImpactoPatrimonialService,
  ) {}

  @Get('impacto-patrimonial')
  @Roles(Rol.ENTE_PUBLICO)
  consultar(@Query() consulta: ConsultarImpactoPatrimonialDto, @Req() req: RequestConUsuario) {
    if (!req.usuario) throw new UnauthorizedException('Sesión requerida.');
    return this.servicio.consultar(consulta, req.usuario);
  }
}
