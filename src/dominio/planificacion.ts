// Cálculos sobre rutinas y programas planificados (no sobre lo realizado).

import type { Bloque, Ejercicio, Programa, RutinaEjercicio, Unidad } from './tipos';

/** Bloques que cuentan para las series por músculo (sección 9). */
export const BLOQUES_QUE_CUENTAN: readonly Bloque[] = ['principal', 'accesorio', 'core'];

/**
 * Series semanales planificadas por músculo para un programa:
 * 1 para el músculo principal y 0,5 para cada secundario.
 */
export function seriesPorMusculoPrograma(
  programa: Programa,
  rutinaEjercicios: RutinaEjercicio[],
  ejercicios: Ejercicio[],
): Record<string, number> {
  const ejPorId = new Map(ejercicios.map((e) => [e.id, e]));
  const total: Record<string, number> = {};
  const sumar = (musculo: string, n: number) => {
    total[musculo] = (total[musculo] ?? 0) + n;
  };

  for (const dia of programa.dias) {
    for (const rutinaId of dia.rutinas) {
      for (const x of rutinaEjercicios) {
        if (x.rutina_id !== rutinaId || !BLOQUES_QUE_CUENTAN.includes(x.bloque)) continue;
        const ej = ejPorId.get(x.ejercicio_id);
        if (!ej) continue;
        sumar(ej.musculo_principal, x.series);
        for (const s of ej.secundarios) sumar(s, x.series * 0.5);
      }
    }
  }
  return total;
}

/** Segundos de trabajo de una serie, según la unidad (sección 6). */
export function segundosDeTrabajo(valor: number, unidad: Unidad, porLado: boolean): number {
  const base =
    unidad === 'reps' ? valor * 4 : unidad === 'metros' ? valor * 0.4 : unidad === 'seg' ? valor : valor * 60;
  return porLado ? base * 2 : base;
}

/**
 * Duración estimada de una rutina en minutos, redondeada a 5.
 * Por serie: trabajo (punto medio del rango) + 15 s de cambio + descanso.
 */
export function duracionEstimadaMin(ejerciciosDeRutina: RutinaEjercicio[]): number {
  let segundos = 0;
  for (const x of ejerciciosDeRutina) {
    const medio = (x.min + x.max) / 2;
    segundos += x.series * (segundosDeTrabajo(medio, x.unidad, x.por_lado) + 15 + x.descanso_seg);
  }
  return Math.max(5, Math.round(segundos / 60 / 5) * 5);
}

/** Un ejercicio dentro de una sesión armada: rutina base + extras al final. */
export interface ItemSesion extends RutinaEjercicio {
  /** Posición en la sesión, desde 1. */
  posicion: number;
  es_extra: boolean;
  /** rutina_id del extra; null si es de la rutina base. */
  origen_extra: string | null;
}

/**
 * Arma la lista de ejercicios de una sesión: primero la rutina, luego cada extra en el
 * orden elegido (16.3). Es la misma lista que usará el entrenamiento guiado.
 */
export function componerSesion(
  rutinaId: string,
  extras: string[],
  rutinaEjercicios: RutinaEjercicio[],
): ItemSesion[] {
  const de = (id: string) => rutinaEjercicios.filter((x) => x.rutina_id === id).sort((a, b) => a.orden - b.orden);
  const items: ItemSesion[] = de(rutinaId).map((x) => ({ ...x, posicion: 0, es_extra: false, origen_extra: null }));
  for (const extra of extras) {
    for (const x of de(extra)) items.push({ ...x, posicion: 0, es_extra: true, origen_extra: extra });
  }
  return items.map((x, i) => ({ ...x, posicion: i + 1 }));
}
