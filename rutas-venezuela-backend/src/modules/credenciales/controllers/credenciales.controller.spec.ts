import 'reflect-metadata';
import { UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import type { CredencialesService } from '../services/credenciales.service.js';
import { CredencialesController } from './credenciales.controller.js';

describe('CredencialesController', () => {
  const credencialesServiceMock = {
    listarCredenciales: vi.fn(),
    obtenerCatalogosDestinos: vi.fn(),
    verificarPorCodigo: vi.fn(),
    emitirCredencial: vi.fn(),
    canjearPorCodigo: vi.fn(),
    cancelarCredencial: vi.fn(),
    marcarVencida: vi.fn(),
  } as unknown as CredencialesService;

  let controller: CredencialesController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new CredencialesController(credencialesServiceMock);
  });

  it('debe configurar permisos por rol en cada endpoint de credenciales', () => {
    const rolesDe = (metodo: keyof CredencialesController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(CredencialesController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesDe('listarCredenciales')).toEqual([
      Rol.VISITANTE,
      Rol.GUIA,
      Rol.COMERCIO,
      Rol.ADMINISTRADOR,
    ]);
    expect(rolesDe('verificarPorCodigo')).toEqual([Rol.GUIA, Rol.COMERCIO, Rol.ADMINISTRADOR]);
    expect(rolesDe('canjearPorCodigo')).toEqual([Rol.GUIA, Rol.COMERCIO]);
    expect(rolesDe('cancelarCredencial')).toEqual([
      Rol.VISITANTE,
      Rol.GUIA,
      Rol.COMERCIO,
      Rol.ADMINISTRADOR,
    ]);
    expect(rolesDe('marcarVencida')).toEqual([Rol.ADMINISTRADOR]);
  });

  it('debe exigir usuario autenticado y delegar canje por código', async () => {
    expect(() =>
      controller.canjearPorCodigo('CRED-2026-0001', {}, {} as RequestConUsuario),
    ).toThrow(UnauthorizedException);

    const req = { usuario: { id: 2, rol: Rol.COMERCIO } } as RequestConUsuario;
    await controller.canjearPorCodigo('CRED-2026-0001', {}, req);
    expect(credencialesServiceMock.canjearPorCodigo).toHaveBeenCalledWith(
      'CRED-2026-0001',
      {},
      { id: 2, rol: Rol.COMERCIO },
    );
  });
});
