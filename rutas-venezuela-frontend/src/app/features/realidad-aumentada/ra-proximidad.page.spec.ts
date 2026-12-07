import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { RaProximidadPageComponent } from './ra-proximidad.page';

describe('Consulta de proximidad RA', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RaProximidadPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    window.sessionStorage.clear();
  });

  it('envía los tres decimales al servidor y muestra la referencia devuelta al visitante', async () => {
    TestBed.inject(AuthService).establecerSesion({
      id: 1,
      idPerfil: 1,
      rol: 'visitante',
      nombre: 'Diego',
    });
    const fixture = TestBed.createComponent(RaProximidadPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const vista = fixture.nativeElement as HTMLElement;
    const valores = { latitud: '10,50621', longitud: '-66.91469', elevacion: '901,50' };
    for (const [nombre, valor] of Object.entries(valores)) {
      const input = vista.querySelector<HTMLInputElement>(`input[name="${nombre}"]`)!;
      input.value = valor;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    vista.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    const req = http.expectOne((r) => r.url === '/api/ra/proximidad');
    expect(req.request.params.get('latitud')).toBe('10.50621');
    expect(req.request.params.get('longitud')).toBe('-66.91469');
    expect(req.request.params.get('elevacion')).toBe('901.5');
    req.flush([
      {
        id: 1,
        nombreHito: 'Plaza Bolívar de Caracas',
        distanciaMetros: 0,
        radioEfectivo: 15,
        recursoTridimensional: 'ar/modelos/hito_01_principal.glb',
      },
    ]);
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Plaza Bolívar de Caracas');
    expect(texto).toContain('ar/modelos/hito_01_principal.glb');
    expect(texto).not.toContain('Gestionar puntos de anclaje');
  });

  it('rechaza exceso de precisión sin emitir una consulta', () => {
    const pagina = TestBed.createComponent(RaProximidadPageComponent).componentInstance;
    pagina.latitud = '10,50621';
    pagina.longitud = '-66,91469';
    pagina.elevacion = '901,501';
    pagina.consultar();
    expect(pagina.error()).toContain('dos decimales');
    http.expectNone((req) => req.url.endsWith('/proximidad'));
  });

  it('solo convierte referencias HTTP(S) absolutas en enlaces', () => {
    const pagina = TestBed.createComponent(RaProximidadPageComponent).componentInstance;
    expect(pagina.enlaceRecurso('https://example.com/plaza')).toBe('https://example.com/plaza');
    expect(pagina.enlaceRecurso('javascript:void(0)')).toBeNull();
    expect(pagina.enlaceRecurso('ar/modelos/hito_01_principal.glb')).toBeNull();
  });
});
