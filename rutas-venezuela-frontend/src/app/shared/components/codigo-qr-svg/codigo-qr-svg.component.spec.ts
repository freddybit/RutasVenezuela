import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { CodigoQrSvgComponent } from './codigo-qr-svg.component';

describe('CodigoQrSvgComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CodigoQrSvgComponent],
    }).compileComponents();
  });

  it('debe generar una matriz SVG determinística y accesible para un código', () => {
    const fixture1 = TestBed.createComponent(CodigoQrSvgComponent);
    fixture1.componentRef.setInput('codigo', 'CRED-2026-0042');
    fixture1.detectChanges();

    const fixture2 = TestBed.createComponent(CodigoQrSvgComponent);
    fixture2.componentRef.setInput('codigo', 'CRED-2026-0042');
    fixture2.detectChanges();

    expect(fixture1.componentInstance.celdas()).toEqual(fixture2.componentInstance.celdas());
    expect(fixture1.componentInstance.celdas().length).toBeGreaterThan(50);

    const el = fixture1.nativeElement as HTMLElement;
    const contenedor = el.querySelector('[role="img"]');
    expect(contenedor?.getAttribute('aria-label')).toContain('CRED-2026-0042');
  });
});
