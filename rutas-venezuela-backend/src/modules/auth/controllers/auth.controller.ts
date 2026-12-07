import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { AuthBasicaGuard, type RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { LoginDto } from '../dto/login.dto.js';
import type { MensajeLogout, UsuarioAutenticado } from '../models/usuario-autenticado.model.js';
import { AuthService } from '../services/auth.service.js';

/** Controlador de autenticación básica y verificación de sesión (D-21, D-22). */
@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto): Promise<UsuarioAutenticado> {
    return this.authService.login(dto);
  }

  @Get('me')
  @UseGuards(AuthBasicaGuard)
  obtenerSesionActual(@Req() req: RequestConUsuario): Promise<UsuarioAutenticado> {
    if (!req.usuario) {
      throw new UnauthorizedException('Sesión no encontrada en la petición.');
    }
    return this.authService.obtenerPerfilSesion(req.usuario.id, req.usuario.rol);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(): MensajeLogout {
    return { mensaje: 'Sesión cerrada correctamente.' };
  }
}
