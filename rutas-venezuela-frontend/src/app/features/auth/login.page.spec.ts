import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { LoginPageComponent } from './login.page';

describe('LoginPageComponent', () => {
  let authService: AuthService;
  let router: Router;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  it('debe mostrar campo Código de licencia solo al seleccionar el rol guía', () => {
    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#login-licencia')).toBeNull();
    expect(fixture.componentInstance.configuracionIdentificador().etiqueta).toBe(
      'Cédula o pasaporte',
    );

    fixture.componentInstance.seleccionarRol('guia');
    fixture.detectChanges();

    expect(el.querySelector('#login-licencia')).not.toBeNull();
    expect(fixture.componentInstance.configuracionIdentificador().etiqueta).toBe('RTN');
  });

  it('debe rellenar credenciales reales al seleccionar una cuenta demo', () => {
    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();

    const accesoGuia = fixture.componentInstance.accesosDemo.find((a) => a.rol === 'guia')!;
    fixture.componentInstance.aplicarAccesoDemo(accesoGuia);
    fixture.detectChanges();

    expect(fixture.componentInstance.rolSeleccionado()).toBe('guia');
    expect(fixture.componentInstance.formulario.getRawValue()).toEqual({
      identificador: 'RTN-10037',
      codigoLicencia: 'LIC-GT-2017-001',
      contrasena: 'guia01.caracas',
    });
  });

  it('debe enviar login válido y navegar a /', () => {
    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();

    const loginSpy = vi.spyOn(authService, 'login').mockReturnValue(
      of({
        id: 1,
        idPerfil: 81,
        rol: 'administrador',
        nombre: 'Freddy Fernández',
        subtitulo: 'V-10111222',
      }),
    );
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture.componentInstance.seleccionarRol('administrador');
    fixture.componentInstance.formulario.patchValue({
      identificador: ' V-10111222 ',
      contrasena: 'admin01.rutas',
    });

    fixture.componentInstance.enviar();

    expect(loginSpy).toHaveBeenCalledWith({
      rol: 'administrador',
      identificador: 'V-10111222',
      contrasena: 'admin01.rutas',
    });
    expect(navSpy).toHaveBeenCalledWith(['/']);
  });

  it('debe mostrar mensaje de error 401 sin borrar el identificador escrito', () => {
    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();

    vi.spyOn(authService, 'login').mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 401,
            error: { message: 'Credenciales inválidas. Verifica tus datos e inténtalo de nuevo.' },
          }),
      ),
    );

    fixture.componentInstance.formulario.patchValue({
      identificador: 'V-18456723',
      contrasena: 'mala',
    });

    fixture.componentInstance.enviar();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const alerta = el.querySelector('[role="alert"]');
    expect(alerta?.textContent).toContain('Credenciales inválidas');
    expect(fixture.componentInstance.formulario.controls.identificador.value).toBe('V-18456723');
  });
});
