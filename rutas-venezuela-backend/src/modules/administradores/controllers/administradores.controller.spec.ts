import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { ActualizarAdministradorDto, CrearAdministradorDto } from '../dto/administrador.dto.js';
import type { AdministradoresService } from '../services/administradores.service.js';
import { AdministradoresController } from './administradores.controller.js';

describe('AdministradoresController', () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true });

  it('restringe todo el controlador al rol administrador', () => {
    expect(Reflect.getMetadata(ROLES_KEY, AdministradoresController)).toEqual([Rol.ADMINISTRADOR]);
  });

  it('toma el identificador del ejecutor de la sesión', async () => {
    const eliminar = vi.fn().mockResolvedValue({ mensaje: 'Eliminada' });
    const controlador = new AdministradoresController({
      eliminar,
    } as unknown as AdministradoresService);
    const req = { usuario: { id: 22 }, body: { ejecutor: 14 } } as unknown as RequestConUsuario;
    await controlador.eliminar(7, req);
    expect(eliminar).toHaveBeenCalledWith(7, 22);
  });

  it('rechaza cambios de documento incluso con el pipe global del proyecto', async () => {
    await expect(
      pipe.transform(
        { cedulaPasaporte: 'V-2', nombre: 'Ana' },
        { type: 'body', metatype: ActualizarAdministradorDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rechaza contraseñas en blanco al crear', async () => {
    await expect(
      pipe.transform(
        {
          cedulaPasaporte: 'V-1',
          nombre: 'Ana',
          apellido: 'Soto',
          correo: 'ana@example.org',
          contrasena: ' ',
        },
        { type: 'body', metatype: CrearAdministradorDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
