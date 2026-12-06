import { Controller, Get, Header, Inject, Param, ParseIntPipe, UseGuards } from '@nestjs/common';
import { AuthBasicaGuard } from '../../common/guards/auth-basica.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { NodosSegurosService } from './nodos-seguros.service.js';

@Controller('red-vial/rutas')
@UseGuards(AuthBasicaGuard, RolesGuard)
export class NodosSegurosController {
  constructor(@Inject(NodosSegurosService) private readonly nodos: NodosSegurosService) {}

  @Get(':idRuta/nodos-seguros')
  @Header('Cache-Control', 'no-store')
  porRuta(@Param('idRuta', ParseIntPipe) idRuta: number) {
    return this.nodos.porRuta(idRuta);
  }
}
