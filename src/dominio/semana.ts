// Lógica de la semana y del planificador. Pura: sin base de datos ni React.
// Fechas como texto AAAA-MM-DD en hora local. La semana va de lunes a domingo.

import type { DiaPlanificado, Programa, RutinaPlanificada, Sesion } from './tipos';

// --- Fechas ---------------------------------------------------------------

/**
 * Convierte AAAA-MM-DD en una fecha local a mediodía. Mediodía y no medianoche: en Chile
 * el cambio de horario ocurre a las 00:00, y esa hora a veces no existe.
 */
export function aFecha(fecha: string): Date {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(a, m - 1, d, 12);
}

export function aTexto(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function sumarDias(fecha: string, n: number): string {
  const d = aFecha(fecha);
  d.setDate(d.getDate() + n);
  return aTexto(d);
}

/** 0 = lunes ... 6 = domingo. */
export function indiceDiaSemana(fecha: string): number {
  return (aFecha(fecha).getDay() + 6) % 7;
}

export function lunesDe(fecha: string): string {
  return sumarDias(fecha, -indiceDiaSemana(fecha));
}

export function fechasDeSemana(lunes: string): string[] {
  return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
}

// --- Programas -------------------------------------------------------------

/**
 * Días planificados que genera un programa.
 * Semanal: de lunes a domingo de la semana de `inicio`. Plan (parón): N días desde `inicio`.
 */
export function diasDePrograma(programa: Programa, inicio: string): DiaPlanificado[] {
  const desde = programa.tipo === 'semanal' ? lunesDe(inicio) : inicio;
  return programa.dias.map((dia, i) => ({
    fecha: sumarDias(desde, i),
    rutinas: dia.rutinas.map((rutina_id) => ({ rutina_id, extras: [] })),
    libre: dia.libre,
    programa_id: programa.id,
  }));
}

/** Copia una semana sobre otra: mismo día de la semana, nuevas fechas. */
export function copiarSemana(dias: DiaPlanificado[], lunesDestino: string): DiaPlanificado[] {
  return dias.map((d) => ({
    ...d,
    fecha: sumarDias(lunesDestino, indiceDiaSemana(d.fecha)),
    rutinas: d.rutinas.map((r) => ({ rutina_id: r.rutina_id, extras: [...r.extras] })),
  }));
}

// --- Editar un día -----------------------------------------------------------
// Todas devuelven un día nuevo; nunca modifican el recibido.

export function diaVacio(fecha: string): DiaPlanificado {
  return { fecha, rutinas: [], libre: false, programa_id: null };
}

/** Suma una rutina al día (combinar). Un día libre deja de serlo. */
export function agregarRutina(dia: DiaPlanificado, rutina_id: string): DiaPlanificado {
  return { ...dia, libre: false, rutinas: [...dia.rutinas, { rutina_id, extras: [] }] };
}

/** Cambia la rutina en la posición `i` y conserva sus extras. */
export function cambiarRutina(dia: DiaPlanificado, i: number, rutina_id: string): DiaPlanificado {
  return { ...dia, rutinas: dia.rutinas.map((r, j) => (j === i ? { ...r, rutina_id } : r)) };
}

export function quitarRutina(dia: DiaPlanificado, i: number): DiaPlanificado {
  return { ...dia, rutinas: dia.rutinas.filter((_, j) => j !== i) };
}

/** Suma un extra a la rutina `i`. No repite un extra que ya está. */
export function agregarExtra(dia: DiaPlanificado, i: number, extra_id: string): DiaPlanificado {
  return {
    ...dia,
    rutinas: dia.rutinas.map((r, j) =>
      j === i && !r.extras.includes(extra_id) ? { ...r, extras: [...r.extras, extra_id] } : r,
    ),
  };
}

export function quitarExtra(dia: DiaPlanificado, i: number, extra_id: string): DiaPlanificado {
  return {
    ...dia,
    rutinas: dia.rutinas.map((r, j) => (j === i ? { ...r, extras: r.extras.filter((x) => x !== extra_id) } : r)),
  };
}

export function marcarDescanso(dia: DiaPlanificado): DiaPlanificado {
  return { ...dia, rutinas: [], libre: false };
}

/** Intercambia el contenido de dos días (mover). Las fechas quedan en su lugar. */
export function intercambiarDias(a: DiaPlanificado, b: DiaPlanificado): [DiaPlanificado, DiaPlanificado] {
  return [
    { ...b, fecha: a.fecha },
    { ...a, fecha: b.fecha },
  ];
}

// --- Estado de cada día --------------------------------------------------------

export type EstadoDia =
  | 'sin_plan'
  | 'descanso'
  | 'libre'
  | 'planificado'
  | 'en_curso'
  | 'completado'
  | 'no_realizado';

/**
 * Estado de un día según lo planificado y las sesiones de esa fecha.
 * `dia` undefined = nadie lo planificó.
 */
export function estadoDia(dia: DiaPlanificado | undefined, sesiones: Sesion[], hoy: string): EstadoDia {
  const fecha = dia?.fecha;
  const delDia = fecha ? sesiones.filter((s) => s.fecha === fecha && s.estado !== 'descartada') : [];
  if (delDia.some((s) => s.estado === 'en_curso')) return 'en_curso';

  const planificadas = dia?.rutinas ?? [];
  const terminadas = delDia.filter((s) => s.estado === 'terminada');
  if (planificadas.length > 0) {
    const hechas = planificadas.filter((r) => terminadas.some((s) => s.rutina_id === r.rutina_id)).length;
    if (hechas === planificadas.length) return 'completado';
    return fecha! < hoy ? 'no_realizado' : 'planificado';
  }
  // Sin rutinas planificadas: un entrenamiento igual cuenta como hecho.
  if (terminadas.length > 0) return 'completado';
  if (!dia) return 'sin_plan';
  return dia.libre ? 'libre' : 'descanso';
}

// --- Resumen de la semana ---------------------------------------------------------

export function minutosDeSesion(s: Sesion): number {
  if (s.minutos_corregidos !== null) return s.minutos_corregidos;
  if (s.fin === null) return 0;
  return Math.max(0, Math.round((s.fin - s.inicio) / 60000));
}

export interface ResumenSemana {
  /** Rutinas planificadas en la semana (cada una es una sesión). */
  planificadas: number;
  /** Sesiones terminadas en la semana, planificadas o no. */
  hechas: number;
  minutos: number;
}

export function resumenSemana(dias: DiaPlanificado[], sesiones: Sesion[], lunes: string): ResumenSemana {
  const fechas = new Set(fechasDeSemana(lunes));
  const terminadas = sesiones.filter((s) => s.estado === 'terminada' && fechas.has(s.fecha));
  return {
    planificadas: dias.filter((d) => fechas.has(d.fecha)).reduce((n, d) => n + d.rutinas.length, 0),
    hechas: terminadas.length,
    minutos: terminadas.reduce((n, s) => n + minutosDeSesion(s), 0),
  };
}

/** Rutinas y extras de un día, para calcular duraciones. */
export function idsDeRutinaPlanificada(r: RutinaPlanificada): string[] {
  return [r.rutina_id, ...r.extras];
}
