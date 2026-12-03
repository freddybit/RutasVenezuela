import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { RegistroPageComponent } from './registro.page';

describe('RegistroPageComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;
  let router: Router;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RegistroPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe validar contraseñas coincidentes antes de enviar', () => {
    const fixture = TestBed.createComponent(RegistroPageComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.formulario.patchValue({
      cedulaPasaporte: 'V-26111222',
      nombres: 'Elena',
      apellidos: 'Vargas',
      paisOrigen: 'Venezuela',
      idiomaNativo: 'Español',
      telefonoEmergencia: '+58-414-2223344',
      grupoSanguineo: 'A+',
      contrasena: 'abcd',
      confirmarContrasena: 'wxyz',
    });

    comp.enviar();
    expect(comp.mensajeError()).toContain('no coinciden');
    httpMock.expectNone('/api/visitantes/registro');
  });

  it('debe registrar visitante, guardar sesión y redirigir a /pasaporte?bienvenida=1', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(RegistroPageComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.formulario.patchValue({
      cedulaPasaporte: 'V-26111222',
      nombres: 'Elena',
      apellidos: 'Vargas',
      paisOrigen: 'Venezuela',
      idiomaNativo: 'Español',
      telefonoEmergencia: '+58-414-2223344',
      grupoSanguineo: 'A+',
      contrasena: 'clave123',
      confirmarContrasena: 'clave123',
    });

    comp.enviar();

    const req = httpMock.expectOne('/api/visitantes/registro');
    expect(req.request.method).toBe('POST');
    req.flush({
      visitante: { id: 12, codigoPasaporte: 'RV-P-000012' },
      sesion: {
        id: 12,
        idPerfil: 95,
        rol: 'visitante',
        nombre: 'Elena Vargas',
        subtitulo: 'V-26111222',
      },
    });

    expect(authService.estaAutenticado()).toBe(true);
    expect(authService.rolActual()).toBe('visitante');
    expect(navSpy).toHaveBeenCalledWith(['/pasaporte'], { queryParams: { bienvenida: '1' } });
  });
});
