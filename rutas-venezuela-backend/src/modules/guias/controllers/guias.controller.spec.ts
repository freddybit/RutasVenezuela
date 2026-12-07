import 'reflect-metadata';
import { UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import { Rol } from '../../../common/enums/rol.enum.js';
import type { RequestConUsuario } from '../../../common/guards/auth-basica.guard.js';
import { ActualizarGuiaDto, ActualizarMiGuiaDto, CrearGuiaDto } from '../dto/guia.dto.js';
import type { GuiasService } from '../services/guias.service.js';
import { GuiasController } from './guias.controller.js';

describe('GuiasController', () => {
  const guiasServiceMock = {
    obtenerMiPerfil: vi.fn(),
    actualizarMiPerfil: vi.fn(),
    sincronizarRutasGuia: vi.fn(),
    agregarRutaGuia: vi.fn(),
    eliminarRutaGuia: vi.fn(),
    obtenerCatalogos: vi.fn(),
    listarGuias: vi.fn(),
    obtenerGuia: vi.fn(),
    crearGuia: vi.fn(),
    actualizarGuia: vi.fn(),
    eliminarGuia: vi.fn(),
    listarRutasGuia: vi.fn(),
  } as unknown as GuiasService;

  let controller: GuiasController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new GuiasController(guiasServiceMock);
  });

  it('debe configurar los roles correctos por endpoint según D-31', () => {
    const rolesDe = (metodo: keyof GuiasController) =>
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(GuiasController.prototype, metodo)?.value,
      ) as Rol[] | undefined;

    expect(rolesDe('obtenerMiPerfil')).toEqual([Rol.GUIA]);
    expect(rolesDe('actualizarMiPerfil')).toEqual([Rol.GUIA]);
    expect(rolesDe('sincronizarMisRutas')).toEqual([Rol.GUIA]);
    expect(rolesDe('agregarMiRuta')).toEqual([Rol.GUIA]);
    expect(rolesDe('eliminarMiRuta')).toEqual([Rol.GUIA]);

    expect(rolesDe('listar')).toHaveLength(5);
    expect(rolesDe('obtener')).toHaveLength(5);
    expect(rolesDe('crear')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('actualizar')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('eliminar')).toEqual([Rol.ADMINISTRADOR]);
    expect(rolesDe('sincronizarRutas')).toEqual([Rol.ADMINISTRADOR]);
  });

  it('debe validar CrearGuiaDto y rechazar rtn/codigoLicencia en ActualizarGuiaDto y ActualizarMiGuiaDto', async () => {
    const valido = plainToInstance(CrearGuiaDto, {
      rtn: 'RTN-10037',
      codigoLicencia: 'LIC-GT-2017-001',
      acreditacion: 'Guía nacional',
      aniosTrayectoria: 5,
      tarifaHoraria: 15,
      contrasena: 'clave',
    });
    expect(await validate(valido)).toHaveLength(0);

    const pipe = new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    });

    await expect(
      pipe.transform(
        { rtn: 'RTN-99999', acreditacion: 'Cambio' },
        { type: 'body', metatype: ActualizarGuiaDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { codigoLicencia: 'LIC-999', tarifaHoraria: 20 },
        { type: 'body', metatype: ActualizarMiGuiaDto },
      ),
    ).rejects.toThrow();
  });

  it('debe delegar obtenerMiPerfil usando req.usuario.id y lanzar 401 sin sesión', async () => {
    expect(() => controller.obtenerMiPerfil({} as RequestConUsuario)).toThrow(UnauthorizedException);

    const req = { usuario: { id: 3, rol: Rol.GUIA } } as RequestConUsuario;
    await controller.obtenerMiPerfil(req);
    expect(guiasServiceMock.obtenerMiPerfil).toHaveBeenCalledWith(3);
  });
});
