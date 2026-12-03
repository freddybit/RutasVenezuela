import { Controller, Get } from '@nestjs/common';

export interface EstadoSalud {
  status: 'ok';
}

/**
 * Controlador raíz con endpoint público de verificación de salud.
 */
@Controller('health')
export class AppController {
  @Get()
  obtenerSalud(): EstadoSalud {
    return { status: 'ok' };
  }
}
