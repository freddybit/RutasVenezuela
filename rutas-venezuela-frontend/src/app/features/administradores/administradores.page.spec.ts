import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { AdministradorBajaComponent } from './components/administrador-baja.component';
import { AdministradorFormComponent } from './components/administrador-form.component';
import { AdministradoresPage } from './administradores.page';

const URL = '/api/administradores';
const cuenta = {
  id: 3,
  nombre: 'Diego',
  apellido: 'Mirabal',
  correo: 'diego@example.org',
  cedulaPasaporte: 'V-10333444',
};

describe('Gestión de administradores', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).establecerSesion({
      id: 3,
      idPerfil: 83,
      rol: 'administrador',
      nombre: 'Diego Mirabal',
    });
  });
  afterEach(() => {
    http.verify();
    TestBed.inject(AuthService).cerrarSesion();
  });

  it('marca la cuenta propia y solicita filtros combinados al servidor', () => {
    const f = TestBed.createComponent(AdministradoresPage);
    f.detectChanges();
    const respuesta = { data: [cuenta], meta: { total: 1, page: 1, totalPages: 1 } };
    http.expectOne((req) => req.url === URL).flush(respuesta);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain('TÚ');
    const pagina = f.componentInstance;
    pagina.filtros.nombre = 'Die';
    pagina.filtros.apellido = 'Mir';
    pagina.aplicarFiltros();
    const req = http.expectOne((req) => req.url === URL);
    expect(req.request.params.get('nombre')).toBe('Die');
    expect(req.request.params.get('apellido')).toBe('Mir');
    expect(req.request.params.get('page')).toBe('1');
    req.flush(respuesta);
  });

  it('edita conservando la contraseña al dejar sus campos vacíos', async () => {
    const f = TestBed.createComponent(AdministradorFormComponent);
    f.componentRef.setInput('id', cuenta.id);
    f.detectChanges();
    http.expectOne(URL + '/3').flush(cuenta);
    f.detectChanges();
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector<HTMLInputElement>('[name=documento]')?.readOnly).toBe(true);
    const nombre = el.querySelector<HTMLInputElement>('[name=nombre]')!;
    nombre.value = 'Diego José';
    nombre.dispatchEvent(new Event('input'));
    f.componentInstance.alternarClave();
    f.detectChanges();
    await f.whenStable();
    expect(el.textContent).toContain('Cambios sin guardar');
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const req = http.expectOne(URL + '/3');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      nombre: 'Diego José',
      apellido: cuenta.apellido,
      correo: cuenta.correo,
    });
    req.flush({ ...cuenta, nombre: 'Diego José' });
  });

  it('conserva el registro rechazado y limpia los campos tras guardar y crear otro', async () => {
    const f = TestBed.createComponent(AdministradorFormComponent);
    f.componentRef.setInput('id', null);
    f.detectChanges();
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    const valores = {
      documento: cuenta.cedulaPasaporte,
      nombre: cuenta.nombre,
      apellido: cuenta.apellido,
      correo: cuenta.correo,
      clave: 'Prueba123',
      confirmacion: 'Prueba123',
    };
    for (const [name, value] of Object.entries(valores)) {
      const input = el.querySelector<HTMLInputElement>('[name=' + name + ']')!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    const boton = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Guardar y crear otro'),
    )!;
    boton.click();
    http
      .expectOne(URL)
      .flush({ message: 'Documento registrado.' }, { status: 409, statusText: 'Conflict' });
    f.detectChanges();
    expect(el.textContent).toContain('Documento registrado.');
    expect(f.componentInstance.cedulaPasaporte).toBe(cuenta.cedulaPasaporte);
    boton.click();
    http.expectOne(URL).flush(cuenta);
    f.detectChanges();
    await f.whenStable();
    expect(f.componentInstance.cedulaPasaporte).toBe('');
    expect(el.textContent).toContain('Se registró a Diego Mirabal');
  });

  it('bloquea la autoeliminación y requiere el documento de la cuenta ajena', () => {
    const f = TestBed.createComponent(AdministradorBajaComponent);
    f.detectChanges();
    const modal = f.componentInstance;
    modal.destino.set(cuenta);
    modal.documentoConfirmacion = cuenta.cedulaPasaporte;
    modal.confirmarBaja();
    http.expectNone((req) => req.method === 'DELETE');
    modal.destino.set({ ...cuenta, id: 5, cedulaPasaporte: 'V-44444444' });
    modal.confirmarBaja();
    http.expectNone((req) => req.method === 'DELETE');
    modal.documentoConfirmacion = 'V-44444444';
    modal.confirmarBaja();
    const req = http.expectOne(URL + '/5');
    expect(req.request.method).toBe('DELETE');
    req.flush({ message: 'La cuenta tiene referencias.' }, { status: 409, statusText: 'Conflict' });
    expect(modal.errorBaja()).toContain('referencias');
  });
});
