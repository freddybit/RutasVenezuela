import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CronogramaFormModalComponent } from './cronograma-form-modal.component';

describe('CronogramaFormModalComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CronogramaFormModalComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe conservar fechaInicio al escribirla sin reiniciar el formulario y enviar el POST esperado', () => {
    const fixture = TestBed.createComponent(CronogramaFormModalComponent);
    fixture.componentRef.setInput('abierto', true);
    fixture.componentRef.setInput('idHito', 2);
    fixture.componentRef.setInput('hitoLibreAcceso', false);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.nombre.set('Festival de Prueba');
    comp.fechaInicio.set('2026-12-10');
    comp.fechaFin.set('2026-12-20');
    fixture.detectChanges();

    expect(comp.fechaInicio()).toBe('2026-12-10');
    expect(comp.fechaFin()).toBe('2026-12-20');

    const clave = comp.actividadesBorrador()[0].claveLocal;
    comp.actualizarCampoActividad(clave, 'nombre', 'Concierto');
    comp.actualizarCampoActividad(clave, 'tipo', 'Concierto');
    comp.actualizarCampoActividad(clave, 'fecha', '2026-12-12');
    comp.actualizarCampoActividad(clave, 'horaInicio', '18:00');
    comp.actualizarCampoActividad(clave, 'horaFin', '20:00');
    fixture.detectChanges();

    comp.enviar();

    expect(comp.resumenError()).toBeNull();
    const req = httpMock.expectOne('/api/hitos/2/cronogramas');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      nombre: 'Festival de Prueba',
      fechaInicio: '2026-12-10',
      fechaFin: '2026-12-20',
      actividades: [
        {
          nombre: 'Concierto',
          tipo: 'concierto',
          fecha: '2026-12-12',
          horaInicio: '18:00',
          horaFin: '20:00',
          cupoMaximo: null,
          costoEntrada: null,
        },
      ],
    });
    req.flush({
      id: 99,
      idHito: 2,
      nombre: 'Festival de Prueba',
      fechaInicio: '2026-12-10',
      fechaFin: '2026-12-20',
      estado: 'Activo',
      conteoActividades: { total: 1, activas: 1, canceladas: 0, finalizadas: 0 },
      hito: { id: 2, nombre: 'Panteón Nacional' },
      actividades: [],
    });
  });
});
