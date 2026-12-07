import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EstadoResumen, MunicipioResumen } from '../../shared/models/territorio.model';
import { CatalogoTerritorialService } from '../../shared/services/catalogo-territorial.service';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import {
  ActualizarGuiaPayload,
  MiGuiaRespuesta,
  RutaFijaActivaItem,
} from './models/guia.model';
import { GuiasService } from './services/guias.service';

@Component({
  selector: 'app-mi-guia-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './mi-guia.page.html',
})
export class MiGuiaPageComponent implements OnInit {
  private readonly guiasService = inject(GuiasService);
  private readonly catalogoService = inject(CatalogoTerritorialService);

  readonly perfil = signal<MiGuiaRespuesta | null>(null);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

  readonly guardandoPerfil = signal(false);
  readonly errorPerfil = signal<string | null>(null);
  readonly mensajeExito = signal<string | null>(null);

  // Campos editables del perfil
  readonly formAcreditacion = signal('');
  readonly formAniosTrayectoria = signal('0');
  readonly formTarifaHoraria = signal('0');
  readonly formContrasena = signal('');
  readonly mostrarContrasena = signal(false);
  readonly formEspecialidades = signal<string[]>([]);
  readonly nuevaEspecialidad = signal('');
  readonly formIdiomas = signal<string[]>([]);
  readonly nuevoIdioma = signal('');
  readonly formMunicipiosIds = signal<number[]>([]);

  readonly estadosCatalogo = signal<EstadoResumen[]>([]);
  readonly todosMunicipios = signal<MunicipioResumen[]>([]);
  readonly filtroEstadoId = signal<number | null>(null);

  // Gestión de rutas fijas activas (sirve)
  readonly rutasFijasActivas = signal<RutaFijaActivaItem[]>([]);
  readonly busquedaRuta = signal('');
  readonly procesandoRutaId = signal<number | null>(null);
  readonly errorRuta = signal<string | null>(null);

  readonly municipiosFiltrados = computed(() => {
    const idEst = this.filtroEstadoId();
    const lista = this.todosMunicipios();
    return idEst ? lista.filter((m) => m.idEstado === idEst) : lista;
  });

  readonly rutasDisponibles = computed(() => {
    const zonasIds = new Set((this.perfil()?.municipios ?? []).map((m) => m.id));
    if (zonasIds.size === 0) {
      return [];
    }
    const asignadas = new Set((this.perfil()?.rutasAsignadas ?? []).map((r) => r.id));
    const q = this.busquedaRuta().trim().toLowerCase();
    return this.rutasFijasActivas()
      .filter((r) => zonasIds.has(r.idMunicipio) && !asignadas.has(r.id))
      .filter(
        (r) =>
          !q ||
          r.nombreRecorrido.toLowerCase().includes(q) ||
          r.nombreMunicipio.toLowerCase().includes(q) ||
          r.nombreEstado.toLowerCase().includes(q),
      );
  });

  ngOnInit(): void {
    this.cargarDatos();
    this.cargarCatalogos();
  }

  cargarCatalogos(): void {
    this.catalogoService.listarEstados({ limit: 100 }).subscribe({
      next: (res) => this.estadosCatalogo.set(res.data),
    });
    this.catalogoService.listarTodosMunicipios({ limit: 100 }).subscribe({
      next: (res) => this.todosMunicipios.set(res.data),
    });
    this.guiasService.obtenerCatalogos().subscribe({
      next: (cat) => this.rutasFijasActivas.set(cat.rutasFijasActivas),
    });
  }

  cargarDatos(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.guiasService.obtenerMiPerfil().subscribe({
      next: (datos) => {
        this.perfil.set(datos);
        this.sincronizarFormulario(datos);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(extraerMensajeErrorHttp(err));
        this.cargando.set(false);
      },
    });
  }

  agregarEspecialidad(): void {
    const val = this.nuevaEspecialidad().trim().toLowerCase();
    if (!val) return;
    if (!this.formEspecialidades().includes(val)) {
      this.formEspecialidades.update((list) => [...list, val]);
    }
    this.nuevaEspecialidad.set('');
  }

  quitarEspecialidad(esp: string): void {
    this.formEspecialidades.update((list) => list.filter((e) => e !== esp));
  }

