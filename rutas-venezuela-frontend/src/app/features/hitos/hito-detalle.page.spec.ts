import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { HitoDetallePageComponent } from './hito-detalle.page';

describe('HitoDetallePageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [HitoDetallePageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '2' })),
          },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe mostrar ficha completa del hito, horarios y ocultar Editar para visitante', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixture = TestBed.createComponent(HitoDetallePageComponent);
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/hitos/2');
    req.flush({
      id: 2,
      nombre: 'Panteón Nacional',
      descripcion: 'Mausoleo donde reposan los restos del Libertador.',
      estadoOperativo: 'disponible',
      libreAcceso: false,
      admiteActividades: true,
      categorias: ['monumento', 'histórico'],
      parroquia: { id: 15, nombre: 'Altagracia' },
      municipio: { id: 12, nombre: 'Libertador' },
      estado: { id: 10, nombre: 'Distrito Capital' },
      ubicacion: {
        id: 2,
        latitud: 10.5127,
        longitud: -66.9123,
        elevacionSobreNivelMar: 920,
        alturaDentroEstructura: 0,
      },
      enMiCompetencia: false,
      horarios: [
        {
          idCuentaCon: 1,
          idHorario: 6,
          diaSemana: 'martes',
          horaApertura: '09:00',
          horaCierre: '17:00',
          diaEspecial: false,
          fecha: null,
        },
      ],
      hitosMismaCoordenada: [],
      resumenOperativo: {
        actividadesActivas: 4,
        totalCronogramas: 2,
        totalRutas: 1,
        totalPuntosRa: 1,
      },
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Panteón Nacional');
    expect(el.textContent).toContain('Ver cronogramas');
    expect(el.textContent).toContain('Martes');
    expect(el.textContent).toContain('09:00');
    expect(el.textContent).not.toContain('Editar hito');
  });
});
