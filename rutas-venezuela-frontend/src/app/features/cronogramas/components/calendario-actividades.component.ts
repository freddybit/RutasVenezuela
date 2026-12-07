import { Component, computed, effect, HostListener, input, output, signal } from '@angular/core';
import {
  ActividadResumen,
  CronogramaResumen,
  formatearFechaCorta,
  formatearResumenActividades,
} from '../models/cronograma.model';
import { EstadoActividadBadgeComponent } from './estado-actividad-badge.component';
import { EstadoCronogramaBadgeComponent } from './estado-cronograma-badge.component';

export interface CeldaCalendario {
  fechaIso: string;
  diaNumero: number;
  enMesActual: boolean;
  fueraDePeriodo: boolean;
  esHoy: boolean;
  actividades: ActividadResumen[];
  ariaLabel: string;
}

export interface GrupoDiaLista {
  fechaIso: string;
  tituloDia: string;
  actividades: ActividadResumen[];
}

const NOMBRES_MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

const DIAS_SEMANA_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
const DIAS_SEMANA_COMPLETOS = [
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
  'domingo',
] as const;

@Component({
  selector: 'app-calendario-actividades',
  standalone: true,
  imports: [EstadoCronogramaBadgeComponent, EstadoActividadBadgeComponent],
  templateUrl: './calendario-actividades.component.html',
})
export class CalendarioActividadesComponent {
  readonly cronogramaSeleccionado = input<CronogramaResumen | null>(null);
  readonly mes = input.required<string>();
  readonly vista = input<'calendario' | 'lista'>('calendario');
  readonly actividades = input.required<readonly ActividadResumen[]>();
  readonly totalMes = input<number>(0);
  readonly cargando = input<boolean>(false);
  readonly error = input<string | null>(null);
  readonly puedeEscribir = input<boolean>(false);
  readonly admiteActividades = input<boolean>(true);

  readonly cambioVista = output<'calendario' | 'lista'>();
  readonly cambioMes = output<string>();
  readonly abrirActividad = output<ActividadResumen>();
  readonly editarCronograma = output<CronogramaResumen>();
  readonly eliminarCronograma = output<CronogramaResumen>();
  readonly nuevaActividad = output<CronogramaResumen>();
  readonly reintentar = output<void>();

  readonly diaEnfocado = signal<string>('');
  readonly diaPopover = signal<CeldaCalendario | null>(null);

  readonly diasCortos = DIAS_SEMANA_CORTOS;
  readonly diasCompletos = DIAS_SEMANA_COMPLETOS;
  readonly formatearFecha = formatearFechaCorta;
  readonly formatearResumen = formatearResumenActividades;

  readonly hoyIso = (() => {
    const ahora = new Date();
    const y = ahora.getFullYear();
    const m = String(ahora.getMonth() + 1).padStart(2, '0');
    const d = String(ahora.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  })();

  readonly tituloMes = computed(() => {
    const { anio, mesIndex } = this.parsearMes(this.mes());
    return `${NOMBRES_MESES[mesIndex]} ${anio}`;
  });

  readonly resumenMesAria = computed(() => {
    const total = this.actividades().length;
    return `${this.tituloMes()}: ${total} ${total === 1 ? 'actividad' : 'actividades'}`;
  });

  readonly puedeCrearActividad = computed(() => {
    const cron = this.cronogramaSeleccionado();
    return Boolean(
      this.puedeEscribir() &&
        this.admiteActividades() &&
        cron &&
        cron.estado === 'Activo',
    );
  });

  readonly motivoBloqueoActividad = computed(() => {
    if (!this.admiteActividades()) {
      return 'El hito está clausurado o cerrado y no admite actividades activas (RR-12).';
    }
    const cron = this.cronogramaSeleccionado();
    if (cron && cron.estado === 'Finalizado') {
      return 'Este cronograma finalizó y no admite actividades nuevas (RR-13).';
    }
    return '';
  });

  readonly celdasMes = computed<CeldaCalendario[]>(() => {
    const { anio, mesIndex } = this.parsearMes(this.mes());
    const primerDiaMes = new Date(Date.UTC(anio, mesIndex, 1));
    const ultimoDiaMes = new Date(Date.UTC(anio, mesIndex + 1, 0));

    // Lunes = 0 ... Domingo = 6
    const offsetInicio = (primerDiaMes.getUTCDay() + 6) % 7;
    const inicioRejilla = new Date(Date.UTC(anio, mesIndex, 1 - offsetInicio));

    const totalDiasMes = ultimoDiaMes.getUTCDate();
    const totalCeldas = Math.ceil((offsetInicio + totalDiasMes) / 7) * 7;

    const porFecha = new Map<string, ActividadResumen[]>();
    for (const act of this.actividades()) {
      const lista = porFecha.get(act.fecha) ?? [];
      lista.push(act);
      porFecha.set(act.fecha, lista);
    }

    const cron = this.cronogramaSeleccionado();
    const celdas: CeldaCalendario[] = [];

    for (let i = 0; i < totalCeldas; i++) {
      const dt = new Date(inicioRejilla.getTime() + i * 86_400_000);
      const fechaIso = dt.toISOString().slice(0, 10);
      const enMesActual = dt.getUTCMonth() === mesIndex && dt.getUTCFullYear() === anio;
      const fueraDePeriodo = cron
        ? fechaIso < cron.fechaInicio || fechaIso > cron.fechaFin
        : false;
      const acts = porFecha.get(fechaIso) ?? [];
      const diaNumero = dt.getUTCDate();
      const nombreMesDia = NOMBRES_MESES[dt.getUTCMonth()].toLowerCase();
      const partesAria = [`${diaNumero} de ${nombreMesDia}`];
      if (fechaIso === this.hoyIso) {
        partesAria.push('hoy');
      }
      if (fueraDePeriodo) {
        partesAria.push('fuera del periodo');
      }
      if (acts.length > 0) {
        const descActs = acts
          .map((a) => `${a.nombre}, ${a.horaInicio}, ${a.estado}`)
          .join('; ');
        partesAria.push(
          `${acts.length} ${acts.length === 1 ? 'actividad' : 'actividades'}: ${descActs}`,
        );
      }

      celdas.push({
        fechaIso,
        diaNumero,
        enMesActual,
        fueraDePeriodo,
        esHoy: fechaIso === this.hoyIso,
        actividades: acts,
        ariaLabel: partesAria.join(', '),
      });
    }

    return celdas;
  });

  readonly gruposLista = computed<GrupoDiaLista[]>(() => {
    const { anio, mesIndex } = this.parsearMes(this.mes());
    const prefijoMes = `${anio}-${String(mesIndex + 1).padStart(2, '0')}-`;
    const porFecha = new Map<string, ActividadResumen[]>();

    for (const act of this.actividades()) {
      if (!act.fecha.startsWith(prefijoMes)) {
        continue;
      }
      const lista = porFecha.get(act.fecha) ?? [];
      lista.push(act);
      porFecha.set(act.fecha, lista);
    }

    const fechasOrdenadas = [...porFecha.keys()].sort();
    return fechasOrdenadas.map((fechaIso) => {
      const [y, m, d] = fechaIso.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      const diaSemana = DIAS_SEMANA_COMPLETOS[(dt.getUTCDay() + 6) % 7];
      const diaCap = diaSemana.charAt(0).toUpperCase() + diaSemana.slice(1);
      const mesNombre = NOMBRES_MESES[m - 1].toLowerCase();
      const acts = [...(porFecha.get(fechaIso) ?? [])].sort((a, b) =>
        a.horaInicio.localeCompare(b.horaInicio),
      );
      return {
        fechaIso,
        tituloDia: `${diaCap} ${d} de ${mesNombre}`,
        actividades: acts,
      };
    });
  });

  constructor() {
    effect(() => {
      const mesActual = this.mes();
      if (this.hoyIso.startsWith(mesActual)) {
        this.diaEnfocado.set(this.hoyIso);
      } else {
        this.diaEnfocado.set(`${mesActual}-01`);
      }
      this.diaPopover.set(null);
    });
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.diaPopover()) {
      this.diaPopover.set(null);
    }
  }

