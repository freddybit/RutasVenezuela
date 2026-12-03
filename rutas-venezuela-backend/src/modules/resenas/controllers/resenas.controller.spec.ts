import 'reflect-metadata';
import { UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import type { ResenasService } from '../services/resenas.service.js';
import { ResenasController } from './resenas.controller.js';

describe('ResenasController', () => {
  const resenasServiceMock = {
    listarResenas: vi.fn(),
    obtenerElegibles: vi.fn(),
    crearResena: vi.fn(),
    actualizarResena: vi.fn(),
    moderarResena: vi.fn(),
  } as unknown as ResenasService;

  let controller: ResenasController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new ResenasController(resenasServiceMock);
  });

  it('debe configurar permisos por rol en reseñas y moderación', () => {
    const rolesDe = (metodo: keyof ResenasController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(ResenasController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesDe('listarResenas')).toEqual([
      Rol.ADMINISTRADOR,
      Rol.ENTE_PUBLICO,
      Rol.VISITANTE,
      Rol.GUIA,
      Rol.COMERCIO,
    ]);
    expect(rolesDe('crearResena')).toEqual([Rol.VISITANTE]);
    expect(rolesDe('actualizarResena')).toEqual([Rol.VISITANTE]);
    expect(rolesDe('moderarResena')).toEqual([Rol.ADMINISTRADOR]);
  });

  it('debe requerir usuario autenticado y delegar creación de reseña', async () => {
    expect(() =>
      controller.obtenerElegibles({} as RequestConUsuario),
    ).toThrow(UnauthorizedException);

    const req = { usuario: { id: 3, rol: Rol.VISITANTE } } as RequestConUsuario;
    await controller.obtenerElegibles(req);
    expect(resenasServiceMock.obtenerElegibles).toHaveBeenCalledWith({
      id: 3,
      rol: Rol.VISITANTE,
    });
  });
});
