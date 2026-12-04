import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { ComerciosPageComponent } from './comercios.page';

describe('ComerciosPageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ComerciosPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function responderCargaInicial(): void {
    httpMock.expectOne('/api/comercios/catalogos').flush({
      categoriasComerciales: ['restaurante', 'cafetería'],
    });
    httpMock.expectOne((r) => r.url === '/api/comercios').flush({
      data: [
        {
          id: 1,
          idPerfil: 41,
          rif: 'J-40101371-1',
          razonSocial: 'Restaurant El Techo de la Plaza C.A.',
          categoriaComercial: 'restaurante',
          aforo: 80,
          permisoSanitario: 'PS-2026-0001',
          ubicacion: {
            id: 21,
            latitud: 10.5062,
            longitud: -66.9145,
            elevacionSobreNivelMar: 925.5,
            alturaDentroEstructura: 0,
          },
          horarios: [
            { idHorario: 3, diaSemana: 'lunes', horaApertura: '09:00', horaCierre: '17:00' },
          ],
          totalHorarios: 1,
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1, sortBy: 'razonSocial', order: 'ASC' },
    });
  }

  it('debe mostrar botón Nuevo comercio para administrador y listar comercios', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Admin',
    });

    const fixture = TestBed.createComponent(ComerciosPageComponent);
    fixture.detectChanges();
    responderCargaInicial();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Nuevo comercio');
    expect(el.textContent).toContain('Restaurant El Techo de la Plaza C.A.');
    expect(el.textContent).toContain('J-40101371-1');
    expect(el.textContent).toContain('1 franja');
    expect(el.textContent).not.toContain('PS-2026-0001');
    expect(el.textContent).not.toContain('10.5062');
  });

  it('debe ocultar botón Nuevo comercio para visitante', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Turista',
    });

    const fixture = TestBed.createComponent(ComerciosPageComponent);
    fixture.detectChanges();
    responderCargaInicial();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Nuevo comercio');
    expect(el.textContent).toContain('J-40101371-1');
  });

  it('debe validar RR-58 (aforo >= 1) y enviar PATCH sin rif en edición', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Admin',
    });

    const fixture = TestBed.createComponent(ComerciosPageComponent);
    fixture.detectChanges();
    responderCargaInicial();
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.abrirModalEditar(comp.comercios()[0]);
    comp.formAforo.set('0');
    comp.guardarComercio();
    expect(comp.errorForm()).toContain('RR-58');

    comp.formAforo.set('90');
    comp.guardarComercio();

    const req = httpMock.expectOne('/api/comercios/1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).not.toHaveProperty('rif');
    expect(req.request.body.aforo).toBe(90);
  });
});
