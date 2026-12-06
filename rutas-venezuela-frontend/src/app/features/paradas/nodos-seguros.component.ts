import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { EMPTY, expand, reduce, Subscription } from 'rxjs';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import { RutaResumen } from '../rutas/models/ruta.model';
import { RutasService } from '../rutas/services/rutas.service';
import { NodoSeguro, ParadasService } from './paradas.service';

type OpcionRuta = Pick<RutaResumen, 'id' | 'nombreRecorrido' | 'municipio'>;

@Component({
  selector: 'app-nodos-seguros',
  imports: [FormsModule],
  templateUrl: './nodos-seguros.component.html',
})
export class NodosSegurosComponent implements OnInit {
  private readonly rutasService = inject(RutasService);
  private readonly paradasService = inject(ParadasService);
  private readonly destroy = inject(DestroyRef);
  private consulta?: Subscription;
  readonly rutas = signal<OpcionRuta[]>([]);
  readonly rutaId = signal<number | null>(null);
  readonly cargandoRutas = signal(false);
  readonly errorRutas = signal('');
  readonly nodos = signal<NodoSeguro[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');

  ngOnInit() {
    this.cargarRutas();
  }

  cargarRutas() {
    this.cargandoRutas.set(true);
    this.errorRutas.set('');
    const pagina = (page: number) =>
      this.rutasService.listarRutas({ page, limit: 100, sortBy: 'nombre', order: 'ASC' });
    pagina(1)
      .pipe(
        expand(({ meta }) => (meta.page < meta.totalPages ? pagina(meta.page + 1) : EMPTY)),
        reduce((opciones, { data }) => opciones.concat(data), [] as OpcionRuta[]),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe({
        next: (opciones) => {
          this.rutas.set(opciones);
          this.cargandoRutas.set(false);
        },
        error: (e) => {
          this.errorRutas.set(extraerMensajeErrorHttp(e));
          this.cargandoRutas.set(false);
        },
      });
  }

  seleccionar(id: number | null) {
    this.rutaId.set(id);
    this.actualizar();
  }

  actualizar() {
    this.consulta?.unsubscribe();
    this.nodos.set([]);
    this.error.set('');
    const id = this.rutaId();
    this.cargando.set(id !== null);
    if (id === null) return;
    this.consulta = this.paradasService
      .nodosSeguros(id)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (nodos) => {
          this.nodos.set(nodos);
          this.cargando.set(false);
        },
        error: (e) => {
          this.error.set(extraerMensajeErrorHttp(e));
          this.cargando.set(false);
        },
      });
  }
}
