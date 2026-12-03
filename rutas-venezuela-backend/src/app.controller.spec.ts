import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { AppController } from './app.controller.js';

describe('AppController', () => {
  it('debe devolver { status: "ok" } en GET /api/health', async () => {
    const modulo = await Test.createTestingModule({
      controllers: [AppController],
    }).compile();

    const controller = modulo.get(AppController);
    expect(controller.obtenerSalud()).toEqual({ status: 'ok' });
  });
});
