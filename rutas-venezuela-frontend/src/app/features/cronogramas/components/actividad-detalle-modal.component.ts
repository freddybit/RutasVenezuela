import { Component, HostListener, input, output } from '@angular/core';
import {
  ActividadDetalle,
  ActividadResumen,
  capitalizarTipoActividad,
  formatearCostoEntrada,
  formatearFechaCorta,
} from '../models/cronograma.model';
import { EstadoActividadBadgeComponent } from './estado-actividad-badge.component';

@Component({
  selector: 'app-actividad-detalle-modal',
  standalone: true,
  imports: [EstadoActividadBadgeComponent],
  templateUrl: './actividad-detalle-modal.component.html',
})
export class ActividadDetalleModalComponent {
  readonly actividad = input<ActividadDetalle | ActividadResumen | null>(null);
  readonly nombreHito = input<string>('');
  readonly puedeEscribir = input<boolean>(false);
  readonly esUnicaEnCronograma = input<boolean>(false);

  readonly cerrar = output<void>();
  readonly editar = output<ActividadDetalle | ActividadResumen>();
  readonly cancelarActividad = output<ActividadDetalle | ActividadResumen>();
  readonly eliminar = output<ActividadDetalle | ActividadResumen>();

  readonly formatearFecha = formatearFechaCorta;
  readonly formatearCosto = formatearCostoEntrada;
  readonly capitalizarTipo = capitalizarTipoActividad;

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.actividad()) {
      this.cerrar.emit();
    }
  }
}
