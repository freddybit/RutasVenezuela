import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { NodosSegurosComponent } from './nodos-seguros.component';

describe('Consulta de transbordos seguros', () => {
  it('carga todas las rutas y descarta la consulta anterior cuando cambia la selección', () => {
    TestBed.configureTestingModule({
      imports: [NodosSegurosComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(NodosSegurosComponent);
    const pagina = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    for (const id of [1, 2]) {
      http
        .expectOne((r) => r.url === '/api/rutas' && r.params.get('page') === String(id))
        .flush({
          data: [{ id, nombreRecorrido: 'Ruta ' + id, municipio: 'Libertador' }],
          meta: { page: id, totalPages: 2 },
        });
    }
    expect(pagina.rutas().map((r) => r.id)).toEqual([1, 2]);
    pagina.seleccionar(1);
    const anterior = http.expectOne('/api/red-vial/rutas/1/nodos-seguros');
    pagina.seleccionar(2);
    expect(anterior.cancelled).toBe(true);
    http.expectOne('/api/red-vial/rutas/2/nodos-seguros').flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Esta ruta no tiene paradas disponibles');
    pagina.actualizar();
    http
      .expectOne('/api/red-vial/rutas/2/nodos-seguros')
      .flush([
        {
          id: 8,
          orden: 3,
          codigo: 'MET-08',
          nombre: 'Estación 8',
          modalidad: 'metro',
          via: 'AV-08',
        },
      ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Parada 3 · Estación 8');
    http.verify();
  });
});
