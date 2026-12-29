// Textos visibles y formato de números. Todo en español.

import type { Bloque, Categoria, RutinaEjercicio, Unidad } from '../dominio/tipos';
import { aFecha, sumarDias, type EstadoDia } from '../dominio/semana';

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

// --- Fechas y semana ---


const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** "2026-12-28" -> "Lun" */
export function diaCorto(fecha: string): string {
  return capital(aFecha(fecha).toLocaleDateString('es-CL', { weekday: 'short' }).replace('.', ''));
}

/** "2026-12-28" -> "Lunes 28 de diciembre" */
export function fechaLarga(fecha: string): string {
  return capital(aFecha(fecha).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }));
}

/** "2026-12-28" -> "28 dic" */
export function fechaCorta(fecha: string): string {
  return aFecha(fecha).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }).replace('.', '');
}

/** Semana del lunes dado: "28 dic – 3 ene" */
export function rangoSemana(lunes: string): string {
  return `${fechaCorta(lunes)} – ${fechaCorta(sumarDias(lunes, 6))}`;
}

/** 135 -> "2 h 15 min", 45 -> "45 min" */
export function duracion(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export const NOMBRE_ESTADO: Record<EstadoDia, string> = {
  sin_plan: 'Sin planificar',
  descanso: 'Descanso',
  libre: 'Libre (opcional)',
  planificado: 'Planificado',
  en_curso: 'En curso',
  completado: 'Completado',
  no_realizado: 'No realizado',
};

/** Cuándo elegir cada programa de fábrica (sección 5). */
export const DESCRIPCION_PROGRAMA: Record<string, string> = {
  TP4: 'Opción principal. Mejor equilibrio entre lo visual y el fútbol.',
  FB3: 'Solo hay 3 días de gimnasio. Faltar un día afecta menos.',
  HIB5: 'Hay 5 días y quieres más foco visual. Mejor para la fase 2.',
  ETP6: 'Máximo volumen. Exige mucha recuperación; poco recomendable en déficit.',
  ATL4: 'Prioridad en velocidad, salto y arco. Menos volumen de torso.',
  EXP3: 'Semanas con poco tiempo. Sirve para mantener.',
  PARON14: 'Para un parón (ej. fiestas): 14 días desde la fecha que elijas. Sesiones de 30-45 min.',
};

export const PROGRAMA_RECOMENDADO = 'TP4';

// --- Series ---

const UNIDAD_CORTA: Record<Unidad, string> = { reps: 'reps', seg: 's', min: 'min', metros: 'm' };

export function unidadCorta(u: Unidad): string {
  return UNIDAD_CORTA[u];
}

/** "60 kg × 8", "Roja × 12", "× 40 s", "-20 kg × 6" */
export function textoSerie(
  s: { peso_kg: number | null; texto_banda: string | null; valor: number | null },
  unidad: Unidad,
): string {
  const valor = s.valor === null ? '–' : unidad === 'reps' ? numeroEs(s.valor) : `${numeroEs(s.valor)} ${UNIDAD_CORTA[unidad]}`;
  if (s.peso_kg !== null) return `${numeroEs(s.peso_kg)} kg × ${valor}`;
  if (s.texto_banda) return `${s.texto_banda} × ${valor}`;
  return unidad === 'reps' ? `${valor} reps` : valor;
}