  navegarMes(delta: number): void {
    const { anio, mesIndex } = this.parsearMes(this.mes());
    const dt = new Date(Date.UTC(anio, mesIndex + delta, 1));
    const nuevo = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    this.cambioMes.emit(nuevo);
  }

  alTecladoPestana(evento: KeyboardEvent): void {
    if (evento.key === 'ArrowLeft' || evento.key === 'ArrowRight') {
      evento.preventDefault();
      this.cambioVista.emit(this.vista() === 'calendario' ? 'lista' : 'calendario');
    }
  }

  alTecladoCelda(evento: KeyboardEvent, celda: CeldaCalendario): void {
    const teclas = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', 'Enter', ' '];
    if (!teclas.includes(evento.key)) {
      return;
    }

    if (evento.key === 'Enter' || evento.key === ' ') {
      evento.preventDefault();
      if (celda.actividades.length === 1) {
        this.abrirActividad.emit(celda.actividades[0]);
      } else if (celda.actividades.length > 1) {
        this.diaPopover.set(celda);
      }
      return;
    }

    evento.preventDefault();

    if (evento.key === 'PageUp') {
      this.navegarMes(-1);
      return;
    }
    if (evento.key === 'PageDown') {
      this.navegarMes(1);
      return;
    }

    const [y, m, d] = celda.fechaIso.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const diaSemana = (dt.getUTCDay() + 6) % 7;

    let deltaDias = 0;
    switch (evento.key) {
      case 'ArrowLeft':
        deltaDias = -1;
        break;
      case 'ArrowRight':
        deltaDias = 1;
        break;
      case 'ArrowUp':
        deltaDias = -7;
        break;
      case 'ArrowDown':
        deltaDias = 7;
        break;
      case 'Home':
        deltaDias = -diaSemana;
        break;
      case 'End':
        deltaDias = 6 - diaSemana;
        break;
    }

    const destino = new Date(dt.getTime() + deltaDias * 86_400_000);
    const destinoIso = destino.toISOString().slice(0, 10);
    const destinoMes = destinoIso.slice(0, 7);
    if (destinoMes !== this.mes()) {
      this.cambioMes.emit(destinoMes);
    }
    this.diaEnfocado.set(destinoIso);
  }

  clasesChipActividad(act: ActividadResumen): string {
    switch (act.estado) {
      case 'Activa':
        return 'bg-activa-bg text-activa border-l-[3px] border-l-activa';
      case 'Cancelada':
        return 'bg-cancelada-bg text-cancelada border-l-[3px] border-l-cancelada line-through';
      case 'Finalizada':
        return 'bg-finalizada-bg text-finalizada border-l-[3px] border-l-finalizada';
    }
  }

  private parsearMes(mesStr: string): { anio: number; mesIndex: number } {
    const match = /^(\d{4})-(\d{2})$/.exec(mesStr);
    if (match) {
      const anio = Number(match[1]);
      const mesNum = Number(match[2]);
      if (mesNum >= 1 && mesNum <= 12) {
        return { anio, mesIndex: mesNum - 1 };
      }
    }
    const ahora = new Date();
    return { anio: ahora.getFullYear(), mesIndex: ahora.getMonth() };
  }
}
