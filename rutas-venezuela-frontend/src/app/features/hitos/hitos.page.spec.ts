import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { HitosPageComponent } from './hitos.page';

describe('HitosPageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [HitosPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe mostrar pestañas Catálogo de hitos y Ubicaciones 3D para administrador y permitir recalibrar', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 81,
      rol: 'administrador',
      nombre: 'Freddy Fernández',
      subtitulo: 'V-10111222',
    });

    const fixture = TestBed.createComponent(HitosPageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/hitos/categorias').flush({ data: [] });
    httpMock.expectOne((r) => r.url === '/api/hitos').flush({
      data: [
        {
          id: 1,
          nombre: 'Plaza Bolívar de Caracas',
          descripcion: 'Plaza fundacional.',
          estadoOperativo: 'disponible',
          libreAcceso: true,
          admiteActividades: true,
          categorias: ['plaza', 'histórico'],
          parroquia: { id: 14, nombre: 'Catedral' },
          municipio: { id: 12, nombre: 'Libertador' },
          estado: { id: 10, nombre: 'Distrito Capital' },
          ubicacion: {
            id: 1,
            latitud: 10.5061,
            longitud: -66.9146,
            elevacionSobreNivelMar: 900,
            alturaDentroEstructura: 0,
          },
          enMiCompetencia: false,
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1, sortBy: 'nombre', order: 'ASC' },
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Catálogo de hitos');
    expect(el.textContent).toContain('Ubicaciones 3D');
    expect(el.textContent).toContain('Plaza Bolívar de Caracas');

    fixture.componentInstance.cambiarPestana('ubicaciones');
    const reqUbic = httpMock.expectOne((r) => r.url === '/api/ubicaciones');
    reqUbic.flush({
      data: [
        {
          id: 61,
          latitud: 10.1,
          longitud: -66.9,
          elevacionSobreNivelMar: 900,
          alturaDentroEstructura: 0,
          usos: { hitos: 0, comercios: 0, paradas: 0, total: 0 },
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1, sortBy: 'id', order: 'ASC' },
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.ubicaciones()).toHaveLength(1);
    fixture.componentInstance.abrirModalRecalibrar(fixture.componentInstance.ubicaciones()[0]);
    fixture.componentInstance.formUbicAltura.set('-5');
    fixture.componentInstance.guardarRecalibracion();
    expect(fixture.componentInstance.errorModalUbicacion()).toContain('RR-02');
  });

  it('debe activar competencia=mia por defecto para ente_publico y ocultar pestaña Ubicaciones 3D', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 61,
      rol: 'ente_publico',
      nombre: 'Ana Lozada',
      subtitulo: 'G-20004111-3',
    });

    const fixture = TestBed.createComponent(HitosPageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/hitos/categorias').flush({ data: [] });

    const reqHitos = httpMock.expectOne((r) => r.url === '/api/hitos');
    expect(reqHitos.request.params.get('competencia')).toBe('mia');
    reqHitos.flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Ubicaciones 3D');
    expect(el.textContent).toContain('Solo mi competencia');
  });

  it('debe mostrar modo solo lectura para visitante sin botón Registrar hito', () => {
    authService.establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Carlos Pérez',
    });

    const fixture = TestBed.createComponent(HitosPageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === '/api/estados').flush({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    httpMock.expectOne((r) => r.url === '/api/hitos/categorias').flush({ data: [] });
    httpMock.expectOne((r) => r.url === '/api/hitos').flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, sortBy: 'nombre', order: 'ASC' },
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Registrar hito');
    expect(el.textContent).not.toContain('Ubicaciones 3D');
  });
});
