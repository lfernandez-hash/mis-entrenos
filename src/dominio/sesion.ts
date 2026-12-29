// Lógica del entrenamiento guiado. Pura: sin base de datos ni React.

import type { Bloque, Ejercicio, Serie, SesionEjercicio, TipoCarga, Unidad } from './tipos';

/** Calentamiento y movilidad: marcado simple, sin peso ni RIR (sección 8). */
export const BLOQUES_SIMPLES: readonly Bloque[] = ['calentamiento', 'movilidad'];

export type Registro = 'peso' | 'banda' | 'nada';

/** Qué se anota además del valor (reps, seg...). */
export function queRegistrar(tipo: TipoCarga, bloque: Bloque): Registro {
  if (BLOQUES_SIMPLES.includes(bloque)) return 'nada';
  if (tipo === 'sin_carga') return 'nada';
  if (tipo === 'banda') return 'banda';
  return 'peso';
}

export function pideRir(x: Pick<SesionEjercicio, 'bloque' | 'rir_max'>): boolean {
  return !BLOQUES_SIMPLES.includes(x.bloque) && x.rir_max !== null;
}

/**
 * Series con que parte un ejercicio. Peso y valor precargados para marcar con un toque:
 * - Con historial (mismo rango): lo que hizo la última vez en esa serie.
 * - Sin historial: valor = máximo del rango; peso vacío (que elija uno, sección 4).
 * El RIR parte en rir_max, el valor más conservador (16.2 b).
 */
export function seriesIniciales(
  x: Pick<SesionEjercicio, 'id' | 'series' | 'max' | 'rir_max' | 'bloque'>,
  ultimaVez: Serie[] | null,
  nuevoId: () => string,
): Serie[] {
  return Array.from({ length: x.series }, (_, i) => {
    const antes = ultimaVez?.[i] ?? ultimaVez?.at(-1);
    return {
      id: nuevoId(),
      sesion_ejercicio_id: x.id,
      numero: i + 1,
      estado: 'pendiente' as const,
      peso_kg: antes?.peso_kg ?? null,
      texto_banda: antes?.texto_banda ?? null,
      valor: antes?.valor ?? x.max,
      rir: pideRir(x) ? x.rir_max : null,
      hora: null,
    };
  });
}

// --- Dónde va ---------------------------------------------------------------

export interface Posicion {
  /** Índice del ejercicio en curso (0..n-1); n si ya no queda nada pendiente. */
  ejercicio: number;
  /** Número de la serie en curso (desde 1) dentro de ese ejercicio. */
  serie: number;
}

/** El primer ejercicio (en orden) con una serie pendiente, y esa serie. */
export function posicionActual(ejercicios: SesionEjercicio[], series: Serie[]): Posicion {
  const ordenados = [...ejercicios].sort((a, b) => a.orden - b.orden);
  for (let i = 0; i < ordenados.length; i++) {
    const pendiente = series
      .filter((s) => s.sesion_ejercicio_id === ordenados[i].id && s.estado === 'pendiente')
      .sort((a, b) => a.numero - b.numero)[0];
    if (pendiente) return { ejercicio: i, serie: pendiente.numero };
  }
  return { ejercicio: ordenados.length, serie: 0 };
}

export function avance(series: Serie[]): { hechas: number; total: number } {
  return { hechas: series.filter((s) => s.estado !== 'pendiente').length, total: series.length };
}

// --- Tiempo -------------------------------------------------------------------

export const MINUTOS_INACTIVIDAD = 30;

/**
 * Minutos de huecos sin actividad de más de 30 min (sección 9): entre el inicio,
 * cada serie marcada y el término. Se pregunta antes de contarlos.
 */
export function minutosInactivos(inicio: number, horas: number[], fin: number): number {
  const marcas = [inicio, ...horas.filter((h) => h > inicio && h < fin).sort((a, b) => a - b), fin];
  let ms = 0;
  for (let i = 1; i < marcas.length; i++) {
    const hueco = marcas[i] - marcas[i - 1];
    if (hueco > MINUTOS_INACTIVIDAD * 60000) ms += hueco;
  }
  return Math.round(ms / 60000);
}

/** "mm:ss" o "h:mm:ss". */
export function reloj(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
}

// --- Números ---------------------------------------------------------------------

/** Acepta coma o punto: "62,5" -> 62.5. Vacío -> null. Texto inválido -> undefined. */
export function leerNumero(texto: string): number | null | undefined {
  const t = texto.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

/** Sube o baja el peso un incremento; los decimales quedan limpios (2.5 + 2.5 = 5). */
export function pasoPeso(peso: number | null, incremento: number, dir: 1 | -1): number {
  const n = (peso ?? 0) + dir * incremento;
  return Math.round(n * 100) / 100;
}

// --- Volumen (sección 9 y 16.2 h) -----------------------------------------------------

/**
 * Volumen de carga de una serie = peso × multiplicador × repeticiones × lados.
 * Multiplicador 2 en "mancuernas". Lados 2 si es por lado. Sin banda ni sin_carga;
 * en corporal solo cuenta el lastre positivo. Solo con unidad "reps".
 */
export function volumenSerie(
  serie: Pick<Serie, 'estado' | 'peso_kg' | 'valor'>,
  tipo: TipoCarga,
  unidad: Unidad,
  porLado: boolean,
): number {
  if (serie.estado !== 'hecha' || unidad !== 'reps') return 0;
  if (tipo === 'banda' || tipo === 'sin_carga') return 0;
  const peso = serie.peso_kg ?? 0;
  if (peso <= 0 || !serie.valor) return 0;
  return peso * (tipo === 'mancuernas' ? 2 : 1) * serie.valor * (porLado ? 2 : 1);
}

/** Objetivo por defecto de un ejercicio suelto agregado durante la sesión. */
export function objetivoSuelto(e: Ejercicio): Pick<
  SesionEjercicio,
  'bloque' | 'series' | 'min' | 'max' | 'unidad' | 'por_lado' | 'descanso_seg' | 'rir_min' | 'rir_max'
> {
  const conCarga = e.tipo_carga !== 'sin_carga' && e.tipo_carga !== 'banda';
  return {
    bloque: 'accesorio',
    series: 3,
    min: 8,
    max: 12,
    unidad: 'reps',
    por_lado: false,
    descanso_seg: 90,
    rir_min: conCarga ? 1 : null,
    rir_max: conCarga ? 2 : null,
  };
}
