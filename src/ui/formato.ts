// Textos visibles y formato de números. Todo en español.

import type { Bloque, Categoria, RutinaEjercicio, Unidad } from '../dominio/tipos';

export const NOMBRE_CATEGORIA: Record<Categoria, string> = {
  fuerza: 'Fuerza',
  hipertrofia: 'Hipertrofia',
  potencia: 'Potencia',
  express: 'Express',
  campo: 'Campo',
  cardio: 'Cardio',
  movilidad: 'Movilidad',
  core: 'Core',
  extra: 'Extras',
};

export const NOMBRE_BLOQUE: Record<Bloque, string> = {
  calentamiento: 'Calentamiento',
  potencia: 'Potencia',
  principal: 'Principal',
  accesorio: 'Accesorio',
  core: 'Core',
  movilidad: 'Movilidad',
  cardio: 'Cardio',
  campo: 'Campo',
};

const NOMBRE_MUSCULO: Record<string, string> = {
  pecho: 'Pecho',
  espalda: 'Espalda',
  hombro_frontal: 'Hombro frontal',
  hombro_lateral: 'Hombro lateral',
  hombro_posterior: 'Hombro posterior',
  manguito: 'Manguito rotador',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  antebrazo: 'Antebrazo',
  cuadriceps: 'Cuádriceps',
  isquios: 'Isquios',
  gluteo: 'Glúteo',
  aductores: 'Aductores',
  gemelos: 'Gemelos',
  tibial: 'Tibial',
  core: 'Core',
  cuello: 'Cuello',
  potencia: 'Potencia',
  velocidad: 'Velocidad',
  arquero: 'Arquero',
  cardio: 'Cardio',
  movilidad: 'Movilidad',
  calentamiento: 'Calentamiento',
};

export function nombreMusculo(id: string): string {
  return NOMBRE_MUSCULO[id] ?? id.replace(/_/g, ' ');
}

/** 2.5 -> "2,5" */
export function numeroEs(n: number): string {
  return n.toLocaleString('es-CL', { maximumFractionDigits: 2 });
}

const SUFIJO: Record<Unidad, string> = { reps: '', seg: ' s', min: ' min', metros: ' m' };

/** Objetivo de un ejercicio: "3 × 6-8", "2 × 30-40 s por lado", "1 × 25-35 min". */
export function objetivo(x: Pick<RutinaEjercicio, 'series' | 'min' | 'max' | 'unidad' | 'por_lado'>): string {
  const rango = x.min === x.max ? `${x.min}` : `${x.min}-${x.max}`;
  return `${x.series} × ${rango}${SUFIJO[x.unidad]}${x.por_lado ? ' por lado' : ''}`;
}

export function rir(x: Pick<RutinaEjercicio, 'rir_min' | 'rir_max'>): string | null {
  if (x.rir_min === null || x.rir_max === null) return null;
  return x.rir_min === x.rir_max ? `RIR ${x.rir_min}` : `RIR ${x.rir_min}-${x.rir_max}`;
}

/** 150 -> "2:30", 45 -> "45 s", 0 -> null */
export function descanso(seg: number): string | null {
  if (seg <= 0) return null;
  if (seg < 60) return `${seg} s`;
  const m = Math.floor(seg / 60);
  const s = seg % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
