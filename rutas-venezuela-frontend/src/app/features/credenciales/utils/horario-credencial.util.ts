import { HorarioDestinoResumen } from '../models/credencial.model';

export interface SugerenciaHorarioHito {
  readonly fecha: string;
  readonly horaApertura: string;
  readonly horaCierre: string;
  readonly etiquetaDia: string;
  readonly esEspecial: boolean;
}

export interface EvaluacionHorarioHito {
  readonly valido: boolean;
  readonly motivo: string | null;
  readonly sugerencia: SugerenciaHorarioHito | null;
}

const DIAS_SEMANA_UTC: readonly string[] = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];

function quitarAcentos(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizarHoraHHMM(hora: string): string {
  return hora.trim().slice(0, 5);
}

function sumarDiasIso(fechaIso: string, dias: number): string {
  const base = new Date(`${fechaIso}T12:00:00Z`);
  if (Number.isNaN(base.getTime())) {
    return fechaIso;
  }
  base.setUTCDate(base.getUTCDate() + dias);
  return base.toISOString().slice(0, 10);
}

export function obtenerNombreDiaUtc(fechaIso: string): string {
  const d = new Date(`${fechaIso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  return DIAS_SEMANA_UTC[d.getUTCDay()] ?? '';
}

/**
 * Resuelve los horarios aplicables a una fecha concreta, respetando la precedencia
 * de días especiales (`diaEspecial === true`) sobre los días regulares (`[RR-36]`).
 */
export function obtenerHorariosParaFecha(
  horarios: readonly HorarioDestinoResumen[],
  fechaIso: string,
): readonly HorarioDestinoResumen[] {
  if (!fechaIso || horarios.length === 0) {
    return [];
  }

  const especiales = horarios.filter(
    (h) => h.diaEspecial && h.fecha !== null && h.fecha.slice(0, 10) === fechaIso,
  );
  if (especiales.length > 0) {
    return especiales;
  }

  const diaNorm = quitarAcentos(obtenerNombreDiaUtc(fechaIso));
  if (!diaNorm) {
    return [];
  }

  return horarios.filter((h) => !h.diaEspecial && quitarAcentos(h.diaSemana) === diaNorm);
}

/**
 * Busca en los próximos 14 días (incluyendo `fechaBaseIso`) el primer día y franja
 * abierta para el hito según `cuenta_con`.
 */
export function sugerirProximoHorarioHito(
  horarios: readonly HorarioDestinoResumen[],
  fechaBaseIso: string,
): SugerenciaHorarioHito | null {
  if (horarios.length === 0) {
    return null;
  }

  for (let offset = 0; offset <= 14; offset++) {
    const fecha = sumarDiasIso(fechaBaseIso, offset);
    const franjas = obtenerHorariosParaFecha(horarios, fecha);
    if (franjas.length > 0) {
      const primera = franjas[0];
      const apertura = normalizarHoraHHMM(primera.horaApertura);
      const cierre = normalizarHoraHHMM(primera.horaCierre);
      const nombreDia = obtenerNombreDiaUtc(fecha);
      return {
        fecha,
        horaApertura: apertura,
        horaCierre: cierre,
        etiquetaDia: primera.diaEspecial ? `Día especial (${fecha})` : nombreDia,
        esEspecial: primera.diaEspecial,
      };
    }
  }

  return null;
}

/**
 * Evalúa si la fecha y hora elegidas por el usuario encajan dentro de los horarios
 * registrados del hito (`[RR-36]`). Si no encajan, devuelve un motivo claro y la
 * próxima fecha/horario sugerido.
 */
export function evaluarHorarioCredencial(
  horarios: readonly HorarioDestinoResumen[],
  fechaIso: string,
  hora: string,
  fechaBaseSugerencia: string,
): EvaluacionHorarioHito {
  if (!fechaIso || horarios.length === 0) {
    return { valido: true, motivo: null, sugerencia: null };
  }

  const franjas = obtenerHorariosParaFecha(horarios, fechaIso);
  const sugerencia = sugerirProximoHorarioHito(horarios, fechaBaseSugerencia);

  if (franjas.length === 0) {
    const dia = obtenerNombreDiaUtc(fechaIso);
    return {
      valido: false,
      motivo: `Aviso [RR-36]: el hito no tiene horario abierto el ${dia || fechaIso} (${fechaIso}). El canje en sitio será rechazado salvo que elijas un día abierto.`,
      sugerencia,
    };
  }

  const horaNorm = normalizarHoraHHMM(hora);
  if (!horaNorm) {
    return { valido: true, motivo: null, sugerencia };
  }

  const dentroDeFranja = franjas.some((f) => {
    const ap = normalizarHoraHHMM(f.horaApertura);
    const ci = normalizarHoraHHMM(f.horaCierre);
    return horaNorm >= ap && horaNorm <= ci;
  });

  if (!dentroDeFranja) {
    const resumenFranjas = franjas
      .map((f) => `${normalizarHoraHHMM(f.horaApertura)}–${normalizarHoraHHMM(f.horaCierre)}`)
      .join(', ');
    return {
      valido: false,
      motivo: `Aviso [RR-36]: la hora ${horaNorm} está fuera de la franja permitida para el ${fechaIso} (${resumenFranjas}).`,
      sugerencia,
    };
  }

  return { valido: true, motivo: null, sugerencia };
}
