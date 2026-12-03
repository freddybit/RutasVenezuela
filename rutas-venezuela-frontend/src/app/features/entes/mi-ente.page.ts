import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { EnteNivelBadgeComponent } from './components/ente-nivel-badge.component';
import { MiEnteRespuesta } from './models/ente.model';
import { EntesService } from './services/entes.service';

@Component({
  selector: 'app-mi-ente-page',
  standalone: true,
  imports: [FormsModule, EnteNivelBadgeComponent],
  templateUrl: './mi-ente.page.html',
})
export class MiEntePageComponent implements OnInit {
  private readonly entesService = inject(EntesService);

  readonly ente = signal<MiEnteRespuesta | null>(null);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly filtroEstado = signal('');
  readonly busqueda = signal('');

  readonly estadosDisponibles = computed(() => {
    const comps = this.ente()?.competencias ?? [];
    const vistos = new Map<number, string>();
    for (const c of comps) {
      vistos.set(c.idEstado, c.nombreEstado);
    }
    return Array.from(vistos.entries())
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  });

  readonly competenciasFiltradas = computed(() => {
    const comps = this.ente()?.competencias ?? [];
    const estado = this.filtroEstado();
    const termino = this.busqueda().trim().toLowerCase();

    return comps.filter((c) => {
      if (estado && String(c.idEstado) !== estado) return false;
      if (
        termino &&
        !c.nombreMunicipio.toLowerCase().includes(termino) &&
        !c.nombreEstado.toLowerCase().includes(termino)
      ) {
        return false;
      }
      return true;
    });
  });

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.entesService.obtenerMiEnte().subscribe({
      next: (datos) => {
        this.ente.set(datos);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(extraerMensajeErrorHttp(err));
        this.cargando.set(false);
      },
    });
  }

  limpiarFiltros(): void {
    this.filtroEstado.set('');
    this.busqueda.set('');
  }
}
