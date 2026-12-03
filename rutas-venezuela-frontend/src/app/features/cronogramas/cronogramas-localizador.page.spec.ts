import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { CronogramasLocalizadorPageComponent } from './cronogramas-localizador.page';

describe('CronogramasLocalizadorPageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [CronogramasLocalizadorPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe solicitar competencia=mia por defecto para ente_publico y mostrar los hitos', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 61,
      rol: 'ente_publico',
      nombre: 'Ana Lozada',
    });

    const fixture = TestBed.createComponent(CronogramasLocalizadorPageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/estados?limit=100&sortBy=nombre&order=ASC').flush({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });

    const reqHitos = httpMock.expectOne(
      (r) => r.url === '/api/hitos' && r.params.get('competencia') === 'mia',
    );
    reqHitos.flush({
      data: [
        {
          id: 2,
          nombre: 'Panteón Nacional',
          descripcion: null,
          estadoOperativo: 'disponible',
          libreAcceso: false,
          admiteActividades: true,
          categorias: ['histórico'],
          parroquia: { id: 15, nombre: 'Altagracia' },
          municipio: { id: 12, nombre: 'Libertador' },
          estado: { id: 10, nombre: 'Distrito Capital' },
          ubicacion: {
            id: 2,
            latitud: 10.5,
            longitud: -66.9,
            elevacionSobreNivelMar: 920,
            alturaDentroEstructura: 0,
          },
          enMiCompetencia: true,
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Cronogramas de actividades');
    expect(el.textContent).toContain('Panteón Nacional');
    expect(el.textContent).toContain('Solo mi competencia');
  });

  it('debe mostrar título Agenda cultural para visitante sin competencia=mia', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixture = TestBed.createComponent(CronogramasLocalizadorPageComponent);
    fixture.detectChanges();

    httpMock.expectOne('/api/estados?limit=100&sortBy=nombre&order=ASC').flush({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    const reqHitos = httpMock.expectOne(
      (r) => r.url === '/api/hitos' && !r.params.has('competencia'),
    );
    reqHitos.flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Agenda cultural por hito');
  });
});