  agregarIdioma(): void {
    const val = this.nuevoIdioma().trim().toLowerCase();
    if (!val) return;
    if (!this.formIdiomas().includes(val)) {
      this.formIdiomas.update((list) => [...list, val]);
    }
    this.nuevoIdioma.set('');
  }

  quitarIdioma(idioma: string): void {
    this.formIdiomas.update((list) => list.filter((i) => i !== idioma));
  }

  municipioSeleccionado(idMunicipio: number): boolean {
    return this.formMunicipiosIds().includes(idMunicipio);
  }

  alternarMunicipio(idMunicipio: number): void {
    this.formMunicipiosIds.update((actual) =>
      actual.includes(idMunicipio)
        ? actual.filter((id) => id !== idMunicipio)
        : [...actual, idMunicipio],
    );
  }

  rutaEnMiZona(idMunicipioRuta: number): boolean {
    return this.formMunicipiosIds().includes(idMunicipioRuta);
  }

  guardarPerfil(): void {
    const acreditacion = this.formAcreditacion().trim();
    const anios = Number(this.formAniosTrayectoria());
    const tarifa = Number(this.formTarifaHoraria());

    if (!acreditacion) {
      this.errorPerfil.set('La acreditación oficial es obligatoria.');
      return;
    }
    if (!Number.isInteger(anios) || anios < 0) {
      this.errorPerfil.set('RR-56: Los años de trayectoria deben ser un entero mayor o igual a 0.');
      return;
    }
    if (Number.isNaN(tarifa) || tarifa < 0) {
      this.errorPerfil.set('RR-56: La tarifa horaria debe ser mayor o igual a 0.');
      return;
    }

    const payload: ActualizarGuiaPayload = {
      acreditacion,
      aniosTrayectoria: anios,
      tarifaHoraria: tarifa,
      especialidades: this.formEspecialidades(),
      idiomas: this.formIdiomas(),
      municipiosIds: this.formMunicipiosIds(),
    };
    if (this.formContrasena().length > 0) {
      payload.contrasena = this.formContrasena();
    }

    this.guardandoPerfil.set(true);
    this.errorPerfil.set(null);
    this.mensajeExito.set(null);

    this.guiasService.actualizarMiPerfil(payload).subscribe({
      next: (actualizado) => {
        this.perfil.set(actualizado);
        this.sincronizarFormulario(actualizado);
        this.guardandoPerfil.set(false);
        this.mensajeExito.set('Tus datos de guía fueron actualizados correctamente.');
      },
      error: (err) => {
        this.errorPerfil.set(extraerMensajeErrorHttp(err));
        this.guardandoPerfil.set(false);
      },
    });
  }

  adscribirseARuta(idRuta: number): void {
    this.procesandoRutaId.set(idRuta);
    this.errorRuta.set(null);
    this.mensajeExito.set(null);

    this.guiasService.agregarMiRuta(idRuta).subscribe({
      next: () => {
        this.procesandoRutaId.set(null);
        this.mensajeExito.set('Te adscribiste correctamente al itinerario.');
        this.cargarDatos();
      },
      error: (err) => {
        this.errorRuta.set(extraerMensajeErrorHttp(err));
        this.procesandoRutaId.set(null);
      },
    });
  }

  retirarseDeRuta(idRuta: number): void {
    this.procesandoRutaId.set(idRuta);
    this.errorRuta.set(null);
    this.mensajeExito.set(null);

    this.guiasService.eliminarMiRuta(idRuta).subscribe({
      next: () => {
        this.procesandoRutaId.set(null);
        this.mensajeExito.set('Se retiró tu adscripción de la ruta.');
        this.cargarDatos();
      },
      error: (err) => {
        this.errorRuta.set(extraerMensajeErrorHttp(err));
        this.procesandoRutaId.set(null);
      },
    });
  }

  private sincronizarFormulario(datos: MiGuiaRespuesta): void {
    this.formAcreditacion.set(datos.acreditacion);
    this.formAniosTrayectoria.set(String(datos.aniosTrayectoria));
    this.formTarifaHoraria.set(String(datos.tarifaHoraria));
    this.formContrasena.set('');
    this.formEspecialidades.set([...datos.especialidades]);
    this.formIdiomas.set([...datos.idiomas]);
    this.formMunicipiosIds.set(datos.municipios.map((m) => m.id));
  }
}
