import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MiEntePageComponent } from './mi-ente.page';

describe('MiEntePageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MiEntePageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe consultar GET /api/entes/mi-ente y renderizar ficha institucional y competencias', () => {
    const fixture = TestBed.createComponent(MiEntePageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/entes/mi-ente').flush({
      id: 1,
      idPerfil: 61,
      rif: 'G-20004111-3',
      denominacion: 'Ministerio del Poder Popular para el Turismo',
      nivelTerritorial: 'nacional',
      funcionarioEnlace: 'Ana Beatriz Lozada',
      decretoAdscripcion: 'Decreto N° 4013 - Gaceta Oficial N° 42021',
      competencias: [
        {
          idMunicipio: 12,
          nombreMunicipio: 'Libertador',
          idEstado: 24,
          nombreEstado: 'Distrito Capital',
          totalHitos: 8,
        },
        {
          idMunicipio: 17,
          nombreMunicipio: 'Libertador',
          idEstado: 14,
          nombreEstado: 'Mérida',
          totalHitos: 9,
        },
      ],
      resumen: {
        totalMunicipios: 2,
        totalHitosCompetencia: 17,
      },
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('G-20004111-3');
    expect(el.textContent).toContain('Ana Beatriz Lozada');
    expect(el.textContent).toContain('Distrito Capital');
    expect(el.textContent).toContain('Mérida');
  });
});
