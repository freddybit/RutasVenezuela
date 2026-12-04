import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MiComercioPageComponent } from './mi-comercio.page';

describe('MiComercioPageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MiComercioPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe cargar datos propios del comercio y permitir guardar cambios sin rif', () => {
    const fixture = TestBed.createComponent(MiComercioPageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/comercios/mi-comercio').flush({
      id: 1,
      idPerfil: 41,
      rif: 'J-40101371-1',
      razonSocial: 'Restaurant El Techo de la Plaza C.A.',
      categoriaComercial: 'restaurante',
      aforo: 80,
      permisoSanitario: 'PS-2026-0001',
      cuentaBancaria: '01020001000000007919',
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
      coUbicados: [],
      conteos: { totalExperiencias: 2, totalCredencialesValidadas: 5, totalReportes: 0 },
      resumen: {
        totalHorarios: 1,
        totalExperiencias: 2,
        totalCredencialesValidadas: 5,
      },
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('J-40101371-1');
    expect(el.textContent).toContain('Restaurant El Techo de la Plaza C.A.');

    const comp = fixture.componentInstance;
    comp.formAforo.set('100');
    comp.guardarCambios();

    const req = httpMock.expectOne('/api/comercios/mi-comercio');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).not.toHaveProperty('rif');
    expect(req.request.body.aforo).toBe(100);
  });
});
